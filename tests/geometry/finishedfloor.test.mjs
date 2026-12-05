/* FINISHED FLOOR: PLANK COLOURS AND BASEBOARD.
 *   node --test tests/geometry/finishedfloor.test.mjs
 * Plank floors (Better / Best) now come in four colours and carry a baseboard
 * round the room. These check the data (baseboardRuns), the built geometry and
 * the save/restore round trip, without needing a browser.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigner } from '../harness.mjs';

const { c } = loadDesigner();
const T = c.THREE;
c.scene = new T.Scene(); c.shedGroup = new T.Group(); c.scene.add(c.shedGroup);
const IN = 0.2 / 12;

function build(cfg, doors, wins) {
  Object.assign(c, { STYLE:'gable', W:12, L:16, H:8, PITCH:8, OVTYPE:'all4', OVH:12, SIDING:'vertical', ROOFTYPE:'shingle',
    INSIDE_VIEW:true, INT_FINISH:'painted', PORCH_LOC:'none', SIDE_PORCH:0, PORCH_LEN:0, PORCH_OFF:0, FOUNDATION:'blocks',
    FLOOR:'best', FLOOR_COLOR:'natural', FLOOR_BASE:'white' }, cfg);
  c.doorsData.length = 0; (doors || [{ wall:'front', pos:0.5, style:'basic', w:36, h:76 }]).forEach(d => c.doorsData.push(Object.assign({}, d)));
  c.windowsData.length = 0; (wins || []).forEach(w => c.windowsData.push(Object.assign({}, w)));
  c.__stubLights(); c.shedGroup.clear(); c.buildShed(); c.shedGroup.updateMatrixWorld(true);
  const all = []; c.shedGroup.traverse(x => { if (x.isMesh) all.push(x); });
  return {
    all,
    boards: all.filter(o => o.userData.baseboard === 'board'),
    shoes: all.filter(o => o.userData.baseboard === 'shoe'),
    floors: all.filter(o => o.userData.plankFloor),
  };
}

test('every colour builds a plank floor and a baseboard, on both plank tiers', () => {
  assert.deepEqual(Array.from(c.FLOOR_COLORS, x => x.k), ['natural', 'blonde', 'greige', 'brown']);
  for (const tier of ['better', 'best']) for (const col of c.FLOOR_COLORS) {
    const r = build({ FLOOR:tier, FLOOR_COLOR:col.k });
    assert.equal(r.floors.length, 1, `${tier}/${col.k}: one floor slab`);
    assert.ok(r.floors[0].material.map, `${tier}/${col.k}: floor is textured`);
    assert.ok(r.boards.length >= 5, `${tier}/${col.k}: baseboard built`);
    assert.equal(r.boards.length, r.shoes.length, `${tier}/${col.k}: a shoe under every board`);
  }
});

test('the four colours are genuinely different', () => {
  const rgb = (h) => { const n = parseInt(h.slice(1), 16); return [n >> 16, (n >> 8) & 255, n & 255]; };
  const cols = Array.from(c.FLOOR_COLORS, x => rgb(x.base));
  for (let i = 0; i < cols.length; i++) for (let j = i + 1; j < cols.length; j++) {
    const d = Math.hypot(...cols[i].map((v, k) => v - cols[j][k]));
    assert.ok(d > 25, `colours ${i} and ${j} are ${d.toFixed(0)} apart in RGB`);
  }
});

test('no plank floor, no baseboard; Standard floor is unchanged', () => {
  const r = build({ FLOOR:'none' });
  assert.equal(r.boards.length, 0);
  assert.equal(r.floors.length, 0);
});

test('baseboard stands on the floor, is 5-1/2in tall and hugs the finished wall face', () => {
  const r = build({});
  const D = c.INT_RETURN_NEAR, e = c.enclosure();
  for (const b of r.boards) {
    const bx = new T.Box3().setFromObject(b);
    assert.ok(Math.abs((bx.max.y - bx.min.y) - 5.5 * IN) < 1e-3, 'board height 5.5in');
    const L0 = c.shedGroup.position.y;
    assert.ok(bx.min.y >= L0 + 0.03 - 1e-6 && bx.min.y < L0 + 0.03 + 0.01, 'sits on the plank deck, not buried or floating');
    assert.ok(bx.min.x >= e.x0 + D - 1e-3 && bx.max.x <= e.x1 - D + 1e-3, 'inside the room in x');
    assert.ok(bx.min.z >= e.z0 + D - 1e-3 && bx.max.z <= e.z1 - D + 1e-3, 'inside the room in z');
  }
});

test('a door leaves a gap in the board; the other walls run unbroken', () => {
  build({});
  const runs = c.baseboardRuns();
  const front = runs.filter(r => r.wall === 'front');
  assert.equal(front.length, 2, 'front wall board split in two by the door');
  const gap = front[1].a0 - front[0].a1;
  assert.ok(gap >= 36 * IN, 'gap is at least the door width');
  for (const w of ['back', 'left', 'right']) assert.equal(runs.filter(r => r.wall === w).length, 1, w + ' unbroken');
});

test('a low window does not cut the board; one down at the floor does', () => {
  build({}, undefined, [{ wall:'left', pos:0.5, w:24, h:36, cy:58, type:'x' }]);
  assert.equal(c.baseboardRuns().filter(r => r.wall === 'left').length, 1, 'normal window leaves the board whole');
  build({}, undefined, [{ wall:'left', pos:0.5, w:24, h:36, cy:20, type:'x' }]);
  assert.equal(c.baseboardRuns().filter(r => r.wall === 'left').length, 2, 'a window with its sill at the board splits it');
});

test('looking at a wall from the middle of the room, the first thing hit at 2in is baseboard', () => {
  const r = build({}, []);   // no doors so every wall is covered
  const ray = new T.Raycaster();
  for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    ray.set(new T.Vector3(0, c.shedGroup.position.y + 0.03 + 2 * IN, 0), new T.Vector3(dx, 0, dz));
    const hit = ray.intersectObjects(r.all, false).filter(h => h.object.userData.baseboard === 'board' || h.object.userData.plankFloor === undefined)[0];
    assert.ok(hit, 'ray hits something');
    assert.equal(hit.object.userData.baseboard, 'board', `direction ${dx},${dz} meets the board first`);
  }
});

test('planks run the long way of the room, 9in wide on Best', () => {
  const sp = c.plankSpec('best');
  assert.equal(sp.pw, 9);
  const r = build({ W:10, L:16, FLOOR:'best' });
  const g = r.floors[0].geometry.parameters;
  assert.ok(g.depth > g.width, 'slab is longer in z');
  const m = r.floors[0].material.map;
  // rotated tile: 8 rows x 9in across x, two 60in planks along z
  assert.ok(Math.abs(g.width / m.repeat.x - 72 * IN) < 1e-6, 'across the room: 8 rows of 9in');
  assert.ok(Math.abs(g.depth / m.repeat.y - 120 * IN) < 1e-6, 'along the room: two 60in planks');
  assert.ok(m.repeat.x > 0 && m.repeat.y > 0);
});

test('partial porch: no board inside the porch notch', () => {
  build({ W:12, L:16, PORCH_LOC:'front', SIDE_PORCH:4, PORCH_LEN:4, PORCH_OFF:4 });
  const r = c.porchRect();
  assert.ok(r);
  for (const ru of c.baseboardRuns()) {
    const mid = (ru.a0 + ru.a1) / 2;
    const x = ru.axis === 'x' ? mid : ru.fixed, z = ru.axis === 'x' ? ru.fixed : mid;
    assert.ok(!(x > r.x0 + 0.01 && x < r.x1 - 0.01 && z > r.z0 + 0.01 && z < r.z1 - 0.01), 'run centre is not out on the porch');
  }
  assert.ok(c.baseboardRuns().length >= 5);
});

test('"match the walls" paints the board in the interior colour, but only when the walls are painted', () => {
  c.setInteriorColor(0xDCD9D0, 'Agreeable Gray');
  let r = build({ FLOOR_BASE:'wall' });
  assert.equal(r.boards[0].material.color.getHex(), 0xDCD9D0);
  r = build({ FLOOR_BASE:'wall', INT_FINISH:'drywall' });
  assert.equal(r.boards[0].material.color.getHex(), 0xF3F1EB, 'unpainted walls keep the white board');
  r = build({ FLOOR_BASE:'white' });
  assert.equal(r.boards[0].material.color.getHex(), 0xF3F1EB);
  c.setInteriorColor(0xEFEDE8, 'Alabaster');
});

test('colour and baseboard are saved with the design, and a bad value falls back to a default', () => {
  build({ FLOOR:'best', FLOOR_COLOR:'brown', FLOOR_BASE:'wall' });
  let cfg = c.getDesignConfig();
  assert.equal(cfg.floorColor, 'brown');
  assert.equal(cfg.floorBase, 'wall');
  // restoring (flag on, as it is for a ?flooring=1 preview link)
  c.FLOORING_LIVE = true;
  const saved = JSON.parse(JSON.stringify(cfg));
  c.FLOOR_COLOR = 'natural'; c.FLOOR_BASE = 'white';
  c.applyDesignConfig(saved);
  assert.equal(c.FLOOR, 'best');
  assert.equal(c.FLOOR_COLOR, 'brown');
  assert.equal(c.FLOOR_BASE, 'wall');
  c.applyDesignConfig({ ...saved, floorColor:'neon', floorBase:'gold' });
  assert.equal(c.FLOOR_COLOR, 'natural');
  assert.equal(c.FLOOR_BASE, 'white');
  c.applyDesignConfig({ ...saved, floorColor:undefined, floorBase:undefined });
  assert.equal(c.FLOOR_COLOR, 'natural');
  c.FLOORING_LIVE = false;
  // no plank floor: the config carries none of it, so old share codes are unchanged
  build({ FLOOR:'none' });
  cfg = c.getDesignConfig();
  assert.equal('floorColor' in cfg, false);
  assert.equal('floorBase' in cfg, false);
});

test('Better and Best prices are enclosed area times the decided rates, in whole dollars', () => {
  build({ W:10, L:12 });
  assert.equal(c.floorAreaSqft(), 120);
  assert.equal(c.floorPrice('better'), 955);  // 120 × 7.96
  assert.equal(c.floorPrice('best'), 1091);   // 120 × 9.09
  assert.equal(c.floorPrice('none'), 0);
  build({ W:12, L:16 });
  assert.equal(c.floorAreaSqft(), 192);
  assert.equal(c.floorPrice('better'), 1528); // 192 × 7.96
  assert.equal(c.floorPrice('best'), 1745);  // 192 × 9.09
});
