const test = require("node:test");
const assert = require("node:assert");
const C = require("../check.js");
const { BY_ID } = require("../catalog.js");
let n = 0;
const put = (kind, x, y, rot = 0, more = {}) => { const k = BY_ID[kind]; return { id: "i" + ++n, kind, name: k.name, w: k.w, d: k.d, h: k.h, x, y, rot, ...more }; };
const door = (more = {}) => ({ id: "d1", type: "door", wall: "s", pos: 10, width: 80, hinge: "a", swing: "in", ...more });
const codes = (r) => r.issues.map((i) => i.code);
const room = { w: 300, d: 400 };

test("빈 방은 문제가 없다", () => assert.deepEqual(C.analyze({ room, openings: [door()], items: [] }).issues, []));
test("겹침은 얕은 쪽 깊이로 잰다", () => {
  const r = C.analyze({ room, openings: [], items: [put("bed1", 0, 0), put("desk", 90, 0)] });
  assert.equal(r.issues.find((i) => i.code === "overlap").text, "싱글 침대와 책상이 10cm 겹쳐요.");
});
test("딱 붙은 가구는 겹친 게 아니다", () => assert.ok(!codes(C.analyze({ room, openings: [], items: [put("bed1", 0, 0), put("desk", 100, 0)] })).includes("overlap")));
test("의자는 책상 밑에, 러그는 침대 밑에 들어간다", () => {
  const r = C.analyze({ room, openings: [], items: [put("desk", 100, 0), put("chai", 130, 30), put("rug", 50, 0), put("bed1", 0, 150)] });
  assert.ok(!codes(r).includes("overlap"));
});
test("문이 열리는 각도: 계산으로 구한 값과 맞는다", () => {
  // 경첩 (10,400), 문 폭 80. 윗변이 y=340인 물건이 아니라 아랫변이 y=340에 있으면 sin(t)=60/80에서 닿는다.
  const it = put("box", 10, 300, 0, { w: 100, d: 40 });
  const a = C.doorAngle(room, door(), [it]).angle;
  const exact = (Math.asin(60 / 80) * 180) / Math.PI; // 48.6도
  assert.ok(Math.abs(a - exact) <= 1, `${a} vs ${exact}`);
});
test("경첩이 반대쪽이거나 밖으로 열리면 걸리지 않는다", () => {
  const it = put("box", 95, 330, 0, { w: 60, d: 40 });
  assert.equal(C.doorAngle(room, door({ hinge: "b" }), [it]).angle, 90);
  const near = put("box", 10, 330, 0, { w: 60, d: 40 });
  assert.ok(C.doorAngle(room, door(), [near]).angle < 90);
  assert.equal(C.doorAngle(room, door({ swing: "out" }), [near]).angle, 90);
});
test("네 벽 모두에서 문이 방 안쪽으로 열린다", () => {
  for (const wall of ["n", "e", "s", "w"]) for (const hinge of ["a", "b"]) {
    const o = door({ wall, hinge, pos: 100 });
    const s = C.doorSwing(room, o);
    const x = s.hinge[0] + s.normal[0] * 80, y = s.hinge[1] + s.normal[1] * 80;
    assert.ok(x >= 0 && x <= room.w && y >= 0 && y <= room.d, wall + hinge);
    assert.ok(Math.abs(s.closed[0] * s.normal[0] + s.closed[1] * s.normal[1]) < 1e-9);
  }
});
test("통로 폭을 1cm까지 맞게 잰다", () => {
  for (const gap of [25, 38, 47, 52, 59]) {
    // 가운데를 가로지르는 벽을 두고 오른쪽 끝만 gap만큼 비운다
    const wall = put("wall", 0, 200, 0, { w: 300 - gap, d: 30 });
    const bed = put("bed1", 0, 0);
    const r = C.analyze({ room, openings: [door()], items: [wall, bed] });
    const p = r.issues.find((i) => i.code === "path");
    assert.ok(p, "gap " + gap);
    assert.equal(p.gap, gap);
    assert.equal(p.level, gap < 30 ? "bad" : "warn");
  }
});
test("60cm 이상이면 통로를 문제 삼지 않는다", () => {
  for (const gap of [60, 61, 75]) {
    const r = C.analyze({ room, openings: [door()], items: [put("wall", 0, 200, 0, { w: 300 - gap, d: 30 }), put("bed1", 0, 0)] });
    assert.ok(!codes(r).includes("path"), "gap " + gap);
  }
});
test("책상 옆 틈은 지나는 길이 아니면 재지 않는다", () => {
  const r = C.analyze({ room: { w: 340, d: 420 }, openings: [door({ pos: 20 })], items: [put("bed2", 0, 160), put("desk", 170, 0), put("ward", 280, 190, 1)] });
  assert.ok(!codes(r).includes("path"));
});
test("완전히 막히면 막혔다고 한다", () => {
  const r = C.analyze({ room, openings: [door()], items: [put("wall", 0, 200, 0, { w: 300, d: 30 }), put("bed1", 0, 0)] });
  assert.match(r.issues.find((i) => i.code === "path").text, /막혔어요/);
});
test("같은 좁은 길 뒤의 가구는 한 줄로 묶는다", () => {
  const r = C.analyze({ room, openings: [door()], items: [put("wall", 0, 220, 0, { w: 255, d: 20 }), put("bed1", 0, 0), put("ward", 220, 0)] });
  const p = r.issues.filter((i) => i.code === "path");
  assert.equal(p.length, 1);
  assert.equal(p[0].ids.length, 2);
});
test("옷장 앞 공간: 네 방향 모두 맞게 잰다", () => {
  const big = { w: 400, d: 400 };
  const cases = [[0, 100, 0, 100, 60 + 38], [2, 100, 340, 100, 340 - 38 - 40], [3, 0, 100, 60 + 38, 100], [1, 340, 100, 340 - 38 - 40, 100]];
  for (const [rot, x, y, ox, oy] of cases) {
    const w = put("ward", x, y, rot), o = put("box", ox, oy, 0, { w: rot % 2 ? 40 : 80, d: rot % 2 ? 80 : 40 });
    const f = C.analyze({ room: big, openings: [], items: [w, o] }).issues.find((i) => i.code === "front");
    assert.equal(f && f.gap, 38, "rot " + rot);
  }
});
test("창문은 창턱보다 높은 가구만 가린다", () => {
  const win = { id: "w1", type: "window", wall: "n", pos: 100, width: 120, sill: 90 };
  const r = C.analyze({ room, openings: [win], items: [put("ward", 60, 0), put("desk", 150, 0)] });
  assert.deepEqual(r.issues.filter((i) => i.code === "window").map((i) => i.text), ["옷장이 창문을 40cm 가려요."]);
});
test("문보다 두꺼운 가구를 알려 준다", () => {
  const r = C.analyze({ room, openings: [door()], items: [put("fri2", 0, 0), put("ward", 200, 0)] });
  assert.deepEqual(r.issues.filter((i) => i.code === "carry").length, 1);
});
test("자리 찾기: 겹치지 않고 새 문제가 없는 곳에 놓는다", () => {
  const plan = { room: { w: 330, d: 420 }, openings: [door()], items: [put("bed2", 0, 0)] };
  const spec = { id: "new", kind: "desk", name: "책상", w: 120, d: 60, h: 73 };
  const f = C.findSpot(plan, spec);
  assert.equal(f.fits, true);
  assert.deepEqual(f.issues, []);
});
test("자리 찾기: 안 들어가면 줄일 폭을 알려 준다", () => {
  const plan = { room: { w: 200, d: 60 }, openings: [], items: [put("box", 0, 0, 0, { w: 62, d: 60 })] };
  assert.deepEqual(C.findSpot(plan, { id: "n", kind: "box", name: "장", w: 150, d: 60, h: 200 }), { fits: false, maxW: 138 });
});
test("조사", () => {
  assert.equal(C.josa("책상", "이/가"), "책상이");
  assert.equal(C.josa("의자", "과/와"), "의자와");
  assert.equal(C.josa("벽", "으로/로"), "벽으로");
  assert.equal(C.josa("서랍", "으로/로"), "서랍으로");
  assert.equal(C.josa("거울", "으로/로"), "거울로");
});
test("속도: 가구 20개인 큰 방도 한 번에 끝난다", () => {
  const items = Array.from({ length: 20 }, (_, i) => put("side", (i % 5) * 120, Math.floor(i / 5) * 120));
  const plan = { room: { w: 600, d: 600 }, openings: [door()], items };
  let t = performance.now(); C.analyze(plan); const a = performance.now() - t;
  t = performance.now(); C.findSpot(plan, { id: "n", kind: "desk", name: "책상", w: 120, d: 60, h: 73 }); const b = performance.now() - t;
  console.log(`점검 ${a.toFixed(0)}ms, 자리 찾기 ${b.toFixed(0)}ms`);
  assert.ok(a < 120 && b < 1500);
});
