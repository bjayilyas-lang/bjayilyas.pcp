import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";

const stage = document.getElementById("laptopStage");
const canvas = document.getElementById("laptopCanvas");
const loading = document.getElementById("laptopLoading");

if (stage && canvas) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  camera.position.set(0, 3.2, 8.8);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.8));
  renderer.setSize(stage.clientWidth, stage.clientHeight, false);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const laptop = new THREE.Group();
  laptop.rotation.set(-0.08, 0.38, 0);
  scene.add(laptop);

  const brushedCanvas = document.createElement("canvas");
  brushedCanvas.width = 256;
  brushedCanvas.height = 256;
  const brushedContext = brushedCanvas.getContext("2d");
  const brushedGradient = brushedContext.createLinearGradient(0, 0, 256, 256);
  brushedGradient.addColorStop(0, "#e1e3e5");
  brushedGradient.addColorStop(0.48, "#adb2b7");
  brushedGradient.addColorStop(1, "#d7dadd");
  brushedContext.fillStyle = brushedGradient;
  brushedContext.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * 256;
    brushedContext.fillStyle = `rgba(255,255,255,${Math.random() * 0.035})`;
    brushedContext.fillRect(0, y, 256, 0.55);
  }
  const brushedTexture = new THREE.CanvasTexture(brushedCanvas);
  brushedTexture.wrapS = brushedTexture.wrapT = THREE.RepeatWrapping;
  brushedTexture.repeat.set(4, 3);
  brushedTexture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  const materials = {
    body: new THREE.MeshPhysicalMaterial({
      color: 0xbec3c7, metalness: 0.92, roughness: 0.23,
      clearcoat: 0.18, clearcoatRoughness: 0.38, map: brushedTexture
    }),
    edge: new THREE.MeshStandardMaterial({
      color: 0x8d949a, metalness: 0.96, roughness: 0.18, map: brushedTexture
    }),
    key: new THREE.MeshPhysicalMaterial({
      color: 0x202327, metalness: 0.12, roughness: 0.38, clearcoat: 0.18
    }),
    keyText: new THREE.MeshStandardMaterial({ color: 0xe9ece8, roughness: 0.3 }),
    trackpad: new THREE.MeshPhysicalMaterial({
      color: 0xaeb4b8, metalness: 0.56, roughness: 0.18, clearcoat: 0.7
    }),
    glass: new THREE.MeshPhysicalMaterial({
      color: 0x070b10, metalness: 0.2, roughness: 0.1,
      clearcoat: 1, clearcoatRoughness: 0.08, emissive: 0x06101a,
      emissiveIntensity: 0
    }),
    speaker: new THREE.MeshStandardMaterial({ color: 0x777d82, metalness: 0.7, roughness: 0.38 }),
    rubber: new THREE.MeshStandardMaterial({ color: 0x222327, roughness: 0.7 }),
    port: new THREE.MeshStandardMaterial({ color: 0x17191b, metalness: 0.88, roughness: 0.2 })
  };

  const base = new THREE.Group();
  laptop.add(base);

  const lower = new THREE.Mesh(new RoundedBoxGeometry(5.82, 0.28, 3.82, 5, 0.12), materials.body);
  lower.position.y = 0;
  lower.castShadow = lower.receiveShadow = true;
  base.add(lower);

  const lip = new THREE.Mesh(new RoundedBoxGeometry(5.74, 0.06, 3.74, 4, 0.08), materials.edge);
  lip.position.y = -0.16;
  lip.castShadow = true;
  base.add(lip);

  const keyboardPlate = new THREE.Mesh(new RoundedBoxGeometry(5.18, 0.09, 2.72, 3, 0.05), materials.edge);
  keyboardPlate.position.set(0, 0.18, -0.24);
  keyboardPlate.castShadow = true;
  base.add(keyboardPlate);

  const keyRows = [
    ["esc", "F1", "F2", "F3", "F4", "F5", "F6", "F7", "F8", "F9", "F10", "F11", "F12", "⏏"],
    ["&", "é", "\"", "'", "(", "-", "è", "_", "ç", "à", ")", "=", "⌫"],
    ["tab", "A", "Z", "E", "R", "T", "Y", "U", "I", "O", "P", "^", "$"],
    ["caps", "Q", "S", "D", "F", "G", "H", "J", "K", "L", "M", "ù", "enter"],
    ["shift", "W", "X", "C", "V", "B", "N", ",", ";", ":", "!", "shift"],
    ["fn", "ctrl", "alt", "cmd", "     ", "alt", "←", "↑", "↓", "→"]
  ];
  const keyboard = new THREE.Group();
  keyboard.position.set(-2.35, 0.265, -1.30);
  base.add(keyboard);

  function makeTextSprite(text) {
    const textCanvas = document.createElement("canvas");
    textCanvas.width = 128;
    textCanvas.height = 64;
    const context = textCanvas.getContext("2d");
    context.clearRect(0, 0, 128, 64);
    context.fillStyle = "#dfe4e7";
    context.font = "28px Arial";
    context.textAlign = "center";
    context.textBaseline = "middle";
    context.fillText(text, 64, 34);
    const texture = new THREE.CanvasTexture(textCanvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return new THREE.Mesh(
      new THREE.PlaneGeometry(text === "     " ? 0.72 : 0.20, 0.10),
      new THREE.MeshBasicMaterial({ map: texture, transparent: true, depthWrite: false })
    );
  }

  keyRows.forEach((row, rowIndex) => {
    row.forEach((label, columnIndex) => {
      let width = 0.30;
      if (rowIndex === 0) width = 0.285;
      if (label === "tab" || label === "caps") width = 0.44;
      if (label === "shift") width = columnIndex === 0 ? 0.50 : 0.38;
      if (label === "enter") width = 0.46;
      if (label === "     ") width = 1.12;
      if (label === "cmd") width = 0.36;
      const key = new THREE.Mesh(new RoundedBoxGeometry(width, 0.055, 0.26, 3, 0.035), materials.key);
      const rowWidth = row.reduce((sum, item) => {
        if (item === "tab" || item === "caps") return sum + 0.44;
        if (item === "shift") return sum + (row.indexOf(item) === 0 ? 0.50 : 0.38);
        if (item === "enter") return sum + 0.46;
        if (item === "     ") return sum + 1.12;
        if (item === "cmd") return sum + 0.36;
        return sum + (rowIndex === 0 ? 0.285 : 0.30);
      }, 0);
      const start = 0.58 - rowWidth * 0.5;
      let offset = start;
      for (let i = 0; i < columnIndex; i++) {
        const item = row[i];
        if (item === "tab" || item === "caps") offset += 0.44 + 0.035;
        else if (item === "shift") offset += (i === 0 ? 0.50 : 0.38) + 0.035;
        else if (item === "enter") offset += 0.46 + 0.035;
        else if (item === "     ") offset += 1.12 + 0.035;
        else if (item === "cmd") offset += 0.36 + 0.035;
        else offset += (rowIndex === 0 ? 0.285 : 0.30) + 0.035;
      }
      key.position.set(offset + width * 0.5, 0, rowIndex * 0.31);
      key.castShadow = true;
      keyboard.add(key);

      if (label !== "     " && label !== "tab" && label !== "caps" && label !== "shift" && label !== "enter" && label !== "cmd" && label !== "alt" && label !== "ctrl" && label !== "fn") {
        const engraving = makeTextSprite(label);
        engraving.position.set(key.position.x, 0.031, key.position.z + 0.01);
        engraving.rotation.x = -Math.PI / 2;
        keyboard.add(engraving);
      }
    });
  });

  const trackpad = new THREE.Mesh(new RoundedBoxGeometry(1.72, 0.055, 0.98, 5, 0.08), materials.trackpad);
  trackpad.position.set(0, 0.255, 0.91);
  trackpad.castShadow = true;
  base.add(trackpad);

  [-2.35, -0.88, 0.88, 2.35].forEach((x) => {
    const grille = new THREE.Mesh(new RoundedBoxGeometry(0.78, 0.025, 0.18, 3, 0.03), materials.speaker);
    grille.position.set(x, 0.205, 1.64);
    grille.castShadow = true;
    base.add(grille);
  });

  [-2.35, 2.35].forEach((x) => {
    const foot = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.06, 0.28, 3, 0.025), materials.rubber);
    foot.position.set(x, -0.21, 1.42);
    base.add(foot);
  });

  const ports = [
    [-2.15, "usb"], [-1.66, "usb"], [1.58, "usb"], [2.08, "usb"],
    [0.92, "hdmi"], [-0.92, "audio"]
  ];
  ports.forEach(([x, type]) => {
    const port = new THREE.Mesh(
      type === "hdmi" ? new RoundedBoxGeometry(0.48, 0.11, 0.035, 3, 0.02) : new RoundedBoxGeometry(type === "audio" ? 0.16 : 0.26, 0.11, 0.035, 3, 0.02),
      materials.port
    );
    port.position.set(x, -0.02, -1.915);
    base.add(port);
  });

  const hinge = new THREE.Group();
  hinge.position.set(0, 0.16, -1.66);
  base.add(hinge);
  [-2.25, -1.05, 1.05, 2.25].forEach((x) => {
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.10, 0.42, 24), materials.edge);
    barrel.rotation.z = Math.PI / 2;
    barrel.position.set(x, 0.04, 0);
    hinge.add(barrel);
  });

  const lid = new THREE.Group();
  hinge.add(lid);

  const frame = new THREE.Mesh(new RoundedBoxGeometry(5.72, 3.72, 0.17, 5, 0.16), materials.body);
  frame.position.set(0, 1.82, 0);
  frame.castShadow = true;
  lid.add(frame);

  const bezel = new THREE.Mesh(new RoundedBoxGeometry(5.36, 3.38, 0.022, 4, 0.08), new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.12 }));
  bezel.position.set(0, 1.82, 0.096);
  lid.add(bezel);

  const screen = new THREE.Mesh(new THREE.PlaneGeometry(5.02, 3.03), materials.glass);
  screen.position.set(0, 1.79, 0.112);
  lid.add(screen);

  const notch = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.16, 0.025, 3, 0.05), new THREE.MeshStandardMaterial({ color: 0x050608, roughness: 0.12 }));
  notch.position.set(0, 3.42, 0.12);
  lid.add(notch);
  const webcam = new THREE.Mesh(new THREE.CircleGeometry(0.035, 16), new THREE.MeshBasicMaterial({ color: 0x2d4859 }));
  webcam.position.set(0, 3.42, 0.14);
  lid.add(webcam);

  scene.add(new THREE.HemisphereLight(0xf8f5ed, 0x343741, 2.2));
  const keyLight = new THREE.DirectionalLight(0xffffff, 3.2);
  keyLight.position.set(5, 7, 6);
  keyLight.castShadow = true;
  keyLight.shadow.mapSize.set(1024, 1024);
  keyLight.shadow.camera.left = -5;
  keyLight.shadow.camera.right = 5;
  keyLight.shadow.camera.top = 5;
  keyLight.shadow.camera.bottom = -5;
  scene.add(keyLight);
  const rimLight = new THREE.PointLight(0xff9a78, 1.2, 15);
  rimLight.position.set(-4, 3, -3);
  scene.add(rimLight);
  const fillLight = new THREE.PointLight(0x9fb8ff, 0.9, 12);
  fillLight.position.set(4, 1.5, 4);
  scene.add(fillLight);

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(13, 9), new THREE.ShadowMaterial({ color: 0x3d2b24, opacity: 0.18 }));
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.40;
  ground.receiveShadow = true;
  scene.add(ground);

  let targetRotY = 0.38;
  let targetRotX = -0.08;
  let targetZoom = 8.8;
  let targetLid = -Math.PI / 2;
  let autoRotate = false;
  let opened = false;
  let powered = false;
  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  let desktopMode = false;
  let componentsMode = false;
  let animationSpeed = 0.08;

  function setPower(next) {
    powered = next;
    materials.glass.emissiveIntensity = powered ? 0.48 : 0;
    screen.visible = true;
    document.getElementById("powerButton").innerHTML = powered
      ? '<i class="fa-solid fa-power-off"></i> Éteindre'
      : '<i class="fa-solid fa-power-off"></i> Allumer';
  }

  function setOpen(next) {
    opened = next;
    targetLid = opened ? -0.10 : -Math.PI / 2;
    document.getElementById("openButton").innerHTML = opened
      ? '<i class="fa-solid fa-laptop"></i> Fermer'
      : '<i class="fa-solid fa-laptop"></i> Ouvrir';
  }

  function resetView() {
    targetRotY = 0.38;
    targetRotX = -0.08;
    targetZoom = 8.8;
    autoRotate = false;
    setOpen(false);
    setPower(false);
    setDesktop(false);
    setComponents(false);
    updateAutoButton();
  }

  function updateAutoButton() {
    const button = document.getElementById("rotateButton");
    if (!button) return;
    button.classList.toggle("is-active", autoRotate);
  }

  function setDesktop(next) {
    desktopMode = next;
    stage.classList.toggle("is-desktop", next);
    document.getElementById("laptopStatus").textContent = next ? "MODE BUREAU" : "MODE 3D";
    document.getElementById("desktopButton").innerHTML = next
      ? '<i class="fa-solid fa-cube"></i> Vue 3D'
      : '<i class="fa-solid fa-window-maximize"></i> Bureau';
  }

  function setComponents(next) {
    componentsMode = next;
    const annotations = document.getElementById("componentAnnotations");
    annotations.classList.toggle("is-visible", next);
    annotations.setAttribute("aria-hidden", String(!next));
    document.getElementById("componentsButton").classList.toggle("is-active", next);
  }

  document.getElementById("rotateLeftButton")?.addEventListener("click", () => { targetRotY -= Math.PI / 4; });
  document.getElementById("rotateRightButton")?.addEventListener("click", () => { targetRotY += Math.PI / 4; });
  document.getElementById("rotateButton")?.addEventListener("click", () => { autoRotate = !autoRotate; updateAutoButton(); });
  document.getElementById("openButton")?.addEventListener("click", () => setOpen(!opened));
  document.getElementById("powerButton")?.addEventListener("click", () => {
    if (!powered) setOpen(true);
    setPower(!powered);
  });
  document.getElementById("resetButton")?.addEventListener("click", resetView);
  document.getElementById("desktopButton")?.addEventListener("click", () => setDesktop(!desktopMode));
  document.getElementById("componentsButton")?.addEventListener("click", () => setComponents(!componentsMode));
  document.getElementById("fullscreenButton")?.addEventListener("click", () => {
    const card = document.querySelector(".laptop-3d-card");
    if (!document.fullscreenElement) card?.requestFullscreen?.();
    else document.exitFullscreen?.();
  });
  document.addEventListener("fullscreenchange", () => document.querySelector(".laptop-3d-card")?.classList.toggle("is-fullscreen", Boolean(document.fullscreenElement)));

  stage.addEventListener("pointerdown", (event) => {
    if (desktopMode) return;
    dragging = true;
    lastX = event.clientX;
    lastY = event.clientY;
    stage.classList.add("is-dragging");
    stage.setPointerCapture?.(event.pointerId);
  });
  stage.addEventListener("pointermove", (event) => {
    if (!dragging || desktopMode) return;
    targetRotY += (event.clientX - lastX) * 0.012;
    targetRotX = THREE.MathUtils.clamp(targetRotX + (event.clientY - lastY) * 0.008, -0.55, 0.45);
    lastX = event.clientX;
    lastY = event.clientY;
  });
  const stopDrag = () => { dragging = false; stage.classList.remove("is-dragging"); };
  stage.addEventListener("pointerup", stopDrag);
  stage.addEventListener("pointercancel", stopDrag);
  stage.addEventListener("pointerleave", stopDrag);
  stage.addEventListener("wheel", (event) => {
    if (desktopMode) return;
    event.preventDefault();
    targetZoom = THREE.MathUtils.clamp(targetZoom + event.deltaY * 0.006, 5.8, 11);
  }, { passive: false });

  function resize() {
    const width = stage.clientWidth;
    const height = stage.clientHeight;
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
  }
  window.addEventListener("resize", resize);

  let visible = true;
  const observer = new IntersectionObserver((entries) => { visible = entries[0].isIntersecting; });
  observer.observe(stage);

  const clock = new THREE.Clock();
  function animate() {
    requestAnimationFrame(animate);
    if (!visible) return;
    const elapsed = clock.getElapsedTime();
    if (autoRotate && !dragging) targetRotY += 0.004 * animationSpeed;
    laptop.rotation.y += (targetRotY - laptop.rotation.y) * animationSpeed;
    laptop.rotation.x += (targetRotX - laptop.rotation.x) * animationSpeed;
    lid.rotation.x += (targetLid - lid.rotation.x) * animationSpeed;
    camera.position.z += (targetZoom - camera.position.z) * animationSpeed;
    camera.lookAt(0, 0.9, 0);
    rimLight.intensity = 1.15 + Math.sin(elapsed * 0.7) * 0.08;
    renderer.render(scene, camera);
  }

  resize();
  loading?.classList.add("is-hidden");
  setOpen(false);
  setPower(false);
  animate();
}

