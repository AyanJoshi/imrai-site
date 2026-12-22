// The "New world" button: the same number always gives the same layout, and every layout has a clear way to the goal.
// Map seen from above, turned on its side: the long side of the arena runs left to right.
"use strict";
(() => {
  const box = document.getElementById("world"); if (!box) return;
  const W = 9.71, H = 7.16, svg = box.querySelector("svg"), num = box.querySelector("input"), btn = box.querySelector("button.new"), say = box.querySelector("[role=status]");
  const START = [0.75, H / 2], CAR = 0.3; // CAR: how much room it needs on each side
  const random = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const rect = o => { const w = o.turn ? 0.6 : o.w, h = o.turn ? o.w : o.w === 0.5 ? 0.5 : 0.6; return [o.x - w / 2, o.y - h / 2, o.x + w / 2, o.y + h / 2]; };
  const apart = (a, b, gap) => a[0] - gap > b[2] || b[0] - gap > a[2] || a[1] - gap > b[3] || b[1] - gap > a[3];

  // walk a 15 cm grid from the start; true if the goal can be reached with the car's width to spare
  function reachable(things, goal) {
    const S = 0.15, nx = Math.floor(W / S), ny = Math.floor(H / S), seen = new Uint8Array(nx * ny), blocks = things.map(rect);
    const free = (i, j) => { const x = (i + 0.5) * S, y = (j + 0.5) * S; return x > CAR && y > CAR && x < W - CAR && y < H - CAR && !blocks.some(b => x > b[0] - CAR && x < b[2] + CAR && y > b[1] - CAR && y < b[3] + CAR); };
    const cell = p => [Math.floor(p[0] / S), Math.floor(p[1] / S)], end = cell(goal), todo = [cell(START)];
    while (todo.length) { const [i, j] = todo.pop(); if (i < 0 || j < 0 || i >= nx || j >= ny || seen[i + j * nx] || !free(i, j)) continue; if (Math.abs(i - end[0]) < 2 && Math.abs(j - end[1]) < 2) return true; seen[i + j * nx] = 1; todo.push([i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]); }
    return false;
  }
  function world(n) {
    const r = random(n * 7919 + 13), between = (a, b) => a + (b - a) * r();
    for (;;) {
      const goal = [between(W * 0.55, W - 0.7), between(0.7, H - 0.7)], keep = [[START[0] - 0.9, START[1] - 0.8, START[0] + 1.0, START[1] + 0.8], [goal[0] - 0.75, goal[1] - 0.75, goal[0] + 0.75, goal[1] + 0.75]], things = [];
      for (let k = 0; k < 9; k++) for (let tries = 0; tries < 60; tries++) {
        const rack = k < 4, o = { w: rack ? 2.4 : 0.5, turn: rack && r() < 0.5, x: between(1, W - 0.4), y: between(0.4, H - 0.4) }, b = rect(o);
        if (b[0] < 0.1 || b[1] < 0.1 || b[2] > W - 0.1 || b[3] > H - 0.1 || keep.some(q => !apart(b, q, 0)) || things.some(q => !apart(b, rect(q), rack ? 0.95 : 0.5))) continue;
        things.push(o); break;
      }
      if (things.length === 9 && reachable(things, goal)) return { goal, things };
    }
  }

  const NS = "http://www.w3.org/2000/svg", add = (tag, at, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in at) e.setAttribute(k, at[k]); parent.append(e); return e; };
  for (let i = 1; i < W; i++) add("line", { x1: i, x2: i, y1: 0, y2: H, class: "g" });
  for (let i = 1; i < H; i++) add("line", { y1: i, y2: i, x1: 0, x2: W, class: "g" });
  const pad = add("g", { class: "slide" }); add("rect", { x: -0.3, y: -0.3, width: 0.6, height: 0.6, class: "goal" }, pad);
  const parts = Array.from({ length: 9 }, (_, i) => { const g = add("g", { class: "slide" }), w = i < 4 ? 2.4 : 0.5, h = i < 4 ? 0.6 : 0.5; add("rect", { x: -w / 2, y: -h / 2, width: w, height: h, rx: 0.05, class: "v" }, g); if (i < 4) for (const u of [-0.6, 0, 0.6]) add("line", { x1: u, x2: u, y1: -h / 2, y2: h / 2, class: "vl" }, g); return g; });
  const car = add("g", { transform: `translate(${START[0]} ${START[1]})` }); add("path", { d: "M-.3-.2h.34L.34 0 .04.2H-.3z", class: "r" }, car);

  function show(n, tell) {
    const w = world(n); num.value = n;
    w.things.forEach((o, i) => { parts[i].style.transform = `translate(${o.x}px,${o.y}px) rotate(${o.turn ? 90 : 0}deg)`; });
    pad.style.transform = `translate(${w.goal[0]}px,${w.goal[1]}px)`;
    if (tell) say.textContent = "World " + n + ".";
  }
  btn.addEventListener("click", () => { let n; do n = 1 + Math.floor(Math.random() * 999); while (n === +num.value); show(n, true); });
  num.addEventListener("change", () => show(Math.min(999, Math.max(1, Math.round(+num.value) || 1)), true));
  show(42, false);
  window.makeWorld = { world, reachable, rect, apart }; // for testing in the console
})();
