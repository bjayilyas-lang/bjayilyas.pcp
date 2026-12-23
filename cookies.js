// Bandeau d'information : le site ne pose aucun cookie de suivi
(() => {
  const KEY = "bandeau-info-vu";
  try { if (localStorage.getItem(KEY)) return; } catch { /* stockage indisponible */ }
  const style = document.createElement("style");
  style.textContent = `
#cookieBar{position:fixed;left:12px;right:12px;bottom:12px;z-index:2147483000;max-width:640px;margin:0 auto;padding:14px 16px;background:#fffaf1;color:#2e211d;border:1px solid rgba(255,75,43,.35);border-radius:16px;box-shadow:0 14px 34px rgba(46,33,29,.25);font:13px/1.5 "DM Sans",sans-serif;text-align:left;max-height:70vh;overflow:auto}
#cookieBar p{margin:0 0 10px;padding:0;color:inherit;font:inherit}
#cookieBar summary{cursor:pointer;font-weight:700;margin-bottom:8px}
#cookieBar button{font:700 12px/1 "DM Sans",sans-serif;padding:10px 14px;margin:0 8px 0 0;border-radius:10px;border:1px solid #d93a1c;background:#d93a1c;color:#fff;cursor:pointer}
#cookieBar button.alt{background:transparent;color:#d93a1c}`;
  const bar = document.createElement("aside");
  bar.id = "cookieBar";
  bar.setAttribute("aria-label", "Information sur les cookies");
  bar.innerHTML = `<p>🍪 Ce site n'utilise <b>aucun cookie publicitaire ni de suivi</b>. Certaines pages gardent des réglages et des données de démonstration dans votre navigateur.</p>
<details><summary>En savoir plus</summary><p>Thème, scores et contenus des simulateurs restent sur votre appareil (stockage local). Les polices et certaines bibliothèques sont chargées depuis Google Fonts et cdnjs : ces services reçoivent votre adresse IP.</p></details>
<button type="button" data-ok>J'ai compris</button><button type="button" class="alt" data-clear>Effacer mes données</button>`;
  document.head.appendChild(style);
  document.body.appendChild(bar);
  bar.querySelector("[data-ok]").onclick = () => {
    try { localStorage.setItem(KEY, "1"); } catch { /* stockage indisponible */ }
    bar.remove();
  };
  bar.querySelector("[data-clear]").onclick = () => {
    try { localStorage.clear(); } catch { /* stockage indisponible */ }
    location.reload();
  };
})();
