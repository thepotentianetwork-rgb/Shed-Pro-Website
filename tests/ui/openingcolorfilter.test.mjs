/* Color filter at the top of the Windows and Doors steps.
 *   node --test tests/ui/openingcolorfilter.test.mjs
 * Chips are All plus each catalog color. The filter only hides tiles; it
 * does not change anything already placed. Last pick is remembered for
 * the session and shared across the two steps.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigner } from '../harness.mjs';

const { c } = loadDesigner();

test('window chips are All plus each color in the catalog', () => {
  c.INT_FINISH = 'none';
  c.setOpeningMaterial('aluminum');
  assert.equal(c.windowColorOptions().join(','), 'white,black,brown');
  const html = c.openingColorBarHTML('window');
  assert.match(html, /data-color="all"/);
  assert.match(html, /data-color="white"/);
  assert.match(html, /data-color="black"/);
  assert.match(html, /data-color="brown"/);
  assert.match(html, /aria-checked="true"[^>]*data-color="all"|data-color="all"[^>]*aria-checked="true"/);
});

test('a window color filter hides other colors across every section, and does not touch placed windows', () => {
  assert.equal(c.OPENING_COLOR_FILTER, 'all');
  const placed = { wall:'left', pos:0.5, w:24, h:36, cy:58, type:'Black Vinyl 24x36' };
  c.windowsData.length = 0;
  c.windowsData.push(Object.assign({}, placed));

  assert.equal(c.windowMatchesColorFilter({ key:'White Aluminum 24x36' }, 'white'), true);
  assert.equal(c.windowMatchesColorFilter({ key:'Black Vinyl 24x36' }, 'white'), false);
  assert.equal(c.windowMatchesColorFilter({ key:'Brown Aluminum 18x27' }, 'brown'), true);
  assert.equal(c.windowMatchesColorFilter({ key:'Black Bi-Fold Bar 72x42' }, 'brown'), false);

  c.setOpeningMaterial('aluminum');
  c.setOpeningColorFilter('brown');
  assert.equal(c.OPENING_COLOR_FILTER, 'brown');
  const brown = (c.WINDOW_CATALOG || []).filter(e => c.windowMatchesColorFilter(e));
  assert.ok(brown.length > 0, 'brown has matching windows');
  assert.ok(brown.every(e => /^Brown\b/.test(e.key)), 'only brown keys remain');
  assert.ok(brown.some(e => c.winCatOf(e) === 'window'), 'plain aluminum browns stay');
  assert.ok(brown.some(e => c.winCatOf(e) === 'grid'), 'grid browns stay');
  assert.ok(brown.some(e => c.winCatOf(e) === 'transom'), 'transom browns stay');
  assert.ok(!brown.some(e => c.winCatOf(e) === 'premium'), 'premium is black-only, hidden on brown');
  assert.equal(c.windowsData[0].type, 'Black Vinyl 24x36', 'already-placed window is unchanged');

  const gridHtml = c.windowOptionsHTML('grid');
  const names = [...gridHtml.matchAll(/tile-name">([^<]+)/g)].map((m) => m[1]);
  assert.ok(names.length > 0);
  assert.ok(names.every((n) => /^\d+x\d+ · Slider$/.test(n)), String(names));
  assert.match(gridHtml, /data-color="brown"[^>]*aria-checked="true"|opening-color-chip on"[^>]*data-color="brown"/);
  c.setOpeningColorFilter('all');
});

test('door chips follow catalog colors; shop-built stay visible, color-locked styles do not', () => {
  assert.equal(c.doorColorOptions().join(','), 'white,black,brown');
  const resid = c.DOOR_SIZES.find(d => d.cat === 'resid');
  const single = c.DOOR_SIZES.find(d => d.cat === '3single');
  const cedar = c.DOOR_SIZES.find(d => d.cat === 'cedar');
  const garage = c.DOOR_SIZES.find(d => d.cat === 'garage');
  const whiteRes = resid.styles.find(s => s[0] === 'res6');
  const blackRes = resid.styles.find(s => s[0] === 'res6B');

  assert.equal(c.doorStyleOffersColor(whiteRes, 'white', resid), true);
  assert.equal(c.doorStyleOffersColor(whiteRes, 'black', resid), false);
  assert.equal(c.doorStyleOffersColor(blackRes, 'black', resid), true);
  assert.equal(c.doorStyleOffersColor(single.styles[0], 'white', single), true, 'shop-built stays visible');
  assert.equal(c.doorStyleOffersColor(single.styles[0], 'brown', single), true);
  assert.equal(c.doorStyleOffersColor(cedar.styles[0], 'white', cedar), false, 'cedar is not a paint color');
  assert.equal(c.doorSizeMatchesColor(cedar, 'black'), false);
  assert.equal(c.doorSizeMatchesColor(garage, 'brown'), true, 'roll-up offers brown');
  assert.equal(c.doorSectionMatchesColor('custom', 'white'), true, 'fairytale offers white');
  assert.equal(c.doorSectionMatchesColor('single', 'black'), true);

  c.doorsData.length = 0;
  c.doorsData.push({ wall:'front', pos:0.5, style:'basic', w:36, h:76 });
  c.setOpeningColorFilter('black');
  assert.equal(c.OPENING_COLOR_FILTER, 'black');
  const html = c.doorOptionsHTML(c.DOOR_SIZES.indexOf(resid));
  assert.match(html, /Black/);
  assert.doesNotMatch(html, /· White/);
  assert.equal(c.doorsData[0].style, 'basic', 'already-placed door is unchanged');

  // Session memory is shared with the window step.
  assert.equal(c.windowMatchesColorFilter({ key:'Black Vinyl 24x36' }), true);
  assert.equal(c.windowMatchesColorFilter({ key:'White Vinyl 24x30' }), false);

  c.setOpeningColorFilter('all');
  assert.equal(c.OPENING_COLOR_FILTER, 'all');
});

test("picker tiles use a short plain name, with no Window or Door word", () => {
  c.INT_FINISH = 'none';
  c.setOpeningMaterial('vinyl');
  c.setOpeningColorFilter('all');
  assert.equal(c.windowPickerLabel({ key:'Black Vinyl Grid 24x36', w:24, h:36 }), 'Black 24x36 \u00b7 Single Hung');
  assert.equal(c.windowPickerTags({ key:'Black Vinyl Grid 24x36', w:24, h:36, leadTime:'custom-2-3wk', grp:'Grid Windows' }).join(','), '2-3 wk');
  c.setOpeningColorFilter('black');
  assert.equal(c.windowPickerLabel({ key:'Black Vinyl Grid 24x36', w:24, h:36 }), '24x36 \u00b7 Single Hung');
  assert.equal(c.windowPickerLabel({ key:'Black Aluminum 24x36', w:24, h:36 }), 'Aluminum 24x36 \u00b7 Slider');
  assert.equal(c.windowPickerLabel({ key:'Black Bi-Fold Bar 72x42', w:72, h:42 }), '72x42 \u00b7 Bi-Fold');
  assert.doesNotMatch(c.windowPickerLabel({ key:'White Aluminum 24x36', w:24, h:36 }), /Window/i);
  const resid = c.DOOR_SIZES.find(d => d.cat === 'resid');
  const whiteRes = resid.styles.find(row => row[0] === 'res6');
  assert.equal(c.doorStylePickerLabel(whiteRes, resid), '6-Panel');
  assert.doesNotMatch(c.doorStylePickerLabel(whiteRes, resid), /Door/i);
  assert.equal(c.doorSizePickerLabel(c.DOOR_SIZES.find(d => d.cat === '3single')), "3'");
  assert.equal(c.doorSizePickerLabel(c.DOOR_SIZES.find(d => d.cat === 'sliding')), 'Sliding glass');
  // Quote-line wording is unchanged.
  assert.match(c.supplierWindowLabel('Black Vinyl Grid 24x36', 24, 36), /Window /);
  c.setOpeningColorFilter('all');
  assert.match(c.doorStylePickerLabel(whiteRes, resid), /White/);
});


test("material selector is vinyl or aluminum or specialty, and color chips follow it", () => {
  c.INT_FINISH = 'none';
  c.setOpeningMaterial('vinyl');
  assert.equal(c.OPENING_MATERIAL, 'vinyl');
  assert.ok(c.windowMatchesMaterial({ key:'White Vinyl 18x24' }));
  assert.equal(c.windowMatchesMaterial({ key:'White Aluminum 24x36' }), false);
  assert.equal(c.windowMatchesMaterial({ key:'Black Bi-Fold Bar 72x42' }), false);
  assert.equal(c.windowColorOptions().join(','), 'white,black');
  c.setOpeningMaterial('aluminum');
  assert.equal(c.windowColorOptions().join(','), 'white,black,brown');
  c.setOpeningMaterial('specialty');
  assert.ok(c.windowMatchesMaterial({ key:'White Transom 3x10' }));
  assert.ok(c.windowMatchesMaterial({ key:'Black Lift-Up Bar 60x42' }));
  const html = c.openingMaterialBarHTML();
  assert.match(html, /Vinyl/);
  assert.match(html, /Double Pane/);
  assert.match(html, /Specialty/);
  c.setOpeningMaterial('vinyl');
});

test("a finished interior requires vinyl and swaps placed aluminum to the nearest vinyl", () => {
  c.INT_FINISH = 'none';
  c.setOpeningMaterial('aluminum');
  c.windowsData.length = 0;
  c.windowsData.push({ wall:'left', pos:0.5, w:24, h:36, cy:58, type:'Black Aluminum 24x36' });
  c.windowsData.push({ wall:'right', pos:0.5, w:18, h:27, cy:58, type:'White Aluminum Grid 18x27' });
  c.windowsData.push({ wall:'back', pos:0.5, w:36, h:10, cy:90, type:'Brown Transom 3x10' });
  c.INT_FINISH = 'painted';
  const n = c.enforceVinylForFinishedInterior({ silent:true });
  assert.ok(n >= 2, 'aluminum units were swapped');
  assert.equal(c.OPENING_MATERIAL, 'vinyl');
  assert.equal(c.windowsData[0].type, 'Black Vinyl 24x36');
  assert.equal(c.windowsData[1].type, 'White Vinyl Grid 18x24');
  assert.equal(c.windowsData[2].type, 'Brown Transom 3x10', 'transoms are not swapped');
  const bar = c.openingMaterialBarHTML();
  assert.doesNotMatch(bar, /data-material="aluminum"/);
  assert.match(bar, /Double-pane vinyl is required/);
  c.INT_FINISH = 'none';
  c.setOpeningMaterial('vinyl');
  c.setOpeningColorFilter('all');
});