// Bureau HTML : applications, fenêtres déplaçables et bureaux agrandissables
const desktop = document.getElementById("macDesktop");
const menuClock = document.getElementById("macMenuClock");
function updateClock() {
  if (menuClock) menuClock.textContent = new Intl.DateTimeFormat("fr-FR", { hour: "2-digit", minute: "2-digit" }).format(new Date());
}
updateClock();
setInterval(updateClock, 30000);

function openApp(name) {
  const windowElement = document.querySelector(`[data-window="${name}"]`);
  if (!windowElement) return;
  windowElement.classList.remove("is-minimized");
  windowElement.classList.add("is-open");
  windowElement.style.zIndex = String(20 + Date.now() % 100);
}
document.querySelectorAll("[data-app]").forEach((button) => {
  button.addEventListener("click", () => openApp(button.dataset.app));
});

document.querySelectorAll(".desktop-window").forEach((windowElement) => {
  const titlebar = windowElement.querySelector(".window-titlebar");
  let draggingWindow = false;
  let offsetX = 0;
  let offsetY = 0;
  titlebar.addEventListener("pointerdown", (event) => {
    if (event.target.closest("button")) return;
    draggingWindow = true;
    const rect = windowElement.getBoundingClientRect();
    offsetX = event.clientX - rect.left;
    offsetY = event.clientY - rect.top;
    titlebar.setPointerCapture?.(event.pointerId);
  });
  titlebar.addEventListener("pointermove", (event) => {
    if (!draggingWindow) return;
    const desktopRect = desktop.getBoundingClientRect();
    const left = THREE.MathUtils.clamp(event.clientX - desktopRect.left - offsetX, 0, desktopRect.width - 120);
    const top = THREE.MathUtils.clamp(event.clientY - desktopRect.top - offsetY, 34, desktopRect.height - 90);
    windowElement.style.left = `${left}px`;
    windowElement.style.top = `${top}px`;
  });
  const stopWindowDrag = () => { draggingWindow = false; };
  titlebar.addEventListener("pointerup", stopWindowDrag);
  titlebar.addEventListener("pointercancel", stopWindowDrag);
  windowElement.querySelector(".close")?.addEventListener("click", () => windowElement.classList.remove("is-open"));
  windowElement.querySelector(".minimize")?.addEventListener("click", () => windowElement.classList.add("is-minimized"));
  windowElement.querySelector(".maximize")?.addEventListener("click", () => windowElement.classList.toggle("is-maximized"));
});

