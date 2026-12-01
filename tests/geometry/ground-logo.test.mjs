/* SP-33 — one ground logo on the grass at each of the four sides.
 *
 * The marks lie flat on the lawn, not on the siding. They have to:
 *   - appear exactly once at front, back, left and right
 *   - sit on the grass (y ≈ 0.004), clear of the pad / porch / ramp
 *   - be a larger-medium 4–6ft across, scaling with shed size
 *   - have the BOTTOM edge facing outward (top toward the shed)
 *   - use a translucent material, no shadows, and ignore pointer hits
 *   - stay at four on rebuild (repositioned, not stacked)
 *   - live on the scene, so captureRenders() photographs them
 *
 * Run: node --test tests/geometry/ground-logo.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { loadDesigner, meshes } from '../harness.mjs';

const { c } = loadDesigner();
const T = c.THREE;
c.scene = new T.Scene();
c.shedGroup = new T.Group();
c.scene.add(c.shedGroup);
const FT = 0.2;
const INCH = 0.2 / 12;

function build(cfg) {
  Object.assign(c, {
    STYLE: 'gable', W: 10, L: 12, H: 8, PITCH: 6, OVTYPE: 'all4', OVH: 12,
    ROOFTYPE: 'shingle', INSIDE_VIEW: false, SIDING: 'vertical',
    PORCH_LOC: 'none', SIDE_PORCH: 0, PORCH_LEN: 0, PORCH_OFF: 0, PORCH_ADDS: false,
    FOUNDATION: 'blocks', FOUNDATION_LIFT: 0.14,
    EDIT_MODE: false, selectedKind: '', selectedWindow: -1, selectedDoor: -1,
    selectedVent: -1, selectedShelf: -1, selectedPorchLight: -1,
    ADDONS: Object.assign({ ramp: false, ridgeVent: false }, (cfg && cfg.ADDONS) || {}),
    doorsData: [{ wall: 'front', pos: 0.5, style: 'basic', w: 72, h: 76 }],
    windowsData: [
      { wall: 'left', pos: 0.5, w: 24, h: 36, cy: 58 },
      { wall: 'right', pos: 0.5, w: 24, h: 36, cy: 58 }
    ],
    ventsData: [],
    shelvesData: [], porchLightsData: []
  }, cfg);
  if (cfg && cfg.ADDONS) c.ADDONS = Object.assign({ ramp: false, ridgeVent: false }, cfg.ADDONS);
  c.__stubLights();
  c.shedGroup.clear();
  c.createGroundLogos();
  c.buildShed();
  c.shedGroup.updateMatrixWorld(true);
  c.scene.updateMatrixWorld(true);
  return logos();
}

function logos() {
  return (c.floatLogos || []).filter((m) => m && m.userData && m.userData.groundLogo);
}

function logoOn(side) {
  const m = logos().filter((o) => o.userData.side === side);
  assert.equal(m.length, 1, `expected one ground logo on ${side}, got ${m.length}`);
  return m[0];
}

test('exactly one ground logo on each of the four sides, none on the walls', () => {
  build({});
  const m = logos();
  assert.equal(m.length, 4);
  assert.equal(m.map((o) => o.userData.side).sort().join(','), 'back,front,left,right');
  let wall = 0;
  c.shedGroup.traverse((o) => { if (o.userData && o.userData.wallMark) wall++; });
  assert.equal(wall, 0, 'wall-plane watermarks must stay gone');
});

test('logos lie flat on the grass, just outside the foundation', () => {
  build({});
  const ext = c.groundLogoExtents();
  const size = c.groundLogoSize();
  const margin = c.GROUND_MARK_MARGIN;
  for (const side of ['front', 'back', 'left', 'right']) {
    const m = logoOn(side);
    assert.ok(Math.abs(m.position.y - 0.004) < 1e-6, `${side} y=${m.position.y}`);
    assert.ok(Math.abs(m.rotation.x + Math.PI / 2) < 1e-6, `${side} should be laid flat`);
    const along = (side === 'front' || side === 'back') ? Math.abs(m.position.z) : Math.abs(m.position.x);
    const near = along - size / 2;
    const pad = ext[side];
    assert.ok(near >= pad - 1e-6, `${side} near edge ${near} clips the pad ${pad}`);
    assert.ok(Math.abs(near - (pad + margin)) < 1e-6, `${side} margin should be ${margin}, got ${near - pad}`);
  }
  assert.ok(logoOn('front').position.z > 0);
  assert.ok(logoOn('back').position.z < 0);
  assert.ok(logoOn('right').position.x > 0);
  assert.ok(logoOn('left').position.x < 0);
});

test('bottom edge faces outward, top points toward the shed', () => {
  build({});
  for (const side of ['front', 'back', 'left', 'right']) {
    const m = logoOn(side);
    m.updateMatrixWorld(true);
    const bot = new T.Vector3(0, -0.5, 0).applyMatrix4(m.matrixWorld);
    const top = new T.Vector3(0, 0.5, 0).applyMatrix4(m.matrixWorld);
    const db = Math.hypot(bot.x, bot.z);
    const dt = Math.hypot(top.x, top.z);
    assert.ok(db > dt, `${side} bottom should be farther from the shed than the top (bot=${db.toFixed(3)} top=${dt.toFixed(3)})`);
  }
});

test('size is a larger-medium 4–6ft and scales with the shed', () => {
  build({ W: 8, L: 8 });
  assert.ok(Math.abs(c.groundLogoSize() / FT - 4) < 1e-6, `8x8 should be 4ft, got ${c.groundLogoSize() / FT}`);
  build({ W: 10, L: 12 });
  assert.ok(Math.abs(c.groundLogoSize() / FT - 5) < 1e-6, `10x12 should be 5ft, got ${c.groundLogoSize() / FT}`);
  const w10 = logoOn('front').scale.x;
  assert.ok(Math.abs(w10 - 5 * FT) < 1e-6);
  build({ W: 16, L: 24 });
  assert.ok(Math.abs(c.groundLogoSize() / FT - 6) < 1e-6, `16x24 should cap at 6ft, got ${c.groundLogoSize() / FT}`);
});

test('a front porch keeps the front logo off the deck', () => {
  build({
    W: 12, L: 16, PORCH_LOC: 'front', SIDE_PORCH: 4, PORCH_ADDS: true,
    doorsData: [{ wall: 'front', pos: 0.5, style: 'basic', w: 36, h: 76 }]
  });
  assert.equal(logos().length, 4);
  const front = logoOn('front');
  const size = c.groundLogoSize();
  // W×L already includes the awning/porch after syncPorchFootprint; the logo's
  // near edge must still sit past that footprint plus the foundation pad.
  const ext = c.groundLogoExtents();
  const near = Math.abs(front.position.z) - size / 2;
  assert.ok(near >= ext.front - 1e-6, `front logo near ${near} overlaps porch/pad ${ext.front}`);
  // And it must be further out than the front porch deck (half the length).
  const halfL = (c.L * FT) / 2;
  assert.ok(near >= halfL - 1e-6, `front logo near ${near} is inside the ${c.L}ft footprint`);
});

test('a ramp pushes that side\'s logo out past the toe', () => {
  build({
    FOUNDATION: 'blocks', FOUNDATION_LIFT: 0.14,
    ADDONS: { ramp: true },
    doorsData: [{ wall: 'front', pos: 0.5, style: 'basic', w: 72, h: 76, ramp: true }]
  });
  const front = logoOn('front');
  const size = c.groundLogoSize();
  const run = 0.14 * (c.RAMP_RUN_RATIO || 4);
  const wall = c.L * FT / 2;
  const toe = wall + 0.025 + run;
  const near = Math.abs(front.position.z) - size / 2;
  assert.ok(near >= toe - 1e-4, `front logo near ${near} overlaps ramp toe ${toe}`);
  // The sides without a ramp stay at the pad, not pushed out with the front.
  const left = logoOn('left');
  const ext = c.groundLogoExtents();
  const leftNear = Math.abs(left.position.x) - size / 2;
  assert.ok(Math.abs(leftNear - (ext.left + c.GROUND_MARK_MARGIN)) < 1e-6);
  assert.ok(ext.front > ext.left, 'front extent should include the ramp');
});

test('rebuild repositions the same four logos rather than stacking them', () => {
  build({});
  const first = logos().slice();
  c.buildShed();
  c.scene.updateMatrixWorld(true);
  assert.equal(logos().length, 4);
  assert.equal(c.floatLogos.length, 4);
  // Same meshes, still parented to the scene (not shedGroup).
  logos().forEach((m) => {
    assert.ok(first.includes(m), 'rebuild should reuse the existing meshes');
    assert.equal(m.parent, c.scene);
  });
});

test('pointer hits and shadows are disabled', () => {
  build({});
  const m = logoOn('front');
  assert.equal(m.material.opacity, c.GROUND_MARK_OPACITY);
  assert.equal(m.material.transparent, true);
  assert.equal(m.castShadow, false);
  assert.equal(m.receiveShadow, false);
  const hits = [];
  m.raycast({ ray: {}, camera: {} }, hits);
  assert.equal(hits.length, 0);
});

test('captureRenders photographs the scene the logos live on', () => {
  build({});
  assert.equal(typeof c.captureRenders, 'function');
  assert.match(c.captureRenders.toString(), /renderer\.render\(scene,camera\)/);
  logos().forEach((m) => {
    assert.equal(m.parent, c.scene, 'logo must be on the scene so captures include it');
  });
});

test('designer-realism does not hide the ground logos', () => {
  const here = dirname(fileURLToPath(import.meta.url));
  const src = readFileSync(join(here, '../../designer-realism.js'), 'utf8');
  assert.equal(/floatLogos\)[\s\S]{0,80}visible\s*=\s*false/.test(src), false,
    'afterBuild must not set floatLogos visible=false');
});
