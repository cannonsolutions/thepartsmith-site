// Page motion for The Partsmith. Everything here is an extra: with no script or no 3D the page still reads in full.
(() => {
  document.documentElement.classList.add("js");
  const $ = s => document.querySelector(s), all = s => [...document.querySelectorAll(s)];
  // add ?calm or ?flat to the address to see the reduced-motion page or the page without 3D. ?motion plays everything on a computer set to reduce motion
  const calm = (matchMedia("(prefers-reduced-motion: reduce)").matches && location.search !== "?motion") || location.search === "?calm", flat = location.search === "?flat";
  if (calm) { document.documentElement.classList.add("calm"); const a = document.createElement("a"); a.className = "motion"; a.href = "?motion"; a.textContent = "Turn on motion"; $(".hero").append(a); }
  const Stage = c => { let s = null; if (!flat) try { s = window.PartStage && PartStage(c); } catch (e) { console.warn("3D is off:", e.message); } if (s) return s;      // a graphics fault never stops the page
    const i = new Image(); i.src = `img/${c.dataset.part || "hinge"}.jpg`; i.alt = c.getAttribute("aria-label").replace(/ Drag it.*/, ""); i.className = "still"; i.id = c.id; c.replaceWith(i); return null; };
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, t) => a + (b - a) * t, ease = t => 1 - Math.pow(1 - t, 3), inOut = t => t * t * (3 - 2 * t), $id = id => document.getElementById(id);
  const RAD = Math.PI / 180, LIGHT = "#a4abb4", DARK = "#2a2e35", HOT = "#e8701a";

  // The hinge from its five pieces. `deg` = plate angle (55 rest, 0 straight, -55 far stop).
  // How far the arm's edge holds the cup from the pin, every 15 degrees from -60 to 60 (cam_tab in designs/hinge_at.scad).
  const CAM = [6.621, 6.749, 6.775, 6.605, 6.279, 5.977, 5.514, 4.998, 4.359], cup = deg => { const u = clamp((deg + 60) / 15, 0, 7.999), i = Math.floor(u); return 3.329 - mix(CAM[i], CAM[i + 1], u - i); };
  const hinge = (deg, body = LIGHT, arm = DARK) => [
    { id: "h_body", color: body, L: [0, 0, 0] },
    { id: "h_arm", color: arm, ang: deg * RAD, L: [0, 0, 7.15] },
    { id: "h_pin", color: HOT, L: [0, 0, 7.15] },
    { id: "h_cup", color: "#aab0b8", L: [0, 2.425, cup(deg)] },
    { id: "h_spring", color: "#d3d2ce", metal: 1, L: [0, 2.425, -18.75] }];
  // The same pieces going together in the order you'd really do it, u = 0 apart .. 1 built: the spring goes up and over into its hole,
  // the cup follows, the plate comes down, the pin slides in last. Each path stays clear of the others (checked against the CAD).
  const build = u => { const k = (a, b) => inOut(clamp((u - a) / (b - a))), h = hinge(18 * (1 - k(.52, .66))), hop = (side, low, top, end, t) => [-side * (1 - k(t + .09, t + .22)), 2.425, low + (top - low) * k(t, t + .12) + (end - top) * k(t + .20, t + .36)];
    h[1].L[2] += 30.5 * (1 - k(.54, .78)); h[2].L = [28 * (1 - k(.78, .97)), 0, 7.15 + 4 * (1 - k(.5, .74))]; h[3].L = hop(23, -11, 17.2, -2.95, .20); h[4].L = hop(23, 3, 15, -18.75, .02); return h; };
  const BOX = { c: [0, 1, 6], r: 30, h: 34, z0: -21 };

  // reveal headings once
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .35 });
  all("h2").forEach(h => io.observe(h));                  // the opening headline shows by itself, in style.css

  // tween(ms, fn): runs fn(0..1); jumps to the end when motion is reduced
  const tween = (ms, fn, done) => { if (calm) { fn(1); done && done(); return; } let t0; const f = t => { t0 = t0 ?? t; const k = clamp((t - t0) / ms); fn(k); k < 1 ? requestAnimationFrame(f) : done && done(); }; requestAnimationFrame(f); };
  // glide(fn, rate, n): n numbers that ease toward a goal, starting and stopping gently, at the same speed on 60 Hz and 120 Hz screens
  const glide = (fn, rate, n = 1, eps = .0004) => { const zero = () => Array(n).fill(0); let goal = zero(), mid = zero(), at = zero(), raf = 0, last = 0;
    const step = t => { const k = 1 - Math.exp(-rate * Math.min(.05, last ? (t - last) / 1000 : 1 / 60)); last = t; let far = false;
      for (let i = 0; i < n; i++) { mid[i] = mix(mid[i], goal[i], k); at[i] = mix(at[i], mid[i], k); if (Math.abs(goal[i] - at[i]) + Math.abs(goal[i] - mid[i]) > eps) far = true; else at[i] = mid[i] = goal[i]; }
      raf = far ? requestAnimationFrame(step) : 0; if (!far) last = 0; fn(at); };
    return { to(g) { goal = g; raf = raf || requestAnimationFrame(step); }, jump(g) { goal = [...g]; mid = [...g]; at = [...g]; fn(at); } }; };
  // follow(section, fn): fn(progress 0..1) while the section is pinned, eased. Returns a redraw.
  const follow = (el, fn, still) => { if (calm) { fn(still); return () => fn(still); } let was = -1, now = 0;
    const goal = () => { const r = el.getBoundingClientRect(); return clamp(-r.top / Math.max(1, r.height - innerHeight)); }, g = glide(([p]) => fn(now = p), 18);
    addEventListener("scroll", () => { const p = goal(); if (p !== was) g.to([was = p]); }, { passive: true }); addEventListener("resize", () => g.jump([was = goal()])); g.jump([was = goal()]); return () => fn(now); };
  // prep(el, fn): sets a 3D scene up once, just before it scrolls into view or in a quiet moment after the opening, so nothing stalls mid-scroll
  const waiting = [], quiet = window.requestIdleCallback || (f => setTimeout(f, 60)), near = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting && soon.push(e.target.prep)); if (soon.length) requestAnimationFrame(nextUp); }, { rootMargin: "25% 0px" });
  const soon = [], nextUp = () => { const f = soon.shift(); if (f) { f(); requestAnimationFrame(nextUp); } };          // one scene per frame
  const prep = (el, fn) => { let done = false; const run = el.prep = () => { if (done) return; done = true; near.unobserve(el); fn(); }; near.observe(el); waiting.push(run); return run; };
  const drain = () => { const f = waiting.shift(); if (f) { f(); quiet(drain); } };

  // grab(canvas, v, show): drag or arrow keys change v.yaw and v.pitch; a flick keeps it turning. Returns a function that lets go.
  const grab = (c, v, show, free) => { let vel = 0, drag = null, spin = 0, last = 0; const ac = new AbortController(), on = (t, f) => c.addEventListener(t, f, { signal: ac.signal }), tip = d => v.pitch = clamp(v.pitch + d, -.9, 1.1);
    const halt = () => { cancelAnimationFrame(spin); spin = 0; vel = 0; };
    const roll = t => { const dt = Math.min(.05, (t - last) / 1000); last = t; v.yaw += vel * dt; vel *= Math.exp(-3.4 * dt); show(); spin = Math.abs(vel) > .03 ? requestAnimationFrame(roll) : 0; };
    const drop = e => { if (!drag) return; const still = e.timeStamp - drag[2] > 70; drag = null; if (calm || still) return halt(); last = performance.now(); spin = requestAnimationFrame(roll); };
    on("pointerdown", e => { halt(); drag = [e.clientX, e.clientY, e.timeStamp]; c.setPointerCapture(e.pointerId); });
    on("pointermove", e => { if (!drag) return; const dx = e.clientX - drag[0], dy = e.clientY - drag[1], dt = Math.max(4, e.timeStamp - drag[2]) / 1000; drag = [e.clientX, e.clientY, e.timeStamp]; v.yaw += dx * .008; vel = clamp(mix(vel, dx * .008 / dt, .4), -9, 9); if (free || e.pointerType === "mouse") tip(dy * .006); show(); });
    on("pointerup", drop); on("pointercancel", drop);
    on("keydown", e => { const k = { ArrowLeft: [-.15, 0], ArrowRight: [.15, 0], ArrowUp: [0, -.12], ArrowDown: [0, .12] }[e.key]; if (k) { e.preventDefault(); halt(); v.yaw += k[0]; tip(k[1]); show(); } });
    return () => { ac.abort(); halt(); }; };

  // 1. Hero: the drawing prints solid, then you can grab it
  const hc = $("#hero"), hero = Stage(hc); if (!hero) $(".hint").remove();
  if (hero) { const v = { yaw: .9, pitch: .2 }; let open = 38;
    const place = () => innerWidth <= 760 ? { x: .06, y: .46, size: Math.min(.46, innerHeight * .193 / innerWidth) } : innerWidth < innerHeight ? { x: .3, y: .1, size: .4 } : { x: .36, y: .02, size: .47 };
    const show = o => hero.set({ ...BOX, ...place(), items: hinge(open), tilt: 0, ...v, rim: "#ff9226", ink: "#e7eaee", glow: "#ff8a35", thick: 1.3, ...o });
    let held = false; hc.addEventListener("pointerdown", () => held = true, { once: true });      // a grab takes over from the opening turn
    show({ H: 0 }); tween(2600, k => { if (!held) v.yaw = mix(2.5, .9, ease(k)); show({ H: k < 1 ? clamp((k - .08) / .86) : 1 }); }, () => quiet(drain));
    addEventListener("resize", () => show()); grab(hc, v, show);
    if (!calm) { let was = 0; const g = glide(([p]) => { open = mix(38, -20, p); show(); }, 20); addEventListener("scroll", () => { const p = clamp(scrollY / innerHeight); if (p !== was) g.to([was = p]); }, { passive: true }); }
  } else setTimeout(drain);
  // the pencilled word: starts as it is on the page, types two more things, then comes back to the first; over in under 5 seconds
  const word = $("#word"), words = ["turntable", "wall", "diecast cars", "turntable"];
  if (!calm) { let i = 0, n = words[0].length, back = true;
    const type = () => { const w = words[i]; n += back ? -1 : 1; word.textContent = w.slice(0, n); let ms = back ? 18 : 48;
      if (!back && n === w.length) { if (i === words.length - 1) return; back = true; ms = 520; } else if (back && !n) { back = false; i++; ms = 90; } setTimeout(type, ms); };
    setTimeout(type, 1300); }

  // 2. Cards print as they arrive, then the card and its part turn toward the cursor, sideways and up and down
  // `off` centers a part by its outline: right and up, as a share of the picture
  const cards = { hinge: { ...BOX, items: hinge(30), tilt: 0, yaw: .8, pitch: .25, size: .4 }, 75457: { id: "75457", tilt: 0, yaw: Math.PI - .55, pitch: .28, size: .45, off: [-.1, .015] }, 10318: { id: "10318", yaw: -.6, pitch: .3, size: .45, off: [-.195, -.115] }, diecast: { id: "diecast", yaw: -.65, pitch: .22, size: .46 }, spacers: { id: "spacers", tilt: 0, yaw: -.38, pitch: .82, size: .47, off: [-.07, .02] } }, stages = {}; let now = null; // now = the open close-up
  const setup = {}, level = {};                          // per part: build its 3D scene now; ease its card flat
  all("[data-part]").forEach((c, i) => { const id = c.dataset.part, o = cards[id], l = c.parentElement; setup[id] = prep(c, () => { const s = Stage(c); let a = [0, 0], spin = .9;
    const pose = () => { if (s && (!now || now.el !== c)) s.set({ yaw: o.yaw + spin + a[0] * .8, pitch: o.pitch + a[1] * .7 }); };
    if (s) { stages[id] = s; s.set({ color: "#3b4048", ...o, H: .5, thick: 1 }); s.draw(); s.set({ H: 0 }); pose();
    new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); setTimeout(() => tween(1700, k => { if (!s.done) s.set({ H: mix(k, inOut(k), .5) }); spin = (1 - ease(k)) * .9; pose(); }), calm ? 0 : (i % 4) * 60); } }, { threshold: .4 }).observe(c); }
    if (calm || !matchMedia("(hover: hover)").matches) return;
    const g = glide(p => { a = [...p]; l.style.transform = a[0] || a[1] ? `rotateY(${a[0] * 9}deg) rotateX(${-a[1] * 7}deg)` : ""; pose(); }, 20, 2, .002); level[id] = () => g.to([0, 0]);
    // measured on the grid cell, which doesn't tilt, so the card can't chase its own edge; the picture is the square at its top
    l.addEventListener("pointermove", e => { if (now) return; const r = l.parentElement.getBoundingClientRect(); g.to([clamp((e.clientX - r.left) / r.width) - .5, clamp((e.clientY - r.top) / r.width) - .5]); });
    l.addEventListener("pointerleave", level[id]); }); });

  // How each part is used, as a short 3D story. T runs 0..3, one unit per step. Room frame: wall at y = 0, viewer at -y, z up, in mm.
  // Our parts are the real CAD. Everything named u_... is a stand-in of our own from site/stand_ins.py or site/use_shapes.scad.
  const part = (T, a, b) => inOut(clamp((T - a) / (b - a))), X3 = (a, b) => { const o = []; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) o.push(a[r * 3] * b[c] + a[r * 3 + 1] * b[c + 3] + a[r * 3 + 2] * b[c + 6]); return o; };
  const HUNG = [-1, 0, 0, 0, -1, 0, 0, 0, 1], OUT = [1, 0, 0, 0, 0, -1, 0, 1, 0], BED = [-1, 0, 0, 0, 0, -1, 0, -1, 0], c15 = Math.cos(15 * RAD), s15 = Math.sin(15 * RAD), LEAN = [-1, 0, 0, 0, -c15, -s15, 0, -s15, c15];
  const INK = "#2b3037", STEEL = "#c4c8cd", WALL = "#dfe1e2", CLAY = "#b9bdc2";
  const wall = (w, h, z) => ({ id: "u_wall", color: WALL, far: 1, M: [w / 100, 0, 0, 0, 1, 0, 0, 0, h / 100], L: [0, 0, z], gloss: .7 });
  const screw = (x, y, z, k) => ({ id: "u_screw", color: STEEL, metal: 1, M: OUT, L: [x, y - (1 - k) * 45, z] });
  // camera path: [T, x, y, z, radius, yaw, pitch] stops, joined by one flowing curve that never overshoots a stop
  const cam = (T, K) => { let i = 0; while (i < K.length - 2 && T > K[i + 1][0]) i++; const h = K[i + 1][0] - K[i][0], u = clamp((T - K[i][0]) / h), get = (n, j) => j === 4 ? Math.log(K[n][4]) : K[n][j];
    const slope = (n, j) => (get(n + 1, j) - get(n, j)) / (K[n + 1][0] - K[n][0]), bend = (n, j) => { if (!n || n === K.length - 1) return 0; const a = slope(n - 1, j), b = slope(n, j); return a * b <= 0 ? 0 : 2 * a * b / (a + b); };
    const m = j => { const a = get(i, j), b = get(i + 1, j), u2 = u * u, u3 = u2 * u; return a + (b - a) * (3 * u2 - 2 * u3) + h * ((u3 - 2 * u2 + u) * bend(i, j) + (u3 - u2) * bend(i + 1, j)); };
    return { c: [m(1), m(2), m(3)], r: Math.exp(m(4)), yaw: m(5), pitch: m(6) }; };
  const USES = {
    diecast: T => { const P = 68, it = [wall(1900, 1500, 150), { id: "u_shelf", color: "#b08a62", gloss: .5, wood: 1 }, { id: "diecast", color: INK, M: BED, L: [0, 0, 70 * (1 - part(T, 0, .75))] }];
      const COATS = [["#d4560f", "#f1f1ef"], ["#e9eaea", "#1f4f9c"], ["#1d3f73", "#e8e9ea"], ["#1d4a34", "#e2b23a"], ["#a01418", "#f1f1ef"]];        // paint, stripes
      const car = (i, k) => { if (k <= 0) return; const over = 1 - part(k, 0, .7), down = 1 - part(k, .55, 1), L = [0, -10 - over * 230, 62 + i * P + down * 16 + over * 20], [paint, second] = COATS[i];
        for (const [id, c, gloss, x] of [["car", paint, .34, "coat"], ["stripe", second, .34, "coat"], ["rim" + i, "#0e1013", .34, "coat"], ["num" + i, i === 1 ? "#d4560f" : "#f4f4f2", .34, "coat"], ["dark", "#111316", .45], ["tyres", "#141517", .62], ["rims", "#c3c7cb", .26, "metal"], ["brakes", "#6a6f75", .4, "metal"], ["grips", "#d4560f", .3, "coat"], ["lamps", "#d6dadd", .16, "metal"], ["tails", "#a3120f", .12, "coat"], ["inside", "#202327", .6], ["cage", "#aeb3b8", .3, "metal"], ["glass", "#0a0d10", .06, "glass"], ["lens", "#dfe6ea", .06, "glass"]]) it.push({ id: "u_" + id, color: c, gloss, fine: .45, [x || "plain"]: 1, M: LEAN, L, ...(id === "glass" ? { a: .5 } : id === "lens" ? { a: .22 } : {}) }); };
      for (const i of [0, 1, 2]) car(i, clamp((T - 1 - i * .26) / .46));
      for (const i of [0, 1]) { const k = clamp((T - 2 - i * .14) / .36); if (k > 0) { it.push({ id: "tier", color: INK, M: HUNG, L: [0, 0, (3 + i) * P + 120 * (1 - part(k, 0, 1))] }); if (T > 2.4) for (const x of [-22, 22]) it.push(screw(x, -6, (3 + i) * P + 50.5, part(T, 2.4, 2.6))); } }
      for (const i of [3, 4]) car(i, clamp((T - 2.52 - (i - 3) * .12) / .36));
      return { items: it, ...cam(T, [[0, 0, -50, 105, 165, -.62, .22], [1, 0, -50, 105, 165, -.5, .2], [2, 0, -55, 115, 172, -.75, .14], [2.4, 0, -50, 178, 232, -.6, .16], [3, 0, -50, 178, 232, -.5, .16]]) }; },
    10318: T => { const a = 25 * RAD * part(T, .08, .55), t = [Math.cos(a), -Math.sin(a), 0, Math.sin(a), Math.cos(a), 0, 0, 0, 1], M = X3(OUT, t), it = [wall(9000, 5000, 0), { id: "10318", color: INK, M }, { id: "plug", color: INK, M, L: [0, -63, 0] }];
      for (const d of [90, 210, 330]) { const q = d * RAD + a; it.push(screw(39 * Math.cos(q), -6, 39 * Math.sin(q), part(T, .55, .9))); }
      if (T > 1.02) for (const [n, color, k] of [["jetbody", "#eef0f0", [32, 15.7, 9.6, 1]], ["jetwing", "#eef0f0", [32, 16, 3.2, 0]], ["jetstuds", "#eef0f0"], ["jetpods", "#d9dcde", [32, 16, 9.6, 0]], ["jetband", "#234a7a", [32, 16, 3.2, 0]], ["jetdark", "#14171b"]]) it.push({ id: "u_" + n, color, brick: k || [999, 999, 999, 0], fine: 1, gloss: .13, M, L: [0, -75 - 620 * (1 - part(T, 1.1, 1.9)), 0] });
      return { items: it, ...cam(T, [[0, 0, -35, 0, 78, -.55, .3], [1, 0, -35, 0, 78, -.45, .28], [1.4, 20, -60, 10, 520, -.5, .2], [2, 20, -60, 10, 520, -.35, .15], [3, 10, -62, 0, 330, -1.14, .16]]) }; },
    75457: T => { const lift = [0, .12].map(d => 90 * (1 - part(T, d, .42 + d))), it = [wall(4600, 3800, 215)], hull = T < 2 ? mix(.97, .1, part(T, 1.42, 1.85)) : T < 2.6 ? .1 * (1 - part(T, 2, 2.15)) : .97 * part(T, 2.68, 2.92);
      [["75457", 0, [10.5, 43], 23], ["clip", 322, [7, 37], 16]].forEach(([id, z, sz, gz], i) => { it.push({ id, color: INK, M: HUNG, L: [0, -lift[i], z] }); for (const x of [-34.1, 34.1]) for (const q of sz) if (T > .5) it.push(screw(x, -6, z + q, part(T, .5, .9)));
        if (T > 2) it.push({ id: "gate", color: "#d9691e", M: BED, L: [26.6 + 90 * (1 - part(T, 2.12, 2.5)), -21.3, z + gz + 6] }); });
      if (T > 1) { const L = [0, -330 * (1 - part(T, 1.05, 1.85)), 0]; it.push({ id: "u_frame", color: CLAY, M: HUNG, L }); if (hull > .01) for (const [n, color, k] of [["hull", "#8d949a", [64, 16, 3.2, 2]], ["trench", "#3c4146"], ["bits", "#8d949a"], ["dark", "#596066"], ["studs", "#8d949a"], ["tubes", "#33383d"], ["glow", "#e8701a"]]) it.push({ id: "u_ship" + n, color, brick: k || [999, 999, 999, 2], fine: .8, gloss: .16, a: hull, whole: 1, M: HUNG, L }); }
      return { items: it, ...cam(T, [[0, 0, -20, 183, 235, -.6, .2], [1, 0, -20, 183, 235, -.5, .16], [1.3, 0, -90, 205, 800, -.62, .12], [1.5, 0, -90, 205, 800, -.62, .12], [2, 0, -40, 200, 262, -.78, .14], [2.15, 0, -22, 34, 80, .62, .42], [2.62, 0, -22, 34, 80, .55, .4], [3, 0, -90, 205, 800, -.75, .1]]) }; },
    // x runs along the arm, the headshell's underside is z = 0. Screws come out, the cartridge drops, a 3 mm spacer slides in, all three close up.
    spacers: T => { const gap = 13 * part(T, .42, .9) - 10 * part(T, 2, 2.35), out = 18 * (part(T, .05, .42) - part(T, 2.4, 2.85)), k = part(T, 1.1, 1.75), M = [0, -1, 0, 1, 0, 0, 0, 0, 1];
      const it = [{ id: "u_headshell", color: "#c4c8cd", metal: 1, gloss: .3 }, { id: "u_armtube", color: "#c4c8cd", metal: 1, gloss: .22 }, { id: "u_cart", color: "#3a4048", gloss: .3, L: [0, 0, -gap] }, { id: "u_carttip", color: "#a9afb7", gloss: .3, L: [0, 0, -gap] }];
      for (const y of [-6.35, 6.35]) it.push({ id: "u_cartscrew", color: STEEL, metal: 1, L: [0, y, 2.4 + out] });
      if (T > 1) it.push({ id: "spacer", color: "#d9691e", M, L: [0, -70 * (1 - k), -3 - (gap - 3) * .5] });
      return { items: it, ...cam(T, [[0, 4, 0, -3, 27, -.6, .32], [1, 4, 0, -3, 31, -.5, .3], [2, 2, -2, -4, 29, -.72, .3], [3, 3, 0, -4, 25, -.35, .16]]) }; },
    hinge: T => { const deg = 55 * (1 - part(T, 2.1, 2.8)), drop = 46 * (1 - part(T, .15, .75)), it = [["plinth", "#30353c"], ["platter", "#c4c8cd", 1], ["record", "#17191c"], ["label", "#d9691e"], ["tonearm", "#c4c8cd", 1]].map(([n, color, metal]) => ({ id: "u_" + n, color, metal, gloss: .35 }));
      for (const x of [-150, 150]) for (const p of hinge(deg)) it.push({ ...p, L: [p.L[0] + x, p.L[1], p.L[2] + drop] });
      if (T > 1) { const a = deg * RAD, k = 170 * (1 - part(T, 1.1, 1.8)); it.push({ id: "u_lid", color: "#c3ccd6", a: .2 * part(T, 1.02, 1.3), ang: a, gloss: .12, L: [0, -Math.sin(a) * k, 7.15 + Math.cos(a) * k] }); }
      return { items: it, ...cam(T, [[0, 150, 0, 6, 62, 2.5, .42], [1, 150, 0, 2, 62, 2.35, .4], [1.5, 0, -140, 60, 330, .75, .34], [2, 0, -140, 80, 330, .6, .3], [3, 0, -120, 120, 335, .5, .22]]) }; } };

  // A closer look: the part lifts out of its card, live, and turns a little as it comes; a white sheet opens out from the card behind it.
  // The address changes too, so Back closes it and it can be shared.
  let ready = false;                                   // opened straight from a link: nothing to lift from, so it's simply there
  const SIZE = .47, EASE = "cubic-bezier(.2,0,0,1)", TURN = { hinge: .3, 75457: .24, 10318: -.22, diecast: .24, spacers: .2 }, front = id => ({ yaw: cards[id].yaw + TURN[id], pitch: cards[id].pitch + .03 }), home = id => ({ items: null, c: null, r: 0, h: 0, z0: 0, tilt: 1, round: .017, off: [0, 0], ...cards[id] });
  let shapes = null; const load = () => shapes = shapes || new Promise((ok, no) => { const j = document.createElement("script"); j.src = "shapes.js?v=223c2c6d85"; j.onload = ok; j.onerror = () => { shapes = null; j.remove(); no(); }; document.head.append(j); });
  const tabs = (d, on) => { d.classList.toggle("using", on); d.querySelectorAll(".views button").forEach((b, i) => b.setAttribute("aria-pressed", !!i === on)); d.querySelectorAll(".steps li button").forEach(b => b.removeAttribute("aria-current")); };
  // The move between card and panel. Every piece only slides, scales or fades, so the browser can keep it smooth.
  const fly = (n, open, done) => { const { id, d, el, ghost } = n, cell = ghost.closest("li").getBoundingClientRect(), D = d.getBoundingClientRect(), E = el.getBoundingClientRect(), ms = open ? 520 : 380;
    const s = stages[id], one = (s ? cards[id].size : 1) * cell.width, big = (s ? SIZE : 1) * Math.min(E.width, E.height), [ox, oy] = (s && cards[id].off || [0, 0]).map(o => o * cell.width / 2 * (1 - cards[id].size / SIZE)), dx = cell.left + cell.width / 2 - E.left - E.width / 2 + ox, dy = cell.top + cell.width / 2 - E.top - E.height / 2 - oy;
    // the backdrop rides on the sheet, so its edges always line up
    const X = cell.width / D.width, Y = cell.height / D.height, t0 = d.querySelector(".tint").getBoundingClientRect(), tint = `translate(${cell.left + (t0.left - D.left) * X - t0.left}px,${cell.top + (t0.top - D.top) * Y - t0.top}px) scale(${X},${Y})`;
    const plain = { opacity: 1, transform: "none", backgroundColor: "#fff" }, rest = f => Object.fromEntries(Object.keys(f).map(k => [k, plain[k]]));
    const go = (q, from, wait = 0, len = ms, easing = EASE) => { const t = q.nodeType ? q : d.querySelector(q); return t && t.animate(open ? [from, rest(from)] : [rest(from), from], { duration: len, delay: wait, easing, fill: "both" }); }, late = open ? 290 : 0, quick = open ? 240 : 110, sheet = open ? 420 : 380;
    const a = n.anims = [go(".sheet", { transform: `translate(${cell.left - D.left}px,${cell.top - D.top}px) scale(${X},${Y})` }, 0, sheet), s && go(".sheet", { backgroundColor: "#eef0f2" }, 0, sheet), go(".sheet", { opacity: 0 }, open ? 0 : 230, open ? 90 : 150, "linear"), go(".scrim", { opacity: 0 }, 0, ms, "ease"), go(".tint", { transform: tint }, 0, sheet), s ? go(".tint", { opacity: 0 }, open ? 120 : 0, open ? 400 : 200, "ease") : go(".steps", { opacity: 0 }, late, quick, "ease"),
      go(el, { transform: `translate(${dx}px,${dy}px) scale(${one / big})` }), go(".views", { opacity: 0 }, late, quick, "ease"), go(".turns", { opacity: 0 }, late, quick, "ease"), go(".shut", { opacity: 0 }, late, quick, "ease"), go(".facts", { opacity: 0, transform: open ? "translateY(18px)" : "none" }, late, open ? 320 : 110, open ? "cubic-bezier(.2,.7,.2,1)" : "ease")].filter(Boolean);
    Promise.all(a.map(x => x.finished)).then(() => { if (n.anims === a) { open && a.forEach(x => x.cancel()); n.anims = null; done && done(); a.forEach(x => x.cancel()); } }, () => {}); };
  const back = () => { if (!now) return; const n = now, { id, el, ghost, d } = n, s = stages[id]; now = null; n.free && n.free(); el.style.opacity = ""; tabs(d, false); ghost.replaceWith(el); el.removeAttribute("tabindex"); if (s) { s.set(home(id)); s.draw(); } n.tidy && n.tidy(); };
  const look = (id, push, use) => { const d = $id("look-" + id), b = $(`[data-open="${id}"]`); if (now && now.closing) end(); if (!d || now) return; setup[id](); const card = b.closest(".lean"), el = card.firstElementChild, s = stages[id];
    if (push) history.pushState({ look: id }, "", "#look-" + id);
    const ghost = document.createElement("div"); ghost.className = "ghost"; el.replaceWith(ghost); d.querySelector(".tint").after(el); d.showModal(); const n = now = { id, d, b, el, ghost };
    level[id] && level[id](); d.scrollTop = 0; d.querySelector(".facts").scrollTop = 0;
    const move = ready && !calm; if (s) { el.tabIndex = 0; s.done = true; s.set({ H: 1, size: SIZE }); views(n, s, use, move); s.draw(); }
    const settled = () => setTimeout(() => now === n && s && load().then(() => now === n && n.warm && n.warm(), () => {}), move ? 160 : 0);
    if (move) fly(n, true, settled); else settled(); };
  const end = () => { if (!now) return; const { d, b } = now, a = now.anims || []; now.anims = null; back(); d.close(); a.forEach(x => x.cancel()); b.focus({ preventScroll: true }); };
  // Closing part way through opening just runs the same move backwards
  const shut = () => { const n = now; if (!n || n.closing) return; n.closing = true; if (calm) return end(); const going = n.anims;
    (n.home || ((fresh, then) => then()))(!going, () => { if (now !== n) return; if (going) { n.anims = [...going]; const a = n.anims; a.forEach(x => x.reverse()); Promise.all(a.map(x => x.finished)).then(() => now === n && end(), () => {}); } else fly(n, false, () => now === n && end()); }); };
  // The close-up's two views. "The part" is the card's part, larger. "In use" plays the story once; a step plays again when pressed.
  const views = (n, s, use, move) => { const { id, d, el } = n, rest = front(id), v = move ? { yaw: s.v.yaw, pitch: s.v.pitch } : { ...rest }, [one, two] = d.querySelectorAll(".views button"), steps = [...d.querySelectorAll(".steps li button")], ac = new AbortController(), on = (t, e, f) => t.addEventListener(e, f, { signal: ac.signal });
    let using = false, held = false, T = 0, stopAt = 3, last = 0, raf = 0, turn = 0, slide = 0;
    // on a phone the buttons sit over the top 58 px of the picture, so the scene is drawn a little smaller and lower, clear of them
    const room = () => { const h = innerHeight * .46, k = innerWidth <= 760 ? Math.min(.4, 58 / h) : 0; return { size: SIZE * (1 - k), off: [0, -k] }; };
    const show = () => { if (!using) return s.set(v); const { yaw, pitch, ...f } = USES[id](T); if (!held) { v.yaw = yaw; v.pitch = pitch; }
      if (id !== "hinge" && id !== "spacers") v.yaw = clamp(v.yaw, -1.35, 1.35); v.pitch = clamp(v.pitch, -.35, 1.1);                 // stay on the room side of the wall
      s.set({ ...f, tilt: 0, round: .012, ...room(), ...v }); };
    // swing(to, ms): turns the part to a new angle, gently at both ends
    const swing = (to, ms, soft = inOut) => { cancelAnimationFrame(slide); if (calm) { Object.assign(v, to); return show(); } const from = { ...v }; let t0; const f = t => { t0 = t0 ?? t; const k = clamp((t - t0) / ms), e = soft(k); for (const q in to) v[q] = mix(from[q], to[q], e); show(); if (k < 1) slide = requestAnimationFrame(f); }; slide = requestAnimationFrame(f); };
    const mark = i => steps.forEach((b, j) => j === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current"));
    const pause = d.querySelector(".pause"), stop = () => { cancelAnimationFrame(raf); raf = 0; pause.textContent = "Play"; };
    const run = t => { T = Math.min(stopAt, T + (last ? Math.min(250, t - last) : 0) / 2800); last = t; mark(Math.min(stopAt - 1, Math.floor(T))); show(); if (T < stopAt) raf = requestAnimationFrame(run); else stop(); };
    const start = to => { cancelAnimationFrame(raf); stopAt = to; last = 0; pause.textContent = "Pause"; raf = requestAnimationFrame(run); };
    const play = (from, to) => { held = false; mark(from); if (calm) { T = to; return show(); } T = from; start(to); };
    // dip(fn): fades the picture out, changes it, fades it back, so a change of scene never jumps
    const dip = (fn, wait) => { const me = ++turn; el.style.opacity = 0; Promise.all([wait, new Promise(r => setTimeout(r, calm ? 0 : 170))]).then(() => { if (me !== turn || now !== n) return; fn(); s.draw(); el.style.opacity = ""; }, () => { if (me === turn) el.style.opacity = ""; }); };
    const replay = (from, to) => { if (calm || (!held && Math.abs(T - from) < .02)) return play(from, to); stop(); mark(from); dip(() => { held = false; T = from; show(); play(from, to); }); };
    on(pause, "click", () => raf ? stop() : T < 3 ? start(3) : replay(0, 3));
    // buttons that turn the part, for anyone who can't drag
    d.querySelectorAll(".turns button").forEach((b, i) => on(b, "click", () => { held = true; swing({ yaw: v.yaw + (i ? .6 : -.6) }, 380, ease); }));
    const go = to => dip(() => { stop(); cancelAnimationFrame(slide); using = to; held = false; tabs(d, to);
      history.replaceState(history.state, "", `#look-${id}${to ? "-use" : ""}`); if (to) { if (calm) { T = 3; show(); } else { T = 0; show(); play(0, 3); } } else { Object.assign(v, rest); s.set({ ...home(id), H: 1, size: SIZE, ...v }); } }, to ? load() : 0);
    on(one, "click", () => using && go(false)); on(two, "click", () => using || go(true)); steps.forEach((b, i) => on(b, "click", () => using && replay(i, i + 1)));
    on(el, "pointerdown", () => { held = true; cancelAnimationFrame(slide); }); on(el, "keydown", e => { if (e.key.startsWith("Arrow")) { held = true; cancelAnimationFrame(slide); } });
    const free = grab(el, v, show, true); show(); if (move) swing(rest, 620, ease); if (use) go(true);
    // builds the In use shapes one at a time in quiet moments, so the story starts without a hitch
    n.warm = () => { const ids = [...new Set([.5, 1.4, 1.95, 2.5, 3].flatMap(t => USES[id](t).items.map(x => x.id)))], next = () => { if (now === n && ids.length) { s.warm(ids.shift()); quiet(next); } }; quiet(next); };
    // home(fresh, then): back to the card's own view, the short way round
    n.home = (fresh, then) => { free(); stop(); ac.abort(); const was = using; turn++; const settle = () => { const c = cards[id], full = Math.PI * 2; v.yaw = c.yaw + ((v.yaw - c.yaw + Math.PI) % full + full) % full - Math.PI; swing({ yaw: c.yaw, pitch: c.pitch }, fresh ? 340 : 260); then(); };
      if (!was) { el.style.opacity = ""; return settle(); }
      el.style.opacity = 0; d.querySelector(".steps").classList.add("gone"); setTimeout(() => { if (now !== n) return; using = false; tabs(d, false); Object.assign(v, rest); s.set({ ...home(id), H: 1, size: SIZE, ...v }); s.draw(); el.style.opacity = ""; settle(); }, 150); };
    n.tidy = () => d.querySelector(".steps").classList.remove("gone");
    n.free = () => { turn++; stop(); cancelAnimationFrame(slide); ac.abort(); free(); }; };
  const leave = () => { if (!now || now.leaving) return; now.leaving = true; if (history.state && history.state.look) history.back(); else { history.replaceState(null, "", location.pathname + location.search); shut(); } };
  const chev = p => `<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="${p}" fill="none" stroke="currentColor" stroke-width="2.5"/></svg>`;
  all(".look").forEach(d => { d.insertAdjacentHTML("afterbegin", `<div class="scrim"></div><div class="sheet"></div>`); d.querySelector(".show").insertAdjacentHTML("afterbegin", `<div class="tint"></div>`);
    const t = document.createElement("div"); t.className = "turns"; t.innerHTML = `<button type="button" aria-label="Turn left">${chev("M15 5l-7 7 7 7")}</button><button type="button" aria-label="Turn right">${chev("M9 5l7 7-7 7")}</button>`; t.append(d.querySelector(".turn-hint")); d.querySelector(".show").append(t);
    const b = document.createElement("button"); b.type = "button"; b.className = "pause"; b.textContent = "Play"; d.querySelector(".steps").append(b); });
  all("[data-open]").forEach(b => b.addEventListener("click", () => look(b.dataset.open, true)));
  all(".look").forEach(d => { d.querySelector(".shut").addEventListener("click", leave); d.addEventListener("cancel", e => { e.preventDefault(); leave(); }); d.addEventListener("close", () => { if (now && now.d === d && !d.open) end(); }); d.addEventListener("click", e => { if (e.target === d || e.target.className === "scrim") leave(); }); });
  const fromHash = () => { const m = /^#look-(.+?)(-use)?$/.exec(location.hash); if (m && cards[m[1]]) look(m[1], false, !!m[2]); else shut(); };     // "-use" at the end opens the In use view
  addEventListener("popstate", fromHash); fromHash(); ready = true;

  // 3. The dial: 0 at the top, plate as the hand
  const NS = "http://www.w3.org/2000/svg", face = $("#face"), add = (n, a, t) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); if (t) e.textContent = t; face.append(e); return e; };
  const at = (d, r) => [Math.sin(d * RAD) * r, -Math.cos(d * RAD) * r].map(v => +v.toFixed(2));
  add("circle", { r: 292 });
  for (let d = -180; d < 180; d += 5) { const big = d % 15 === 0, [x1, y1] = at(d, 284), [x2, y2] = at(d, big ? 266 : 274); add("line", { x1, y1, x2, y2, ...(big ? {} : { class: "minor" }) }); if (d % 30 === 0) { const [x, y] = at(d, 244); add("text", { x, y }, Math.abs(d) + "°"); } }
  const arc = add("path", { d: "" }), deg = $("#deg"), pos = $("#pos");
  let turn = null; const swung = follow($("#hinge"), p => { const a = mix(55, -55, inOut(clamp((p - .08) / .84))), r = 279, [x1, y1] = at(55, r), [x2, y2] = at(a, r);
    arc.setAttribute("d", `M${x1} ${y1}A${r} ${r} 0 0 0 ${x2} ${y2}`); deg.textContent = Math.round(Math.abs(a)) + "°"; pos.textContent = a > 40 ? "rest" : Math.abs(a) < 9 ? "straight" : a < -46 ? "far stop" : "\u00a0";
    if (turn) turn.set({ items: hinge(a, "#c9ced5", "#2b3038"), c: [0, 0, 7.15], r: 34, h: 40, z0: -22, tilt: 0, yaw: Math.PI / 2, pitch: 0, size: .4, H: 1 }); }, .08);
  prep($("#turn"), () => { turn = Stage($("#turn")); if (turn) { swung(); turn.draw(); } });

  // 4. Pieces drift apart, then come together
  let fl = null; const seed = i => { const x = Math.sin(i * 127.1 + 3.7) * 43758.5453; return x - Math.floor(x); };
  const turnM = (a, b) => { const ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b); return [ca, -sa * cb, sa * sb, sa, ca * cb, -ca * sb, 0, sb, cb]; };
  // Loose pieces float all around the hinge: spring, cup, pin, over and over. Each has its own spot on screen [across, up, how far behind], picked so that
  // it stays clear of the real pieces, and of the others, through the whole scroll. They all drift up at one speed (.34 in all), so they never meet.
  const SPOTS = [[[-1.08, -0.53, -2.4], [-0.82, -0.05, -3.9], [0.42, -1.01, -3.6], [0.74, 0.18, -4.1], [0.61, 0.92, -2.3], [-0.71, 0.74, -2.7], [-1.32, -0.87, -3], [0.57, -0.25, -3.6], [-0.62, -0.65, -5.6], [-0.06, 0.92, -4.4], [-0.67, -0.95, -4], [0.79, -0.79, -2.1], [-0.35, -1.02, -2.2], [0.1, -0.97, -3.6], [0.66, 0.55, -3], [0.4, -0.6, -2.1], [-0.82, 0.21, -1.5], [-0.96, -0.99, -4.7]],
    [[0.63, 0.63, -1.6], [-0.58, -0.98, -2.6], [0.75, -1.27, -2.9], [-0.71, -0.43, -2.1], [0.8, -0.98, -1.9], [0.05, -1.55, -1.6], [0.79, -0.62, -3], [0.51, -1.58, -1.9], [-0.77, 0.7, -1.9]]], REACH = [8.7, 4.9, 9.3];          // laptop, phone; how far each kind reaches from its middle
  // ...and any that would sit behind the words or be cut by the screen's edge is left out
  const sink = small => !small ? .06 : innerHeight < 740 ? .34 : .22;          // how far below the middle the hinge sits; lower on short phones, clear of the words
  const roomy = small => { const box = $("#float").getBoundingClientRect(), w = box.width / 2, h = box.height / 2, px = (small ? .5 : .45) * Math.min(box.width, box.height), words = [...document.querySelectorAll(".piece-text h2, .piece-text p")].map(e => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); });
    return SPOTS[+small].map((s, i) => [i, ...s]).filter(([i, x, y, z]) => { const r = REACH[i % 3] / (small ? 44 : 38) * 6.5 / (6.5 - z) * px, X = w * (small ? 1 : 1.43) + x * px, hi = h * (1 + sink(small)) - (y + .17) * px - r, lo = hi + .34 * px + 2 * r;
      return X > r && X + r < 2 * w && !words.some(b => X - r < b.right - box.left + 14 && X + r > b.left - box.left - 14 && hi < b.bottom - box.top + 14 && lo > b.top - box.top - 14); }); };
  let spots = null; addEventListener("resize", () => spots = null);
  const drift = follow($("#pieces"), p => { if (!fl) return; const u = clamp((p - .1) / .74), out = 1 - inOut(clamp((u - .45) / .5)), small = innerWidth <= 760, yaw = mix(.95, .35, p); spots = spots || roomy(small);
    const bits = spots.map(([i, x, y, z]) => ({ far: 1, id: ["h_pin", "h_cup", "h_spring"][i % 3], metal: i % 3 === 2, color: ["#6b3410", "#33373e", "#6d6c6a"][i % 3], M: turnM(seed(i) * 6 + p * 2.4 * (seed(i + 9) - .5), seed(i + 20) * 6 + p * 3 * (seed(i + 40) - .3)), view: [x, y + (p - .5) * .34, z] }));
    fl.set({ ...BOX, c: [0, 1, mix(6, 19, out)], items: [...build(u), ...bits], r: small ? mix(44, 58, out) : mix(38, 50, out), tilt: 0, yaw, pitch: mix(.28, .12, p), rim: "#ff9226", H: 1, ...(small ? { x: 0, y: -sink(1), size: .5 } : { x: .43, y: -sink(0), size: .45 }) }); }, .45);
  prep($("#float"), () => { fl = Stage($("#float")); if (fl) { drift(); fl.draw(); } });

  // 5. The packing slip feeds out of the slot
  const slip = $("#slip");
  if (!calm) { slip.style.transform = "translateY(-101%)"; new IntersectionObserver((es, ob) => { if (es[0].isIntersecting) { ob.disconnect(); tween(2600, k => { const s = Math.floor(k * 26) / 26, j = clamp((k * 26 % 1) * 2.2); slip.style.transform = `translateY(${-101 * (1 - Math.min(1, s + j / 26))}%)`; }); } }, { threshold: .6 }).observe($(".slot")); }

  // top bar: dark text over the light sections; phone menu closes after a tap
  const bar = $(".bar"), light = [$("#parts"), $("#hinge"), $("#orders")], tone = () => { bar.classList.toggle("solid", scrollY > 60); bar.classList.toggle("on-light", light.some(s => { const r = s.getBoundingClientRect(); return r.top < 34 && r.bottom > 34; })); };
  addEventListener("scroll", tone, { passive: true }); tone();
  const menu = $(".menu"); menu.addEventListener("click", e => { if (e.target.closest("a")) menu.open = false; });
  addEventListener("keydown", e => { if (e.key === "Escape" && menu.open) { menu.open = false; menu.querySelector("summary").focus(); } });
})();