// Terminal simulation
const terminalOutput = document.getElementById("simTerminalOutput");
const terminalInput = document.getElementById("simTerminalInput");
const terminalHistory = [];
let terminalHistoryIndex = 0;

function terminalText(text, tone = "") {
  const line = document.createElement("div");
  if (tone) line.style.color = tone;
  line.textContent = text;
  terminalOutput.appendChild(line);
  terminalOutput.parentElement.scrollTop = terminalOutput.parentElement.scrollHeight;
}

function executeTerminal(commandLine) {
  const command = commandLine.trim();
  if (!command) return;
  terminalHistory.push(command);
  terminalHistoryIndex = terminalHistory.length;
  terminalText(`ilyas@portfolio:~$ ${command}`, "#ff725c");
  const [commandName, ...args] = command.toLowerCase().split(/\s+/);
  if (commandName === "clear") {
    terminalOutput.innerHTML = "";
  } else if (commandName === "help") {
    terminalText("help  whoami  skills  projects  glpi  network  ping  ipconfig  ls  cat  clear  date  about");
  } else if (commandName === "whoami") {
    terminalText("Ilyas Bjay — étudiant BTS SIO SISR.");
  } else if (commandName === "skills") {
    terminalText("Windows / Linux · Active Directory · TCP/IP · VLAN · GLPI · DHCP/DNS · Supervision");
  } else if (commandName === "projects") {
    terminalText("01 Migration GLPI 10 vers 11\n02 Formulaire nouveaux collaborateurs\n03 Analyse de l'existant");
  } else if (commandName === "glpi") {
    terminalText("Mission d'étude GLPI : analyse de l'existant, migration 10 vers 11 et formulaire collaborateurs.");
  } else if (commandName === "network") {
    terminalText("Réseau simulé : VLAN10 Administration — VLAN20 Utilisateurs — VLAN30 Serveurs");
  } else if (commandName === "ping") {
    const target = args[0] || "glpi.lab.local";
    terminalText(`Simulation vers ${target}:`);
    terminalText("64 bytes: time=2 ms  time=3 ms  time=2 ms");
  } else if (commandName === "ipconfig") {
    terminalText("Adresse: 192.168.10.21  /24\nPasserelle: 192.168.10.254\nDNS: 192.168.30.10");
  } else if (commandName === "ls") {
    terminalText("glpi.txt  migration.txt  reseau.txt  competences.txt");
  } else if (commandName === "cat") {
    const files = {
      "glpi.txt": "GLPI : analyse de l'existant et missions professionnelles.",
      "migration.txt": "Étude de migration de GLPI 10 vers GLPI 11.",
      "reseau.txt": "VLAN10 192.168.10.0/24 — VLAN20 192.168.20.0/24 — VLAN30 192.168.30.0/24",
      "competences.txt": "Systèmes, réseaux, virtualisation, support, supervision."
    };
    terminalText(files[args[0]] || "cat: fichier introuvable");
  } else if (commandName === "date") {
    terminalText(new Date().toLocaleString("fr-FR"));
  } else if (commandName === "about") {
    terminalText("Parcours BTS SIO option SISR, stage et projets GLPI disponibles dans le portfolio.");
  } else {
    terminalText(`Commande introuvable: ${commandName}. Tapez help.`, "#ffb066");
  }
}
terminalInput?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") {
    executeTerminal(terminalInput.value);
    terminalInput.value = "";
  } else if (event.key === "ArrowUp") {
    event.preventDefault();
    terminalHistoryIndex = Math.max(0, terminalHistoryIndex - 1);
    terminalInput.value = terminalHistory[terminalHistoryIndex] || "";
  } else if (event.key === "ArrowDown") {
    event.preventDefault();
    terminalHistoryIndex = Math.min(terminalHistory.length, terminalHistoryIndex + 1);
    terminalInput.value = terminalHistory[terminalHistoryIndex] || "";
  } else if (event.key === "Tab") {
    event.preventDefault();
    const commands = ["help", "whoami", "skills", "projects", "glpi", "network", "ping", "ipconfig", "ls", "cat", "clear", "date", "about"];
    const match = commands.find((item) => item.startsWith(terminalInput.value.toLowerCase()));
    if (match) terminalInput.value = match;
  }
});

