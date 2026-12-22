// Bureau simulé : un seul état, affiché en HTML (mode Bureau) et dessiné sur l'écran 3D.
const $ = (id) => document.getElementById(id);
const TITLES = { terminal: "Terminal", network: "Network Lab", glpi: "Missions GLPI", portfolio: "Portfolio", settings: "Paramètres" };
const ICONS = { terminal: ">_", network: "⇄", glpi: "≡", portfolio: "IB", settings: "⚙" };

export function initDesktop({ onChange, onSetting }) {
  const root = $("macDesktop"), area = $("desktopArea");
  const windows = [...root.querySelectorAll(".os-window")];
  const win = (name) => root.querySelector(`[data-window="${name}"]`);
  let z = 1, order = [];

  function sync() {
    root.querySelectorAll(".os-dock button").forEach((b) => b.classList.toggle("is-running", order.includes(b.dataset.app)));
    onChange();
  }
  function focus(name) {
    order = order.filter((n) => n !== name).concat(name);
    win(name).style.zIndex = String(++z);
  }
  function open(name) {
    const el = win(name);
    el.classList.remove("is-min");
    if (!el.classList.contains("is-open")) {
      el.classList.add("is-open");
      const n = windows.filter((w) => w.classList.contains("is-open")).length - 1;
      el.style.left = `${112 + n * 18}px`;
      el.style.top = `${10 + n * 6}px`;
    }
    focus(name);
    clamp(el);
    sync();
    if (name === "terminal") $("simTerminalInput").focus({ preventScroll: true });
  }
  function close(el) {
    el.classList.remove("is-open", "is-min", "is-max");
    order = order.filter((n) => n !== el.dataset.window);
    sync();
  }
  function clamp(el) {
    if (!area.clientWidth || el.classList.contains("is-max")) return;
    el.style.left = `${Math.max(0, Math.min(el.offsetLeft, area.clientWidth - el.offsetWidth))}px`;
    el.style.top = `${Math.max(0, Math.min(el.offsetTop, area.clientHeight - el.offsetHeight))}px`;
  }
  const layout = () => { windows.filter((w) => w.classList.contains("is-open")).forEach(clamp); };
  window.addEventListener("resize", layout);

  root.querySelectorAll("[data-app]").forEach((b) => b.addEventListener("click", () => open(b.dataset.app)));
  windows.forEach((el) => {
    el.addEventListener("pointerdown", () => { focus(el.dataset.window); onChange(); });
    el.querySelectorAll("[data-act]").forEach((b) => b.addEventListener("click", () => {
      if (b.dataset.act === "close") return close(el);
      el.classList.toggle(b.dataset.act === "min" ? "is-min" : "is-max");
      onChange();
    }));
    const bar = el.querySelector(".os-titlebar");
    let start = null;
    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest("button") || el.classList.contains("is-max")) return;
      start = { x: e.clientX - el.offsetLeft, y: e.clientY - el.offsetTop };
      bar.setPointerCapture(e.pointerId);
    });
    bar.addEventListener("pointermove", (e) => {
      if (!start) return;
      el.style.left = `${e.clientX - start.x}px`;
      el.style.top = `${e.clientY - start.y}px`;
      clamp(el);
    });
    ["pointerup", "pointercancel"].forEach((t) => bar.addEventListener(t, () => { start = null; onChange(); }));
  });

  const clock = () => new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
  const tick = () => { $("macMenuClock").textContent = clock(); onChange(); };
  setInterval(tick, 20000);

  /* ----- Terminal ----- */
  const output = $("simTerminalOutput"), input = $("simTerminalInput");
  const history = [];
  let index = 0;
  const files = {
    "glpi.txt": "GLPI : analyse de l'existant et missions professionnelles.",
    "migration.txt": "Étude de migration de GLPI 10 vers GLPI 11.",
    "reseau.txt": "VLAN10 192.168.10.0/24, VLAN20 192.168.20.0/24, VLAN30 192.168.30.0/24",
    "competences.txt": "Systèmes, réseaux, virtualisation, support, supervision."
  };
  const commands = {
    help: () => "help  whoami  skills  projects  glpi  network  ping  ipconfig  ls  cat  clear  date  about",
    whoami: () => "Ilyas Bjay, étudiant BTS SIO SISR.",
    skills: () => "Windows / Linux, Active Directory, TCP/IP, VLAN, GLPI, DHCP/DNS, supervision",
    projects: () => "01 Migration GLPI 10 vers 11\n02 Formulaire nouveaux collaborateurs\n03 Analyse de l'existant",
    glpi: () => "Analyse de l'existant, migration 10 vers 11 et formulaire collaborateurs.",
    network: () => "Réseau simulé : VLAN10 Administration, VLAN20 Utilisateurs, VLAN30 Serveurs",
    ping: (a) => `Simulation vers ${a || "glpi.lab.local"} :\n64 octets, temps=2 ms\n64 octets, temps=3 ms`,
    ipconfig: () => "Adresse : 192.168.10.21 /24\nPasserelle : 192.168.10.254\nDNS : 192.168.30.10",
    ls: () => Object.keys(files).join("  "),
    cat: (a) => files[a] || "cat : fichier introuvable",
    clear: () => "",
    date: () => new Date().toLocaleString("fr-FR"),
    about: () => "Parcours BTS SIO option SISR, stage et projets GLPI dans ce portfolio."
  };
  input.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      const line = input.value.trim();
      input.value = "";
      if (!line) return;
      history.push(line); index = history.length;
      const [name, arg] = line.toLowerCase().split(/\s+/);
      if (name === "clear") output.textContent = "";
      else output.textContent += `\nilyas@portfolio:~$ ${line}\n${Object.hasOwn(commands, name) ? commands[name](arg) : `Commande introuvable : ${name}. Tapez help.`}`;
      output.parentElement.scrollTop = output.parentElement.scrollHeight;
      onChange();
    } else if (e.key === "ArrowUp" || e.key === "ArrowDown") {
      e.preventDefault();
      index = Math.max(0, Math.min(history.length, index + (e.key === "ArrowUp" ? -1 : 1)));
      input.value = history[index] || "";
    } else if (e.key === "Tab" && input.value) {
      const match = Object.keys(commands).find((c) => c.startsWith(input.value.toLowerCase()));
      if (match) { e.preventDefault(); input.value = match; }
    }
  });

  /* ----- Network Lab ----- */
  const devices = {
    router: ["Router-1", "Routeur", "192.168.10.254", "Routage inter-VLAN", "Routage, passerelle"],
    switch: ["SW-Admin", "Switch administrable", "192.168.10.2", "Trunk 10/20/30", "Commutation"],
    pc1: ["PC-Admin", "Poste client", "192.168.10.21", "10 Administration", "Administration"],
    pc2: ["PC-Users", "Poste client", "192.168.20.21", "20 Utilisateurs", "Client DHCP"],
    server: ["DHCP/DNS", "Serveur", "192.168.30.10", "30 Serveurs", "DHCP, DNS interne"],
    supervision: ["Supervision", "Serveur", "192.168.30.20", "30 Serveurs", "SNMP"]
  };
  let down = false;
  const node = (k) => root.querySelector(`[data-device="${k}"]`);
  const say = (html) => { $("networkResult").innerHTML = html; $("networkResult").scrollIntoView({ block: "nearest" }); onChange(); };
  root.querySelectorAll(".net-node").forEach((n) => n.addEventListener("click", () => {
    const [name, type, ip, vlan, services] = devices[n.dataset.device];
    $("netDeviceName").textContent = `${name} (${type})`;
    $("netDeviceInfo").innerHTML = `IP : ${ip}<br>VLAN : ${vlan}<br>État : ${down && n.dataset.device === "switch" ? "Indisponible" : "En ligne"}<br>Services : ${services}`;
  }));
  $("pingButton").addEventListener("click", () => {
    const from = $("pingSource").value, to = $("pingDestination").value;
    if (from === to) return say("Choisissez une destination différente de la source.");
    if (down) return say(`<b>Échec (simulé)</b><br>${devices[from][0]} ne joint pas ${devices[to][0]} : SW-Admin est indisponible.`);
    [from, to].forEach((k) => { node(k).classList.add("is-ping"); setTimeout(() => node(k).classList.remove("is-ping"), 1900); });
    say(`<b>Succès (simulé)</b><br>Réponse de ${devices[to][2]} en ${2 + Math.floor(Math.random() * 6)} ms.`);
  });
  const setDown = (v) => { down = v; node("switch").classList.toggle("is-down", v); };
  $("breakNetworkButton").addEventListener("click", () => { setDown(true); say("<b>Panne simulée</b><br>SW-Admin est indisponible."); });
  $("repairNetworkButton").addEventListener("click", () => { setDown(false); say("<b>Réseau rétabli</b>"); });
  $("dhcpButton").addEventListener("click", () => say(down ? "<b>Échec (simulé)</b><br>Aucune offre DHCP : switch indisponible."
    : "<b>DHCP (simulé)</b><br>Discover, Offer, Request, Ack<br>PC-Users : 192.168.20.21/24"));
  $("dnsButton").addEventListener("click", () => {
    const name = $("dnsInput").value.trim().toLowerCase();
    const zone = { "glpi.lab.local": "192.168.30.10", "supervision.lab.local": "192.168.30.20" };
    $("networkResult").textContent = down ? "Échec (simulé) : serveur DNS injoignable." : `${name || "(nom vide)"} : ${Object.hasOwn(zone, name) ? zone[name] : "nom introuvable"}`;
    $("networkResult").scrollIntoView({ block: "nearest" });
    onChange();
  });

  /* ----- Paramètres ----- */
  let brightness = 1;
  const setBrightness = (v) => { brightness = v / 100; root.style.filter = v < 100 ? `brightness(${brightness})` : ""; onChange(); };
  $("brightnessSetting").addEventListener("input", (e) => setBrightness(Number(e.target.value)));
  $("keyboardLightSetting").addEventListener("change", (e) => onSetting("backlight", e.target.checked));
  $("desktopAutoSetting").addEventListener("change", (e) => onSetting("auto", e.target.checked));
  $("darkSetting").addEventListener("change", (e) => { root.classList.toggle("is-dark", e.target.checked); onChange(); });
  $("wallpaperSetting").addEventListener("change", (e) => { root.dataset.wallpaper = e.target.value; onChange(); });
  $("speedSetting").addEventListener("input", (e) => onSetting("speed", [0.5, 1, 2][e.target.value - 1]));
  $("resetSettingsButton").addEventListener("click", () => {
    $("brightnessSetting").value = 100; setBrightness(100);
    $("keyboardLightSetting").checked = true; onSetting("backlight", true);
    $("desktopAutoSetting").checked = false; onSetting("auto", false);
    $("darkSetting").checked = false; root.classList.remove("is-dark");
    $("wallpaperSetting").value = root.dataset.wallpaper = "aurora";
    $("speedSetting").value = 2; onSetting("speed", 1);
    onChange();
  });
  tick();

  return {
    layout,
    closeAll: () => windows.forEach(close),
    setAuto: (v) => { $("desktopAutoSetting").checked = v; },
    snapshot: () => ({
      time: clock(), brightness, dark: root.classList.contains("is-dark"), wallpaper: root.dataset.wallpaper, running: order, down,
      windows: order.filter((n) => !win(n).classList.contains("is-min")).map((name) => {
        const el = win(name);
        let text = el.querySelector(".os-body").innerText;
        if (name === "terminal") text = `${output.textContent}\nilyas@portfolio:~$ _`;
        if (name === "network") text = `${$("netDeviceName").textContent}\n${$("netDeviceInfo").innerText}\n${$("networkResult").innerText}`;
        if (name === "settings") text = `Luminosité : ${Math.round(brightness * 100)} %\nFond d'écran : ${$("wallpaperSetting").selectedOptions[0].text}`;
        if (name === "glpi") text = [...el.querySelectorAll("a b")].map((b) => b.textContent).join("\n\n");
        if (name === "portfolio") text = "Ilyas Bjay\nÉtudiant BTS SIO SISR\n\nProfil · Compétences · Parcours\nProjets · Contact";
        return { name, title: TITLES[name], text, max: el.classList.contains("is-max") };
      })
    })
  };
}

