/* WINDOW GRIDS: ALUMINUM FRAMES ONLY.
 *   node --test tests/geometry/windowgrids.test.mjs
 * The Grids add-on (12in muntins) used to draw on every window except the
 * 72x48 slider and the sidelight. Grids only come on aluminum-frame windows,
 * so vinyl, transom and premium bar units stay clear even when the add-on is
 * on. Glass doors are unchanged. Old share codes still load.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigner } from '../harness.mjs';

const { c } = loadDesigner();
const T = c.THREE;
c.scene = new T.Scene(); c.shedGroup = new T.Group(); c.scene.add(c.shedGroup);
const defaultGridsOn = !!c.ADDONS.grids;
const defaultWinTypes = (c.windowsData || []).map(w => w.type);

const VINYL = { wall:'left',  pos:0.5, w:24, h:36, cy:58, type:'Black Vinyl 24x36' };
const ALUM  = { wall:'right', pos:0.5, w:24, h:36, cy:58, type:'Black Aluminum 24x36' };
const TRANSOM = { wall:'back', pos:0.3, w:14, h:36, cy:58, type:'Black Transom 14x36' };
const BIFOLD  = { wall:'back', pos:0.7, w:48, h:36, cy:42, type:'Black Bi-Fold Bar 48x36' };

function build(wins, gridsOn) {
  Object.assign(c, {
    STYLE:'gable', W:12, L:16, H:8, PITCH:6, OVTYPE:'all4', OVH:12,
    ROOFTYPE:'shingle', INSIDE_VIEW:false, SIDING:'vertical',
    PORCH_LOC:'none', SIDE_PORCH:0, EDIT_MODE:false,
    selectedKind:'', selectedWindow:-1, selectedDoor:-1, selectedVent:-1
  });
  c.ADDONS = Object.assign({}, c.ADDONS, { grids: !!gridsOn });
  c.doorsData.length = 0;
  c.doorsData.push({ wall:'front', pos:0.5, style:'basic', w:60, h:76 });
  c.windowsData.length = 0;
  (wins || []).forEach(w => c.windowsData.push(Object.assign({}, w)));
  c.__stubLights(); c.shedGroup.clear(); c.buildShed(); c.shedGroup.updateMatrixWorld(true);
}

function gridsOnWindow(index) {
  const bars = [];
  c.shedGroup.traverse(o => {
    if (!o.isMesh || !o.userData || !o.userData.grid) return;
    let p = o;
    while (p) {
      if (p.userData && p.userData.isWindow && p.userData.index === index) {
        bars.push(o);
        break;
      }
      p = p.parent;
    }
  });
  return bars.length;
}

test('helpers: only aluminum frames allow grids', () => {
  assert.equal(c.winIsAluminum({ type:'Black Aluminum 24x36' }), true);
  assert.equal(c.winIsAluminum({ type:'White Aluminum 18x27' }), true);
  assert.equal(c.winIsAluminum({ type:'Brown Aluminum 12x12' }), true);
  assert.equal(c.winIsAluminum({ type:'Black Vinyl 24x36' }), false);
  assert.equal(c.winIsAluminum({ type:'White Vinyl 36x36' }), false);
  assert.equal(c.winIsAluminum({ type:'Black Transom 14x36' }), false);
  assert.equal(c.winIsAluminum({ type:'Black Bi-Fold Bar 48x36' }), false);
  assert.equal(c.winIsAluminum({ type:'Black Lift-Up Bar 60x42' }), false);
  assert.equal(c.winIsAluminum({ type:'Black Sidelight 24x80' }), false);
  assert.equal(c.winNoGrid({ type:'Black Vinyl 24x36' }), false);
  assert.equal(c.winNoGrid({ type:'Black Vinyl 72x48' }), true);
  assert.equal(c.winNoGrid({ type:'White Sidelight 24x80' }), true);
  assert.equal(c.winAllowsGrids({ type:'Black Aluminum 24x36' }), true);
  assert.equal(c.winAllowsGrids({ type:'Black Vinyl 24x36' }), false);
  assert.equal(c.winAllowsGrids({ type:'Black Vinyl 72x48' }), false);
});

test('with the add-on on, muntins appear only on the aluminum window', () => {
  build([VINYL, ALUM, TRANSOM, BIFOLD], true);
  assert.equal(gridsOnWindow(0), 0, 'vinyl stays clear');
  assert.ok(gridsOnWindow(1) > 0, 'aluminum gets 12in muntins');
  assert.equal(gridsOnWindow(2), 0, 'transom stays clear');
  assert.equal(gridsOnWindow(3), 0, 'bi-fold bar stays clear');
});

test('with the add-on off, even aluminum windows have no muntins', () => {
  build([ALUM], false);
  assert.equal(gridsOnWindow(0), 0);
});

test('switching an aluminum window to vinyl clears its grids', () => {
  build([Object.assign({}, ALUM, { grids:'colonial' })], true);
  assert.ok(gridsOnWindow(0) > 0, 'aluminum starts with muntins');
  c.selectedKind = 'window';
  c.selectedWindow = 0;
  c.setWindowType('Black Vinyl 24x36');
  assert.equal(c.windowsData[0].type, 'Black Vinyl 24x36');
  assert.equal('grids' in c.windowsData[0], false, 'per-window grids flag is dropped');
  assert.equal(gridsOnWindow(0), 0, 'muntins gone after the switch');
  assert.equal(c.ADDONS.grids, true, 'the global add-on stays on for other openings');
});

test('an old design with grids on vinyl still loads, without drawing muntins on vinyl', () => {
  c.ADDONS = Object.assign({}, c.ADDONS, { grids:true });
  const cfg = {
    style:'gable', w:12, l:16, h:8,
    doors:[{ wall:'front', pos:0.5, style:'basic', w:60, h:76 }],
    windows:[
      { wall:'left',  pos:0.5, w:24, h:36, cy:58, type:'Black Vinyl 24x36' },
      { wall:'right', pos:0.5, w:24, h:36, cy:58, type:'White Aluminum 24x36' }
    ],
    addons:{ grids:true }
  };
  if (typeof c.applyDesignConfig === 'function') c.applyDesignConfig(cfg);
  else {
    c.windowsData.length = 0;
    cfg.windows.forEach(w => c.windowsData.push(Object.assign({}, w)));
    c.ADDONS.grids = true;
  }
  c.__stubLights(); c.shedGroup.clear(); c.buildShed(); c.shedGroup.updateMatrixWorld(true);
  assert.equal(c.ADDONS.grids, true);
  assert.equal(c.windowsData[0].type, 'Black Vinyl 24x36');
  assert.equal(gridsOnWindow(0), 0, 'saved vinyl does not keep muntins');
  assert.ok(gridsOnWindow(1) > 0, 'saved aluminum still shows muntins');
});

test('defaults and starters do not put grids on vinyl windows', () => {
  assert.equal(defaultGridsOn, false);
  // Showcase default is two Black Vinyl 24x36 with grids off.
  assert.ok(defaultWinTypes.length >= 2, 'showcase default has side windows');
  assert.ok(defaultWinTypes.every(t => /Vinyl/.test(t)), 'showcase default windows are vinyl: ' + defaultWinTypes.join(', '));
  (c.STARTER_BUILDS || []).forEach(s => {
    const addons = (s.cfg && s.cfg.addons) || {};
    assert.equal(!!addons.grids, false, s.k + ' does not turn grids on');
    (s.cfg.windows || []).forEach(w => {
      assert.equal(c.winAllowsGrids(w) && !!addons.grids, false,
        s.k + ' does not ship grids on ' + w.type);
    });
  });
  const item = (c.ADDON_ITEMS || []).find(x => x.k === 'grids');
  assert.ok(item, 'grids add-on is still offered');
  assert.match(item.name, /Aluminum Windows/, 'label says aluminum windows');
});