// Network Lab
const devices = {
  router: { name: "Router-1", type: "Routeur", ip: "192.168.10.254", vlan: "10 — Administration", state: "En ligne", services: "Routage, passerelle" },
  switch: { name: "SW-Admin", type: "Switch administrable", ip: "192.168.10.2", vlan: "10 — Administration", state: "En ligne", services: "Trunk, VLAN 10/20/30" },
  pc1: { name: "PC-Admin", type: "Poste client", ip: "192.168.10.21", vlan: "10 — Administration", state: "En ligne", services: "Poste d'administration" },
  pc2: { name: "PC-Users", type: "Poste client", ip: "192.168.20.21", vlan: "20 — Utilisateurs", state: "En ligne", services: "DHCP, navigation interne" },
  server: { name: "DHCP/DNS", type: "Serveur", ip: "192.168.30.10", vlan: "30 — Serveurs", state: "En ligne", services: "DHCP, DNS interne" },
  supervision: { name: "Supervision", type: "Serveur de supervision", ip: "192.168.30.20", vlan: "30 — Serveurs", state: "En ligne", services: "SNMP, monitoring" }
};
let networkDown = null;
document.querySelectorAll(".net-node").forEach((node) => {
  node.addEventListener("click", () => {
    const device = devices[node.dataset.device];
    document.getElementById("netDeviceName").textContent = `${device.name} — ${device.type}`;
    document.getElementById("netDeviceInfo").innerHTML = `IP : ${device.ip}<br>VLAN : ${device.vlan}<br>État : ${networkDown === node.dataset.device ? "Indisponible" : device.state}<br>Services : ${device.services}`;
  });
});
document.getElementById("pingButton")?.addEventListener("click", () => {
  const source = document.getElementById("pingSource").value;
  const destination = document.getElementById("pingDestination").value;
  const sourceNode = document.querySelector(`[data-device="${source}"]`);
  const destinationNode = document.querySelector(`[data-device="${destination}"]`);
  const result = document.getElementById("networkResult");
  [sourceNode, destinationNode, document.querySelector('[data-device="router"]')].forEach((node) => node?.classList.add("is-ping"));
  setTimeout(() => [sourceNode, destinationNode, document.querySelector('[data-device="router"]')].forEach((node) => node?.classList.remove("is-ping")), 2200);
  if (networkDown === source || networkDown === destination || networkDown === "router" || networkDown === "switch") {
    result.innerHTML = `<b>Résultat simulé : échec</b><br>${devices[source].name} ne peut pas joindre ${devices[destination].name}.<br>Cause probable : ${networkDown ? devices[networkDown].name : "liaison"} indisponible.`;
  } else {
    const ms = 2 + Math.floor(Math.random() * 7);
    result.innerHTML = `<b>Résultat simulé : succès</b><br>Réponse depuis ${devices[destination].ip} — ${ms} ms.<br>Le paquet passe par le switch puis la passerelle selon les VLAN.`;
  }
});
document.getElementById("breakNetworkButton")?.addEventListener("click", () => {
  networkDown = "switch";
  const node = document.querySelector('[data-device="switch"]');
  node.classList.add("is-down");
  document.getElementById("networkResult").innerHTML = "<b>Panne simulée</b><br>SW-Admin est indisponible. Les communications inter-VLAN peuvent échouer.";
});
document.getElementById("repairNetworkButton")?.addEventListener("click", () => {
  networkDown = null;
  document.querySelectorAll(".net-node").forEach((node) => node.classList.remove("is-down"));
  document.getElementById("networkResult").innerHTML = "<b>Réseau rétabli</b><br>Tous les équipements sont de nouveau accessibles.";
});
document.getElementById("dhcpButton")?.addEventListener("click", () => {
  const result = document.getElementById("networkResult");
  result.innerHTML = "<b>Simulation DHCP</b><br>1. PC-Users : DHCP Discover<br>2. DHCP/DNS : offre 192.168.20.21/24<br>3. PC-Users : adresse acquise — passerelle 192.168.20.254";
});
document.getElementById("dnsButton")?.addEventListener("click", () => {
  const name = document.getElementById("dnsInput").value.trim();
  const address = name === "glpi.lab.local" ? "192.168.30.10" : "192.168.30.20";
  document.getElementById("networkResult").innerHTML = `<b>Résolution DNS simulée</b><br>${name || "(nom vide)"} → ${address}`;
});

