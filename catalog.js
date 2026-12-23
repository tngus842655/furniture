// 가구 목록. 크기는 모두 cm이고, 흔히 파는 크기를 기준으로 적었다.
//   w 가로, d 깊이, h 높이
//   front  앞쪽에 비워 두어야 쓰기 편한 거리(문이나 서랍을 열고 서는 자리)
//   flat   바닥에 깔려서 다른 가구와 겹쳐도 되는 것
//   loose  쉽게 옮길 수 있어 통로를 막는다고 보지 않는 것
//   built  집에 붙어 있어 들여올 필요가 없는 것
//   skip   그 앞까지 걸어갈 필요가 없는 것
(function (root, make) {
  const api = make();
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.Catalog = api;
})(typeof self !== "undefined" ? self : this, function () {
  const GROUPS = [
    { name: "침실", items: [
      { id: "bed1", name: "싱글 침대", w: 100, d: 200, h: 45, sym: "bed" },
      { id: "bed2", name: "슈퍼싱글 침대", w: 110, d: 200, h: 45, sym: "bed" },
      { id: "bed3", name: "퀸 침대", w: 150, d: 200, h: 45, sym: "bed2" },
      { id: "bed4", name: "킹 침대", w: 160, d: 200, h: 45, sym: "bed2" },
      { id: "bed5", name: "라지킹 침대", w: 180, d: 200, h: 45, sym: "bed2" },
      { id: "side", name: "협탁", w: 45, d: 40, h: 50, sym: "side", skip: true },
    ] },
    { name: "수납", items: [
      { id: "ward", name: "옷장", w: 80, d: 60, h: 200, sym: "wardrobe", front: 60 },
      { id: "hang", name: "행거", w: 100, d: 45, h: 170, sym: "hanger", front: 50 },
      { id: "draw", name: "서랍장", w: 80, d: 45, h: 80, sym: "drawer", front: 60 },
      { id: "book", name: "책장", w: 80, d: 30, h: 180, sym: "books", front: 45 },
    ] },
    { name: "책상과 식탁", items: [
      { id: "desk", name: "책상", w: 120, d: 60, h: 73, sym: "desk", front: 70, under: true },
      { id: "vani", name: "화장대", w: 80, d: 45, h: 75, sym: "vanity", front: 60, under: true },
      { id: "tabl", name: "식탁", w: 120, d: 75, h: 73, sym: "table", under: true },
      { id: "chai", name: "의자", w: 50, d: 52, h: 85, sym: "chair", loose: true, skip: true },
    ] },
    { name: "거실", items: [
      { id: "sof2", name: "2인 소파", w: 150, d: 85, h: 80, sym: "sofa2", front: 35 },
      { id: "sof3", name: "3인 소파", w: 200, d: 90, h: 80, sym: "sofa3", front: 35 },
      { id: "tv", name: "TV장", w: 160, d: 40, h: 45, sym: "tv", skip: true },
      { id: "low", name: "소파 테이블", w: 100, d: 50, h: 40, sym: "table", skip: true },
      { id: "rug", name: "러그", w: 200, d: 150, h: 1, sym: "rug", flat: true, skip: true },
      { id: "plan", name: "화분", w: 35, d: 35, h: 120, sym: "plant", loose: true, skip: true },
    ] },
    { name: "가전", items: [
      { id: "fri1", name: "작은 냉장고", w: 55, d: 60, h: 150, sym: "fridge", front: 60 },
      { id: "fri2", name: "4도어 냉장고", w: 91, d: 92, h: 185, sym: "fridge2", front: 70 },
      { id: "wash", name: "세탁기", w: 69, d: 83, h: 99, sym: "washer", front: 60 },
      { id: "air", name: "스탠드 에어컨", w: 40, d: 35, h: 185, sym: "aircon", skip: true },
    ] },
    { name: "집 구조", items: [
      { id: "wall", name: "기둥", w: 40, d: 40, h: 230, sym: "pillar", built: true, skip: true },
      { id: "clos", name: "붙박이장", w: 180, d: 60, h: 230, sym: "wardrobe", built: true, front: 60 },
    ] },
  ];
  const CUSTOM = { id: "box", name: "가구", w: 100, d: 50, h: 80, sym: "box" };
  const BY_ID = { box: CUSTOM };
  for (const g of GROUPS) for (const it of g.items) BY_ID[it.id] = it;
  return { GROUPS, BY_ID, CUSTOM };
});
