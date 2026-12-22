// The drawn arena. A small 3D sketch on plain canvas: real things are orange, virtual things are blue.
// Used by "How it works" on Home, the crash replay on Platform and the still pictures.
// Distances are in metres, seen from above: x to the right, y up the page, z up from the floor.
"use strict";
const Arena = (() => {
  const X = 3.58, Y = 4.855, TOP = 3.3;
  const ink = { night: "#0B1230", floor: "#18245A", grid: "#2C3B80", line: "#6676B8", soft: "#8E9BD0" };
  const real = { top: "#FFB066", a: "#FF8A1F", b: "#D96C0B", dark: "#2A1A10", tyre: "#20140C" };
  const virt = { top: "#A9C1FF", a: "#4C78F8", b: "#2B51CC", edge: "#D5E0FF", shelf: ["#3E64DC", "#2446B4", "#1D3A9A"], box: [["#A9C1FF", "#5B84FF", "#3A62EA"], ["#98B4FF", "#4B77FA", "#2F57DC"], ["#B9CDFF", "#6E94FF", "#4770F2"]] };
  const goalCol = "#22C97A", hitCol = "#FF5C6C";

  // ---- layouts: racks are 2.4 x 0.6 m, boxes 0.5 m
  const A = {
    racks: [[1.1, -3.25, 0], [1.1, -1.25, 0], [0, 1.6, 0]],
    boxes: [[2.15, -2.25], [-0.9, 0.2], [-2.9, -1.2]],
    goal: [0.6, -2.25]
  };
  const B = {
    racks: [[-0.5, -4.1, 0], [2.5, 0.9, Math.PI / 2], [-1.7, 1.5, Math.PI / 2]],
    boxes: [[-2.4, -1.9], [0.6, 2.9], [0.5, 0.2]],
    goal: [-0.2, 4.0]
  };
  // the drive: past the end of the third rack (touching it), then round and up the aisle to the goal
  const PATH = [[-2.6, 4.2], [-2.3, 3.2], [-1.65, 2.35], [-1.38, 1.6], [-1.62, 0.75], [-1.78, -0.05], [-1.62, -0.95], [-1.25, -1.72], [-0.7, -2.14], [-0.1, -2.25], [0.6, -2.25]];

  // ---- small helpers
  const mix = (a, b, t) => a + (b - a) * t;
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const norm = a => { const l = Math.hypot(...a); return [a[0] / l, a[1] / l, a[2] / l]; };
  const shade = (hex, k) => { // k below 0 darkens towards night, above 0 lightens
    const n = parseInt(hex.slice(1), 16), t = k < 0 ? [11, 18, 48] : [255, 255, 255], m = Math.abs(k);
    return "rgb(" + [n >> 16, (n >> 8) & 255, n & 255].map((c, i) => Math.round(mix(c, t[i], m))).join(",") + ")";
  };

  // evenly spaced points along the path, with heading
  const TRACK = (() => {
    const raw = [], P = PATH, n = P.length;
    for (let i = 0; i < n - 1; i++) for (let k = 0; k < 24; k++) {
      const t = k / 24, p0 = P[Math.max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[Math.min(n - 1, i + 2)];
      raw.push([0, 1].map(d => 0.5 * (2 * p1[d] + (p2[d] - p0[d]) * t + (2 * p0[d] - 5 * p1[d] + 4 * p2[d] - p3[d]) * t * t + (3 * p1[d] - p0[d] - 3 * p2[d] + p3[d]) * t * t * t)));
    }
    raw.push(P[n - 1]);
    const len = [0]; for (let i = 1; i < raw.length; i++) len.push(len[i - 1] + Math.hypot(raw[i][0] - raw[i - 1][0], raw[i][1] - raw[i - 1][1]));
    const total = len[len.length - 1], out = []; let j = 0;
    for (let i = 0; i <= 240; i++) { const s = total * i / 240; while (j < len.length - 2 && len[j + 1] < s) j++; const f = (s - len[j]) / (len[j + 1] - len[j] || 1); out.push([mix(raw[j][0], raw[j + 1][0], f), mix(raw[j][1], raw[j + 1][1], f)]); }
    return out;
  })();
  const HIT_AT = TRACK.reduce((m, q, i) => Math.hypot(q[0] - PATH[3][0], q[1] - PATH[3][1]) < Math.hypot(TRACK[m][0] - PATH[3][0], TRACK[m][1] - PATH[3][1]) ? i : m, 0) / 240; // where it touches the rack
  const carAt = p => {
    const i = clamp(p) * 240, k = Math.min(239, Math.floor(i)), f = i - k, a = TRACK[k], b = TRACK[k + 1];
    const p0 = TRACK[Math.max(0, k - 5)], p1 = TRACK[Math.min(240, k + 6)];
    return { x: mix(a[0], b[0], f), y: mix(a[1], b[1], f), yaw: Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) };
  };

  // 20 cameras around the ceiling: 6 on each long side, 4 on each short side
  const CAMS = [];
  for (let i = 0; i < 6; i++) { const y = -Y - 0.1 + (2 * Y + 0.2) * (i + 0.5) / 6; CAMS.push([-X - 0.25, y, TOP], [X + 0.25, y, TOP]); }
  for (let i = 0; i < 4; i++) { const x = -X + 2 * X * (i + 0.5) / 4; CAMS.push([x, -Y - 0.3, TOP], [x, Y + 0.3, TOP]); }

  // ---- the pen: projects, clips and fills
  function pen(ctx, w, h, view) {
    const f = norm(sub(view.look, view.pos)), r = norm(cross(f, [0, 0, 1])), u = cross(r, f);
    const F = (view.fit === "h" ? h : Math.min(w, h * (view.wide || 1.6))) * view.zoom, cx = w * (view.cx ?? 0.5), cy = h * (view.cy ?? 0.5), near = 0.06, c = view.pos;
    const cam = p => { const d = sub(p, c); return [dot(d, r), dot(d, u), dot(d, f)]; };
    const flat = q => [cx + F * q[0] / q[2], cy - F * q[1] / q[2]];
    const clip = pts => {
      const P = pts.map(cam), out = [];
      for (let i = 0; i < P.length; i++) {
        const a = P[i], b = P[(i + 1) % P.length];
        if (a[2] >= near) out.push(a);
        if ((a[2] >= near) !== (b[2] >= near)) { const t = (near - a[2]) / (b[2] - a[2]); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t), near]); }
      }
      return out.map(flat);
    };
    const trace = q => { ctx.beginPath(); q.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); };
    return {
      ctx, w, h, pos: c, unit: F,
      depth: p => cam(p)[2],
      at: p => { const q = cam(p); return q[2] < near ? null : flat(q); },
      size: (p, m) => { const z = cam(p)[2]; return z < near ? 0 : F * m / z; },
      poly(pts, fill, stroke, lw = 1) { const q = clip(pts); if (q.length < 3) return; trace(q); ctx.closePath(); if (fill) { ctx.fillStyle = fill; ctx.fill(); } if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = lw; ctx.stroke(); } },
      line(a, b, col, lw = 1) { let p = cam(a), q = cam(b); if (p[2] < near && q[2] < near) return; if (p[2] < near || q[2] < near) { const t = (near - p[2]) / (q[2] - p[2]), m = [mix(p[0], q[0], t), mix(p[1], q[1], t), near]; if (p[2] < near) p = m; else q = m; } trace([flat(p), flat(q)]); ctx.strokeStyle = col; ctx.lineWidth = lw; ctx.stroke(); },
      ball(p, m, col, ring) { const q = this.at(p); if (!q) return; const s = Math.max(1.6, this.size(p, m)); ctx.beginPath(); ctx.arc(q[0], q[1], s, 0, 7); ctx.fillStyle = col; ctx.fill(); if (ring) { ctx.strokeStyle = ring; ctx.lineWidth = 1; ctx.stroke(); } }
    };
  }
  // a box standing at (cx, cy), turned by ang: u along its length, v across, z up
  function block(g, o, u0, u1, v0, v1, z0, z1, cols, edge, lw) {
    const c = Math.cos(o.a), s = Math.sin(o.a), P = (u, v, z) => [o.x + u * c - v * s, o.y + u * s + v * c, z];
    const faces = [
      [[c, s, 0], [P(u1, v0, z0), P(u1, v1, z0), P(u1, v1, z1), P(u1, v0, z1)], 1], [[-c, -s, 0], [P(u0, v0, z0), P(u0, v1, z0), P(u0, v1, z1), P(u0, v0, z1)], 1],
      [[-s, c, 0], [P(u0, v1, z0), P(u1, v1, z0), P(u1, v1, z1), P(u0, v1, z1)], 2], [[s, -c, 0], [P(u0, v0, z0), P(u1, v0, z0), P(u1, v0, z1), P(u0, v0, z1)], 2],
      [[0, 0, 1], [P(u0, v0, z1), P(u1, v0, z1), P(u1, v1, z1), P(u0, v1, z1)], 0], [[0, 0, -1], [P(u0, v0, z0), P(u1, v0, z0), P(u1, v1, z0), P(u0, v1, z0)], 2]];
    for (const [n, q, k] of faces) if (dot(n, sub(g.pos, q[0])) > 0) g.poly(q, cols[k], edge, lw);
  }
  const far = g => (a, b) => Math.hypot(b[0] - g.pos[0], b[1] - g.pos[1], b[2] - g.pos[2]) - Math.hypot(a[0] - g.pos[0], a[1] - g.pos[1], a[2] - g.pos[2]);

  function rack(g, r, rise, hot) {
    if (rise <= 0) return;
    const o = { x: r[0], y: r[1], a: r[2] }, c = Math.cos(o.a), s = Math.sin(o.a), H = 1.75 * rise, lv = [0.08, 0.62, 1.16];
    const P = (u, v, z) => [o.x + u * c - v * s, o.y + u * s + v * c, z], tint = hot > 0 ? k => shade(hitCol, k) : null, lw = Math.max(0.6, g.unit / 900);
    const posts = [[-1.17, -0.27], [-1.17, 0.27], [1.17, -0.27], [1.17, 0.27]].map(p => ({ p, d: Math.hypot(P(p[0], p[1], 0)[0] - g.pos[0], P(p[0], p[1], 0)[1] - g.pos[1]) })).sort((a, b) => b.d - a.d);
    const mid = Math.hypot(o.x - g.pos[0], o.y - g.pos[1]);
    const post = q => block(g, o, q.p[0] - 0.03, q.p[0] + 0.03, q.p[1] - 0.03, q.p[1] + 0.03, 0, H, tint ? [tint(0.3), tint(0), tint(-0.2)] : [virt.top, virt.edge, virt.a]);
    const inside = Math.abs((g.pos[0] - o.x) * c + (g.pos[1] - o.y) * s) < 1.2;
    posts.filter(q => q.d >= mid || (inside && q.d > posts[3].d + 0.2)).forEach(post);
    for (const [i, z] of lv.map((z, i) => [i, z]).sort((a, b) => Math.abs(b[1] - g.pos[2]) - Math.abs(a[1] - g.pos[2]))) {
      const z0 = z * rise;
      const shelf = () => block(g, o, -1.2, 1.2, -0.3, 0.3, z0 - 0.05 * rise, z0, tint ? [tint(-0.1), tint(-0.25), tint(-0.35)] : virt.shelf);
      if (g.pos[2] > z0) shelf();
      const cells = [];
      for (let k = 0; k < 4; k++) if ((i * 7 + k * 5 + Math.round(r[3] || 0)) % 6 !== 4) cells.push(k);
      cells.map(k => ({ k, q: P(-0.87 + k * 0.58, 0, z0) })).sort((a, b) => far(g)(a.q, b.q)).forEach(({ k }) => {
        const u = -0.87 + k * 0.58, h = (0.36 + ((k + i) % 2) * 0.08) * rise, col = virt.box[(k + i) % 3];
        block(g, o, u - 0.25, u + 0.25, -0.24, 0.24, z0, z0 + h, tint ? [tint(0.3), tint(0.05), tint(-0.15)] : col, tint ? null : "rgba(11,18,48,.28)", lw);
      });
      if (g.pos[2] <= z0) shelf();
    }
    posts.filter(q => !(q.d >= mid || (inside && q.d > posts[3].d + 0.2))).forEach(post);
  }
  function crate(g, b, rise) { if (rise > 0) block(g, { x: b[0], y: b[1], a: 0 }, -0.25, 0.25, -0.25, 0.25, 0, 0.44 * rise, [virt.top, virt.a, virt.b], "rgba(11,18,48,.35)", Math.max(0.6, g.unit / 900)); }

  const SC = 1.45; // the car is drawn a little larger than life, so it can be seen
  const BALLS = [[0.2, 0.17, 0.2], [0.2, -0.17, 0.2], [-0.04, 0.2, 0.17], [-0.2, -0.2, 0.17], [-0.22, 0.12, 0.22], [0.02, 0, 0.27]];
  const ballsAt = car => BALLS.map(([u, v, z]) => { const c = Math.cos(car.yaw), s = Math.sin(car.yaw); return [car.x + SC * (u * c - v * s), car.y + SC * (u * s + v * c), SC * z]; });
  function drawCar(g, car, lit, ball = 0.03) {
    const o = { x: car.x, y: car.y, a: car.yaw }, k = SC, parts = [];
    const add = (u0, u1, v0, v1, z0, z1, cols) => parts.push({ m: [(u0 + u1) / 2, (v0 + v1) / 2, (z0 + z1) / 2], f: () => block(g, o, u0 * k, u1 * k, v0 * k, v1 * k, z0 * k, z1 * k, cols) });
    const tyre = ["#4A3A30", real.tyre, "#31241B"];
    for (const u of [-0.17, 0.17]) for (const v of [-0.15, 0.15]) add(u - 0.06, u + 0.06, v - 0.03, v + 0.03, 0, 0.12, tyre);
    const wm = p => { const c = Math.cos(o.a), s = Math.sin(o.a); return [o.x + k * (p[0] * c - p[1] * s), o.y + k * (p[0] * s + p[1] * c), k * p[2]]; };
    const sorted = parts.map(p => ({ ...p, w: wm(p.m) })).sort((a, b) => far(g)(a.w, b.w));
    sorted.slice(0, 2).forEach(p => p.f());
    block(g, o, -0.25 * k, 0.25 * k, -0.12 * k, 0.12 * k, 0.04 * k, 0.09 * k, [real.top, real.a, real.b]);
    sorted.slice(2).forEach(p => p.f());
    const body = [[() => block(g, o, -0.2 * k, 0.05 * k, -0.1 * k, 0.1 * k, 0.09 * k, 0.15 * k, [real.top, real.a, real.b]), [-0.07, 0, 0.12]], [() => block(g, o, 0.12 * k, 0.2 * k, -0.11 * k, 0.11 * k, 0.09 * k, 0.19 * k, ["#EEF0F6", "#BFC5D4", "#949CB0"]), [0.16, 0, 0.14]]];
    body.map(b => ({ f: b[0], w: wm(b[1]) })).sort((a, b) => far(g)(a.w, b.w)).forEach(b => b.f());
    ballsAt(car).forEach(p => { g.line([p[0], p[1], 0.1 * k], p, "#8E9BD0", Math.max(0.7, g.size(p, 0.012))); g.ball(p, ball * k, lit ? "#FFFFFF" : "#C9CFE6"); });
  }

  // ---- order things back to front: two boxes that don't touch always have a gap the camera is on one side of
  function sorted(items, c) {
    const behind = (a, b) => { // true when a must be drawn before b
      for (const d of [0, 1]) { if (a.lo[d] >= b.hi[d] - 0.001) return c[d] < (a.lo[d] + b.hi[d]) / 2; if (b.lo[d] >= a.hi[d] - 0.001) return c[d] > (a.hi[d] + b.lo[d]) / 2; }
      return Math.hypot(a.x - c[0], a.y - c[1]) > Math.hypot(b.x - c[0], b.y - c[1]);
    };
    const left = items.slice(), out = [];
    while (left.length) { let i = left.findIndex(a => left.every(b => a === b || !behind(b, a))); if (i < 0) i = left.reduce((m, a, j) => Math.hypot(a.x - c[0], a.y - c[1]) > Math.hypot(left[m].x - c[0], left[m].y - c[1]) ? j : m, 0); out.push(left.splice(i, 1)[0]); }
    return out;
  }
  const spread = (x, y, a, l, d) => { const c = Math.abs(Math.cos(a)), s = Math.abs(Math.sin(a)), w = l * c + d * s, h = l * s + d * c; return { x, y, lo: [x - w, y - h], hi: [x + w, y + h] }; };

  // ---- one picture of the arena. s says what is there; from "robot" leaves the car itself out.
  function draw(ctx, w, h, view, s) {
    const g = pen(ctx, w, h, view), robot = view.robot, m = ease(s.morph || 0);
    ctx.clearRect(0, 0, w, h); ctx.lineJoin = "round"; ctx.lineCap = "round";
    ctx.fillStyle = view.walls ? shade("#1F2C68", -0.45) : ink.night; ctx.fillRect(0, 0, w, h);
    const thin = Math.max(0.7, w / 900);
    if (robot || view.walls) { // simple far walls, so the view has somewhere to end
      const W = (a, b, k) => g.poly([[...a, 0], [...b, 0], [...b, 4.2], [...a, 4.2]], shade("#1F2C68", k));
      const E = X + 0.9, N = Y + 0.9;
      [[[-E, N], [E, N], -0.3], [[E, N], [E, -N], -0.45], [[-E, -N], [E, -N], -0.3], [[-E, N], [-E, -N], -0.45]].forEach(q => W(...q));
    }
    const fx = robot || view.walls ? X + 0.9 : X, fy = robot || view.walls ? Y + 0.9 : Y;
    g.poly([[-fx, -fy, 0], [fx, -fy, 0], [fx, fy, 0], [-fx, fy, 0]], ink.floor);
    for (let i = -3; i <= 3; i++) g.line([i, -fy, 0], [i, fy, 0], ink.grid, thin);
    for (let i = -4; i <= 4; i++) g.line([-fx, i, 0], [fx, i, 0], ink.grid, thin);
    if (!robot) g.poly([[-X, -Y, 0], [X, -Y, 0], [X, Y, 0], [-X, Y, 0]], null, ink.line, thin * 1.4);

    const lay = { racks: A.racks.map((r, i) => [0, 1, 2].map(d => mix(r[d], B.racks[i][d], m)).concat(i)), boxes: A.boxes.map((b, i) => [0, 1].map(d => mix(b[d], B.boxes[i][d], m))), goal: [0, 1].map(d => mix(A.goal[d], B.goal[d], m)) };
    // the goal pad
    const gr = ease((s.rise || 0) * 1.4 - 0.4);
    if (gr > 0) {
      const [px, py] = lay.goal, q = 0.3 * gr;
      if (s.goal > 0) for (const k of [0, 0.5]) { const t = (s.goal + k) % 1, R = q + 0.9 * t; ctx.globalAlpha = 0.7 * (1 - t); g.poly([[px - R, py - R, 0.005], [px + R, py - R, 0.005], [px + R, py + R, 0.005], [px - R, py + R, 0.005]], null, goalCol, thin * 2); ctx.globalAlpha = 1; }
      g.poly([[px - q, py - q, 0.01], [px + q, py - q, 0.01], [px + q, py + q, 0.01], [px - q, py + q, 0.01]], goalCol);
    }
    // the driven line
    if (!robot && s.drive > 0 && s.trail !== 0) {
      const n = Math.floor(clamp(s.drive) * 240); ctx.globalAlpha = s.trail ?? 1; ctx.beginPath(); let on = false;
      for (let i = 0; i <= n; i += 2) { const q = g.at([TRACK[i][0], TRACK[i][1], 0.012]); if (q) { on ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); on = true; } }
      ctx.strokeStyle = real.a; ctx.lineWidth = Math.max(2, g.size([0, 0, 0], 0.07)); ctx.stroke(); ctx.globalAlpha = 1;
    }
    // back half of the ceiling frame and its cameras
    const frame = view.room, E = X + 0.25, N = Y + 0.3, cs = [[-E, -N], [E, -N], [E, N], [-E, N]], fp = [g.pos[0] > 0 ? 1 : -1, g.pos[1] > 0 ? 1 : -1];
    const truss = front => {
      for (let i = 0; i < 4; i++) {
        const a = cs[i], b = cs[(i + 1) % 4], isFront = (a[0] === b[0] && Math.sign(a[0]) === fp[0]) || (a[1] === b[1] && Math.sign(a[1]) === fp[1]);
        if (isFront !== front) continue;
        ctx.globalAlpha = front ? 0.45 : 0.9;
        g.line([...a, TOP], [...b, TOP], ink.line, thin * 2); g.line([...a, TOP + 0.18], [...b, TOP + 0.18], ink.line, thin);
        ctx.globalAlpha = 1;
      }
      cs.forEach(c => { const isFront = Math.sign(c[0]) === fp[0] && Math.sign(c[1]) === fp[1]; if (isFront === front) { ctx.globalAlpha = front ? 0.4 : 0.8; g.line([...c, 0], [...c, TOP + 0.18], ink.line, thin * 2.4); ctx.globalAlpha = 1; } });
      CAMS.forEach((c, i) => {
        const isFront = Math.sign(c[0]) === fp[0] && Math.abs(c[0]) > X || Math.sign(c[1]) === fp[1] && Math.abs(c[1]) > Y; if (isFront !== front) return;
        const on = clamp((s.lights || 0) * 24 - i), dim = (s.dim ?? 1) * (front ? 0.55 : 1); ctx.globalAlpha = front ? 0.35 + 0.65 * (s.dim ?? 1) : 0.6 + 0.4 * (s.dim ?? 1); if (front && s.dim < 0.5) ctx.globalAlpha = 0.28;
        if (on > 0) { const q = g.at(c), R = g.size(c, 0.34); if (q) { const gl = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R); gl.addColorStop(0, `rgba(255,138,31,${0.55 * on * dim})`); gl.addColorStop(1, "rgba(255,138,31,0)"); ctx.fillStyle = gl; ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, 7); ctx.fill(); } }
        g.ball(c, 0.1, on > 0.5 ? real.top : ink.line, on > 0.5 ? real.a : null); ctx.globalAlpha = 1;
      });
    };
    if (frame) truss(false);
    // shadows, then the things themselves, back to front
    const car = s.car, up = i => ease(clamp((s.rise || 0) * 1.8 - i * 0.2));
    const foot = (o, l, d) => { const c = Math.cos(o.a), t = Math.sin(o.a), P = (u, v) => [o.x + u * c - v * t + 0.08, o.y + u * t + v * c - 0.08, 0.004]; g.poly([P(-l, -d), P(l, -d), P(l, d), P(-l, d)], "rgba(4,8,26,.55)"); };
    const items = lay.racks.map((r, i) => ({ ...spread(r[0], r[1], r[2], 1.2, 0.3), f: () => rack(g, r, up(i), i === 2 ? s.hit : 0), sh: () => up(i) > 0 && foot({ x: r[0], y: r[1], a: r[2] }, 1.2, 0.3) }))
      .concat(lay.boxes.map((b, i) => ({ ...spread(b[0], b[1], 0, 0.25, 0.25), f: () => crate(g, b, up(i + 1)), sh: () => up(i + 1) > 0 && foot({ x: b[0], y: b[1], a: 0 }, 0.25, 0.25) })));
    if (!robot) items.push({ ...spread(car.x, car.y, car.yaw, 0.28, 0.2), f: () => drawCar(g, car, s.lights > 0.2), sh: () => foot({ x: car.x, y: car.y, a: car.yaw }, 0.36, 0.24) });
    if (gr > 0 && (robot || view.walls)) { // a flag on the goal, so the robot can find it from far away
      const [px, py] = lay.goal;
      items.push({ ...spread(px, py, 0, 0.03, 0.03), sh: () => {}, f: () => { g.line([px, py, 0], [px, py, 1.1 * gr], "#DDE4FF", Math.max(1, g.size([px, py, 0.5], 0.035))); g.poly([[px, py, 1.1 * gr], [px - 0.16, py + 0.28, 0.98 * gr], [px, py, 0.84 * gr]], goalCol); } });
    }
    items.forEach(i => i.sh()); sorted(items, g.pos).forEach(i => i.f());
    // lines from the cameras to the balls on the car
    if (s.rays > 0 && !robot) { const b = ballsAt(car); CAMS.forEach((c, i) => { if (clamp((s.lights || 0) * 24 - i) < 1) return; ctx.globalAlpha = s.rays * 0.55; g.line(c, b[i % b.length], real.top, thin); }); ctx.globalAlpha = 1; }
    if (frame && !view.walls) truss(true);
    if (s.hit > 0 && !robot) { const q = g.at([-1.2, car.y, 0.3]), R = g.size([-1.2, car.y, 0.3], 0.35 + 0.75 * (1 - s.hit)); if (q) { ctx.globalAlpha = s.hit; ctx.strokeStyle = hitCol; ctx.lineWidth = thin * 3; ctx.beginPath(); ctx.arc(q[0], q[1], R, 0, 7); ctx.stroke(); ctx.globalAlpha = 1; } }
    if (s.hit > 0 && robot) { ctx.globalAlpha = 0.9 * s.hit; ctx.strokeStyle = hitCol; ctx.lineWidth = Math.max(6, w / 26); ctx.strokeRect(0, 0, w, h); ctx.globalAlpha = 1; }
  }

  // ---- the three places it is seen from
  const VIEWS = {
    corner: { pos: [-11.4, -10.4, 9.6], look: [-0.1, 0, 0.42], zoom: 1.13, wide: 1.5, room: true },
    outside: { pos: [-4.6, 8.6, 4.3], look: [-0.25, 0.75, 0.1], zoom: 1.02, wide: 1.4, room: true, walls: true }, // where the outside camera sits
    crash: { pos: [-4.5, -1.0, 2.3], look: [-0.95, 1.55, 0.5], zoom: 1.2, wide: 1.5 }
  };
  const robotView = car => { const c = Math.cos(car.yaw), s = Math.sin(car.yaw), x = car.x + 0.3 * c, y = car.y + 0.3 * s; return { pos: [x, y, 0.34], look: [x + c, y + s, 0.36], zoom: 0.72, wide: 1.4, cy: 0.52, robot: true }; };

  // a canvas that keeps sharp at any size
  function fit(cv) { const r = cv.getBoundingClientRect(), k = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * k), h = Math.round(r.height * k); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; } return [cv.getContext("2d"), w, h]; }
  // the car on its own, with numbers on its parts
  function drawAlone(ctx, w, h, yaw) {
    const g = pen(ctx, w, h, { pos: [-1.05, -1.5, 1.02], look: [0, 0, 0.15], zoom: 1.5, wide: 1.5 }), car = { x: 0, y: 0, yaw };
    ctx.fillStyle = ink.night; ctx.fillRect(0, 0, w, h);
    for (let i = -8; i <= 8; i++) { g.line([i * 0.25, -2, 0], [i * 0.25, 2, 0], ink.grid, Math.max(0.7, w / 1000)); g.line([-2, i * 0.25, 0], [2, i * 0.25, 0], ink.grid, Math.max(0.7, w / 1000)); }
    drawCar(g, car, false, 0.019);
    const c = Math.cos(yaw), s = Math.sin(yaw), P = (u, v, z) => [SC * (u * c - v * s), SC * (u * s + v * c), SC * z], R = Math.max(13, w / 46);
    [[P(0.16, 0.02, 0.17), 0.87, 0.2], [P(-0.22, 0.12, 0.22), 0.13, 0.2], [P(-0.17, -0.16, 0.06), 0.13, 0.84], [P(-0.09, 0.02, 0.15), 0.5, 0.11]].forEach(([p, fx, fy], i) => {
      const q = g.at(p), x = fx * w, y = fy * h;
      ctx.strokeStyle = "#fff"; ctx.lineWidth = Math.max(1.5, w / 600); ctx.beginPath(); ctx.moveTo(...q); ctx.lineTo(x, y); ctx.stroke();
      ctx.beginPath(); ctx.arc(q[0], q[1], Math.max(3, w / 220), 0, 7); ctx.fillStyle = "#fff"; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, R, 0, 7); ctx.fill(); ctx.fillStyle = "#0F172A"; ctx.font = `600 ${R * 1.25}px Barlow, Arial, sans-serif`; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(i + 1, x, y + R * 0.08);
    });
  }
  return { draw, drawAlone, fit, VIEWS, robotView, carAt, HIT_AT, ease, clamp, A };
})();