export function drawScreen(canvas, s) {
  const c = canvas.getContext("2d"), W = canvas.width, H = canvas.height;
  const walls = { aurora: ["#31406b", "#7c5a8f", "#d98b7a"], sunset: ["#3b2a55", "#b4536e", "#eea467"], slate: ["#59697a", "#3d4753", "#252c36"] };
  const g = c.createLinearGradient(0, 0, W, H);
  walls[s.wallpaper].forEach((col, i) => g.addColorStop(i / 2, col));
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const panel = s.dark ? "#23252c" : "#f8f5ef", ink = s.dark ? "#f1ede6" : "#221c1b";
  const box = (x, y, w, h, r, fill) => { c.fillStyle = fill; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
  const text = (t, x, y, size, color, weight = 500, align = "left", mono = false) => {
    c.fillStyle = color; c.textAlign = align; c.textBaseline = "middle";
    c.font = `${weight} ${size}px ${mono ? "monospace" : '"DM Sans", sans-serif'}`;
    c.fillText(t, x, y);
  };
  box(0, 0, W, 50, 0, panel);
  text("portfolio OS", 24, 26, 24, ink, 700);
  text(s.time, W - 24, 26, 24, ink, 500, "right");
  Object.keys(TITLES).forEach((key, i) => {
    const y = 90 + i * 140;
    box(52, y, 76, 76, 20, "#262a33");
    text(ICONS[key], 90, y + 40, 32, "#fff", 700, "center");
    text(TITLES[key], 90, y + 100, 22, "#fff", 700, "center");
  });
  const keys = Object.keys(TITLES), dockW = keys.length * 82 + 16, dockX = (W - dockW) / 2;
  box(dockX, H - 108, dockW, 92, 26, panel);
  keys.forEach((key, i) => {
    const x = dockX + 16 + i * 82;
    box(x, H - 100, 66, 66, 16, "#262a33");
    text(ICONS[key], x + 33, H - 66, 26, "#fff", 700, "center");
    if (s.running.includes(key)) box(x + 28, H - 28, 10, 8, 4, "#ff4b2b");
  });
  s.windows.forEach((w, i) => {
    const x = w.max ? 0 : 200 + i * 34, y = w.max ? 50 : 80 + i * 26;
    const ww = w.max ? W : 1000, wh = w.max ? H - 170 : 650;
    const term = w.name === "terminal";
    box(x - 2, y - 2, ww + 4, wh + 4, 18, "rgba(0,0,0,.3)");
    box(x, y, ww, wh, 16, term ? "#15171b" : panel);
    box(x, y, ww, 60, 16, s.dark ? "#30333c" : "#ece7de");
    text(w.title, x + 24, y + 31, 26, ink, 700);
    text("−   □   ×", x + ww - 24, y + 30, 30, ink, 500, "right");
    c.save(); c.beginPath(); c.rect(x, y + 60, ww, wh - 66); c.clip();
    const max = term ? 62 : 68;
    let lines = w.text.split("\n").flatMap((l) => l.match(new RegExp(`.{1,${max}}`, "g")) || [""]);
    if (term) lines = lines.slice(-13);
    lines.forEach((l, n) => text(l, x + 28, y + 98 + n * 42, term ? 25 : 28, term ? "#e9eee9" : ink, 500, "left", term));
    c.restore();
  });
  if (s.brightness < 1) { c.fillStyle = `rgba(0,0,0,${1 - s.brightness})`; c.fillRect(0, 0, W, H); }
}
