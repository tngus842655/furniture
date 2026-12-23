// 배치를 점검하는 계산만 모아 둔 파일. 화면과 관계없어서 node로 따로 시험할 수 있다.
// 좌표는 방 안쪽 왼쪽 위 모서리가 (0, 0)이고 단위는 cm다.
(function (root, make) {
  const inNode = typeof module !== "undefined" && module.exports;
  const api = make(inNode ? require("./catalog.js") : root.Catalog);
  if (inNode) module.exports = api;
  else root.Check = api;
})(typeof self !== "undefined" ? self : this, function (Catalog) {
  const EASY = 60;    // 편하게 지나가는 폭
  const SIDEWAYS = 45; // 이보다 좁으면 몸을 돌려야 한다
  const BLOCKED = 30;  // 이보다 좁으면 못 지나간다고 본다
  const REACH = 30;    // 가구에서 이만큼 떨어진 곳까지 가면 닿은 것으로 본다

  // ---------- 말 다듬기 ----------
  function hasFinal(word) {
    const c = String(word).trim().slice(-1);
    const code = c.charCodeAt(0);
    if (code >= 0xac00 && code <= 0xd7a3) return (code - 0xac00) % 28;
    if (/[0-9]/.test(c)) return { 0: 21, 1: 8, 3: 16, 6: 1, 7: 8, 8: 8 }[c] || 0;
    if (/[lmnr]/i.test(c)) return /[lr]/i.test(c) ? 8 : 16;
    return 0;
  }
  function josa(word, pair) {
    const f = hasFinal(word);
    const table = { "이/가": ["이", "가"], "을/를": ["을", "를"], "은/는": ["은", "는"], "과/와": ["과", "와"] };
    if (pair === "으로/로") return word + (f && f !== 8 ? "으로" : "로");
    return word + table[pair][f ? 0 : 1];
  }

  // ---------- 도형 ----------
  const kindOf = (it) => Catalog.BY_ID[it.kind] || Catalog.CUSTOM;
  function rectOf(it) {
    const turned = it.rot % 2 === 1;
    const w = turned ? it.d : it.w, d = turned ? it.w : it.d;
    return { x1: it.x, y1: it.y, x2: it.x + w, y2: it.y + d };
  }
  // rot 0은 앞이 아래쪽, 1은 왼쪽, 2는 위쪽, 3은 오른쪽을 본다.
  const FRONT = [[0, 1], [-1, 0], [0, -1], [1, 0]];
  function overlap(a, b) {
    const ox = Math.min(a.x2, b.x2) - Math.max(a.x1, b.x1);
    const oy = Math.min(a.y2, b.y2) - Math.max(a.y1, b.y1);
    return ox > 0 && oy > 0 ? Math.min(ox, oy) : 0;
  }
  function gapX(a, b) { return Math.max(0, a.x1 - b.x2, b.x1 - a.x2); }
  function gapY(a, b) { return Math.max(0, a.y1 - b.y2, b.y1 - a.y2); }
  const rectGap = (a, b) => Math.hypot(gapX(a, b), gapY(a, b));
  function pointGap(px, py, r) {
    const dx = px < r.x1 ? r.x1 - px : px > r.x2 ? px - r.x2 : 0;
    const dy = py < r.y1 ? r.y1 - py : py > r.y2 ? py - r.y2 : 0;
    return dx && dy ? Math.sqrt(dx * dx + dy * dy) : dx + dy;
  }
  function frontZone(it, depth) {
    const r = rectOf(it), [fx, fy] = FRONT[it.rot];
    if (fy === 1) return { x1: r.x1, x2: r.x2, y1: r.y2, y2: r.y2 + depth };
    if (fy === -1) return { x1: r.x1, x2: r.x2, y1: r.y1 - depth, y2: r.y1 };
    if (fx === 1) return { x1: r.x2, x2: r.x2 + depth, y1: r.y1, y2: r.y2 };
    return { x1: r.x1 - depth, x2: r.x1, y1: r.y1, y2: r.y2 };
  }

  // ---------- 문과 창 ----------
  const wallLength = (room, wall) => (wall === "n" || wall === "s" ? room.w : room.d);
  const INWARD = { n: [0, 1], s: [0, -1], w: [1, 0], e: [-1, 0] };
  function wallPoint(room, wall, along) {
    if (wall === "n") return [along, 0];
    if (wall === "s") return [along, room.d];
    if (wall === "w") return [0, along];
    return [room.w, along];
  }
  function doorSwing(room, o) {
    const a = wallPoint(room, o.wall, o.pos), b = wallPoint(room, o.wall, o.pos + o.width);
    const [h, far] = o.hinge === "b" ? [b, a] : [a, b];
    const n = INWARD[o.wall], s = o.swing === "out" ? -1 : 1;
    return { hinge: h, closed: [(far[0] - h[0]) / o.width, (far[1] - h[1]) / o.width], normal: [n[0] * s, n[1] * s] };
  }
  function segHits(x1, y1, x2, y2, r) {
    let t0 = 0, t1 = 1;
    const dx = x2 - x1, dy = y2 - y1;
    for (const [p, q] of [[-dx, x1 - r.x1], [dx, r.x2 - x1], [-dy, y1 - r.y1], [dy, r.y2 - y1]]) {
      if (p === 0) { if (q < 0) return false; continue; }
      const t = q / p;
      if (p < 0) { if (t > t1) return false; if (t > t0) t0 = t; }
      else { if (t < t0) return false; if (t < t1) t1 = t; }
    }
    return true;
  }
  const shrink = (r, by) => ({ x1: r.x1 + by, y1: r.y1 + by, x2: r.x2 - by, y2: r.y2 - by });
  // 문이 어디까지 열리는지. 90이면 활짝 열린다.
  function doorAngle(room, o, items) {
    if (o.type !== "door" || o.swing === "out") return { angle: 90, by: null };
    const { hinge: h, closed: c, normal: n } = doorSwing(room, o);
    const solids = items.filter((it) => !kindOf(it).flat).map((it) => [it, shrink(rectOf(it), 0.4)]);
    for (let deg = 1; deg <= 90; deg++) {
      const t = (deg * Math.PI) / 180, cos = Math.cos(t), sin = Math.sin(t);
      const x = h[0] + o.width * (cos * c[0] + sin * n[0]), y = h[1] + o.width * (cos * c[1] + sin * n[1]);
      for (const [it, r] of solids) if (segHits(h[0], h[1], x, y, r)) return { angle: deg - 1, by: it };
    }
    return { angle: 90, by: null };
  }
  function openingRect(room, o, depth) {
    const a = wallPoint(room, o.wall, o.pos), b = wallPoint(room, o.wall, o.pos + o.width), n = INWARD[o.wall];
    const c = [b[0] + n[0] * depth, b[1] + n[1] * depth];
    return { x1: Math.min(a[0], c[0]), y1: Math.min(a[1], c[1]), x2: Math.max(a[0], c[0]), y2: Math.max(a[1], c[1]) };
  }

  // ---------- 통로 ----------
  function wallRects(room, doors) {
    const T = 60, out = [];
    for (const wall of ["n", "e", "s", "w"]) {
      const len = wallLength(room, wall);
      const gaps = doors.filter((o) => o.wall === wall).map((o) => [o.pos, o.pos + o.width]).sort((p, q) => p[0] - q[0]);
      let at = -T;
      const push = (from, to) => {
        if (to - from <= 0) return;
        const r = wall === "n" ? { x1: from, x2: to, y1: -T, y2: 0 }
          : wall === "s" ? { x1: from, x2: to, y1: room.d, y2: room.d + T }
          : wall === "w" ? { x1: -T, x2: 0, y1: from, y2: to }
          : { x1: room.w, x2: room.w + T, y1: from, y2: to };
        r.wall = wall;
        out.push(r);
      };
      for (const [a, b] of gaps) { push(at, a); at = Math.max(at, b); }
      push(at, len + T);
    }
    return out;
  }

  function walk(room, openings, items, step) {
    const doors = openings.filter((o) => o.type !== "window");
    const entry = doors.find((o) => o.type === "door") || doors[0];
    if (!entry) return null;
    const blocks = wallRects(room, doors);
    for (const it of items) {
      const k = kindOf(it);
      if (k.flat || k.loose) continue;
      const r = rectOf(it);
      r.item = it;
      blocks.push(r);
    }
    const nx = Math.max(1, Math.floor(room.w / step)), ny = Math.max(1, Math.floor(room.d / step));
    const sx = room.w / nx, sy = room.d / ny, total = nx * ny;
    const clear = new Float32Array(total), wide = new Float32Array(total).fill(-1), from = new Int32Array(total).fill(-1);
    for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) {
      const px = (k + 0.5) * sx, py = (j + 0.5) * sy;
      let best = 1e9;
      for (let b = 0; b < blocks.length && best > 0; b++) {
        const g = pointGap(px, py, blocks[b]);
        if (g < best) best = g;
      }
      clear[i] = best;
    }
    // 가장 넓은 길 찾기: 지나온 곳 중 제일 좁은 폭이 가장 큰 길을 고른다.
    const CAP = 160, buckets = Array.from({ length: CAP + 1 }, () => []);
    const er = openingRect(room, entry, step * 1.5);
    const put = (i, w, p) => { if (w > wide[i]) { wide[i] = w; from[i] = p; buckets[Math.floor(w)].push(i); } };
    for (let j = 0, i = 0; j < ny; j++) for (let k = 0; k < nx; k++, i++) {
      const px = (k + 0.5) * sx, py = (j + 0.5) * sy;
      if (clear[i] > 0 && px > er.x1 && px < er.x2 && py > er.y1 && py < er.y2) put(i, CAP, -1);
    }
    const done = new Uint8Array(total);
    for (let b = CAP; b >= 0; b--) {
      const q = buckets[b];
      while (q.length) {
        const i = q.pop();
        if (done[i]) continue;
        done[i] = 1;
        const x = i % nx, y = (i / nx) | 0;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
          if (!dx && !dy) continue;
          const u = x + dx, v = y + dy;
          if (u < 0 || v < 0 || u >= nx || v >= ny) continue;
          const n = v * nx + u;
          if (done[n] || clear[n] <= 0) continue;
          put(n, Math.min(wide[i], 2 * clear[n]), i);
        }
      }
    }
    const px = (i) => ((i % nx) + 0.5) * sx, py = (i) => (((i / nx) | 0) + 0.5) * sy;

    // 한 지점의 양쪽에 있는 두 물건 사이를 정확히 잰다. 한쪽만 가까우면 좁은 길이 아니다.
    function pinch(q) {
      const x = px(q), y = py(q);
      const near = blocks.map((r) => {
        const cx = Math.min(Math.max(x, r.x1), r.x2), cy = Math.min(Math.max(y, r.y1), r.y2);
        return { r, g: Math.hypot(cx - x, cy - y), cx, cy };
      }).sort((m, n) => m.g - n.g);
      const a = near[0];
      const b = near.find((n) => n !== a && n.g <= a.g + step * 2.2 && (n.cx - x) * (a.cx - x) + (n.cy - y) * (a.cy - y) < 0);
      if (!b) return null;
      let line = [a.cx, a.cy, b.cx, b.cy];
      if (gapX(a.r, b.r) === 0) {
        const at = Math.min(Math.max(x, Math.max(a.r.x1, b.r.x1)), Math.min(a.r.x2, b.r.x2));
        line = a.r.y2 <= b.r.y1 ? [at, a.r.y2, at, b.r.y1] : [at, b.r.y2, at, a.r.y1];
      } else if (gapY(a.r, b.r) === 0) {
        const at = Math.min(Math.max(y, Math.max(a.r.y1, b.r.y1)), Math.min(a.r.y2, b.r.y2));
        line = a.r.x2 <= b.r.x1 ? [a.r.x2, at, b.r.x1, at] : [b.r.x2, at, a.r.x1, at];
      }
      const gap = rectGap(a.r, b.r);
      // 두 물건 사이가 아니라 그 옆을 지나는 지점이면 좁은 곳이 아니다
      return a.g + b.g <= gap + step * 1.5 ? { gap, x, y, line } : null;
    }
    // 길에서 가장 좁은 곳. 칸 단위로 고른 뒤 두 물건 사이를 다시 재서 오차를 없앤다.
    function narrowest(i) {
      let min = 1e9, at = i, found = null;
      for (let p = i; from[p] !== -1; p = from[p]) if (2 * clear[p] < min) { min = 2 * clear[p]; at = p; }
      for (let p = i; from[p] !== -1; p = from[p]) {
        if (2 * clear[p] > min + step * 2) continue;
        const n = pinch(p);
        if (n && (!found || n.gap < found.gap)) found = n;
      }
      return found || { gap: min, x: px(at), y: py(at) };
    }
    function best(test) {
      // 폭이 같으면 덜 붙은 자리를 고른다. 그래야 좁은 곳이 도착한 자리가 아니라 길 쪽에서 잡힌다.
      let bi = -1;
      for (let i = 0; i < total; i++) {
        if (wide[i] <= 0) continue;
        if (bi >= 0 && (wide[i] < wide[bi] || (wide[i] === wide[bi] && clear[i] <= clear[bi]))) continue;
        if (test(px(i), py(i))) bi = i;
      }
      return bi;
    }
    // 목표까지 곧장 손이 닿는지. 사이에 다른 물건이 있으면 닿은 것이 아니다.
    function sight(x, y, r, self) {
      const tx = Math.min(Math.max(x, r.x1), r.x2), ty = Math.min(Math.max(y, r.y1), r.y2);
      return blocks.every((b) => b.item === self && self ? true : !segHits(x, y, tx, ty, shrink(b, 0.4)));
    }
    return { entry, doors, best, wide, narrowest, sight };
  }

  function passages(room, openings, items, step, skipIds) {
    const w = walk(room, openings, items, step);
    if (!w) return [];
    const goals = [];
    for (const it of items) {
      const k = kindOf(it);
      if (k.skip || k.flat || k.loose || skipIds.has(it.id)) continue;
      const near = k.front ? frontZone(it, REACH + step) : null, r = rectOf(it);
      goals.push({ id: it.id, name: it.name, test: (x, y) => (near
        ? x > near.x1 && x < near.x2 && y > near.y1 && y < near.y2
        : pointGap(x, y, r) <= REACH + step) && w.sight(x, y, r, it) });
    }
    for (const o of w.doors) {
      if (o === w.entry) continue;
      const r = openingRect(room, o, REACH + step);
      goals.push({ id: o.id, name: o.type === "slide" ? "미닫이문" : "다른 문", test: (x, y) => x > r.x1 && x < r.x2 && y > r.y1 && y < r.y2 });
    }
    const groups = new Map();
    for (const g of goals) {
      const i = w.best(g.test);
      if (i >= 0 && w.wide[i] >= EASY) continue;
      const n = i >= 0 ? w.narrowest(i) : null;
      if (n && n.gap >= EASY) continue;
      const key = n && n.line ? n.line.map((v) => Math.round(v / 10)).join() : n ? "p" + Math.round(n.x / 20) + "," + Math.round(n.y / 20) : "none";
      if (!groups.has(key)) groups.set(key, { goals: [], at: n });
      groups.get(key).goals.push(g);
    }
    return [...groups.values()].map(({ goals: gs, at }) => {
      const names = [...new Set(gs.map((g) => g.name))];
      const who = names.length > 3 ? `${names.slice(0, 2).join(", ")} 등 ${names.length}곳` : names.join(", ");
      const ids = gs.map((g) => g.id);
      const gap = at ? Math.floor(at.gap) : 0;
      const base = { code: "path", ids, at, gap, key: "path:" + [...ids].sort().join() };
      if (!at) return { ...base, level: "bad", text: `${who}까지 가는 길이 막혔어요.` };
      if (gap < BLOCKED) return { ...base, level: "bad", text: `${who}까지 가는 길이 ${gap}cm예요. 지나갈 수 없어요.` };
      if (gap < SIDEWAYS) return { ...base, level: "warn", text: `${who}까지 가는 길이 ${gap}cm예요. 몸을 옆으로 돌려야 지나가요.` };
      return { ...base, level: "warn", text: `${who}까지 가는 길이 ${gap}cm예요. 조금 빠듯해요(60cm면 편해요).` };
    });
  }

  // ---------- 전체 점검 ----------
  function analyze(plan, opt) {
    const { room, openings, items } = plan;
    const issues = [], doors = {};
    const kinds = items.map(kindOf), rects = items.map(rectOf);

    items.forEach((it, i) => {
      const r = rects[i];
      const out = Math.max(-r.x1, -r.y1, r.x2 - room.w, r.y2 - room.d);
      if (out > 0) issues.push({ level: "bad", code: "out", ids: [it.id], key: "out:" + it.id, text: `${josa(it.name, "이/가")} 벽 밖으로 ${Math.ceil(out)}cm 나갔어요.` });
    });
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = kinds[i], b = kinds[j];
      if (a.flat || b.flat || (a.loose && b.under) || (b.loose && a.under)) continue;
      const by = overlap(rects[i], rects[j]);
      if (by > 0) issues.push({ level: "bad", code: "overlap", ids: [items[i].id, items[j].id], key: `overlap:${items[i].id},${items[j].id}`,
        text: `${josa(items[i].name, "과/와")} ${josa(items[j].name, "이/가")} ${Math.ceil(by)}cm 겹쳐요.` });
    }
    for (const o of openings) {
      if (o.type !== "door") continue;
      const { angle, by } = doorAngle(room, o, items);
      doors[o.id] = angle;
      if (angle >= 90) continue;
      const text = angle < 8 ? `문이 안 열려요. ${josa(by.name, "이/가")} 막고 있어요.` : `문이 ${angle}도까지만 열려요. ${by.name}에 걸려요.`;
      issues.push({ level: angle < 60 ? "bad" : "warn", code: "door", ids: [by.id, o.id], key: `door:${o.id},${by.id}`, text });
    }
    const cramped = new Set();
    items.forEach((it, i) => {
      const need = kinds[i].front;
      if (!need) return;
      const zone = frontZone(it, need), r = rects[i], [fx, fy] = FRONT[it.rot];
      let room4 = need, by = null;
      const wallGap = fy === 1 ? room.d - r.y2 : fy === -1 ? r.y1 : fx === 1 ? room.w - r.x2 : r.x1;
      if (wallGap < room4) { room4 = wallGap; by = "벽"; }
      items.forEach((other, j) => {
        if (i === j || kinds[j].flat || kinds[j].loose || overlap(zone, rects[j]) < 2) return;
        const g = fy ? gapY(r, rects[j]) : gapX(r, rects[j]);
        if (g < room4) { room4 = g; by = other; }
      });
      if (by === null) return;
      cramped.add(it.id);
      const gap = Math.max(0, Math.floor(room4));
      const ids = by === "벽" ? [it.id] : [it.id, by.id];
      issues.push({ level: gap < need / 2 ? "bad" : "warn", code: "front", ids, gap, key: `front:${ids.join()}`,
        text: gap === 0 ? `${it.name} 앞이 ${josa(by === "벽" ? "벽" : by.name, "으로/로")} 막혔어요.`
          : `${it.name} 앞이 ${gap}cm뿐이에요. ${need}cm쯤 있어야 쓰기 편해요.` });
    });
    if (!opt || opt.path !== false) {
      const step = (opt && opt.step) || (room.w * room.d > 260000 ? 4 : 2);
      issues.push(...passages(room, openings, items, step, cramped));
    }
    for (const o of openings) {
      if (o.type !== "window") continue;
      const zone = openingRect(room, o, 30);
      items.forEach((it, i) => {
        if (kinds[i].built || it.h <= o.sill + 5 || overlap(zone, rects[i]) < 2) return;
        const across = o.wall === "n" || o.wall === "s"
          ? Math.min(zone.x2, rects[i].x2) - Math.max(zone.x1, rects[i].x1)
          : Math.min(zone.y2, rects[i].y2) - Math.max(zone.y1, rects[i].y1);
        if (across < 5) return;
        issues.push({ level: "note", code: "window", ids: [it.id, o.id], key: `window:${it.id},${o.id}`, text: `${josa(it.name, "이/가")} 창문을 ${Math.round(across)}cm 가려요.` });
      });
    }
    const entry = openings.find((o) => o.type === "door") || openings.find((o) => o.type === "slide");
    if (entry) items.forEach((it, i) => {
      if (kinds[i].built || kinds[i].flat) return;
      const thin = Math.min(it.w, it.d, it.h);
      if (thin > entry.width - 4) issues.push({ level: "note", code: "carry", ids: [it.id], key: "carry:" + it.id,
        text: `${josa(it.name, "은/는")} 가장 얇은 쪽이 ${thin}cm라 ${entry.width}cm 문으로 그대로 들이기 어려워요. 분해되는지 확인하세요.` });
    });
    const rank = { bad: 0, warn: 1, note: 2 };
    issues.sort((a, b) => rank[a.level] - rank[b.level]);
    return { issues, doors };
  }

  // ---------- 들어갈 자리 찾기 ----------
  function solidsOf(plan, spec) {
    const k = kindOf(spec);
    if (k.flat) return [];
    return plan.items.filter((it) => { const o = kindOf(it); return !o.flat && !(k.loose && o.under) && !(o.loose && k.under); }).map(rectOf);
  }
  function spots(room, rects, w, d) {
    const xs = new Set([0, room.w - w]), ys = new Set([0, room.d - d]);
    for (const r of rects) { xs.add(r.x2); xs.add(r.x1 - w); ys.add(r.y2); ys.add(r.y1 - d); }
    const out = [];
    for (const x of xs) for (const y of ys) {
      if (x < 0 || y < 0 || x + w > room.w || y + d > room.d) continue;
      const r = { x1: x, y1: y, x2: x + w, y2: y + d };
      if (rects.every((o) => !overlap(r, o))) out.push([x, y]);
    }
    return out;
  }
  // 겹치지 않고 놓을 수만 있는지
  function squeezes(plan, spec, w, d) {
    const rects = solidsOf(plan, spec);
    return spots(plan.room, rects, w, d).length > 0 || spots(plan.room, rects, d, w).length > 0;
  }
  function findSpot(plan, spec) {
    const { room } = plan, rects = solidsOf(plan, spec);
    const base = new Set(analyze(plan, { step: 5 }).issues.map((i) => i.key));
    const cost = { bad: 100, warn: 12, note: 3 };
    let best = null;
    const tried = [];
    for (let rot = 0; rot < 4; rot++) {
      const w = rot % 2 ? spec.d : spec.w, d = rot % 2 ? spec.w : spec.d;
      const at = new Map();
      for (const p of spots(room, rects, w, d)) at.set(p.join(), p);
      const slide = (len, size, put) => { for (let v = 0; v <= len - size; v += 10) { const p = put(v); const r = { x1: p[0], y1: p[1], x2: p[0] + w, y2: p[1] + d }; if (p[0] >= 0 && p[1] >= 0 && r.x2 <= room.w && r.y2 <= room.d && rects.every((o) => !overlap(r, o))) at.set(p.join(), p); } };
      if (rot === 0) slide(room.w, w, (v) => [v, 0]);
      if (rot === 1) slide(room.d, d, (v) => [room.w - w, v]);
      if (rot === 2) slide(room.w, w, (v) => [v, room.d - d]);
      if (rot === 3) slide(room.d, d, (v) => [0, v]);
      for (const [x, y] of at.values()) {
        const [fx, fy] = FRONT[rot];
        const back = fy === 1 ? y : fy === -1 ? room.d - y - d : fx === 1 ? x : room.w - x - w;
        const sides = fy ? [x, room.w - x - w] : [y, room.d - y - d];
        let score = back === 0 ? 0 : 8;
        if (Math.min(...sides) > 0) score += 1.5;
        tried.push({ item: { ...spec, x, y, rot }, score });
      }
    }
    const added = (item, opt) => analyze({ ...plan, items: [...plan.items, item] }, opt).issues.filter((i) => !base.has(i.key));
    for (const t of tried) t.score += added(t.item, { path: false }).reduce((s, i) => s + cost[i.level], 0);
    tried.sort((a, b) => a.score - b.score);
    for (const t of tried.slice(0, 60)) {
      if (best && t.score >= best.score) break;
      const issues = added(t.item, { step: 5 });
      const quick = issues.filter((i) => i.code === "path").reduce((s, i) => s + cost[i.level], 0);
      const score = t.score + quick;
      if (!best || score < best.score) best = { item: t.item, score, issues };
    }
    if (best) {
      best.issues = added(best.item);
      return { fits: true, item: best.item, issues: best.issues };
    }
    // 자리가 없으면 가로를 얼마까지 줄여야 들어가는지 알려 준다.
    for (let w = spec.w - 1; w >= 20; w--) if (squeezes(plan, spec, w, spec.d)) return { fits: false, maxW: w };
    return { fits: false, maxW: null };
  }

  return { analyze, findSpot, rectOf, frontZone, doorSwing, doorAngle, openingRect, wallLength, wallPoint, kindOf, overlap, gapX, gapY, josa, INWARD, FRONT };
});
