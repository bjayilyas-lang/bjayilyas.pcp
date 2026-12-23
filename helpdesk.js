// Gestionnaire de tickets de démonstration (stockage local, aucune donnée envoyée)
(() => {
  const $ = (id) => document.getElementById(id);
  const esc = (v) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const STATUS = ["Nouveau", "En cours", "En attente", "Résolu", "Clos"];
  const CATS = ["Matériel", "Logiciel", "Réseau", "Compte et accès", "Messagerie", "Impression", "Sécurité"];
  const TECHS = ["Non attribué", "Ilyas", "Sarah", "Karim"];
  const LEVEL = ["Très basse", "Basse", "Moyenne", "Haute", "Majeure"];
  const SLA = [72, 48, 24, 8, 4]; // heures pour résoudre, selon la priorité
  const H = 3600000, KEY = "tickets-demo-v1";
  const KB = [
    ["Compte verrouillé", "Compte et accès", "Vérifier l'identité, déverrouiller dans Active Directory, chercher un ancien mot de passe enregistré sur un appareil."],
    ["Imprimante hors ligne", "Impression", "Vérifier alimentation et réseau, ping de l'imprimante, redémarrer le spouleur, purger la file."],
    ["Pas de réseau sur un poste", "Réseau", "Contrôler le câble, ipconfig /all, repérer une adresse 169.254, renouveler le bail DHCP."],
    ["Nom introuvable", "Réseau", "Comparer ping par IP et par nom, nslookup, vérifier le serveur DNS configuré."],
    ["Courriel suspect", "Sécurité", "Ne pas cliquer, isoler si ouvert, changer le mot de passe, signaler et bloquer l'expéditeur."],
    ["Boîte mail pleine", "Messagerie", "Vérifier le quota, archiver, vider les éléments supprimés."]
  ];
  const priority = (u, i) => Math.round((u + i) / 2);

  function seed() {
    const now = Date.now();
    return [
      ["Plus d'accès au dossier partagé", "Compte et accès", "Sarah M.", "PC-CPT-014", 3, 3, 0, 0, 2],
      ["Wi-Fi instable en salle de réunion", "Réseau", "Lucas R.", "AP-02", 2, 3, 1, 1, 20],
      ["Compte verrouillé", "Compte et accès", "Amine D.", "PC-RH-003", 4, 2, 0, 0, 1],
      ["Imprimante du service indisponible", "Impression", "Accueil", "IMP-01", 2, 2, 2, 2, 30],
      ["Courriel suspect reçu", "Sécurité", "Service RH", "Messagerie", 5, 4, 1, 1, 6],
      ["Demande d'un second écran", "Matériel", "Inès P.", "PC-BE-021", 1, 1, 0, 0, 5]
    ].map(([title, category, requester, asset, urgency, impact, status, tech, age], i) => ({
      id: 101 + i, title, category, requester, asset, urgency, impact, status: STATUS[status], tech: TECHS[tech], type: i === 5 ? "Demande" : "Incident",
      desc: `${title} (signalé par ${requester})`, created: now - age * H, resolved: null, solution: "", log: [{ at: now - age * H, text: "Ticket créé" }]
    }));
  }
  let tickets, view = "list", sort = { key: "id", dir: -1 };
  try { tickets = JSON.parse(localStorage.getItem(KEY)); } catch { /* indisponible */ }
  if (!Array.isArray(tickets)) tickets = seed();
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(tickets)); } catch { /* indisponible */ } };

  const prio = (t) => priority(t.urgency, t.impact);
  const done = (t) => t.status === "Résolu" || t.status === "Clos";
  const left = (t) => t.created + SLA[prio(t) - 1] * H - (t.resolved || Date.now());
  const sla = (t) => {
    const ms = left(t), h = Math.floor(Math.abs(ms) / H), m = Math.floor((Math.abs(ms) % H) / 60000);
    if (done(t)) return ms >= 0 ? "Respecté" : "Dépassé";
    return `${ms < 0 ? "Dépassé de " : ""}${h} h ${String(m).padStart(2, "0")}`;
  };
  const badge = (t) => `<span class="badge p${prio(t)}">${LEVEL[prio(t) - 1]}</span>`;
  const slaBadge = (t) => `<span class="badge ${left(t) < 0 ? "late" : ""}">${sla(t)}</span>`;
  const options = (list, value, all) => (all ? `<option value="">${all}</option>` : "") + list.map((v, i) => {
    const val = Array.isArray(v) ? v[0] : v, label = Array.isArray(v) ? v[1] : v;
    return `<option value="${esc(val)}"${String(val) === String(value) ? " selected" : ""}>${esc(label)}</option>`;
  }).join("");
  const levels = LEVEL.map((l, i) => [i + 1, l]);

  function filtered() {
    const q = $("q").value.trim().toLowerCase();
    return tickets.filter((t) =>
      (!q || `#${t.id} ${t.title} ${t.requester} ${t.asset}`.toLowerCase().includes(q)) &&
      (!$("fStatus").value || t.status === $("fStatus").value) &&
      (!$("fPrio").value || prio(t) === Number($("fPrio").value)) &&
      (!$("fCat").value || t.category === $("fCat").value) &&
      (!$("fTech").value || t.tech === $("fTech").value));
  }
  const value = (t, k) => (k === "prio" ? prio(t) : k === "sla" ? left(t) : k === "status" ? STATUS.indexOf(t.status) : t[k]);

  function render() {
    const open = tickets.filter((t) => !done(t)), closed = tickets.filter(done);
    const ok = closed.filter((t) => left(t) >= 0).length;
    $("kpis").innerHTML = [["Ouverts", open.length], ["En retard", open.filter((t) => left(t) < 0).length], ["Non attribués", open.filter((t) => t.tech === TECHS[0]).length], ["Résolus", closed.length], ["SLA respecté", closed.length ? `${Math.round((ok / closed.length) * 100)} %` : "-"]]
      .map(([k, v]) => `<div class="kpi">${k}<b>${v}</b></div>`).join("");
    $("filters").hidden = view === "stats" || view === "kb";
    const list = filtered().sort((a, b) => (value(a, sort.key) > value(b, sort.key) ? 1 : -1) * sort.dir);
    if (view === "list") {
      const cols = [["id", "N°"], ["title", "Titre"], ["requester", "Demandeur"], ["category", "Catégorie"], ["prio", "Priorité"], ["status", "Statut"], ["tech", "Technicien"], ["sla", "Délai SLA"]];
      $("view").innerHTML = `<div class="panel scroll"><table><thead><tr>${cols.map(([k, l]) => `<th data-sort="${k}">${l}${sort.key === k ? (sort.dir > 0 ? " ▲" : " ▼") : ""}</th>`).join("")}</tr></thead><tbody>${
        list.map((t) => `<tr data-id="${t.id}" tabindex="0"><td>#${t.id}</td><td>${esc(t.title)}</td><td>${esc(t.requester)}</td><td>${esc(t.category)}</td><td>${badge(t)}</td><td>${t.status}</td><td>${t.tech}</td><td>${slaBadge(t)}</td></tr>`).join("") || '<tr><td colspan="8">Aucun ticket.</td></tr>'}</tbody></table></div>`;
    } else if (view === "board") {
      $("view").innerHTML = `<div class="board">${STATUS.map((s) => `<div class="col" data-status="${s}"><h2>${s} (${list.filter((t) => t.status === s).length})</h2>${
        list.filter((t) => t.status === s).map((t) => `<div class="card" draggable="true" data-id="${t.id}" tabindex="0"><b>#${t.id}</b> ${esc(t.title)}<br>${badge(t)} ${slaBadge(t)}</div>`).join("")}</div>`).join("")}</div>`;
    } else if (view === "stats") {
      const chart = (title, keys, get) => {
        const n = keys.map((k) => tickets.filter((t) => get(t) === k).length), max = Math.max(1, ...n);
        return `<div class="panel"><h2>${title}</h2>${keys.map((k, i) => `<div class="hbar"><span>${k}</span><span><i style="display:block;width:${(n[i] / max) * 100}%"></i></span><b>${n[i]}</b></div>`).join("")}</div>`;
      };
      $("view").innerHTML = `<div class="cols">${chart("Par statut", STATUS, (t) => t.status)}${chart("Par catégorie", CATS, (t) => t.category)}${chart("Par priorité", LEVEL, (t) => LEVEL[prio(t) - 1])}${chart("Par technicien", TECHS, (t) => t.tech)}</div>`;
    } else {
      $("view").innerHTML = `<div class="cols">${KB.map(([t, c, x]) => `<div class="panel"><span class="badge">${c}</span><h3>${t}</h3><p>${x}</p></div>`).join("")}</div>`;
    }
  }

  function setStatus(t, status) {
    if (t.status === status) return true;
    if ((status === "Résolu" || status === "Clos") && !t.solution.trim()) return false;
    t.log.push({ at: Date.now(), text: `Statut : ${t.status} → ${status}` });
    t.status = status;
    t.resolved = done(t) ? t.resolved || Date.now() : null;
    return true;
  }

  const dlg = $("dlg");
  const field = (label, name, html, wide) => `<label class="${wide ? "wide" : ""}">${label}${html}</label>`;
  function form(t) {
    const isNew = !t;
    t = t || { type: "Incident", title: "", desc: "", requester: "", asset: "", category: CATS[0], urgency: 3, impact: 3, status: STATUS[0], tech: TECHS[0], solution: "", log: [] };
    const tips = KB.filter((k) => k[1] === t.category);
    dlg.innerHTML = `<form id="tf"><h2>${isNew ? "Nouveau ticket" : `Ticket #${t.id}`} ${isNew ? "" : slaBadge(t)}</h2><div class="form">
      ${field("Titre", "title", `<input name="title" required maxlength="100" value="${esc(t.title)}">`, true)}
      ${field("Description", "desc", `<textarea name="desc" required>${esc(t.desc)}</textarea>`, true)}
      ${field("Type", "type", `<select name="type">${options(["Incident", "Demande"], t.type)}</select>`)}
      ${field("Catégorie", "category", `<select name="category">${options(CATS, t.category)}</select>`)}
      ${field("Demandeur", "requester", `<input name="requester" required value="${esc(t.requester)}">`)}
      ${field("Matériel concerné", "asset", `<input name="asset" value="${esc(t.asset)}">`)}
      ${field("Urgence", "urgency", `<select name="urgency">${options(levels, t.urgency)}</select>`)}
      ${field("Impact", "impact", `<select name="impact">${options(levels, t.impact)}</select>`)}
      ${field("Statut", "status", `<select name="status">${options(STATUS, t.status)}</select>`)}
      ${field("Technicien", "tech", `<select name="tech">${options(TECHS, t.tech)}</select>`)}
      ${isNew ? "" : field("Ajouter un suivi", "note", `<textarea name="note" placeholder="Test réalisé, échange avec l'utilisateur…"></textarea>`, true)}
      ${field("Solution (obligatoire pour résoudre)", "solution", `<textarea name="solution">${esc(t.solution)}</textarea>`, true)}</div>
      <p id="formError" class="badge late" hidden></p>
      ${tips.length ? `<h3>Aide : ${esc(t.category)}</h3>${tips.map((k) => `<div class="log"><b>${k[0]}</b><br>${k[2]}</div>`).join("")}` : ""}
      ${isNew ? "" : `<h3>Historique</h3>${t.log.slice().reverse().map((l) => `<div class="log">${new Date(l.at).toLocaleString("fr-FR")}<br>${esc(l.text)}</div>`).join("")}`}
      <div class="bar" style="margin-top:14px"><button class="primary">Enregistrer</button><button type="button" data-close>Fermer</button>${isNew ? "" : '<button type="button" data-delete>Supprimer</button>'}</div></form>`;
    dlg.querySelector("[data-close]").onclick = () => dlg.close();
    const del = dlg.querySelector("[data-delete]");
    if (del) del.onclick = () => {
      if (!confirm("Supprimer ce ticket ?")) return;
      tickets = tickets.filter((x) => x !== t); save(); dlg.close(); render();
    };
    $("tf").onsubmit = (e) => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(e.target));
      const resolving = d.status === "Résolu" || d.status === "Clos";
      if (resolving && !d.solution.trim()) { $("formError").textContent = "Écrivez la solution avant de résoudre."; $("formError").hidden = false; return; }
      const data = { title: d.title.trim(), desc: d.desc, type: d.type, category: d.category, requester: d.requester.trim(), asset: d.asset.trim(), urgency: Number(d.urgency), impact: Number(d.impact), solution: d.solution };
      if (isNew) {
        Object.assign(t, data, { id: Math.max(100, ...tickets.map((x) => x.id)) + 1, tech: d.tech, created: Date.now(), resolved: null, log: [{ at: Date.now(), text: "Ticket créé" }] });
        tickets.push(t);
      } else {
        if (t.tech !== d.tech) t.log.push({ at: Date.now(), text: `Attribué à : ${d.tech}` });
        Object.assign(t, data, { tech: d.tech });
        if (d.note.trim()) t.log.push({ at: Date.now(), text: d.note.trim() });
      }
      setStatus(t, d.status);
      save(); dlg.close(); render();
    };
    dlg.showModal();
  }

  const byId = (el) => tickets.find((t) => t.id === Number(el.dataset.id));
  $("view").addEventListener("click", (e) => {
    const th = e.target.closest("[data-sort]");
    if (th) { sort = { key: th.dataset.sort, dir: sort.key === th.dataset.sort ? -sort.dir : 1 }; return render(); }
    const row = e.target.closest("[data-id]");
    if (row) form(byId(row));
  });
  $("view").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target.dataset.id) { e.preventDefault(); form(byId(e.target)); } });
  $("view").addEventListener("dragstart", (e) => { if (e.target.dataset?.id) e.dataTransfer.setData("text", e.target.dataset.id); });
  $("view").addEventListener("dragover", (e) => { if (e.target.closest(".col")) e.preventDefault(); });
  $("view").addEventListener("drop", (e) => {
    const col = e.target.closest(".col");
    const t = tickets.find((x) => x.id === Number(e.dataTransfer.getData("text")));
    if (!col || !t) return;
    e.preventDefault();
    if (!setStatus(t, col.dataset.status)) return form(t);
    save(); render();
  });
  $("views").addEventListener("click", (e) => {
    if (!e.target.dataset.view) return;
    view = e.target.dataset.view;
    [...$("views").children].forEach((b) => b.classList.toggle("on", b === e.target));
    render();
  });
  $("fStatus").innerHTML = options(STATUS, "", "Tous les statuts");
  $("fPrio").innerHTML = options(levels, "", "Toutes les priorités");
  $("fCat").innerHTML = options(CATS, "", "Toutes les catégories");
  $("fTech").innerHTML = options(TECHS, "", "Tous les techniciens");
  $("filters").addEventListener("input", render);
  $("newBtn").onclick = () => form();
  $("resetBtn").onclick = () => { if (confirm("Remettre les tickets de départ ?")) { tickets = seed(); save(); render(); } };
  $("exportBtn").onclick = () => {
    // Les cellules commençant par = + - @ sont neutralisées pour les tableurs
    const cell = (v) => `"${String(v).replace(/^[=+\-@]/, "'$&").replace(/"/g, '""')}"`;
    const rows = [["N°", "Titre", "Demandeur", "Catégorie", "Priorité", "Statut", "Technicien", "Solution"], ...filtered().map((t) => [t.id, t.title, t.requester, t.category, LEVEL[prio(t) - 1], t.status, t.tech, t.solution])];
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + rows.map((r) => r.map(cell).join(";")).join("\r\n")], { type: "text/csv" }));
    a.download = "tickets.csv"; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  setInterval(() => { if (!dlg.open && view === "list") render(); }, 60000);
  render();
})();
