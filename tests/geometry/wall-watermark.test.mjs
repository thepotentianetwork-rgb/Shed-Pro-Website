/* SP-33 — one wall watermark on each of the four sides.
 *
 * The mark is a plane on the siding, not a ground logo and not a tiled
 * texture. It has to:
 *   - appear exactly once on front, back, left and right
 *   - sit just outside the wall's outer face (and clear board-and-batten)
 *   - face outward, with a tasteful size and a translucent material
 *   - miss doors, windows, vents and a partial porch's open run
 *   - prefer the stepped-in porch wall when that field is the larger one
 *   - stay under a lean-to side wall's sloped plate
 *   - ignore pointer hits so it does not steal door/window drags
 *
 * Run: node --test tests/geometry/wall-watermark.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigner, meshes } from '../harness.mjs';

const { c } = loadDesigner();
const T = c.THREE;
c.scene = new T.Scene(); c.shedGroup = new T.Group(); c.scene.add(c.shedGroup);
const INCH = 0.2 / 12;

function build(cfg) {
  Object.assign(c, {
    STYLE: 'gable', W: 10, L: 12, H: 8, PITCH: 6, OVTYPE: 'all4', OVH: 12,
    ROOFTYPE: 'shingle', INSIDE_VIEW: false, SIDING: 'vertical',
    PORCH_LOC: 'none', SIDE_PORCH: 0, PORCH_LEN: 0, PORCH_OFF: 0, PORCH_ADDS: false,
    EDIT_MODE: false, selectedKind: '', selectedWindow: -1, selectedDoor: -1,
    selectedVent: -1, selectedShelf: -1, selectedPorchLight: -1,
    doorsData: [{ wall: 'front', pos: 0.5, style: 'basic', w: 72, h: 76 }],
    windowsData: [
      { wall: 'left', pos: 0.5, w: 24, h: 36, cy: 58 },
      { wall: 'right', pos: 0.5, w: 24, h: 36, cy: 58 }
    ],
    ventsData: [
      { wall: 'front', pos: 0.5, cy: null },
      { wall: 'back', pos: 0.5, cy: null }
    ],
    shelvesData: [], porchLightsData: []
  }, cfg);
  c.__stubLights(); c.shedGroup.clear();
  c.wallMarks = [];
  c.buildShed();
  c.shedGroup.updateMatrixWorld(true);
  return marks();
}

function marks() {
  const out = [];
  c.shedGroup.traverse((o) => {
    if (o.isMesh && o.userData && o.userData.wallMark) out.push(o);
  });
  return out;
}

function markOn(wall) {
  const m = marks().filter((o) => o.userData.wall === wall);
  assert.equal(m.length, 1, `expected one mark on ${wall}, got ${m.length}`);
  return m[0];
}

function openingBoxes(wall) {
  const f = c.wallFrame(wall);
  const holes = c.wallMarkGatherHoles(wall, false);
  const inset = (typeof c.porchIsPartial === 'function' && c.porchIsPartial()
    && c.porchRect() && c.porchRect().wall === wall)
    ? c.wallMarkGatherHoles(wall, true) : [];
  return holes.concat(inset).map((hl) => ({
    c: hl.c, half: hl.half + 4 * INCH, bot: hl.bot - 4 * INCH, top: hl.top + 4 * INCH, ax: f.ax
  }));
}

test('exactly one watermark on each of the four sides', () => {
  build({});
  const m = marks();
  assert.equal(m.length, 4);
  assert.deepEqual(m.map((o) => o.userData.wall).sort(), ['back', 'front', 'left', 'right']);
  assert.equal((c.floatLogos || []).length, 0, 'ground-ring logos must stay retired');
});

test('marks sit proud of the siding and face outward', () => {
  build({});
  const off = 0.025; // half of the 0.05-thick wall panel
  const eps = 0.006;
  const front = markOn('front');
  const back = markOn('back');
  const left = markOn('left');
  const right = markOn('right');
  const ff = c.wallFrame('front'), bf = c.wallFrame('back');
  const lf = c.wallFrame('left'), rf = c.wallFrame('right');
  assert.ok(front.position.z > ff.fixed + off, `front z ${front.position.z} vs face ${ff.fixed + off}`);
  assert.ok(back.position.z < bf.fixed - off, `back z ${back.position.z} vs face ${bf.fixed - off}`);
  assert.ok(left.position.x < lf.fixed - off, `left x ${left.position.x} vs face ${lf.fixed - off}`);
  assert.ok(right.position.x > rf.fixed + off, `right x ${right.position.x} vs face ${rf.fixed - off}`);
  // orientation
  assert.ok(Math.abs(front.rotation.y) < 1e-6);
  assert.ok(Math.abs(back.rotation.y - Math.PI) < 1e-6);
  assert.ok(Math.abs(left.rotation.y + Math.PI / 2) < 1e-6);
  assert.ok(Math.abs(right.rotation.y - Math.PI / 2) < 1e-6);
  // slightly proud, not floating a foot off the wall
  assert.ok(front.position.z - (ff.fixed + off) < 0.04 + eps);
});

test('board-and-batten marks stand proud of the 3/4in strips', () => {
  build({ SIDING: 'board-batten' });
  const front = markOn('front');
  const face = c.wallFrame('front').fixed + 0.025 + 0.75 * INCH;
  assert.ok(front.position.z > face, `bb front z ${front.position.z} should clear batten face ${face}`);
  assert.ok(front.position.z - face < 0.03);
});

test('default 10x12 front door is not covered; size stays tasteful', () => {
  build({});
  const front = markOn('front');
  const door = c.doorsData[0];
  const f = c.wallFrame('front');
  const dc = c.posToAxis('front', door.pos, door.w);
  const dHalf = (door.w * INCH) / 2 + 3 * INCH;
  const logoHalf = front.geometry.parameters.width / 2;
  const overlap = Math.abs(front.position.x - dc) < (dHalf + logoHalf);
  const doorTop = Math.min(door.h * INCH, f.height);
  const yOverlap = (front.position.y - front.geometry.parameters.height / 2) < doorTop + 3 * INCH
    && (front.position.y + front.geometry.parameters.height / 2) > 0;
  assert.ok(!(overlap && yOverlap),
    `logo at x=${front.position.x} y=${front.position.y} overlaps door at ${dc}`);
  const hIn = front.geometry.parameters.height / INCH;
  assert.ok(hIn <= 26.5, `logo too tall: ${hIn}in`);
  assert.ok(hIn >= 10, `logo too small: ${hIn}in`);
  assert.equal(front.material.opacity, c.WALL_MARK_OPACITY);
  assert.equal(front.material.transparent, true);
  assert.equal(front.castShadow, false);
});

test('side-wall windows are not covered', () => {
  build({});
  for (const wall of ['left', 'right']) {
    const m = markOn(wall);
    const wd = c.windowsData.find((w) => w.wall === wall);
    const ac = c.posToAxis(wall, wd.pos, wd.w);
    const half = (wd.w * INCH) / 2 + 3 * INCH;
    const along = (wall === 'left' || wall === 'right') ? m.position.z : m.position.x;
    const logoHalf = (wall === 'left' || wall === 'right')
      ? m.geometry.parameters.width / 2
      : m.geometry.parameters.width / 2;
    const cy = wd.cy * INCH, hh = (wd.h * INCH) / 2;
    const xHit = Math.abs(along - ac) < (half + logoHalf);
    const yHit = Math.abs(m.position.y - cy) < (hh + 3 * INCH + m.geometry.parameters.height / 2);
    assert.ok(!(xHit && yHit), `${wall} logo overlaps window at ${ac}, logo along=${along} y=${m.position.y}`);
  }
});

test('rebuild replaces marks rather than stacking them', () => {
  build({});
  c.buildShed();
  c.shedGroup.updateMatrixWorld(true);
  assert.equal(marks().length, 4);
  assert.equal(c.wallMarks.length, 4);
});

test('pointer hits are disabled so the mark cannot steal a drag', () => {
  build({});
  const m = markOn('front');
  assert.equal(typeof m.raycast, 'function');
  // three.js Mesh.raycast walks the geometry; a no-op must not push intersections.
  const hits = [];
  m.raycast({ ray: {}, camera: {} }, hits);
  assert.equal(hits.length, 0);
});

test('partial front porch prefers the inset wall and still has four marks', () => {
  // 16ft front, 8ft porch in the middle, door on that run.
  build({
    W: 16, L: 16, PORCH_LOC: 'front', SIDE_PORCH: 4, PORCH_LEN: 8, PORCH_OFF: 4,
    doorsData: [{ wall: 'front', pos: 0.5, style: 'basic', w: 36, h: 76 }],
    windowsData: [
      { wall: 'left', pos: 0.5, w: 24, h: 36, cy: 58 },
      { wall: 'right', pos: 0.5, w: 24, h: 36, cy: 58 }
    ]
  });
  assert.equal(marks().length, 4);
  const front = markOn('front');
  const outer = c.wallFrame('front');
  const inset = c.porchInsetFrame();
  assert.ok(inset && inset.porchInset, 'expected a porch inset frame');
  // On a front porch the inset wall is stepped back (smaller z than the outer face).
  assert.ok(front.position.z < outer.fixed - 0.2,
    `front mark z=${front.position.z} should sit on the inset (outer fixed=${outer.fixed}, inset fixed=${inset.fixed})`);
  assert.ok(Math.abs(front.position.z - (inset.fixed + c.wallMarkStandoff())) < 0.02,
    `front mark not on inset plane: z=${front.position.z} inset=${inset.fixed}`);
  assert.equal(front.userData.inset, true);
});

test('lean-to side marks stay under the sloped plate', () => {
  build({
    STYLE: 'leanto', W: 10, L: 16, H: 8,
    doorsData: [{ wall: 'front', pos: 0.5, style: 'basic', w: 60, h: 76 }],
    windowsData: [],
    ventsData: []
  });
  assert.equal(marks().length, 4);
  for (const wall of ['left', 'right']) {
    const m = markOn(wall);
    const top = c.wallMarkTopY(wall, c.wallFrame(wall), 0, c.wallFrame(wall).len);
    // The mark's top edge must be under the lowest plate along its width,
    // evaluated at its own u-range.
    const f = c.wallFrame(wall);
    const u = c.wallMarkAxisLocal(f, m.position.z);
    const half = m.geometry.parameters.width / 2;
    const cap = c.wallMarkTopY(wall, f, u - half, u + half);
    const markTop = m.position.y + m.geometry.parameters.height / 2;
    assert.ok(markTop <= cap + 1e-4, `${wall} mark top ${markTop} exceeds plate ${cap}`);
  }
});

test('largestClearRect returns the wider gap beside a centred door', () => {
  const prefer = { prefH: 22 * INCH, minH: 12 * INCH, maxH: 26 * INCH, ctrU: 1.0, idealY: 1.0 * 0.58 };
  // 10ft wall, 6ft door in the middle, 4in pad already baked into the obstacle.
  const wallW = 10 * 0.2, door = 72 * INCH, pad = 4 * INCH;
  const obs = [{ u0: wallW / 2 - door / 2 - pad, u1: wallW / 2 + door / 2 + pad, y0: 0, y1: 76 * INCH }];
  const rect = c.largestClearRect(6 * INCH, wallW - 6 * INCH, 6 * INCH, 8 * 0.2 - 6 * INCH, obs, prefer);
  assert.ok(rect, 'expected a clear rectangle beside the door');
  const mid = (rect.u0 + rect.u1) / 2;
  assert.ok(mid < obs[0].u0 || mid > obs[0].u1, 'chosen rect still overlaps the door');
  const place = c.wallMarkPlaceInRect(rect, prefer);
  assert.ok(place.h / INCH <= 26.5);
  assert.ok(place.u - place.w / 2 >= rect.u0 - 1e-6);
  assert.ok(place.u + place.w / 2 <= rect.u1 + 1e-6);
});

test('captureRenders is still the live scene (watermarks ride along)', () => {
  // We cannot run WebGL here; the contract is that marks live in shedGroup,
  // which captureRenders photographs by renderer.render(scene, camera).
  build({});
  const src = c.placeWallWatermarks.toString() + (c.captureRenders ? c.captureRenders.toString() : '');
  assert.ok(typeof c.captureRenders === 'function');
  assert.match(c.captureRenders.toString(), /renderer\.render\(scene,camera\)/);
  assert.equal(marks().every((m) => m.parent === c.shedGroup || (function walk(o){ while(o){ if(o===c.shedGroup) return true; o=o.parent;} return false; })(m.parent)), true);
  marks().forEach((m) => {
    let p = m;
    let inShed = false;
    while (p) { if (p === c.shedGroup) inShed = true; p = p.parent; }
    assert.ok(inShed, 'mark must be in shedGroup so captures and foundation lift include it');
  });
});
