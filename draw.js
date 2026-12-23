// 도면 그리기. 화면과 저장용 이미지가 같은 함수를 쓴다.
(function (root) {
  const C = root.Check;
  const T = {
    sheet: "#1d5590", grid: "rgba(255,255,255,.075)", grid2: "rgba(255,255,255,.17)",
    fill: "#235f9d", pick: "#2f73b8", line: "#f3f8fc", soft: "#bcd5ec",
    bad: "#d9482a", badLine: "#ffd9cf", warn: "#ffd75e",
  };
  const FONT = '"Orbit", "IBM Plex Sans KR", sans-serif';
  const WALL = 11;
  let K = 1; // 글자 배율. 저장용 이미지는 크게 그리므로 글자도 키운다

  // ---------- 가구 기호. (-w/2, -d/2)에서 (w/2, d/2)까지 쓰고 +y가 앞쪽이다. ----------
  const box = (c, x, y, w, h, r) => { c.beginPath(); if (r) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); c.stroke(); };
  const line = (c, ...p) => { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); c.stroke(); };
  const ring = (c, x, y, r) => { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, 7); c.stroke(); };
  const SYM = {
    bed(c, w, d) {
      box(c, -w / 2 + 12, -d / 2 + 9, w - 24, 34, 9);
      line(c, -w / 2, -d / 2 + 62, w / 2, -d / 2 + 62);
      line(c, -w / 2, -d / 2 + 82, w / 2, -d / 2 + 82);
    },
    bed2(c, w, d) {
      const p = (w - 30) / 2;
      box(c, -w / 2 + 10, -d / 2 + 9, p, 34, 9); box(c, 5, -d / 2 + 9, p, 34, 9);
      line(c, -w / 2, -d / 2 + 62, w / 2, -d / 2 + 62);
      line(c, -w / 2, -d / 2 + 82, w / 2, -d / 2 + 82);
    },
    side(c, w, d) { ring(c, 0, 0, Math.min(w, d) * 0.24); },
    wardrobe(c, w, d) {
      line(c, -w / 2 + 4, -2, w / 2 - 4, -2);
      const n = Math.max(3, Math.round(w / 14));
      for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; line(c, x - 3, -d * 0.3, x + 3, d * 0.24); }
      const doors = Math.max(2, Math.round(w / 45));
      line(c, -w / 2, d / 2 - 4, w / 2, d / 2 - 4);
      for (let i = 1; i < doors; i++) line(c, -w / 2 + (i * w) / doors, d / 2 - 4, -w / 2 + (i * w) / doors, d / 2);
    },
    hanger(c, w, d) {
      line(c, -w / 2 + 5, 0, w / 2 - 5, 0);
      const n = Math.max(3, Math.round(w / 12));
      for (let i = 0; i < n; i++) { const x = -w / 2 + ((i + 0.5) * w) / n; line(c, x - 2, -d * 0.36, x + 2, d * 0.36); }
    },
    drawer(c, w, d) { line(c, -w / 2, d / 2 - 7, w / 2, d / 2 - 7); line(c, 0, d / 2 - 7, 0, d / 2); line(c, -w * 0.32, d / 2 - 3.5, -w * 0.18, d / 2 - 3.5); line(c, w * 0.18, d / 2 - 3.5, w * 0.32, d / 2 - 3.5); },
    books(c, w, d) {
      let x = -w / 2 + 3, i = 0;
      const t = [4, 6, 3, 5, 4, 7, 3];
      while (x < w / 2 - 3) { line(c, x, -d / 2 + 3, x, d / 2 - (i % 3 === 1 ? 9 : 5)); x += t[i++ % 7]; }
    },
    desk(c, w, d) { box(c, -w * 0.2, -d / 2 + 6, w * 0.4, 7, 1); box(c, -w * 0.17, d / 2 - 24, w * 0.34, 12, 2); },
    vanity(c, w, d) { c.beginPath(); c.ellipse(0, -d / 2 + 6, w * 0.32, 4, 0, 0, 7); c.stroke(); ring(c, w * 0.3, d * 0.12, 4); },
    table(c, w, d) { box(c, -w / 2 + 5, -d / 2 + 5, w - 10, d - 10, 3); },
    chair(c, w, d) { box(c, -w / 2 + 5, -d / 2 + 9, w - 10, d - 13, 7); line(c, -w / 2 + 3, -d / 2 + 4, w / 2 - 3, -d / 2 + 4); },
    sofa2(c, w, d) { sofa(c, w, d, 2); },
    sofa3(c, w, d) { sofa(c, w, d, 3); },
    tv(c, w, d) { box(c, -w * 0.4, -d / 2 + 6, w * 0.8, 6, 1); line(c, -w * 0.12, -d / 2 + 16, w * 0.12, -d / 2 + 16); },
    rug(c, w, d) { c.setLineDash([5, 5]); box(c, -w / 2 + 8, -d / 2 + 8, w - 16, d - 16); c.setLineDash([]); },
    plant(c, w, d) { const r = Math.min(w, d) / 2 - 2; for (let i = 0; i < 7; i++) { const a = (i / 7) * Math.PI * 2; c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(Math.cos(a - 0.5) * r * 0.8, Math.sin(a - 0.5) * r * 0.8, Math.cos(a) * r, Math.sin(a) * r); c.quadraticCurveTo(Math.cos(a + 0.5) * r * 0.8, Math.sin(a + 0.5) * r * 0.8, 0, 0); c.stroke(); } },
    fridge(c, w, d) { line(c, -w / 2, d / 2 - 8, w / 2, d / 2 - 8); line(c, w * 0.32, d / 2 - 3, w * 0.42, d / 2 - 3); },
    fridge2(c, w, d) { line(c, -w / 2, d / 2 - 10, w / 2, d / 2 - 10); line(c, 0, d / 2 - 10, 0, d / 2); line(c, -w * 0.12, d / 2 - 4, -w * 0.05, d / 2 - 4); line(c, w * 0.05, d / 2 - 4, w * 0.12, d / 2 - 4); },
    washer(c, w, d) { const r = Math.min(w, d) * 0.33; ring(c, 0, 0, r); ring(c, 0, 0, r * 0.72); line(c, -w / 2 + 5, d / 2 - 6, w / 2 - 5, d / 2 - 6); },
    aircon(c, w, d) { for (let i = 1; i < 4; i++) line(c, -w / 2 + 7, d / 2 - i * 5, w / 2 - 7, d / 2 - i * 5); },
    pillar(c, w, d) { c.save(); c.beginPath(); c.rect(-w / 2, -d / 2, w, d); c.clip(); for (let v = -w - d; v < w + d; v += 9) line(c, v, d / 2, v + d, -d / 2); c.restore(); },
    box(c, w, d) { line(c, -w / 2, -d / 2, w / 2, d / 2); line(c, w / 2, -d / 2, -w / 2, d / 2); },
  };
  function sofa(c, w, d, n) {
    const arm = 14, back = 20;
    line(c, -w / 2 + arm, d / 2, -w / 2 + arm, -d / 2 + back, w / 2 - arm, -d / 2 + back, w / 2 - arm, d / 2);
    for (let i = 1; i < n; i++) { const x = -w / 2 + arm + ((w - arm * 2) * i) / n; line(c, x, -d / 2 + back, x, d / 2); }
  }

  function furniture(c, it, s, style) {
    const r = C.rectOf(it), k = C.kindOf(it);
    c.save();
    c.translate(((r.x1 + r.x2) / 2) * s, ((r.y1 + r.y2) / 2) * s);
    c.rotate((it.rot * Math.PI) / 2);
    c.scale(s, s);
    c.lineWidth = style.width / s; c.lineJoin = "round"; c.lineCap = "round";
    c.fillStyle = style.fill; c.strokeStyle = style.line;
    const round = it.kind.startsWith("bed") ? 5 : k.sym.startsWith("sofa") ? 7 : k.sym === "chair" ? 6 : 0;
    c.beginPath(); c.roundRect(-it.w / 2, -it.d / 2, it.w, it.d, Math.min(round, it.w / 2, it.d / 2));
    if (k.flat) { c.globalAlpha *= 0.55; c.fill(); c.globalAlpha /= 0.55; } else c.fill();
    c.save(); c.clip(); c.lineWidth = (style.width * 0.62) / s; c.globalAlpha *= 0.78;
    (SYM[k.sym] || SYM.box)(c, it.w, it.d);
    c.restore();
    c.beginPath(); c.roundRect(-it.w / 2, -it.d / 2, it.w, it.d, Math.min(round, it.w / 2, it.d / 2)); c.stroke();
    c.restore();
  }

  function label(c, it, s, style, force) {
    const r = C.rectOf(it), W = (r.x2 - r.x1) * s, H = (r.y2 - r.y1) * s;
    // 책상과 식탁은 밀어 넣은 의자에 글자가 가리지 않게 뒤쪽으로 조금 올려 쓴다
    const [fx, fy] = C.FRONT[it.rot], up = C.kindOf(it).under && it.d >= 45 ? 9 * s : 0;
    let x = ((r.x1 + r.x2) / 2) * s - fx * up;
    const size = `${it.w}×${it.d}`;
    let y = ((r.y1 + r.y2) / 2) * s - fy * up;
    const big = 13 * K, small = 11.5 * K;
    c.font = `${big}px ${FONT}`; const a = c.measureText(it.name).width;
    c.font = `${small}px ${FONT}`; const b = c.measureText(size).width;
    const wide = Math.max(a, b);
    let turn = false, two = true;
    if (wide + 10 <= W && 38 * K <= H) ;
    else if (wide + 10 <= H && 38 * K <= W) turn = true;
    else if (a + 8 <= W && 20 * K <= H) two = false;
    else if (a + 8 <= H && 20 * K <= W) { two = false; turn = true; }
    else if (force) { two = false; y = r.y2 * s + 14; }
    else return;
    const bw = (two ? wide : a) + 10, bh = (two ? 34 : 18) * K;
    if (up) { // 옮긴 글자가 가구 밖으로 나가지 않게 한다
      const hw = (turn ? bh : bw) / 2 + 1, hh = (turn ? bw : bh) / 2 + 1;
      x = Math.min(Math.max(x, r.x1 * s + hw), r.x2 * s - hw);
      if (y < r.y2 * s) y = Math.min(Math.max(y, r.y1 * s + hh), r.y2 * s - hh);
    }
    c.save(); c.translate(x, y); if (turn) c.rotate(-Math.PI / 2);
    c.textAlign = "center"; c.textBaseline = "middle";
    c.fillStyle = style.fill; c.beginPath(); c.roundRect(-bw / 2, -bh / 2, bw, bh, 3); c.fill();
    c.fillStyle = style.line; c.font = `${big}px ${FONT}`; c.fillText(it.name, 0, two ? -7.5 * K : 0.5);
    if (two) { c.globalAlpha = 0.85; c.font = `${small}px ${FONT}`; c.fillText(size, 0, 9 * K); }
    c.restore();
  }

  // 건축 도면처럼 끝을 사선으로 긋는 치수선
  function dimension(c, x1, y1, x2, y2, text, color, bg, o = {}) {
    const vertical = Math.abs(x1 - x2) < Math.abs(y1 - y2), t = o.tick ?? 4.5;
    c.save(); c.strokeStyle = c.fillStyle = color; c.lineWidth = o.width || 1; c.lineCap = "round";
    line(c, x1, y1, x2, y2);
    for (const [x, y] of [[x1, y1], [x2, y2]]) line(c, x - t, y + t, x + t, y - t);
    c.font = `${(o.size || 13) * K}px ${FONT}`; c.textAlign = "center"; c.textBaseline = "middle";
    const w = c.measureText(text).width + 8, len = Math.hypot(x2 - x1, y2 - y1);
    c.translate((x1 + x2) / 2, (y1 + y2) / 2);
    if (vertical && o.turn) c.rotate(-Math.PI / 2);
    const need = vertical && !o.turn ? 20 * K : w;
    if (len < need + 8) { if (vertical) c.translate(w / 2 + 7, 0); else c.translate(0, -14); }
    c.fillStyle = bg; c.beginPath(); c.roundRect(-w / 2, -9 * K, w, 18 * K, 3); c.fill();
    c.fillStyle = color; c.fillText(text, 0, 0.5);
    c.restore();
  }

  function opening(c, room, o, s, angle, picked) {
    const a = C.wallPoint(room, o.wall, o.pos), b = C.wallPoint(room, o.wall, o.pos + o.width), n = C.INWARD[o.wall];
    const P = (p, depth) => [(p[0] - n[0] * depth) * s, (p[1] - n[1] * depth) * s];
    c.save(); c.lineCap = "butt"; c.lineJoin = "miter";
    const hole = [P(a, -0.3), P(b, -0.3), P(b, WALL + 0.6), P(a, WALL + 0.6)];
    c.fillStyle = T.sheet; c.beginPath(); hole.forEach((p, i) => (i ? c.lineTo(...p) : c.moveTo(...p))); c.closePath(); c.fill();
    c.strokeStyle = picked ? T.warn : T.line;
    c.lineWidth = 1.3;
    line(c, ...P(a, 0), ...P(a, WALL)); line(c, ...P(b, 0), ...P(b, WALL));
    if (o.type === "window") {
      c.lineWidth = 1.2;
      for (const d of [0.6, WALL / 2, WALL - 0.6]) line(c, ...P(a, d), ...P(b, d));
    } else if (o.type === "slide") {
      const u = [(b[0] - a[0]) / o.width, (b[1] - a[1]) / o.width], m = o.width / 2, at = (v) => [a[0] + u[0] * v, a[1] + u[1] * v];
      c.lineWidth = 2.6;
      line(c, ...P(at(0), WALL * 0.32), ...P(at(m + 4), WALL * 0.32)); line(c, ...P(at(m - 4), WALL * 0.68), ...P(at(o.width), WALL * 0.68));
    } else {
      const w = C.doorSwing(room, o), h = w.hinge, from = Math.atan2(w.closed[1], w.closed[0]), to = Math.atan2(w.normal[1], w.normal[0]);
      const ccw = w.closed[0] * w.normal[1] - w.closed[1] * w.normal[0] < 0;
      const t = (angle * Math.PI) / 180, stop = ccw ? from - t : from + t, stuck = angle < 90;
      const R = o.width * s;
      c.lineWidth = 1.1; c.setLineDash([4, 4]);
      c.beginPath(); c.arc(h[0] * s, h[1] * s, R, from, stop, ccw); c.stroke();
      if (stuck) {
        c.strokeStyle = T.badLine; c.globalAlpha = 0.8; c.setLineDash([2, 6]);
        c.beginPath(); c.arc(h[0] * s, h[1] * s, R, stop, to, ccw); c.stroke(); c.globalAlpha = 1;
      }
      c.setLineDash([]); c.lineWidth = 3; c.strokeStyle = stuck ? "#ff8a6e" : picked ? T.warn : T.line;
      line(c, h[0] * s, h[1] * s, h[0] * s + Math.cos(stop) * R, h[1] * s + Math.sin(stop) * R);
    }
    c.restore();
  }

  // view: { s 배율(px/cm), ox, oy 방 왼쪽 위의 화면 위치 }
  function plan(c, p, view, o) {
    if ("wordSpacing" in c) c.wordSpacing = "-3px"; // 이 글꼴은 띄어쓰기가 유난히 넓다
    const { room } = p, { s, ox, oy } = view, W = room.w * s, H = room.d * s;
    const result = o.result, level = {};
    for (const i of result.issues) for (const id of i.ids) if (i.level !== "note" && level[id] !== "bad") level[id] = i.level;
    c.save(); c.translate(ox, oy);

    // 눈금: 10cm마다 옅게, 50cm마다 조금 진하게
    c.lineWidth = 1;
    for (const [axis, len] of [["x", room.w], ["y", room.d]]) for (let v = 0; v <= len; v += 10) {
      if (v % 50 && s < 0.9) continue;
      c.strokeStyle = v % 50 ? T.grid : T.grid2;
      const q = Math.round(v * s) + 0.5;
      if (axis === "x") line(c, q, 0, q, H); else line(c, 0, q, W, q);
    }

    const flat = p.items.filter((it) => C.kindOf(it).flat), rest = p.items.filter((it) => !C.kindOf(it).flat);
    // 책상 밑으로 들어간 의자가 보이도록 의자를 나중에 그린다
    rest.sort((a, b) => (C.kindOf(a).loose ? 1 : 0) - (C.kindOf(b).loose ? 1 : 0));

    // 앞 공간이 모자란 곳과 고른 가구의 앞 공간
    for (const it of rest) {
      const need = C.kindOf(it).front, tight = result.issues.some((i) => i.code === "front" && i.ids[0] === it.id);
      if (!need || !(tight || o.sel === it.id)) continue;
      const z = C.frontZone(it, need);
      c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip();
      c.strokeStyle = tight ? T.warn : T.soft; c.lineWidth = 1.2; c.setLineDash([5, 4]);
      c.strokeRect(z.x1 * s, z.y1 * s, (z.x2 - z.x1) * s, (z.y2 - z.y1) * s);
      c.globalAlpha = 0.13; c.fillStyle = c.strokeStyle; c.fillRect(z.x1 * s, z.y1 * s, (z.x2 - z.x1) * s, (z.y2 - z.y1) * s);
      c.restore();
    }

    const styleOf = (it) => {
      const on = o.sel === it.id, hot = o.hover === it.id;
      if (level[it.id] === "bad") return { fill: T.bad, line: "#fff", width: on ? 2.8 : 1.8 };
      return { fill: on || hot ? T.pick : T.fill, line: level[it.id] === "warn" ? T.warn : T.line, width: on ? 2.8 : 1.6 };
    };
    const name = (it) => label(c, it, s, styleOf(it), o.sel === it.id || o.hover === it.id);
    // 러그 글자가 위에 놓인 가구를 덮지 않게 러그는 글자까지 먼저 그린다
    for (const it of flat) { furniture(c, it, s, styleOf(it)); name(it); }
    for (const it of rest) { furniture(c, it, s, styleOf(it)); name(it); }

    // 벽
    c.fillStyle = T.line; c.beginPath();
    c.rect(-WALL * s, -WALL * s, W + WALL * 2 * s, H + WALL * 2 * s); c.rect(0, 0, W, H); c.fill("evenodd");
    for (const op of p.openings) opening(c, room, op, s, result.doors[op.id] ?? 90, o.sel === op.id || o.hover === op.id);

    // 방 치수
    const off = WALL * s + 24;
    dimension(c, 0, -off, W, -off, `${room.w}cm`, T.line, T.sheet);
    dimension(c, -off, 0, -off, H, `${room.d}cm`, T.line, T.sheet, { turn: true });

    // 좁은 통로
    for (const i of result.issues) if (i.code === "path" && i.at && i.at.line) {
      const [x1, y1, x2, y2] = i.at.line.map((v) => v * s);
      dimension(c, x1, y1, x2, y2, `${i.gap}`, i.level === "bad" ? "#ffb7a4" : T.warn, T.sheet, { width: 2, size: 14 });
    }
    if (o.guides) {
      c.strokeStyle = T.warn; c.lineWidth = 1; c.setLineDash([3, 3]);
      for (const g of o.guides) if (g.x != null) line(c, g.x * s, 0, g.x * s, H); else line(c, 0, g.y * s, W, g.y * s);
      c.setLineDash([]);
    }
    // 고른 가구에서 사방까지 남은 거리
    const it = p.items.find((i) => i.id === o.sel);
    if (it && o.measure) for (const m of around(p, it)) if (m.gap >= 1) dimension(c, ...m.line.map((v) => v * s), `${Math.round(m.gap)}`, T.soft, T.sheet, { size: 12, tick: 3.5 });
    c.restore();
  }

  function around(p, it) {
    const r = C.rectOf(it), cx = (r.x1 + r.x2) / 2, cy = (r.y1 + r.y2) / 2, self = C.kindOf(it);
    const lim = { l: 0, r: p.room.w, u: 0, d: p.room.d };
    if (r.x1 < 0 || r.y1 < 0 || r.x2 > p.room.w || r.y2 > p.room.d) return [];
    for (const o of p.items) {
      const k = C.kindOf(o);
      if (o === it || k.flat || (k.loose && !self.loose)) continue;
      const q = C.rectOf(o);
      if (q.y1 < cy && q.y2 > cy) { if (q.x2 <= r.x1) lim.l = Math.max(lim.l, q.x2); if (q.x1 >= r.x2) lim.r = Math.min(lim.r, q.x1); }
      if (q.x1 < cx && q.x2 > cx) { if (q.y2 <= r.y1) lim.u = Math.max(lim.u, q.y2); if (q.y1 >= r.y2) lim.d = Math.min(lim.d, q.y1); }
    }
    return [
      { gap: r.x1 - lim.l, line: [lim.l, cy, r.x1, cy] }, { gap: lim.r - r.x2, line: [r.x2, cy, lim.r, cy] },
      { gap: r.y1 - lim.u, line: [cx, lim.u, cx, r.y1] }, { gap: lim.d - r.y2, line: [cx, r.y2, cx, lim.d] },
    ];
  }

  // 목록에 쓰는 작은 그림. 모두 같은 축척이라 실제 크기 차이가 그대로 보인다.
  function thumb(canvas, kind, dpr, tallest) {
    const s = 0.27, w = 60, h = Math.ceil(tallest * s) + 4;
    canvas.width = w * dpr; canvas.height = h * dpr; canvas.style.width = w + "px"; canvas.style.height = h + "px";
    const c = canvas.getContext("2d");
    c.scale(dpr, dpr); c.translate(w / 2 - (kind.w * s) / 2, h / 2 - (kind.d * s) / 2);
    furniture(c, { kind: kind.id, w: kind.w, d: kind.d, x: 0, y: 0, rot: 0 }, s, { fill: T.fill, line: T.line, width: 1.2 });
  }

  // 저장용 이미지: 왼쪽에 도면, 오른쪽에 가구 목록과 표제란
  function sheet(p, result) {
    const W = 1600, H = 1130, k = 2, side = 330, m = 28;
    const cv = document.createElement("canvas"); cv.width = W * k; cv.height = H * k;
    const c = cv.getContext("2d"); c.scale(k, k);
    c.fillStyle = T.sheet; c.fillRect(0, 0, W, H);
    c.strokeStyle = T.line; c.lineWidth = 2; c.strokeRect(m, m, W - m * 2, H - m * 2);
    c.lineWidth = 1; line(c, W - m - side, m, W - m - side, H - m);
    const aw = W - m * 2 - side - 170, ah = H - m * 2 - 170;
    const s = Math.min(aw / p.room.w, ah / p.room.d);
    K = 1.35;
    try { plan(c, p, { s, ox: m + (W - m * 2 - side - p.room.w * s) / 2 + 14, oy: (H - p.room.d * s) / 2 + 14 }, { result, sel: null }); } finally { K = 1; }
    const x = W - m - side + 24, right = W - m - 24;
    c.fillStyle = T.line; c.textBaseline = "alphabetic"; c.textAlign = "left";
    if ("wordSpacing" in c) c.wordSpacing = "-4px";
    let size = 30; do { c.font = `${size}px ${FONT}`; } while (c.measureText(p.name || "우리 집").width > side - 48 && --size > 12);
    c.fillText(p.name || "우리 집", x, m + 58);
    c.font = `16px ${FONT}`; c.fillStyle = T.soft;
    c.fillText(`${p.room.w} × ${p.room.d}cm`, x, m + 90);
    c.fillText(area(p.room), x, m + 114);
    c.strokeStyle = T.line; line(c, W - m - side, m + 140, W - m, m + 140);
    let y = m + 176;
    const rows = new Map();
    for (const it of p.items) { const key = `${it.w}×${it.d}×${it.h}|${it.name}`; rows.set(key, (rows.get(key) || 0) + 1); }
    const all = [...rows], step = Math.min(30, (H - m - 150 - y) / Math.max(1, all.length));
    c.font = `${Math.max(10, Math.min(15, step - 5))}px ${FONT}`;
    for (const [key, n] of all) {
      const cut = key.indexOf("|"), dims = key.slice(0, cut), name = key.slice(cut + 1);
      c.textAlign = "left"; c.fillStyle = T.line; c.fillText(n > 1 ? `${name} ${n}개` : name, x, y);
      c.textAlign = "right"; c.fillStyle = T.soft; c.fillText(dims, right, y); y += step;
    }
    c.strokeStyle = T.line; line(c, W - m - side, H - m - 128, W - m, H - m - 128);
    const unit = [100, 50, 20].find((v) => v * s <= side - 56) || 10, by = H - m - 92;
    dimension(c, x + 4, by, x + 4 + unit * s, by, unit === 100 ? "1m" : `${unit}cm`, T.line, T.sheet);
    const now = new Date();
    c.font = `15px ${FONT}`; c.textAlign = "left"; c.textBaseline = "alphabetic"; c.fillStyle = T.soft;
    c.fillText(`${now.getFullYear()}. ${now.getMonth() + 1}. ${now.getDate()}.`, x, H - m - 48);
    c.fillText("크기 단위는 cm, 가로×깊이×높이", x, H - m - 24);
    return cv;
  }
  function area(room) {
    const m2 = (room.w * room.d) / 10000;
    return `${m2.toFixed(1)}㎡, ${(m2 / 3.3058).toFixed(1)}평`;
  }

  root.Draw = { plan, thumb, sheet, area, T, WALL, FONT };
})(self);
