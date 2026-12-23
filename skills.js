// Allume les compétences pratiquées pendant l'expérience choisie
(() => {
  const box = document.getElementById("skillExplorer");
  const grid = document.querySelector("#skills .skills-grid");
  if (!box || !grid) return;
  const buttons = [...box.querySelectorAll("[data-place]")];
  const tags = [...grid.querySelectorAll(".tag")];
  const bar = box.querySelector(".skill-meter i");
  const count = box.querySelector(".skill-count");
  let index = 0, timer = null, stopped = matchMedia("(prefers-reduced-motion: reduce)").matches;

  function show(i) {
    index = i;
    const key = buttons[i].dataset.place;
    buttons.forEach((b, n) => b.setAttribute("aria-pressed", String(n === i)));
    let lit = 0;
    tags.forEach((tag) => {
      const on = (tag.dataset.at || "").split(" ").includes(key);
      tag.classList.toggle("is-lit", on);
      if (on) lit++;
    });
    grid.classList.add("is-filtering");
    bar.style.width = `${(lit / tags.length) * 100}%`;
    count.textContent = `${buttons[i].textContent} : ${lit} compétence${lit > 1 ? "s" : ""} sur ${tags.length}`;
  }

  buttons.forEach((button, i) => button.addEventListener("click", () => {
    stopped = true;
    clearInterval(timer);
    show(i);
  }));

  // Défilement automatique tant que la section est visible et qu'on n'a rien choisi
  new IntersectionObserver(([entry]) => {
    clearInterval(timer);
    if (!entry.isIntersecting || stopped) return;
    show(index);
    timer = setInterval(() => show((index + 1) % buttons.length), 2500);
  }, { threshold: 0.2 }).observe(document.getElementById("skills"));
})();
