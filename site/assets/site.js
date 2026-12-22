"use strict";
// Contact address. While this is empty, every "Get in touch" stays off the site.
// Put the approved address between the quotes and it appears on every page.
const contact = "";
if (contact) {
  for (const el of document.querySelectorAll("[data-contact]")) el.hidden = false;
  for (const el of document.querySelectorAll("[data-until-contact]")) el.hidden = true;
  for (const a of document.querySelectorAll("a[data-mail]")) { a.href = "mailto:" + contact; if (a.dataset.mail === "show") a.textContent = contact; }
}

const calm = matchMedia("(prefers-reduced-motion: reduce)");

// Sections ease in once, bars grow once, small drawings play once. Without this script everything is simply there.
document.documentElement.classList.add("js");
const once = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.classList.add("in"); once.unobserve(e.target); } }, { rootMargin: "0px 0px -14% 0px" });
document.querySelectorAll(".ease, .grow, .mini").forEach(e => once.observe(e));
// Small drawings are buttons: pressing one plays it again.
for (const m of document.querySelectorAll("button.mini")) m.addEventListener("click", () => { m.classList.remove("in"); void m.getBoundingClientRect(); m.classList.add("in"); });

// Picture loops: real frames from a run, moving slowly forward. Paused off screen, by the button, and with reduced motion.
for (const loop of document.querySelectorAll(".loop")) {
  const frames = [...loop.querySelectorAll("img")], btn = loop.querySelector(".pause"); let i = 0, stop = calm.matches, seen = false, timer = 0;
  const go = () => { clearInterval(timer); loop.classList.toggle("still", stop || !seen); btn.textContent = stop ? "Play" : "Pause"; if (!stop && seen) timer = setInterval(() => { frames.forEach(f => f.classList.remove("was")); frames[i].classList.replace("on", "was"); i = (i + 1) % frames.length; frames[i].classList.add("on"); }, 4200); };
  btn.addEventListener("click", () => { stop = !stop; go(); });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }, { threshold: 0.2 }).observe(loop); go();
}

// The platform cycle: a dot goes round five stations, the middle explains the one it is at.
const cycle = document.getElementById("cycle");
if (cycle) {
  const stops = [...cycle.querySelectorAll(".stop")], texts = [...cycle.querySelectorAll(".mid > div")], dot = cycle.querySelector(".dot"), done = cycle.querySelector(".done"), btn = cycle.querySelector(".pause"), R = 150, L = 2 * Math.PI * R;
  let at = 0, stop = calm.matches, seen = false, last = 0, raf = 0; const EACH = 4.2; // seconds per station
  const paint = () => {
    const k = Math.floor(at) % 5, f = at - Math.floor(at), turn = (Math.floor(at) + Math.max(0, (f - 0.72) / 0.28)) / 5, a = turn * 2 * Math.PI - Math.PI / 2;
    dot.setAttribute("cx", 200 + R * Math.cos(a)); dot.setAttribute("cy", 200 + R * Math.sin(a)); done.setAttribute("stroke-dasharray", `${(turn % 1) * L} ${L}`);
    stops.forEach((s, i) => { s.classList.toggle("on", i === k); i === k ? s.setAttribute("aria-current", "step") : s.removeAttribute("aria-current"); }); texts.forEach((t, i) => t.classList.toggle("on", i === k));
  };
  const run = now => { raf = 0; at = (at + Math.min(0.05, (now - last) / 1000) / EACH) % 5; last = now; paint(); if (!stop && seen) raf = requestAnimationFrame(run); };
  const go = () => { btn.textContent = stop ? "Play" : "Pause"; if (!stop && seen && !raf) { last = performance.now(); raf = requestAnimationFrame(run); } };
  stops.forEach((s, i) => s.addEventListener("click", () => { at = i; paint(); }));
  btn.addEventListener("click", () => { stop = !stop; go(); });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; go(); }, { threshold: 0.2 }).observe(cycle); paint(); go();
}
