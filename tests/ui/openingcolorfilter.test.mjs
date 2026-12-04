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
  assert.ok(names.every((n) => /^Aluminum \d+x\d+$/.test(n)), String(names));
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
  c.setOpeningColorFilter('all');
  assert.equal(c.windowPickerLabel({ key:'Black Vinyl Grid 24x36', w:24, h:36 }), 'Black Vinyl 24x36');
  assert.equal(c.windowPickerTags({ key:'Black Vinyl Grid 24x36', w:24, h:36, leadTime:'custom-2-3wk', grp:'Grid Windows' }).join(','), '2-3 wk');
  c.setOpeningColorFilter('black');
  assert.equal(c.windowPickerLabel({ key:'Black Vinyl Grid 24x36', w:24, h:36 }), 'Vinyl 24x36');
  assert.equal(c.windowPickerLabel({ key:'Black Aluminum 24x36', w:24, h:36 }), 'Aluminum 24x36');
  assert.equal(c.windowPickerLabel({ key:'Black Bi-Fold Bar 72x42', w:72, h:42 }), 'Bi-fold 72x42');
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
