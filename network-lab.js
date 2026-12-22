// Simulateur de dépannage : aucun trafic réel n'est envoyé.
(() => {
  const lab = document.getElementById("netLab");
  if (!lab) return;
  const $ = (id) => document.getElementById(id);
  const nodes = Object.fromEntries([...lab.querySelectorAll(".lab-node")].map((n) => [n.dataset.node, n]));
  const links = [["internet", "firewall"], ["firewall", "router"], ["router", "switch"], ["switch", "pc"], ["switch", "web"], ["switch", "dns"]];
  const pos = (k) => [parseFloat(nodes[k].style.left), parseFloat(nodes[k].style.top)];
  $("labLinks").innerHTML = links.map(([a, b]) => {
    const [x1, y1] = pos(a), [x2, y2] = pos(b);
    return `<line data-link="${a}-${b}" x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`;
  }).join("");

  const faults = {
    cable: { ticket: "« Je n'ai plus aucun réseau sur mon poste. »", hint: "Regardez l'état de la carte réseau du PC." },
    dhcp: { ticket: "« Plus rien ne fonctionne depuis que j'ai redémarré mon PC. »", hint: "Une adresse en 169.254 signifie qu'aucun bail n'a été reçu." },
    route: { ticket: "« Internet marche, mais plus aucun serveur interne. »", hint: "Les serveurs sont dans un autre VLAN. Qui fait le passage entre les deux ?" },
    dns: { ticket: "« L'intranet et les sites ne s'ouvrent plus par leur nom. »", hint: "Comparez un test par adresse IP et un test par nom." },
    web: { ticket: "« L'intranet affiche une erreur. »", hint: "Le serveur répond au ping. Vérifiez ses services." },
    fw: { ticket: "« Je ne peux plus accéder à Internet. »", hint: "Lisez les règles de l'équipement placé à la sortie du réseau." }
  };
  let fault = null, previous = null, busy = false, started = 0, tests = 0, errors = 0, hints = 0, timer;
  let sent = 0, ok = 0, solved = 0, best = 0;
  try { best = Number(localStorage.getItem("netlab-best")) || 0; } catch { /* stockage indisponible */ }
  if (best) $("labBest").textContent = best;

  function log(text) {
    const box = $("labLog");
    box.textContent += `\n${text}`;
    box.scrollTop = box.scrollHeight;
  }

  function describe(k) {
    const pcIp = fault === "cable" ? "Carte réseau : média déconnecté"
      : fault === "dhcp" ? "IP : 169.254.37.12 /16 (APIPA)\nPasserelle : aucune"
      : "IP : 192.168.20.21 /24 (DHCP, VLAN 20)\nPasserelle : 192.168.20.254\nDNS : 192.168.30.11";
    const state = (bad) => (bad ? "ARRÊTÉ" : "actif");
    return {
      internet: "Réseau public\nAdresse testée : 9.9.9.9",
      firewall: `Pare-feu, règles LAN vers Internet\n${fault === "fw" ? "1. BLOQUER  tout le trafic sortant" : "1. AUTORISER  LAN vers Internet"}\nDernière règle : bloquer le reste`,
      router: `Routeur inter-VLAN\nVLAN 20 (192.168.20.254) : up\nVLAN 30 (192.168.30.254) : ${fault === "route" ? "administratively down" : "up"}`,
      switch: `Switch administrable\nPort 1 (PC) : ${fault === "cable" ? "pas de lien" : "connecté, VLAN 20"}\nPorts 2-3 (serveurs) : VLAN 30\nPort 24 : trunk vers routeur`,
      pc: `Poste client\n${pcIp}`,
      web: `SRV-WEB 192.168.30.10\nService HTTP : ${state(fault === "web")}`,
      dns: `SRV-DNS 192.168.30.11\nService DNS : ${state(fault === "dns")}\nService DHCP : ${state(fault === "dhcp")}`
    }[k];
  }
  let selected = null;
  function select(k) {
    selected = k;
    Object.entries(nodes).forEach(([key, n]) => n.classList.toggle("is-selected", key === k));
    $("labInfo").textContent = describe(k);
  }
  Object.keys(nodes).forEach((k) => nodes[k].addEventListener("click", () => select(k)));

  // Chemin suivi par chaque test, et premier point de blocage selon la panne
  function simulate(test) {
    const toServer = (s) => ["pc", "switch", "router", "switch", s];
    const path = {
      gateway: ["pc", "switch", "router"],
      server: toServer("web"),
      dns: toServer("dns"),
      http: toServer("dns").concat("switch", "web"),
      internet: ["pc", "switch", "router", "firewall", "internet"]
    }[test];
    const stop = (node, message) => ({ path: path.slice(0, path.indexOf(node) + 1), fail: node, message });
    if (fault === "cable") return stop("pc", "Erreur : câble réseau non connecté.");
    if (fault === "dhcp") return stop("pc", "Erreur : hôte de destination inaccessible.");
    if (fault === "route" && ["server", "dns", "http"].includes(test)) return stop("router", "Réseau de destination inaccessible.");
    if (fault === "dns" && ["dns", "http"].includes(test)) return stop("dns", "Délai dépassé : le serveur DNS ne répond pas.");
    if (fault === "web" && test === "http") return stop("web", "ERR_CONNECTION_REFUSED sur le port 80.");
    if (fault === "fw" && test === "internet") return stop("firewall", "Délai d'attente de la demande dépassé.");
    const success = {
      gateway: "Réponse de 192.168.20.254",
      server: "Réponse de 192.168.30.10",
      dns: "intranet.lab = 192.168.30.10",
      http: "HTTP 200 : intranet affiché",
      internet: "Réponse de 9.9.9.9"
    }[test];
    return { path, message: success };
  }

  async function travel(path) {
    const packet = $("labPacket");
    if (path.length < 2 || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    packet.hidden = false;
    for (let i = 1; i < path.length; i++) {
      const [x1, y1] = pos(path[i - 1]), [x2, y2] = pos(path[i]);
      const move = packet.animate([{ left: `${x1}%`, top: `${y1}%` }, { left: `${x2}%`, top: `${y2}%` }], { duration: 260, fill: "forwards" });
      await move.finished;
    }
    packet.getAnimations().forEach((a) => a.cancel());
    packet.hidden = true;
  }

  const controls = () => lab.querySelectorAll("[data-test],[data-fix],#labStart,#labHint");
  const clearMarks = () => Object.values(nodes).forEach((n) => n.classList.remove("is-fail"));

  lab.querySelectorAll("[data-test]").forEach((button) => button.addEventListener("click", async () => {
    if (busy) return;
    busy = true;
    controls().forEach((c) => { c.disabled = true; });
    clearMarks();
    const result = simulate(button.dataset.test);
    log(`> ${button.textContent}`);
    await travel(result.path);
    sent++; tests++;
    if (result.fail) nodes[result.fail].classList.add("is-fail");
    else ok++;
    log(result.message);
    $("labSuccess").textContent = `${Math.round((ok / sent) * 100)} %`;
    $("labLatency").textContent = result.fail ? "perdu" : `${(result.path.length - 1) * 2 + Math.floor(Math.random() * 3)} ms`;
    controls().forEach((c) => { c.disabled = false; });
    busy = false;
  }));

  const elapsed = () => Math.floor((Date.now() - started) / 1000);
  function refresh() {
    lab.querySelector('[data-link="switch-pc"]').classList.toggle("is-down", fault === "cable");
    $("labRepair").hidden = !fault;
    lab.classList.toggle("is-incident", Boolean(fault));
    $("labClock").hidden = !fault;
    $("labStart").textContent = fault ? "Abandonner" : "Lancer un incident";
    if (selected) select(selected);
  }

  $("labStart").addEventListener("click", () => {
    clearMarks();
    clearInterval(timer);
    if (fault) {
      log(`Incident abandonné. Cause : ${lab.querySelector(`[data-fix="${fault}"]`).textContent.toLowerCase()} était la solution.`);
      fault = null;
      $("labTicket").textContent = "Réseau réinitialisé. Lancez un nouvel incident quand vous voulez.";
      return refresh();
    }
    const choices = Object.keys(faults).filter((k) => k !== previous);
    fault = previous = choices[Math.floor(Math.random() * choices.length)];
    started = Date.now(); tests = errors = hints = 0;
    $("labTicket").textContent = `Ticket : ${faults[fault].ticket}`;
    $("labClock").textContent = "00:00";
    timer = setInterval(() => {
      const s = elapsed();
      $("labClock").textContent = `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
    }, 1000);
    $("labLog").textContent = "Nouveau ticket. Commencez par tester.";
    refresh();
  });

  lab.querySelectorAll("[data-fix]").forEach((button) => button.addEventListener("click", () => {
    if (!fault) return;
    if (button.dataset.fix !== fault) {
      errors++;
      return log(`> ${button.textContent}\nAucun effet sur le problème. (-15 points)`);
    }
    const score = Math.max(10, 100 - errors * 15 - hints * 10 - Math.max(0, tests - 4) * 3 - Math.floor(elapsed() / 15));
    clearInterval(timer);
    fault = null; solved++;
    clearMarks();
    $("labSolved").textContent = solved;
    if (score > best) {
      best = score;
      try { localStorage.setItem("netlab-best", best); } catch { /* stockage indisponible */ }
    }
    $("labBest").textContent = best;
    $("labTicket").textContent = `Incident résolu en ${elapsed()} s avec ${tests} test(s). Score : ${score}/100.`;
    log(`> ${button.textContent}\nService rétabli. Refaites un test pour le confirmer.`);
    refresh();
  }));

  $("labHint").addEventListener("click", () => {
    if (!fault) return;
    hints = 1;
    log(`Indice : ${faults[fault].hint}`);
  });
})();
