// Éditeur et simulateur réseau simplifié (IPv4, VLAN d'accès, routage entre réseaux connectés et routes statiques)
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const TYPES = { pc: ["💻", "PC"], server: ["🗄️", "Serveur"], printer: ["🖨️", "Imprimante"], switch: ["🔀", "Switch"], router: ["🌐", "Routeur"] };
  const KEY = "netsim-v1";
  let net = { nodes: [], links: [] }, selected = null, linking = false, first = null, history = [], flow = [];

  /* ---------- Adresses ---------- */
  const ip = (s) => {
    const p = String(s).trim().split(".");
    if (p.length !== 4 || p.some((x) => !/^\d{1,3}$/.test(x) || +x > 255)) return null;
    return p.reduce((a, x) => a * 256 + +x, 0);
  };
  const text = (n) => [24, 16, 8, 0].map((s) => (n >>> s) & 255).join(".");
  const mask = (bits) => (bits ? (-1 << (32 - bits)) >>> 0 : 0);
  const same = (a, b, bits) => ((a & mask(bits)) >>> 0) === ((b & mask(bits)) >>> 0);

  const byId = (id) => net.nodes.find((n) => n.id === id);
  const neighbours = (id) => net.links.filter((l) => l.up && (l.a === id || l.b === id)).map((l) => ({ link: l, node: byId(l.a === id ? l.b : l.a) }));
  const vlanOf = (link, sw) => (link.vlan && link.vlan[sw.id]) || 1;
  // Interfaces IP d'un équipement : un routeur peut en avoir plusieurs
  const ifaces = (n) => (n.type === "router" ? n.ifaces : n.type === "switch" ? [] : [{ ip: n.ip, bits: n.bits, vlan: null }]).filter((i) => ip(i.ip) !== null);

  /* Équipements joignables au niveau 2 depuis une interface (mêmes VLAN) */
  function segment(start, vlan) {
    const found = [], seen = new Set([start.id]);
    const queue = [{ node: start, vlan, path: [] }];
    while (queue.length) {
      const cur = queue.shift();
      for (const { link, node } of neighbours(cur.node.id)) {
        if (!node || !node.on) continue;
        let v = cur.vlan;
        if (cur.node.type === "switch") {
          const port = vlanOf(link, cur.node);
          if (node.type !== "router" && node.type !== "switch" && port !== v) continue;
        } else if (node.type === "switch" && (cur.node.type !== "router" || !v)) {
          v = vlanOf(link, node);
        }
        const path = cur.path.concat(link);
        if (node.type === "switch") {
          const key = `${node.id}:${v}`;
          if (!seen.has(key)) { seen.add(key); queue.push({ node, vlan: v, path }); }
        } else found.push({ node, vlan: v, path });
      }
    }
    return found;
  }

  /* Trouve le prochain équipement qui détient l'adresse voulue sur le segment */
  function arp(node, iface, target) {
    for (const hit of segment(node, iface.vlan || null)) {
      const match = ifaces(hit.node).find((i) => ip(i.ip) === target && (hit.node.type !== "router" || !i.vlan || !hit.vlan || i.vlan === hit.vlan));
      // côté routeur sans switch, le VLAN n'a pas d'importance
      if (match) return { ...hit, iface: match };
    }
    return null;
  }

  /* Trajet aller d'un paquet : liste des sauts ou raison de l'échec */
  function route(src, dst) {
    let node = src;
    const hops = [], path = [];
    for (let ttl = 0; ttl < 8; ttl++) {
      if (ifaces(node).some((i) => ip(i.ip) === dst)) return { ok: true, node, hops, path };
      let out = ifaces(node).find((i) => same(ip(i.ip), dst, i.bits)), next = dst;
      if (!out) {
        if (node.type === "router") {
          const r = (node.routes || []).filter((x) => ip(x.net) !== null && ip(x.via) !== null && same(ip(x.net), dst, x.bits)).sort((a, b) => b.bits - a.bits)[0];
          if (!r) return { ok: false, why: `${node.name} n'a pas de route vers ${text(dst)}`, hops, path };
          next = ip(r.via);
        } else {
          next = ip(node.gw);
          if (next === null) return { ok: false, why: `${node.name} n'a pas de passerelle`, hops, path };
        }
        out = ifaces(node).find((i) => same(ip(i.ip), next, i.bits));
        if (!out) return { ok: false, why: `la passerelle ${text(next)} n'est pas dans le réseau de ${node.name}`, hops, path };
      }
      const hit = arp(node, out, next);
      if (!hit) return { ok: false, why: `${text(next)} ne répond pas depuis ${node.name} (câble, VLAN, adresse ou équipement éteint)`, hops, path };
      path.push(...hit.path);
      hops.push({ name: hit.node.name, ip: hit.iface.ip });
      if (next !== dst && hit.node.type !== "router") return { ok: false, why: `${hit.node.name} n'est pas un routeur`, hops, path };
      node = hit.node;
    }
    return { ok: false, why: "boucle de routage (TTL dépassé)", hops, path };
  }

  function ping(src, dst) {
    if (!src.on) return { ok: false, why: `${src.name} est éteint`, hops: [], path: [] };
    const mine = ifaces(src)[0];
    if (!mine) return { ok: false, why: `${src.name} n'a pas d'adresse IP`, hops: [], path: [] };
    const go = route(src, dst);
    if (!go.ok) return go;
    const back = route(go.node, ip(mine.ip));
    return back.ok ? go : { ...go, ok: false, why: `aller réussi, mais pas de retour : ${back.why}` };
  }

  function resolve(name) {
    const direct = ip(name);
    if (direct !== null) return direct;
    const n = net.nodes.find((x) => x.name.toLowerCase() === name.trim().toLowerCase());
    const i = n && ifaces(n)[0];
    return i ? ip(i.ip) : null;
  }

  /* ---------- Modèles ---------- */
  let seq = 1;
  const make = (type, name, x, y, extra = {}) => ({ id: seq++, type, name, x, y, on: true, ip: "", bits: 24, gw: "", ifaces: [], routes: [], dhcp: false, ...extra });
  const cable = (a, b, vlan = {}) => ({ a: a.id, b: b.id, up: true, vlan });
  function template(kind) {
    seq = 1;
    if (kind === "vide") return { nodes: [], links: [] };
    if (kind === "simple") {
      const sw = make("switch", "SW1", 340, 250), a = make("pc", "PC1", 130, 120, { ip: "192.168.1.10" }), b = make("pc", "PC2", 130, 390, { ip: "192.168.1.11" });
      const s = make("server", "SRV", 560, 250, { ip: "192.168.1.200", dhcp: true });
      return { nodes: [sw, a, b, s], links: [cable(a, sw), cable(b, sw), cable(s, sw)] };
    }
    const r = make("router", "R1", 400, 80, { ifaces: [{ ip: "192.168.10.254", bits: 24, vlan: 10 }, { ip: "192.168.20.254", bits: 24, vlan: 20 }, { ip: "192.168.30.254", bits: 24, vlan: 30 }] });
    const sw = make("switch", "SW-CORE", 400, 230);
    const admin = make("pc", "PC-ADMIN", 110, 390, { ip: "192.168.10.10", gw: "192.168.10.254" });
    const user = make("pc", "PC-USER", 300, 430, { ip: "192.168.20.10", gw: "192.168.20.254" });
    const web = make("server", "SRV-WEB", 510, 430, { ip: "192.168.30.10", gw: "192.168.30.254", dhcp: true });
    const prn = make("printer", "IMPRIMANTE", 690, 390, { ip: "192.168.20.50", gw: "192.168.20.254" });
    const t = { nodes: [r, sw, admin, user, web, prn], links: [cable(r, sw), cable(admin, sw, { [sw.id]: 10 }), cable(user, sw, { [sw.id]: 20 }), cable(web, sw, { [sw.id]: 30 }), cable(prn, sw, { [sw.id]: 20 })] };
    if (kind === "panne") { user.gw = "192.168.20.1"; t.links[3].vlan[sw.id] = 20; t.links[4].vlan[sw.id] = 10; admin.bits = 16; }
    return t;
  }

  /* ---------- Affichage ---------- */
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(net)); } catch { /* indisponible */ } };
  const snapshot = () => { history.push(JSON.stringify(net)); if (history.length > 40) history.shift(); };
  const log = (t) => { const c = $("console"); c.textContent += `\n${t}`; c.scrollTop = c.scrollHeight; };

  function draw() {
    const canvas = $("canvas");
    canvas.querySelectorAll(".node").forEach((n) => n.remove());
    $("wires").innerHTML = net.links.map((l, i) => {
      const a = byId(l.a), b = byId(l.b);
      return `<line data-link="${i}" x1="${a.x}" y1="${a.y}" x2="${b.x}" y2="${b.y}" class="${!l.up ? "off" : ""} ${selected?.link === l ? "sel" : ""} ${flow.includes(l) ? "flow" : ""}"/>`;
    }).join("");
    net.nodes.forEach((n) => {
      const d = document.createElement("div");
      d.className = `node${selected?.node === n ? " sel" : ""}${n.on ? "" : " off"}`;
      d.dataset.id = n.id;
      d.tabIndex = 0;
      d.style.cssText = `left:${n.x}px;top:${n.y}px`;
      const label = n.type === "switch" ? "niveau 2" : n.type === "router" ? `${n.ifaces.length} interface(s)` : n.ip || "sans IP";
      d.innerHTML = `<span class="ico">${TYPES[n.type][0]}</span><b>${esc(n.name)}</b><small>${esc(label)}</small>`;
      $("stage").appendChild(d);
    });
    const current = $("src").value;
    $("src").innerHTML = net.nodes.filter((n) => n.type !== "switch").map((n) => `<option value="${n.id}">${esc(n.name)}</option>`).join("");
    if ([...$("src").options].some((o) => o.value === current)) $("src").value = current;
  }

  function inspect() {
    const box = $("inspector"), n = selected?.node, l = selected?.link;
    if (l) {
      const ends = [byId(l.a), byId(l.b)];
      box.innerHTML = `<h2>Câble</h2><p>${esc(ends[0].name)} ↔ ${esc(ends[1].name)}</p><label class="row"><input type="checkbox" data-f="up" ${l.up ? "checked" : ""} style="width:auto"> Lien actif</label>${
        ends.filter((e) => e.type === "switch").map((e) => `<label>VLAN du port sur ${esc(e.name)}<input type="number" min="1" max="4094" data-port="${e.id}" value="${vlanOf(l, e)}"></label>`).join("")}<p><small>Entre un routeur et un switch, le lien transporte tous les VLAN (trunk).</small></p>`;
      return;
    }
    if (!n) { box.innerHTML = "<h2>Configuration</h2><p>Touchez un équipement ou un câble pour le modifier.</p>"; return; }
    const input = (label, f, v) => `<label>${label}<input data-f="${f}" value="${esc(v)}"></label>`;
    let html = `<h2>${TYPES[n.type][0]} ${TYPES[n.type][1]}</h2>${input("Nom", "name", n.name)}<label class="row"><input type="checkbox" data-f="on" ${n.on ? "checked" : ""} style="width:auto"> Allumé</label>`;
    if (n.type === "router") {
      html += `<h3>Interfaces</h3>${n.ifaces.map((i, k) => `<div class="row"><input style="width:120px" data-if="${k}" data-f="ip" value="${esc(i.ip)}" aria-label="IP">/<input type="number" min="1" max="30" data-if="${k}" data-f="bits" value="${i.bits}" aria-label="Préfixe">VLAN<input type="number" min="1" data-if="${k}" data-f="vlan" value="${i.vlan || ""}"><button data-rm="ifaces" data-k="${k}" aria-label="Retirer">×</button></div>`).join("")}<button data-add="ifaces">+ Interface</button>
      <h3>Routes statiques</h3>${n.routes.map((r, k) => `<div class="row"><input style="width:105px" data-rt="${k}" data-f="net" value="${esc(r.net)}" aria-label="Réseau">/<input type="number" min="0" max="32" style="width:55px" data-rt="${k}" data-f="bits" value="${r.bits}" aria-label="Préfixe">via<input style="width:105px" data-rt="${k}" data-f="via" value="${esc(r.via)}" aria-label="Passerelle"><button data-rm="routes" data-k="${k}" aria-label="Retirer">×</button></div>`).join("")}<button data-add="routes">+ Route</button>`;
    } else if (n.type !== "switch") {
      html += `${input("Adresse IP", "ip", n.ip)}<label>Préfixe (/24 = 255.255.255.0)<input type="number" min="1" max="30" data-f="bits" value="${n.bits}"></label>${input("Passerelle", "gw", n.gw)}`;
      if (n.type === "server") html += `<label class="row"><input type="checkbox" data-f="dhcp" ${n.dhcp ? "checked" : ""} style="width:auto"> Service DHCP (même segment)</label>`;
    } else html += "<p><small>Sélectionnez un câble pour choisir le VLAN de son port.</small></p>";
    box.innerHTML = html;
  }
  const refresh = () => { draw(); inspect(); save(); };

  $("inspector").addEventListener("change", (e) => {
    const t = e.target, f = t.dataset.f, n = selected?.node, l = selected?.link;
    const v = t.type === "checkbox" ? t.checked : t.type === "number" ? Number(t.value) : t.value.trim();
    snapshot(); flow = [];
    if (l) { if (t.dataset.port) l.vlan[t.dataset.port] = v || 1; else l.up = v; }
    else if (t.dataset.if) n.ifaces[t.dataset.if][f] = f === "vlan" ? v || null : v;
    else if (t.dataset.rt) n.routes[t.dataset.rt][f] = v;
    else if (n) n[f] = v;
    draw(); save();
  });
  $("inspector").addEventListener("click", (e) => {
    const n = selected?.node, add = e.target.dataset.add, rm = e.target.dataset.rm;
    if (!add && !rm) return;
    snapshot();
    if (add === "ifaces") n.ifaces.push({ ip: "", bits: 24, vlan: null });
    if (add === "routes") n.routes.push({ net: "0.0.0.0", bits: 0, via: "" });
    if (rm) n[rm].splice(+e.target.dataset.k, 1);
    refresh();
  });

  function pick(node) {
    if (linking) {
      if (!first) { first = node; log(`Câble : départ ${node.name}, touchez la destination.`); }
      else if (first !== node) {
        if (net.links.some((l) => (l.a === first.id && l.b === node.id) || (l.b === first.id && l.a === node.id))) log("Ces équipements sont déjà câblés.");
        else if ([first, node].some((x) => !["switch", "router"].includes(x.type) && neighbours(x.id).length)) log("Un poste ou un serveur n'a qu'une carte réseau.");
        else { snapshot(); net.links.push(cable(first, node)); log(`${first.name} relié à ${node.name}.`); }
        first = null;
      }
    }
    selected = { node };
    refresh();
  }

  // Réduit le plan sur petit écran (défilement au-delà)
  let zoom = 1;
  const fit = () => {
    zoom = Math.max(0.55, Math.min(1, $("canvas").clientWidth / 900));
    $("stage").style.zoom = zoom;
    $("canvas").style.height = `${520 * zoom + 2}px`;
  };
  addEventListener("resize", fit);
  let drag = null;
  $("canvas").addEventListener("pointerdown", (e) => {
    const el = e.target.closest(".node"), line = e.target.closest("line");
    if (line) { selected = { link: net.links[line.dataset.link] }; return refresh(); }
    if (!el) return;
    const n = byId(+el.dataset.id);
    drag = { n, x: e.clientX / zoom - n.x, y: e.clientY / zoom - n.y, moved: false, before: JSON.stringify(net) };
    $("canvas").setPointerCapture(e.pointerId);
  });
  $("canvas").addEventListener("pointermove", (e) => {
    if (!drag) return;
    const x = Math.max(55, Math.min(845, e.clientX / zoom - drag.x)), y = Math.max(40, Math.min(480, e.clientY / zoom - drag.y));
    if (!drag.moved && Math.hypot(x - drag.n.x, y - drag.n.y) < 5) return;
    drag.moved = true; drag.n.x = x; drag.n.y = y; draw();
  });
  $("canvas").addEventListener("pointerup", () => {
    if (!drag) return;
    const { n, moved, before } = drag;
    drag = null;
    if (moved) { history.push(before); selected = { node: n }; refresh(); } else pick(n);
  });
  $("canvas").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.id) pick(byId(+e.target.dataset.id)); });

  $("palette").innerHTML = Object.entries(TYPES).map(([k, [i, l]]) => `<button data-type="${k}">${i} + ${l}</button>`).join("");
  $("palette").addEventListener("click", (e) => {
    const type = e.target.dataset.type;
    if (!type) return;
    snapshot();
    seq = Math.max(0, ...net.nodes.map((n) => n.id)) + 1;
    const count = net.nodes.filter((n) => n.type === type).length + 1;
    const node = make(type, `${TYPES[type][1]}-${count}`, 90 + (net.nodes.length % 6) * 120, 60 + Math.floor(net.nodes.length / 6) * 90 % 400);
    if (type === "router") node.ifaces.push({ ip: "", bits: 24, vlan: null });
    net.nodes.push(node);
    selected = { node };
    refresh();
  });
  $("linkBtn").onclick = () => { linking = !linking; first = null; $("linkBtn").setAttribute("aria-pressed", linking); if (linking) log("Mode câblage : touchez deux équipements."); };
  $("delBtn").onclick = () => {
    if (!selected) return log("Sélectionnez d'abord un équipement ou un câble.");
    snapshot(); flow = [];
    if (selected.link) net.links = net.links.filter((l) => l !== selected.link);
    else { net.links = net.links.filter((l) => l.a !== selected.node.id && l.b !== selected.node.id); net.nodes = net.nodes.filter((n) => n !== selected.node); }
    selected = null; refresh();
  };
  $("undoBtn").onclick = () => { if (!history.length) return log("Rien à annuler."); net = JSON.parse(history.pop()); selected = first = null; flow = []; refresh(); };
  $("tpl").onchange = () => {
    const k = $("tpl").value; if (!k) return;
    snapshot(); net = template(k); selected = first = null; flow = []; $("tpl").value = "";
    $("console").textContent = k === "panne" ? "Exercice : plusieurs machines ne communiquent plus. Trouvez les 4 erreurs." : "Modèle chargé.";
    refresh();
  };

  function run(trace) {
    const src = byId(+$("src").value), name = $("dst").value.trim();
    if (!src) return log("Ajoutez un équipement.");
    const dst = resolve(name);
    if (dst === null) return log(`« ${name} » : adresse ou nom inconnu.`);
    const r = ping(src, dst);
    log(`> ${src.name} : ${trace ? "tracert" : "ping"} ${text(dst)}`);
    if (trace) r.hops.forEach((h, i) => log(`  ${i + 1}  ${h.ip}  ${h.name}`));
    log(r.ok ? `Réponse de ${text(dst)} : ${1 + r.path.length} ms` : `Échec : ${r.why}.`);
    flow = r.path; draw();
  }
  $("pingBtn").onclick = () => run(false);
  $("traceBtn").onclick = () => run(true);
  $("dst").addEventListener("keydown", (e) => { if (e.key === "Enter") run(false); });
  $("dhcpBtn").onclick = () => {
    const c = byId(+$("src").value);
    if (!c || c.type === "router") return log("Choisissez un poste, une imprimante ou un serveur comme source.");
    const hit = c.on && segment(c, null).find((h) => h.node.type === "server" && h.node.dhcp && ip(h.node.ip) !== null);
    if (!hit) return log(`${c.name} : aucun serveur DHCP sur son segment. Adresse APIPA 169.254.x.x.`);
    const s = hit.node, base = (ip(s.ip) & mask(s.bits)) >>> 0;
    const used = new Set(net.nodes.flatMap((n) => (n === c ? [] : ifaces(n).map((i) => ip(i.ip)))));
    let a = base + 100;
    while (used.has(a)) a++;
    if (a >= base + 2 ** (32 - s.bits) - 1) a = base + 2;
    while (used.has(a)) a++;
    snapshot(); Object.assign(c, { ip: text(a), bits: s.bits, gw: s.gw });
    log(`${c.name} : bail ${c.ip}/${c.bits} reçu de ${s.name}.`); refresh();
  };
  $("matrixBtn").onclick = () => {
    const hosts = net.nodes.filter((n) => n.type !== "switch" && n.type !== "router");
    let ok = 0, total = 0;
    log("> Test de tout le réseau");
    hosts.forEach((a) => hosts.forEach((b) => {
      if (a === b) return;
      total++;
      const i = ifaces(b)[0];
      const r = i ? ping(a, ip(i.ip)) : { ok: false, why: `${b.name} n'a pas d'IP` };
      if (r.ok) ok++; else log(`✗ ${a.name} → ${b.name} : ${r.why}`);
    }));
    log(`${ok} liaisons sur ${total} fonctionnent.`);
  };
  $("checkBtn").onclick = () => {
    const issues = [], seen = {};
    net.nodes.forEach((n) => {
      ifaces(n).forEach((i) => { if (seen[i.ip]) issues.push(`Adresse ${i.ip} utilisée par ${seen[i.ip]} et ${n.name}`); seen[i.ip] = n.name; });
      if (!neighbours(n.id).length) issues.push(`${n.name} n'a aucun lien actif`);
      if (!["switch", "router"].includes(n.type)) {
        const i = ifaces(n)[0];
        if (!i) issues.push(`${n.name} : adresse IP absente ou invalide`);
        else if (n.gw && (ip(n.gw) === null || !same(ip(n.gw), ip(i.ip), i.bits))) issues.push(`${n.name} : passerelle hors du réseau`);
      }
    });
    log(issues.length ? `> Vérification\n- ${issues.join("\n- ")}` : "> Vérification : aucune anomalie évidente.");
  };
  $("exportBtn").onclick = () => {
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([JSON.stringify(net, null, 2)], { type: "application/json" }));
    a.download = "reseau.json"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  $("importBtn").onclick = () => $("file").click();
  const valid = (d) => Array.isArray(d?.nodes) && Array.isArray(d?.links) && d.nodes.length <= 60 &&
    d.nodes.every((n) => Number.isInteger(n.id) && TYPES[n.type] && typeof n.name === "string" && Number.isFinite(n.x) && Number.isFinite(n.y) && Array.isArray(n.ifaces) && Array.isArray(n.routes)) &&
    d.links.every((l) => d.nodes.some((n) => n.id === l.a) && d.nodes.some((n) => n.id === l.b) && l.vlan);
  $("file").onchange = async () => {
    try {
      const d = JSON.parse(await $("file").files[0].text());
      if (!valid(d)) throw new Error();
      // les nombres du fichier sont forcés avant tout affichage
      d.nodes.forEach((n) => { n.bits = Number(n.bits) || 24; n.ifaces.forEach((i) => { i.bits = Number(i.bits) || 24; i.vlan = Number(i.vlan) || null; }); n.routes.forEach((r) => { r.bits = Number(r.bits) || 0; }); });
      d.links.forEach((l) => Object.keys(l.vlan).forEach((k) => { l.vlan[k] = Number(l.vlan[k]) || 1; }));
      snapshot(); net = d; selected = null; refresh(); log("Réseau importé.");
    } catch { log("Fichier non reconnu."); }
    $("file").value = "";
  };

  try { const d = JSON.parse(localStorage.getItem(KEY)); net = valid(d) ? d : template("vlan"); } catch { net = template("vlan"); }
  $("dst").value = "SRV-WEB";
  refresh();
  const firstPc = net.nodes.find((n) => n.type === "pc");
  if (firstPc) $("src").value = firstPc.id;
  fit();
  $("canvas").scrollLeft = (900 * zoom - $("canvas").clientWidth) / 2;
})();
