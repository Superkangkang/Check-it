/**
 * Tray: a raised tray with four tiles inlaid in it, one to each corner. Each
 * row holds a large tile and a small one, and the pair is turned half a circle
 * from the pair below it. The pointer is projected onto the tray's surface; the
 * tile it lands on rises and takes the bright, and the rest lie flat. At rest
 * every tile is flush, so the tray reads as four empty slots waiting to be
 * filled. The value is how far a tile rises.
 *
 * The pattern: discrete items on one plane. A hit test on the resting
 * footprints, one spring per tile, and a rest that is a composition of sizes.
 */
const PB = 8, BASE = 2.2, PR = 10, TR = 8;
const PLATE = [0, 0, 160, 112];
const TRAY = [22, 16, 138, 96];
const TOP = 8, B = 2;

/**
 * Four tiles, one to each corner of the tray. A row holds one large tile and
 * one small one, and the row below turns the pair half a circle, so the large
 * tiles sit on opposite corners. Read in the isometric view a row runs down to
 * the right; that tilt is the projection, not the layout.
 */
const CELLS = [
  [32, 26, 78, 54], [92, 34, 124, 52],
  [36, 62, 68, 80], [82, 60, 128, 88],
];

function mount({ stage, svg, read }, value) {
  const {
    Cam, facing, fit, mk, pointer, prism, proj, put,
    register, disposer, rings, solid, spring, stepS, unproj,
  } = HL;

  const bag = disposer();
  let lift = value, act = -1;

  const C = Cam(45, 0.5, 2.0);
  // Fitted with a tile at full rise, so nothing leaves the frame at intensity 1.
  fit(C, [
    [PLATE[0], PLATE[1], -PB], [PLATE[2], PLATE[3], -PB],
    [PLATE[0], PLATE[3], -PB], [PLATE[2], PLATE[1], -PB],
    [TRAY[0], TRAY[1], TOP + BASE + lift], [TRAY[2], TRAY[3], TOP + BASE + lift],
  ], 200, 166);
  const P = proj(C), front = facing(C);

  const g = mk("g", {}, svg);
  const [pl, pli] = rings(PLATE[0], PLATE[1], PLATE[2], PLATE[3], PR, 2.4);
  put(solid(g), prism(P, front, pl, pli, -PB, 0));

  const [tr, tri] = rings(TRAY[0], TRAY[1], TRAY[2], TRAY[3], TR, B);
  put(solid(g), prism(P, front, tr, tri, 0, TOP));

  const cells = CELLS.map((c) => {
    const [ring, inner] = rings(c[0], c[1], c[2], c[3], 1.4, 0.8);
    return { x0: c[0], y0: c[1], x1: c[2], y1: c[3], ring, inner, el: solid(g), sp: spring(BASE), drawn: NaN };
  });

  function drawCell(c, h) {
    c.drawn = h;
    put(c.el, prism(P, front, c.ring, c.inner, TOP, TOP + h));
  }

  const B_ = register(stage, (dt) => {
    let m = false;
    for (const c of cells) {
      if (stepS(c.sp, dt)) m = true;
      const h = Math.max(0.6, c.sp.x);
      if (h !== c.drawn) drawCell(c, h);
    }
    return m;
  });
  bag.add(B_.unregister);

  /** The tile whose resting footprint holds the screen point, or -1. */
  function at(p) {
    const [x, y] = unproj(C, p[0], p[1], TOP);
    for (let i = 0; i < cells.length; i++) {
      const c = cells[i];
      if (x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1) return i;
    }
    return -1;
  }

  function focus(i) {
    if (i === act) return;
    act = i;
    cells.forEach((c, k) => {
      c.sp.t = k === i ? BASE + lift : BASE;
      c.el.sil.classList.toggle("hi", k === i);
    });
    read.textContent = i < 0 ? "rest" : String(i + 1).padStart(2, "0");
    B_.wake();
  }

  bag.add(pointer(stage, { move: (p) => focus(at(p)), leave: () => focus(-1) }));
  bag.add(() => svg.replaceChildren());

  cells.forEach((c) => drawCell(c, BASE));
  read.textContent = "rest";

  return {
    set: (v) => {
      lift = v;
      if (act >= 0) cells[act].sp.t = BASE + v;
      B_.wake();
    },
    destroy: bag.dispose,
  };
}

export default {
  name: "tray",
  means: "A tray of four corner tiles, a large and a small in each row: the one under the pointer rises.",
  rules: [1, 3, 4, 5, 9, 10],
  range: [6, 12, 18],
  tour: [[187, 118], [139, 138], [210, 178], null],
  mount,
};
