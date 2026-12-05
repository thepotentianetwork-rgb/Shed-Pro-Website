/* GRID WINDOWS: THEIR OWN CATALOG TYPES, NOT A GLOBAL ADD-ON.
 *   node --test tests/geometry/windowgrids.test.mjs
 * Muntins live on "Grid" window types in the Grid windows picker. The old
 * ADDONS.grids toggle is gone. Aluminum grid is stock; vinyl grid is a
 * custom 2-3 week order. A saved design with the old add-on maps aluminum
 * windows to their grid equivalents and leaves vinyl alone.
 */
import { test } from "node:test";
import assert from "node:assert/strict";
import { loadDesigner } from "../harness.mjs";

const { c } = loadDesigner();
const T = c.THREE;
c.scene = new T.Scene(); c.shedGroup = new T.Group(); c.scene.add(c.shedGroup);

const VINYL = { wall:"left",  pos:0.5, w:24, h:36, cy:58, type:"Black Vinyl 24x36" };
const ALUM  = { wall:"right", pos:0.5, w:24, h:36, cy:58, type:"Black Aluminum 24x36" };

function build(wins) {
  Object.assign(c, {
    STYLE:"gable", W:12, L:16, H:8, PITCH:6, OVTYPE:"all4", OVH:12,
    ROOFTYPE:"shingle", INSIDE_VIEW:false, SIDING:"vertical",
    PORCH_LOC:"none", SIDE_PORCH:0, EDIT_MODE:false,
    selectedKind:"", selectedWindow:-1, selectedDoor:-1, selectedVent:-1
  });
  c.ADDONS = Object.assign({}, c.ADDONS, { grids: false });
  c.doorsData.length = 0;
  c.doorsData.push({ wall:"front", pos:0.5, style:"basic", w:60, h:76 });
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

test("helpers and catalog: grid types, lead times, no grids add-on", () => {
  assert.equal(c.winIsGridWindow({ type:"Black Aluminum Grid 24x36" }), true);
  assert.equal(c.winIsGridWindow({ type:"Black Vinyl Grid 24x36" }), true);
  assert.equal(c.winIsGridWindow({ type:"Black Aluminum 24x36" }), false);
  assert.equal(c.winIsGridWindow({ type:"Black Vinyl 24x36" }), false);
  const item = (c.ADDON_ITEMS || []).find(x => x.k === "grids");
  assert.equal(item, undefined, "the Grids add-on is no longer offered");
  const tab = (c.WINDOW_CATS || []).find(t => t.cat === "grid");
  assert.ok(tab, "Grid windows tab exists");
  assert.equal(c.winCatOf({ grp:"Grid Windows", key:"White Aluminum Grid 24x36" }), "grid");
  const alum = (c.WINDOW_CATALOG || []).filter(e => e.grp === "Grid Windows" && /Aluminum/.test(e.key));
  const vinyl = (c.WINDOW_CATALOG || []).filter(e => e.grp === "Grid Windows" && /Vinyl/.test(e.key));
  assert.equal(alum.length, 6, "one grid entry per aluminum color/size that can take 12in spacing (no 12x12)");
  assert.ok(!alum.some(e => /12x12/.test(e.key)), "12x12 aluminum has no Grid type");
  assert.ok(c.catalogEntryByKey("White Aluminum 12x12"), "plain 12x12 aluminum stays");
  assert.equal(vinyl.length, 8, "one grid entry per standard vinyl size (no 72x48)");
  alum.forEach(e => assert.equal(e.leadTime, undefined, e.key + " is stock, no lead-time note"));
  vinyl.forEach(e => {
    assert.equal(e.leadTime, "custom-2-3wk", e.key + " is custom");
    assert.equal(c.leadTimeOf(e).quote, "Custom order, 2-3 week delivery");
  });
  assert.equal(c.LEAD_TIMES["custom-2-3wk"].short, "2-3 week delivery");
});

test("muntins render only on Grid window types", () => {
  build([
    VINYL,
    ALUM,
    { wall:"back", pos:0.3, w:24, h:36, cy:58, type:"Black Aluminum Grid 24x36" },
    { wall:"back", pos:0.7, w:24, h:36, cy:58, type:"Black Vinyl Grid 24x36" }
  ]);
  assert.equal(gridsOnWindow(0), 0, "plain vinyl has no muntins");
  assert.equal(gridsOnWindow(1), 0, "plain aluminum has no muntins");
  assert.ok(gridsOnWindow(2) > 0, "aluminum grid has muntins");
  assert.ok(gridsOnWindow(3) > 0, "vinyl grid has muntins");
});

test("switching a grid window to plain vinyl clears the muntins", () => {
  build([{ wall:"right", pos:0.5, w:24, h:36, cy:58, type:"Black Aluminum Grid 24x36" }]);
  assert.ok(gridsOnWindow(0) > 0);
  c.selectedKind = "window";
  c.selectedWindow = 0;
  c.setWindowType("Black Vinyl 24x36");
  assert.equal(c.windowsData[0].type, "Black Vinyl 24x36");
  assert.equal(gridsOnWindow(0), 0);
});

test("an old design with addons.grids maps aluminum to grid types and leaves vinyl alone", () => {
  const cfg = {
    style:"gable", w:12, l:16, h:8,
    doors:[{ wall:"front", pos:0.5, style:"basic", w:60, h:76 }],
    windows:[
      { wall:"left",  pos:0.5, w:24, h:36, cy:58, type:"Black Vinyl 24x36" },
      { wall:"right", pos:0.5, w:24, h:36, cy:58, type:"White Aluminum 24x36" }
    ],
    addons:{ grids:true }
  };
  c.applyDesignConfig(cfg);
  c.__stubLights(); c.shedGroup.clear(); c.buildShed(); c.shedGroup.updateMatrixWorld(true);
  assert.equal(c.ADDONS.grids, false, "the add-on flag is cleared");
  assert.equal(c.windowsData[0].type, "Black Vinyl 24x36", "vinyl is not silently upgraded");
  assert.equal(c.windowsData[1].type, "White Aluminum Grid 24x36", "aluminum becomes the grid type");
  assert.equal(gridsOnWindow(0), 0);
  assert.ok(gridsOnWindow(1) > 0);
});

test("starters and the showcase default still have no grids", () => {
  (c.STARTER_BUILDS || []).forEach(s => {
    const addons = (s.cfg && s.cfg.addons) || {};
    assert.equal(!!addons.grids, false, s.k + " does not turn the old add-on on");
    (s.cfg.windows || []).forEach(w => {
      assert.equal(c.winIsGridWindow(w), false, s.k + " does not ship a grid window");
    });
  });
});

test("an old addons.grids design keeps a 12x12 aluminum window plain, with no muntins", () => {
  const cfg = {
    style:"gable", w:12, l:16, h:8,
    doors:[{ wall:"front", pos:0.5, style:"basic", w:60, h:76 }],
    windows:[
      { wall:"left",  pos:0.5, w:12, h:12, cy:58, type:"White Aluminum 12x12" },
      { wall:"right", pos:0.5, w:24, h:36, cy:58, type:"White Aluminum 24x36" }
    ],
    addons:{ grids:true }
  };
  c.applyDesignConfig(cfg);
  c.__stubLights(); c.shedGroup.clear(); c.buildShed(); c.shedGroup.updateMatrixWorld(true);
  assert.equal(c.windowsData[0].type, "White Aluminum 12x12", "12x12 stays plain");
  assert.equal(c.windowsData[1].type, "White Aluminum Grid 24x36");
  assert.equal(gridsOnWindow(0), 0, "12x12 has no muntins");
  assert.ok(gridsOnWindow(1) > 0);
});

test("a preview-era Aluminum Grid 12x12 folds back to the plain 12x12", () => {
  c.applyDesignConfig({
    style:"gable", w:12, l:16, h:8,
    windows:[{ wall:"left", pos:0.5, w:12, h:12, cy:58, type:"Black Aluminum Grid 12x12" }],
    addons:{ grids:false }
  });
  assert.equal(c.windowsData[0].type, "Black Aluminum 12x12");
});