// Paramètres visibles
document.getElementById("brightnessSetting")?.addEventListener("input", (event) => {
  if (desktop) desktop.style.filter = `brightness(${event.target.value / 100})`;
});
document.getElementById("keyboardLightSetting")?.addEventListener("change", (event) => {
  document.querySelectorAll(".laptop-controls").forEach((controls) => controls.classList.toggle("keyboard-light-off", !event.target.checked));
});
document.getElementById("darkSetting")?.addEventListener("change", (event) => desktop?.classList.toggle("is-dark", event.target.checked));
document.getElementById("wallpaperSetting")?.addEventListener("change", (event) => {
  desktop.className = desktop.className.replace(/\bwallpaper-\w+/g, "");
  desktop.classList.add(`wallpaper-${event.target.value}`);
});
document.getElementById("desktopAutoSetting")?.addEventListener("change", (event) => {
  const rotateButton = document.getElementById("rotateButton");
  const isActive = rotateButton?.classList.contains("is-active");
  if (event.target.checked && !isActive) rotateButton?.click();
  if (!event.target.checked && isActive) rotateButton?.click();
});
document.getElementById("speedSetting")?.addEventListener("input", (event) => {
  const values = [0.04, 0.08, 0.14];
  animationSpeed = values[Number(event.target.value) - 1];
});
document.getElementById("resetSettingsButton")?.addEventListener("click", () => {
  document.getElementById("brightnessSetting").value = 100;
  desktop.style.filter = "brightness(1)";
  desktop.className = "mac-desktop";
  document.getElementById("keyboardLightSetting").checked = true;
  document.getElementById("darkSetting").checked = false;
  document.getElementById("wallpaperSetting").value = "aurora";
  document.getElementById("speedSetting").value = 2;
  animationSpeed = 0.08;
});

// Fiches composants
const componentText = {
  processor: ["Processeur", "Composant central des calculs. Cette visualisation est pédagogique et ne prétend pas reproduire l'intérieur exact d'un modèle commercial."],
  ram: ["RAM", "Mémoire vive utilisée par les applications et le système. Capacité et architecture ici illustrées symboliquement."],
  ssd: ["SSD", "Stockage non volatile rapide, utilisé pour le système, les applications et les données."],
  cooling: ["Refroidissement", "Échange thermique assuré par le dissipateur, les ventilateurs et les caloducs d'un ordinateur portable."]
};
document.querySelectorAll("[data-component]").forEach((button) => {
  button.addEventListener("click", () => {
    const [title, text] = componentText[button.dataset.component];
    document.getElementById("componentCardTitle").textContent = title;
    document.getElementById("componentCardText").textContent = text;
    document.getElementById("componentCard").classList.add("is-visible");
  });
});
document.getElementById("closeComponentCard")?.addEventListener("click", () => {
  document.getElementById("componentCard").classList.remove("is-visible");
});
