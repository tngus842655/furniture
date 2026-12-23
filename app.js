(function () {
  const $ = (id) => document.getElementById(id);
  const { BY_ID, GROUPS } = Catalog;
  const KEY = "furniture-plan-v1";
  const TYPES = ["door", "slide", "window"], WALLS = ["n", "e", "s", "w"];
  const canvas = $("plan"), ctx = canvas.getContext("2d"), board = $("board");
  const clamp = (v, a, b) => Math.min(Math.max(v, a), b);
  const uid = () => "x" + Math.random().toString(36).slice(2, 9);

  // ---------- 도면 데이터 ----------
  const make = (kind, x, y, rot, more) => { const k = BY_ID[kind]; return { id: uid(), kind, name: k.name, w: k.w, d: k.d, h: k.h, x, y, rot: rot || 0, ...more }; };
  const sample = () => ({
    name: "내 방", room: { w: 340, d: 420 },
    openings: [
      { id: uid(), type: "door", wall: "s", pos: 20, width: 80, hinge: "a", swing: "in", sill: 0 },
      { id: uid(), type: "window", wall: "n", pos: 150, width: 150, hinge: "a", swing: "in", sill: 90 },
    ],
    items: [make("bed2", 0, 160), make("desk", 170, 0), make("chai", 205, 40, 2), make("ward", 280, 190, 1), make("draw", 295, 275, 1), make("rug", 115, 175, 1, { w: 180, d: 130 })],
  });
  const empty = () => ({ name: "내 방", room: { w: 340, d: 420 }, openings: [{ id: uid(), type: "door", wall: "s", pos: 20, width: 80, hinge: "a", swing: "in", sill: 0 }], items: [] });

  // 링크에 담기 좋게 줄인 모양. 밖에서 들어온 값이라 읽을 때 모두 범위를 확인한다.
  function pack(p) {
    return [1, p.name, [p.room.w, p.room.d],
      p.openings.map((o) => [TYPES.indexOf(o.type), WALLS.indexOf(o.wall), o.pos, o.width, o.hinge === "b" ? 1 : 0, o.swing === "out" ? 1 : 0, o.sill || 0]),
      p.items.map((it) => {
        const k = BY_ID[it.kind], out = [it.kind, it.x, it.y, it.rot];
        if (it.w !== k.w || it.d !== k.d || it.h !== k.h || it.name !== k.name) out.push(it.w, it.d, it.h);
        if (it.name !== k.name) out.push(it.name);
        return out;
      })];
  }
  function unpack(a) {
    if (!Array.isArray(a) || a[0] !== 1) throw new Error("모르는 도면");
    const num = (v, lo, hi, def) => (Number.isFinite(v) ? clamp(Math.round(v), lo, hi) : def);
    const room = { w: num(a[2][0], 100, 1500, 340), d: num(a[2][1], 100, 1500, 420) };
    return {
      name: String(a[1] ?? "").slice(0, 20), room,
      openings: a[3].slice(0, 20).map((o) => fixOpening(room, { id: uid(), type: TYPES[o[0]] || "door", wall: WALLS[o[1]] || "s", pos: num(o[2], 0, 1500, 0), width: num(o[3], 40, 1000, 80), hinge: o[4] ? "b" : "a", swing: o[5] ? "out" : "in", sill: num(o[6], 0, 250, 0) })),
      items: a[4].slice(0, 80).filter((i) => Object.hasOwn(BY_ID, i[0])).map((i) => {
        const k = BY_ID[i[0]];
        return { id: uid(), kind: i[0], x: num(i[1], -1500, 1500, 0), y: num(i[2], -1500, 1500, 0), rot: num(i[3], 0, 3, 0),
          w: num(i[4], 5, 1000, k.w), d: num(i[5], 5, 1000, k.d), h: num(i[6], 1, 400, k.h), name: typeof i[7] === "string" ? i[7].slice(0, 20) : k.name };
      }),
    };
  }
  function toHash(p) {
    const bytes = new TextEncoder().encode(JSON.stringify(pack(p)));
    let s = ""; for (const b of bytes) s += String.fromCharCode(b);
    return "#p=" + btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }
  function fromHash(h) {
    if (!h.startsWith("#p=")) return null;
    try {
      const s = atob(h.slice(3).replace(/-/g, "+").replace(/_/g, "/"));
      return unpack(JSON.parse(new TextDecoder().decode(Uint8Array.from(s, (c) => c.charCodeAt(0)))));
    } catch { return null; }
  }
  function fixOpening(room, o) {
    const len = Check.wallLength(room, o.wall);
    o.width = clamp(o.width, 40, len);
    o.pos = clamp(o.pos, 0, len - o.width);
    return o;
  }
  const load = () => { try { return unpack(JSON.parse(localStorage.getItem(KEY))); } catch { return null; } };

  let plan, shared = false, sel = null, hover = null, result = { issues: [], doors: {} }, view = { s: 1, ox: 0, oy: 0 };
  let drag = null, guides = null, first = false;
  let past = [], future = [], saved = "";

  // ---------- 바뀐 내용 반영 ----------
  function start(p, isShared) {
    plan = p; shared = isShared; sel = hover = null; past = []; future = []; saved = JSON.stringify(plan);
    $("shared").hidden = !shared;
    refresh(true);
  }
  function commit() {
    const now = JSON.stringify(plan);
    if (now === saved) return;
    past.push(saved); if (past.length > 200) past.shift();
    future = []; saved = now;
    if (first) { first = false; }
    store();
  }
  function store() {
    try {
      if (shared) history.replaceState(null, "", toHash(plan));
      else localStorage.setItem(KEY, JSON.stringify(pack(plan)));
    } catch { say("이 브라우저에서는 자동 저장이 안 돼요. 링크 복사로 보관해 주세요."); }
  }
  let nudge = 0;
  function travel(a, b) {
    clearTimeout(nudge); commit();
    if (!a.length) return;
    b.push(saved); saved = a.pop(); plan = JSON.parse(saved);
    if (!find(sel)) sel = null;
    store(); refresh(true);
  }
  const find = (id) => plan.items.find((i) => i.id === id) || plan.openings.find((o) => o.id === id) || null;

  let queued = false;
  function refresh(form) {
    if (form) refresh.form = true;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; paint(); });
  }
  function paint() {
    result = Check.analyze(plan);
    layout(); render(); showIssues();
    if (refresh.form) { refresh.form = false; fillForm(); }
    $("undo").disabled = !past.length; $("redo").disabled = !future.length;
    $("area").textContent = Draw.area(plan.room);
    const demo = first && result.issues.some((i) => i.code === "door");
    $("hint").textContent = demo ? "예시 방이에요. 빨간 침대를 위로 끌어 보세요." : "";
  }
  function layout() {
    const W = board.clientWidth, H = board.clientHeight, dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(W * dpr) || canvas.height !== Math.round(H * dpr)) { canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); }
    const small = W < 560, l = small ? 46 : 84, r = small ? 20 : 44, t = small ? 98 : 104, b = small ? 26 : 62;
    const s = Math.min((W - l - r) / plan.room.w, (H - t - b) / plan.room.d, 2.4);
    view = { s, ox: l + (W - l - r - plan.room.w * s) / 2, oy: t + (H - t - b - plan.room.d * s) / 2, dpr, W, H };
  }
  function render() {
    ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
    ctx.fillStyle = Draw.T.sheet; ctx.fillRect(0, 0, view.W, view.H);
    Draw.plan(ctx, plan, view, { result, sel, hover, guides, measure: true });
    placeQuick();
  }
  function placeQuick() {
    const it = plan.items.find((i) => i.id === sel), q = $("quick");
    q.hidden = !it || !!(drag && drag.moved);
    if (q.hidden) return;
    const r = Check.rectOf(it), w = q.offsetWidth, h = q.offsetHeight;
    const top = view.oy + r.y1 * view.s - h - 10, bottom = view.oy + r.y2 * view.s + 10;
    q.style.left = clamp(view.ox + ((r.x1 + r.x2) / 2) * view.s - w / 2, 8, view.W - w - 8) + "px";
    q.style.top = (top > 52 ? top : Math.min(bottom, view.H - h - 8)) + "px";
  }

  // ---------- 점검 결과 ----------
  let shown = "";
  function showIssues() {
    const list = result.issues, fix = list.filter((i) => i.level !== "note").length, bad = list.some((i) => i.level === "bad");
    const head = !plan.items.length ? "가구를 넣어 보세요" : fix ? `고칠 곳이 ${fix}군데 있어요` : "이대로 놓아도 돼요";
    if ($("verdict").textContent !== head) $("verdict").textContent = head;
    $("verdict").parentElement.className = "check" + (bad ? " bad" : "");
    const sig = JSON.stringify(list.map((i) => [i.level, i.text, i.ids]));
    if (sig === shown) return;
    shown = sig;
    $("issues").replaceChildren(...list.map((i) => {
      const li = document.createElement("li"), b = document.createElement("button");
      li.className = i.level; b.type = "button"; b.textContent = i.text;
      b.onclick = () => select(i.ids[0]);
      li.append(b);
      return li;
    }));
  }
  const NOTE = $("note").textContent;
  let noteTimer = 0;
  function say(text) { $("note").textContent = text; clearTimeout(noteTimer); noteTimer = setTimeout(() => { $("note").textContent = NOTE; }, 7000); }

  // ---------- 고른 것의 치수 ----------
  function select(id) { sel = id; refresh(true); }
  // 같은 가구를 고르고 있는 동안에는 칸을 새로 만들지 않고 값만 맞춘다. 새로 만들면 치던 칸에서 커서가 빠진다.
  let formFor = "", syncs = [];
  function field(label, get, lo, hi, apply) {
    const l = document.createElement("label"), i = document.createElement("input"), top = () => (typeof hi === "function" ? hi() : hi);
    l.append(label + " ", i);
    Object.assign(i, { type: "number", inputMode: "numeric", min: lo });
    const sync = () => { i.max = top(); if (+i.value !== get() || i.value === "") i.value = get(); };
    i.oninput = () => { const v = Math.round(+i.value); if (i.value !== "" && v >= lo && v <= top()) { apply(v); refresh(); } };
    i.onchange = () => { if (i.value !== "" && Number.isFinite(+i.value)) apply(clamp(Math.round(+i.value), lo, top())); commit(); refresh(true); };
    syncs.push(sync); sync();
    return l;
  }
  function button(text, fn) { const b = document.createElement("button"); b.type = "button"; b.textContent = text; b.onclick = fn; return b; }
  function group(cls, ...kids) { const d = document.createElement("div"); d.className = cls; d.append(...kids); return d; }
  function fillForm() {
    const set = (id, v) => { if (+$(id).value !== v || $(id).value === "") $(id).value = v; };
    set("roomW", plan.room.w); set("roomD", plan.room.d);
    if ($("planName").value !== plan.name) $("planName").value = plan.name;
    const box = $("pick"), it = find(sel);
    box.hidden = !it;
    if (!it) { formFor = ""; syncs = []; return box.replaceChildren(); }
    const flat = it.wall === "n" || it.wall === "s", sig = [it.id, flat].join();
    if (sig === formFor) return syncs.forEach((f) => f());
    formFor = sig; syncs = [];
    // 되돌리기를 하면 객체가 새로 생기므로 그때그때 id로 찾는다
    const id = it.id, cur = () => find(id) || it;
    if (it.kind) {
      const name = document.createElement("input");
      name.maxLength = 20; name.setAttribute("aria-label", "가구 이름");
      name.oninput = () => { cur().name = name.value.trim() || BY_ID[cur().kind].name; refresh(); };
      name.onchange = () => { commit(); refresh(true); };
      syncs.push(() => { if (name.value.trim() !== cur().name) name.value = cur().name; }); syncs[0]();
      const size = (key) => [() => cur()[key], 5, 1000, (v) => { cur()[key] = v; keepIn(cur()); }];
      const kids = [group("head", name), group("dims", field("가로", ...size("w")), field("깊이", ...size("d")), field("높이", () => cur().h, 1, 400, (v) => { cur().h = v; }))];
      if (it.kind.startsWith("bed")) { const p = document.createElement("p"); p.textContent = "매트리스 크기예요. 프레임까지 재면 몇 cm 더 커요."; kids.push(p); }
      box.replaceChildren(...kids);
      return;
    }
    const h = document.createElement("h2"), len = () => Check.wallLength(plan.room, cur().wall);
    h.textContent = { door: "여닫이문", slide: "미닫이문", window: "창문" }[it.type];
    const fields = [field("폭", () => cur().width, 40, len, (v) => { cur().width = v; fixOpening(plan.room, cur()); }),
      field(flat ? "왼쪽 벽에서" : "위쪽 벽에서", () => cur().pos, 0, () => len() - cur().width, (v) => { cur().pos = v; })];
    if (it.type === "window") fields.push(field("창턱 높이", () => cur().sill, 0, 250, (v) => { cur().sill = v; }));
    const row = [];
    if (it.type === "door") {
      const swing = button("", () => { cur().swing = cur().swing === "in" ? "out" : "in"; commit(); refresh(true); });
      syncs.push(() => { swing.textContent = cur().swing === "in" ? "밖으로 열기" : "안으로 열기"; }); syncs.at(-1)();
      row.push(button("경첩 반대로", () => { cur().hinge = cur().hinge === "a" ? "b" : "a"; commit(); refresh(true); }), swing);
    }
    row.push(button("지우기", remove));
    box.replaceChildren(group("head", h), group("dims", ...fields), group("row", ...row));
  }

  // ---------- 가구 다루기 ----------
  function keepIn(it) {
    const r = Check.rectOf(it), w = r.x2 - r.x1, d = r.y2 - r.y1;
    it.x = w > plan.room.w ? 0 : clamp(it.x, 0, plan.room.w - w);
    it.y = d > plan.room.d ? 0 : clamp(it.y, 0, plan.room.d - d);
  }
  function turn() {
    const it = plan.items.find((i) => i.id === sel); if (!it) return;
    const a = Check.rectOf(it);
    it.rot = (it.rot + 1) % 4;
    it.x = Math.round((a.x1 + a.x2 - (it.rot % 2 ? it.d : it.w)) / 2); it.y = Math.round((a.y1 + a.y2 - (it.rot % 2 ? it.w : it.d)) / 2);
    keepIn(it); commit(); refresh(true);
  }
  function remove() {
    if (!find(sel)) return;
    plan.items = plan.items.filter((i) => i.id !== sel); plan.openings = plan.openings.filter((o) => o.id !== sel);
    sel = hover = null; commit(); refresh(true); canvas.focus({ preventScroll: true });
  }
  function copy() {
    const it = plan.items.find((i) => i.id === sel); if (!it) return;
    const spec = { ...it, id: uid() }, f = Check.findSpot(plan, spec);
    const next = f.fits ? f.item : { ...spec, x: it.x + 15, y: it.y + 15 };
    keepIn(next); plan.items.push(next); sel = next.id; commit(); refresh(true);
  }
  // 의자는 빈 책상이나 식탁 앞에 밀어 넣어 준다
  function tuck(chair) {
    for (const t of plan.items) {
      if (!Check.kindOf(t).under) continue;
      const r = Check.rectOf(t), [fx, fy] = Check.FRONT[t.rot];
      const it = { ...chair, rot: (t.rot + 2) % 4 }, cx = (r.x1 + r.x2) / 2, cy = (r.y1 + r.y2) / 2, half = chair.d / 2 - 20;
      it.x = Math.round((fx > 0 ? r.x2 + half : fx < 0 ? r.x1 - half : cx) - (fx ? chair.d : chair.w) / 2);
      it.y = Math.round((fy > 0 ? r.y2 + half : fy < 0 ? r.y1 - half : cy) - (fy ? chair.d : chair.w) / 2);
      const q = Check.rectOf(it), inside = q.x1 >= 0 && q.y1 >= 0 && q.x2 <= plan.room.w && q.y2 <= plan.room.d;
      if (inside && plan.items.every((o) => o === t || Check.kindOf(o).flat || !Check.overlap(q, Check.rectOf(o)))) return { fits: true, item: it, issues: [] };
    }
    return null;
  }
  function place(spec, how) {
    const f = (spec.kind === "chai" && tuck(spec)) || Check.findSpot(plan, spec), box = $("answer");
    const real = f.fits ? f.issues.filter((i) => i.level !== "note") : [];
    if (f.fits) { plan.items.push(f.item); sel = f.item.id; commit(); refresh(true); }
    if (how !== "ask" && f.fits) { box.hidden = true; return; }
    const b = document.createElement("b"), p = document.createElement("span");
    box.replaceChildren(b, p); box.hidden = false;
    if (f.fits && !real.length) { b.textContent = "들어가요"; p.textContent = "도면에 놓아 두었어요. 끌어서 옮겨도 돼요."; }
    else if (f.fits) { b.textContent = real[0].level === "bad" ? "자리는 있지만 쓰기 어려워요" : "들어가지만 조금 불편해요"; p.textContent = real[0].text; }
    else {
      b.textContent = `${Check.josa(spec.name, "이/가")} 들어갈 자리가 없어요`;
      p.textContent = f.maxW ? `가로를 ${f.maxW}cm까지 줄이면 들어가요.` : "다른 가구를 옮기거나 빼야 해요.";
      const go = button("그래도 놓기", () => {
        const it = { ...spec, x: Math.round((plan.room.w - spec.w) / 2), y: Math.round((plan.room.d - spec.d) / 2), rot: 0 };
        keepIn(it); plan.items.push(it); sel = it.id; box.hidden = true; commit(); refresh(true);
      });
      box.append(document.createElement("br"), go);
    }
  }
  function addOpening(type) {
    const width = type === "door" ? 80 : type === "slide" ? 180 : 150, taken = plan.openings;
    let best = null;
    for (const wall of type === "window" ? ["n", "e", "w", "s"] : ["s", "e", "w", "n"]) {
      const len = Check.wallLength(plan.room, wall), w = Math.min(width, len);
      for (let pos = 0; pos <= len - w && !best; pos += 10) {
        const at = type === "door" ? pos + (pos + 10 + w <= len ? 10 : 0) : Math.round((len - w) / 2 + (pos / 20) * (pos % 20 ? 10 : -10));
        if (at < 0 || at + w > len) continue;
        if (taken.every((o) => o.wall !== wall || at + w <= o.pos || at >= o.pos + o.width)) best = { wall, pos: at, width: w };
      }
      if (best) break;
    }
    const o = fixOpening(plan.room, { id: uid(), type, wall: "n", pos: 0, width, hinge: "a", swing: "in", sill: type === "window" ? 90 : 0, ...best });
    plan.openings.push(o); sel = o.id; commit(); refresh(true);
  }

  // ---------- 마우스와 손가락 ----------
  const at = (e) => { const b = canvas.getBoundingClientRect(); return { x: (e.clientX - b.left - view.ox) / view.s, y: (e.clientY - b.top - view.oy) / view.s }; };
  function hit(p, touch) {
    const near = (touch ? 10 : 4) / view.s, inside = (r, m) => p.x >= r.x1 - m && p.x <= r.x2 + m && p.y >= r.y1 - m && p.y <= r.y2 + m;
    const order = (it) => { const k = Check.kindOf(it); return k.flat ? 0 : k.loose ? 2 : 1; };
    const sorted = plan.items.map((it, i) => [it, i]).sort((a, b) => order(b[0]) - order(a[0]) || b[1] - a[1]).map((v) => v[0]);
    const chosen = sorted.find((it) => it.id === sel && inside(Check.rectOf(it), 0));
    const it = (chosen && !Check.kindOf(chosen).flat ? chosen : null) || sorted.find((v) => inside(Check.rectOf(v), 0));
    for (const o of plan.openings) {
      const r = Check.openingRect(plan.room, o, -Draw.WALL);
      if (inside({ x1: Math.min(r.x1, r.x2), x2: Math.max(r.x1, r.x2), y1: Math.min(r.y1, r.y2), y2: Math.max(r.y1, r.y2) }, it ? 0 : near)) return o;
    }
    return it || null;
  }
  function snap(it, x, y, free) {
    const turned = it.rot % 2, w = turned ? it.d : it.w, d = turned ? it.w : it.d, lim = clamp(8 / view.s, 2, 8);
    guides = [];
    const pull = (v, size, len, key) => {
      if (free) return Math.round(v);
      const lines = [[0, 0], [len, 0]];
      for (const o of plan.items) {
        if (o === it || Check.kindOf(o).flat) continue;
        const r = Check.rectOf(o);
        lines.push([key === "x" ? r.x1 : r.y1, 1], [key === "x" ? r.x2 : r.y2, 1]);
      }
      let best = null;
      for (const [q, g] of lines) for (const off of [0, size]) { const gap = Math.abs(v + off - q); if (gap <= lim && (!best || gap < best.gap)) best = { gap, v: q - off, q, g }; }
      if (!best) return Math.round(v);
      if (best.g) guides.push({ [key]: best.q });
      return best.v;
    };
    it.x = pull(x, w, plan.room.w, "x"); it.y = pull(y, d, plan.room.d, "y");
    keepIn(it);
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button) return;
    const p = at(e), t = hit(p, e.pointerType === "touch");
    select(t ? t.id : null);
    if (!t) return;
    drag = { id: t.id, dx: p.x - (t.kind ? t.x : 0), dy: p.y - (t.kind ? t.y : 0), sx: e.clientX, sy: e.clientY, moved: false, p };
    if (!t.kind) drag.grab = (t.wall === "n" || t.wall === "s" ? p.x : p.y) - t.pos;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener("pointermove", (e) => {
    const p = at(e);
    if (!drag) {
      const t = e.pointerType === "mouse" ? hit(p) : null, id = t ? t.id : null;
      canvas.style.cursor = t ? "grab" : "default";
      if (id !== hover) { hover = id; render(); }
      return;
    }
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 3) return;
    drag.moved = true; canvas.style.cursor = "grabbing";
    moveTo(find(drag.id), p, e.altKey);
  });
  function moveTo(t, p, free) {
    if (!t) return;
    if (t.kind) snap(t, p.x - drag.dx, p.y - drag.dy, free);
    else {
      const { w, d } = plan.room, gaps = { n: Math.abs(p.y), s: Math.abs(d - p.y), w: Math.abs(p.x), e: Math.abs(w - p.x) };
      const near = Object.keys(gaps).reduce((a, b) => (gaps[b] < gaps[a] ? b : a));
      if (near !== t.wall && gaps[near] + 25 < gaps[t.wall]) t.wall = near;
      t.pos = Math.round((t.wall === "n" || t.wall === "s" ? p.x : p.y) - drag.grab);
      fixOpening(plan.room, t);
    }
    refresh(true);
  }
  function drop() { if (!drag) return; drag = null; guides = null; canvas.style.cursor = "default"; commit(); refresh(true); }
  canvas.addEventListener("pointerup", drop);
  canvas.addEventListener("pointercancel", drop);
  canvas.addEventListener("pointerleave", () => { if (!drag && hover) { hover = null; render(); } });
  // 손가락으로 가구를 잡았을 때만 화면이 같이 밀리지 않게 막는다
  canvas.addEventListener("touchstart", (e) => { if (e.touches.length === 1 && hit(at(e.touches[0]), true)) e.preventDefault(); }, { passive: false });

  // 새로 끌어 온 가구는 가까운 벽에 등을 대고 방 안쪽을 보게 돌려 준다
  function faceRoom(it, p) {
    const gaps = [p.y, plan.room.w - p.x, plan.room.d - p.y, p.x], near = gaps.indexOf(Math.min(...gaps));
    if (gaps[near] < it.d / 2 + 35) it.rot = near;
    const turned = it.rot % 2;
    drag.dx = (turned ? it.d : it.w) / 2; drag.dy = (turned ? it.w : it.d) / 2;
  }
  // 목록에서 끌어 오기
  function dragIn(tile, kind) {
    let from = null, item = null;
    const ghost = $("ghost");
    tile.addEventListener("pointerdown", (e) => { if (e.button || e.pointerType === "touch") return; from = { x: e.clientX, y: e.clientY }; item = null; tile.setPointerCapture(e.pointerId); });
    tile.addEventListener("pointermove", (e) => {
      if (!from || (!drag && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 6)) return;
      if (!drag) { item = make(kind.id, 0, 0); drag = { id: item.id, dx: kind.w / 2, dy: kind.d / 2, moved: true }; ghost.textContent = kind.name; }
      const p = at(e), m = 30, over = p.x > -m && p.y > -m && p.x < plan.room.w + m && p.y < plan.room.d + m;
      ghost.hidden = over; ghost.style.left = e.clientX + "px"; ghost.style.top = e.clientY + "px";
      const has = plan.items.includes(item);
      if (over && !has) { plan.items.push(item); sel = item.id; }
      if (!over && has) { plan.items = plan.items.filter((i) => i !== item); sel = null; refresh(true); }
      if (over) { faceRoom(item, p); moveTo(item, p, e.altKey); }
    });
    const end = () => { if (drag && item) { tile.dataset.dragged = "1"; setTimeout(() => { delete tile.dataset.dragged; canvas.focus({ preventScroll: true }); }); drop(); } from = null; item = null; ghost.hidden = true; };
    tile.addEventListener("pointerup", end); tile.addEventListener("pointercancel", end);
  }

  // ---------- 목록 만들기 ----------
  function buildCatalog() {
    const root = $("catalog"), dpr = Math.max(2, window.devicePixelRatio || 1);
    const head = (t) => { const h = document.createElement("h3"); h.textContent = t; return h; };
    const icon = {
      door: '<path d="M4 30h10M46 30h10M14 30V4M14 4a28 28 0 0 1 28 26" /><path d="M14 25v5M46 25v5"/>',
      slide: '<path d="M4 17h6M50 17h6M10 11v12M50 11v12"/><path d="M10 14h22M28 20h22" stroke-width="2.6"/>',
      window: '<path d="M4 17h6M50 17h6M10 11h40v12H10zM10 17h40"/>',
    };
    const ops = document.createElement("div"); ops.className = "tiles";
    for (const [type, name] of [["door", "여닫이문"], ["slide", "미닫이문"], ["window", "창문"]]) {
      const b = document.createElement("button"); b.type = "button"; b.className = "tile";
      b.innerHTML = `<svg viewBox="0 0 60 34" aria-hidden="true">${icon[type]}</svg>`; b.append(name);
      b.onclick = () => addOpening(type); ops.append(b);
    }
    root.append(head("문과 창문"), ops);
    for (const g of GROUPS) {
      const box = document.createElement("div"); box.className = "tiles";
      for (const k of g.items) {
        const b = document.createElement("button"), cv = document.createElement("canvas");
        b.type = "button"; b.className = "tile"; b.title = `${k.name} ${k.w}×${k.d}×${k.h}cm`;
        Draw.thumb(cv, k, dpr, Math.max(...g.items.map((i) => i.d))); b.append(cv, k.name);
        b.onclick = () => { if (!b.dataset.dragged) place(make(k.id, 0, 0), "add"); };
        dragIn(b, k); box.append(b);
      }
      root.append(head(g.name), box);
    }
  }

  // ---------- 단추와 글쇠 ----------
  $("fit").onsubmit = (e) => {
    e.preventDefault();
    const get = (id, lo, hi) => { const v = clamp(Math.round(+$(id).value) || 0, lo, hi); $(id).value = v; return v; };
    place(make("box", 0, 0, 0, { name: "새 가구", w: get("fitW", 10, 1000), d: get("fitD", 10, 1000), h: get("fitH", 1, 400) }), "ask");
  };
  // 방 크기를 바꾸면 오른쪽과 아래쪽 벽에 붙인 가구는 벽을 따라간다.
  // 숫자를 치는 도중에 자리가 흐트러지지 않게, 늘 마지막으로 저장한 배치에서 다시 계산한다.
  function resizeRoom(key, v) {
    const base = JSON.parse(saved), delta = v - base.room[key], axis = key === "w" ? "x" : "y", far = key === "w" ? "x2" : "y2";
    plan.room[key] = v;
    for (const it of plan.items) {
      const b = base.items.find((i) => i.id === it.id);
      if (!b) continue;
      it.x = b.x; it.y = b.y;
      if (Check.rectOf(b)[far] === base.room[key]) it[axis] += delta;
      keepIn(it);
    }
    plan.openings = base.openings.map((o) => fixOpening(plan.room, o));
  }
  for (const [id, key] of [["roomW", "w"], ["roomD", "d"]]) {
    $(id).onfocus = commit;
    $(id).oninput = () => { const v = Math.round(+$(id).value); if (v >= 100 && v <= 1500) { resizeRoom(key, v); refresh(); } };
    $(id).onchange = () => { if ($(id).value !== "") resizeRoom(key, clamp(Math.round(+$(id).value) || 100, 100, 1500)); commit(); refresh(true); };
  }
  $("planName").oninput = () => { plan.name = $("planName").value; };
  $("planName").onchange = commit;
  $("undo").onclick = () => travel(past, future);
  $("redo").onclick = () => travel(future, past);
  $("quick").onclick = (e) => { const f = { turn, copy, del: remove }[e.target.dataset.do]; if (f) f(); };
  $("clear").onclick = () => { const keep = plan.room; plan = { ...empty(), name: plan.name, room: { ...keep } }; plan.openings.forEach((o) => fixOpening(plan.room, o)); sel = null; first = false; commit(); refresh(true); say("빈 방으로 바꿨어요. 되돌리기를 누르면 돌아와요."); };
  $("png").onclick = async () => {
    try { await document.fonts.load('16px "Orbit"', plan.name + "가구"); } catch { /* 글꼴이 없으면 기본 글꼴로 저장한다 */ }
    Draw.sheet(plan, result).toBlob((blob) => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob); a.download = `${(plan.name || "가구 배치도").replace(/[\\/:*?"<>|]/g, " ").trim() || "가구 배치도"}.png`;
      a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
      say("이미지를 저장했어요.");
    });
  };
  $("link").onclick = async () => {
    const url = location.href.split("#")[0] + toHash(plan);
    try { await navigator.clipboard.writeText(url); say("링크를 복사했어요. 받은 사람도 같은 도면을 볼 수 있어요."); }
    catch { window.prompt("이 주소를 복사하세요.", url); }
  };
  $("mine").onclick = () => { history.replaceState(null, "", location.pathname + location.search); const m = load(); first = !m; start(m || sample(), false); };
  $("keep").onclick = () => {
    if (load() && !window.confirm("지금 있는 내 도면을 이 도면으로 바꿀까요? 원래 내 도면은 사라져요.")) return;
    history.replaceState(null, "", location.pathname + location.search);
    shared = false; $("shared").hidden = true; store(); say("내 도면으로 저장했어요.");
  };

  window.addEventListener("keydown", (e) => {
    const typing = e.target.matches && e.target.matches("input");
    if ((e.ctrlKey || e.metaKey) && !typing) {
      const k = e.key.toLowerCase();
      if (k === "z") { e.preventDefault(); return e.shiftKey ? travel(future, past) : travel(past, future); }
      if (k === "y") { e.preventDefault(); return travel(future, past); }
      if (k === "d") { e.preventDefault(); return copy(); }
      return;
    }
    if (typing || e.altKey) return;
    if (e.key === "Escape") return select(null);
    const t = find(sel);
    if (!t) return;
    if (e.key === "Delete" || e.key === "Backspace") { e.preventDefault(); return remove(); }
    if (e.code === "KeyR" && t.kind) { e.preventDefault(); return turn(); }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d) return;
    e.preventDefault();
    const n = e.shiftKey ? 10 : 1;
    if (t.kind) { t.x += d[0] * n; t.y += d[1] * n; keepIn(t); }
    else { t.pos += (t.wall === "n" || t.wall === "s" ? d[0] : d[1]) * n; fixOpening(plan.room, t); }
    refresh(true); clearTimeout(nudge); nudge = setTimeout(commit, 400);
  });
  new ResizeObserver(() => refresh()).observe(board);
  document.fonts.addEventListener("loadingdone", () => refresh());
  window.addEventListener("hashchange", () => { const p = fromHash(location.hash); if (p) start(p, true); else if (location.hash) say(BROKEN); });

  const BROKEN = "링크가 잘려서 받은 도면을 열지 못했어요. 링크를 다시 받아 보세요.";
  buildCatalog();
  const got = fromHash(location.hash), mine = load();
  first = !got && !mine;
  start(got || mine || sample(), !!got);
  if (!got && location.hash.startsWith("#p=")) say(BROKEN);
})();