// ---- How it works: six steps, then round again
(() => {
  const box = document.getElementById("how"); if (!box) return;
  const { draw, fit, VIEWS, robotView, carAt, HIT_AT, ease, clamp } = Arena;
  const main = box.querySelector("#how-main"), eyes = box.querySelector("#how-rfpv"), out = box.querySelector("#how-etpv"), toast = box.querySelector(".toast"), wins = box.querySelector(".windows"), caps = [...box.querySelectorAll(".says > div")];
  const buttons = [...box.querySelectorAll(".steps li button")], play = box.querySelector(".pause"), calm = matchMedia("(prefers-reduced-motion: reduce)");
  const DUR = [3.5, 5, 5, 5.5, 15, 6];
  let step = calm.matches ? 4 : 0, t = 0, paused = calm.matches, seen = false, last = 0, raf = 0;

  function state(k, u) { // what the arena looks like u seconds into step k
    const s = { car: carAt(0), lights: 0, rays: 0, dim: 1, rise: 0, drive: 0, hit: 0, goal: 0, morph: 0, trail: 1, wins: 0, say: "" };
    if (k >= 1) { s.lights = k === 1 ? clamp(u / 2.2) : 1; s.rays = k === 1 ? ease((u - 0.4) / 1.6) : 0.22; }
    if (k >= 2) { s.rise = k === 2 ? clamp(u / 3.6) : 1; s.dim = k === 2 ? 1 - 0.75 * ease(u / 1.5) : 0.25; }
    if (k >= 3) s.wins = k === 3 ? ease(u / 0.9) : 1;
    if (k === 4) {
      const p = clamp((u - 0.4) / 11.6), touch = 0.4 + HIT_AT * 11.6; s.drive = p; s.car = carAt(p);
      s.hit = u > touch ? clamp(1 - (u - touch) / 2.2) : 0; if (u > touch && u < touch + 3) s.say = "hit";
      if (p >= 1) { s.goal = ((u - 12) / 1.6) % 1 || 0.01; s.say = "goal"; }
    }
    if (k === 5) { s.drive = 1; s.car = carAt(1); s.trail = clamp(1 - u / 1.2); s.morph = clamp((u - 0.7) / 3); }
    return s;
  }
  const still = [0, 4.9, 4.9, 5.4, 5.6, 5.9]; // the best moment of each step, for people who prefer no motion
  function paint() {
    const s = state(step, calm.matches && paused ? still[step] : t);
    let [c, w, h] = fit(main); if (w) draw(c, w, h, VIEWS.corner, s);
    wins.style.setProperty("--open", s.wins); caps.forEach((e, i) => e.classList.toggle("on", i === step));
    if (s.wins > 0) { [c, w, h] = fit(eyes); if (w) draw(c, w, h, robotView(s.car), s); [c, w, h] = fit(out); if (w) draw(c, w, h, VIEWS.outside, { ...s, rays: 0 }); }
    toast.className = "toast " + s.say; toast.textContent = s.say === "hit" ? "Collision logged. Nothing broken." : s.say === "goal" ? "Goal reached." : "";
    buttons.forEach((b, i) => { i === step ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"); b.style.setProperty("--p", i === step ? clamp(t / DUR[i]) : 0); });
  }
  function frame(now) { raf = 0; const d = Math.min(0.05, (now - last) / 1000); last = now; if (!paused && seen) { t += d; if (t >= DUR[step]) { t = 0; step = (step + 1) % 6; } } paint(); if (!paused && seen) go(); }
  const go = () => { if (!raf) { raf = requestAnimationFrame(frame); } };
  const start = () => { last = performance.now(); go(); };
  const label = () => { play.textContent = paused ? "Play" : "Pause"; };
  buttons.forEach((b, i) => b.addEventListener("click", () => { step = i; t = 0; start(); }));
  play.addEventListener("click", () => { paused = !paused; label(); start(); });
  new IntersectionObserver(e => { seen = e[0].isIntersecting; if (seen) start(); }, { threshold: 0.15 }).observe(box);
  new ResizeObserver(() => start()).observe(main);
  label(); paint();
})();

// ---- short pieces that play once when they come into view, with a replay button, and still pictures
(() => {
  const { draw, fit, VIEWS, robotView, carAt, HIT_AT, clamp } = Arena, calm = matchMedia("(prefers-reduced-motion: reduce)");
  for (const cv of document.querySelectorAll("canvas[data-still]")) {
    const p = +cv.dataset.at || 0, car = carAt(p), s = { car, lights: 1, rays: 0, rise: 1, drive: p, trail: 1 };
    const paint = () => { const [c, w, h] = fit(cv); if (w) draw(c, w, h, cv.dataset.still === "robot" ? robotView(car) : VIEWS[cv.dataset.still], s); };
    new ResizeObserver(paint).observe(cv);
  }
  for (const cv of document.querySelectorAll("canvas[data-car]")) {
    const turn = document.getElementById(cv.dataset.car), paint = () => { const [c, w, h] = fit(cv); if (w) Arena.drawAlone(c, w, h, turn.value * Math.PI / 180); };
    turn.addEventListener("input", paint); new ResizeObserver(paint).observe(cv); document.fonts.ready.then(paint);
  }
  for (const cv of document.querySelectorAll("canvas[data-crash]")) {
    const btn = cv.parentElement.querySelector(".replay"), say = cv.parentElement.querySelector(".toast"); let t0 = 0, raf = 0, t = calm.matches ? 2.45 : 0, done = false;
    const paint = () => { const p = clamp(0.16 + t * 0.075, 0, HIT_AT + 0.022), touch = (HIT_AT - 0.16) / 0.075, s = { car: carAt(p), lights: 0, rays: 0, rise: 1, drive: p, hit: t > touch ? clamp(1 - (t - touch) / 1.9) : 0 }; const [c, w, h] = fit(cv); if (w) draw(c, w, h, VIEWS.crash, s); const on = t > touch; say.className = "toast" + (on ? " hit" : ""); say.textContent = on ? "Collision logged. Nothing broken." : ""; };
    const run = now => { t = (now - t0) / 1000; paint(); raf = t < 4.6 ? requestAnimationFrame(run) : 0; };
    const play = () => { cancelAnimationFrame(raf); t0 = performance.now(); raf = requestAnimationFrame(run); };
    btn.addEventListener("click", play); new ResizeObserver(paint).observe(cv);
    new IntersectionObserver(e => { if (e[0].isIntersecting && !done && !calm.matches) { done = true; play(); } }, { threshold: 0.5 }).observe(cv);
  }
})();
