/* Vents may go anywhere — any wall, low or high, including Lean-To and
 * Poolhouse — at the same 8x16 Gable/Wall Vent price (Nando, 30 Nov 2026).
 *   node --test tests/geometry/ventanywhere.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigner } from '../harness.mjs';

const { c } = loadDesigner();
const T = c.THREE;
c.scene = new T.Scene(); c.shedGroup = new T.Group(); c.scene.add(c.shedGroup);
c.showToast = (m) => { c._lastToast = m; };

function base(cfg){
  Object.assign(c, {
    W:10, L:12, H:8, PITCH:6, OVTYPE:'all4', OVH:4, PORCH_H:0, ROOFTYPE:'metal',
    INSIDE_VIEW:false, WALLS_XRAY:false, PORCH_LOC:'none', SIDE_PORCH:0,
    DORMER_L:0, DORMER_R:0, LEANTO_DROP:1, STYLE:'gable',
    ventsData:[], VENTS_PARKED:[], selectedKind:'', selectedVent:-1, ADD_WALL:'front',
  }, cfg);
}
function build(cfg){
  base(cfg);
  if (typeof c.__stubLights === 'function') c.__stubLights();
  c.shedGroup.clear();
  c.buildShed();
  c.shedGroup.updateMatrixWorld(true);
}

test('Add Vent works on Lean-To and Poolhouse, default high on the tall wall', () => {
  for (const style of ['leanto', 'hip']) {
    build({ STYLE: style, ventsData: [] });
    c._lastToast = null;
    c.ADD_WALL = 'front';
    c.addVent();
    assert.equal(c.ventsData.length, 1, style + ' accepted a vent');
    assert.equal(c._lastToast, null, style + ' must not toast the old gable-end block');
    const vd = c.ventsData[0];
    assert.equal(vd.wall, 'front', style + ' default is the tall / eave wall (front)');
    const cy = c.ventCyIn(vd);
    const plate = c.wallHeightInAt('front', 0.5);
    assert.ok(cy > 24, style + ' default is high, not a low wall vent: ' + cy);
    assert.ok(cy <= plate + 1, style + ' default stays under the eave, not in a fake gable: cy=' + cy + ' plate=' + plate);
    c.buildShed();
    assert.ok(c.ventMeshes.length > 0, style + ' actually draws the vent');
  }
});

test('default Add Vent on a gable style still sits in the gable triangle', () => {
  build({ STYLE: 'gable', ventsData: [] });
  c.ADD_WALL = 'front';
  c.addVent();
  const cy = c.ventCyIn(c.ventsData[0]);
  assert.ok(cy > 8 * 12, 'in the gable, above the plate: ' + cy);
});

test('a gable wall can hold a default gable vent and a low vent together', () => {
  build({ STYLE: 'gable', ventsData: [] });
  c.ADD_WALL = 'front';
  c.addVent();
  c.addVent();
  c.selectedKind = 'vent';
  c.selectedVent = 1;
  c.placeVentLow();
  const high = c.ventCyIn(c.ventsData[0]);
  const low = c.ventCyIn(c.ventsData[1]);
  assert.ok(high > 8 * 12, 'first vent stays in the gable: ' + high);
  assert.equal(Math.round(low), 18, 'second vent is the low placement');
  assert.equal(c.ventsData[0].wall, 'front');
  assert.equal(c.ventsData[1].wall, 'front');
  assert.ok(!c.ventsData[1]._autoCy && c.ventsData[1].cy != null, 'low vent is pinned, not auto-spread into the gable');
});

test('lean-to tall wall can hold a high vent under the eave and a low vent', () => {
  build({ STYLE: 'leanto', ventsData: [] });
  c.ADD_WALL = 'front';
  c.addVent();
  c.addVent();
  c.selectedKind = 'vent';
  c.selectedVent = 1;
  c.placeVentLow();
  const high = c.ventCyIn(c.ventsData[0]);
  const low = c.ventCyIn(c.ventsData[1]);
  const plate = c.wallHeightInAt('front', 0.5);
  assert.ok(high > 24 && high <= plate + 1, 'high under the eave: ' + high);
  assert.equal(Math.round(low), 18);
  assert.ok(c.ventsData.every(v => v.wall === 'front'));
});

test('vents can go on any wall, including a lean-to back and a side', () => {
  build({ STYLE: 'leanto', ventsData: [] });
  for (const wall of ['back', 'left', 'right']) {
    c.ADD_WALL = wall;
    const before = c.ventsData.length;
    c.addVent();
    assert.equal(c.ventsData.length, before + 1, 'added on ' + wall);
    assert.equal(c.ventsData[c.ventsData.length - 1].wall, wall);
  }
  c.buildShed();
  assert.ok(c.ventMeshes.length > 0, 'lean-to draws vents on those walls');
});

test('windowCeilingIn uses the real wall height, not a fake hip gable', () => {
  build({ STYLE: 'hip', W:10, L:12, H:8, PITCH:6 });
  const hip = c.windowCeilingIn('front', 8);
  const wallIn = c.wallHeightInAt('front');
  assert.ok(hip <= wallIn - 3, 'hip front has no gable rise: ' + hip + ' vs plate ' + wallIn);

  build({ STYLE: 'leanto', W:10, L:12, H:8, LEANTO_DROP:1 });
  const front = c.wallHeightInAt('front');
  const back = c.wallHeightInAt('back');
  assert.ok(Math.abs(front - 8 * 12) < 0.2, 'lean-to front is full H: ' + front);
  assert.ok(back < front - 6, 'lean-to back is the short wall: ' + back + ' vs ' + front);
  const frontCeil = c.windowCeilingIn('front', 8, 0.5, 16);
  const backCeil = c.windowCeilingIn('back', 8, 0.5, 16);
  assert.ok(backCeil < frontCeil - 6, 'ceiling on the short wall is lower');

  // On the left wall, pos 0 is the front (tall) end (uz is -1).
  const sideFront = c.windowCeilingIn('left', 8, 0.05, 16);
  const sideBack = c.windowCeilingIn('left', 8, 0.95, 16);
  assert.ok(sideFront > sideBack + 6, 'sloped side wall is taller at the front: ' + sideFront + ' vs ' + sideBack);
});

test('switching to Lean-To or Poolhouse keeps vents on the shed, and old parked vents come back', () => {
  build({ STYLE: 'gable', ventsData: [{ wall: 'front', pos: 0.5, cy: null }, { wall: 'back', pos: 0.3, cy: 50 }] });
  c.STYLE = 'leanto';
  c.reconcileStyleOpenings(true);
  c.buildShed();
  assert.equal(c.ventsData.length, 2, 'not parked on lean-to');
  assert.equal(c.VENTS_PARKED.length, 0);
  assert.ok(c.ventMeshes.length > 0, 'drawn on lean-to');
  // pinned height stays pinned
  assert.equal(c.ventsData[1].cy, 50);

  c.STYLE = 'hip';
  c.reconcileStyleOpenings(true);
  c.buildShed();
  assert.equal(c.ventsData.length, 2, 'not parked on poolhouse');
  assert.ok(c.ventMeshes.length > 0);

  c.STYLE = 'gable';
  c.reconcileStyleOpenings(true);
  c.buildShed();
  assert.equal(c.ventsData.length, 2);
  const autoCy = c.ventCyIn(c.ventsData[0]);
  assert.ok(autoCy > 8 * 12, 'auto vent returns to the gable: ' + autoCy);
  assert.equal(c.ventsData[1].cy, 50, 'pinned vent is not force-recentred');
});

test('a saved Lean-To design with ventsParked is un-parked and keeps the vent shape', () => {
  build({ STYLE: 'leanto', ventsData: [] });
  const parked = [{ wall: 'front', pos: 0.5, cy: 18, depth: undefined }];
  c.applyDesignConfig({
    style: 'leanto', w: 10, l: 12, h: 8, pitch: 6,
    vents: [], ventsParked: parked.map(v => Object.assign({}, v)),
    doors: [], windows: [], shelves: [], addons: { cupola: 'none', ridgeVent: false },
  });
  assert.equal(c.ventsData.length, 1, 'parked vents are put back on the shed');
  assert.equal(c.VENTS_PARKED.length, 0);
  assert.equal(c.ventsData[0].wall, 'front');
  assert.equal(c.ventsData[0].pos, 0.5);
  assert.equal(c.ventsData[0].cy, 18);
  const cfg = c.getDesignConfig();
  assert.equal(cfg.vents.length, 1);
  assert.ok(!cfg.ventsParked, 'new saves do not keep an empty parked list');
  assert.deepEqual(Object.keys(cfg.vents[0]).sort(), Object.keys(c.ventsData[0]).sort());
});

test('the quote payload still sends every placed vent, on any style, in the same shape', () => {
  // The live worker prices vents off ventsData.length at "8x16 Gable/Wall Vent".
  // This asserts the designer still hands it that array — no style filter, no
  // new fields required — so the unit price is unchanged wherever they sit.
  for (const style of ['gable', 'leanto', 'hip']) {
    build({ STYLE: style, ventsData: [] });
    c.ADD_WALL = 'front';
    c.addVent();
    c.placeVentLow();
    c.ADD_WALL = style === 'leanto' ? 'front' : 'back';
    c.addVent();
    const cfg = c.getDesignConfig();
    assert.equal(cfg.style, style);
    assert.equal(cfg.vents.length, 2, style);
    for (const v of cfg.vents) {
      assert.ok('wall' in v && 'pos' in v && 'cy' in v, 'saved shape {wall,pos,cy}');
    }
  }
});
