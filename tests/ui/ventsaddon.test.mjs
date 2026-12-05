/* Vents live on the Add-Ons step, not among the window options (Nando, 4 Dec 2026).
 *   node --test tests/ui/ventsaddon.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadDesigner } from '../harness.mjs';

const { c } = loadDesigner();
const src = readFileSync(new URL('../../designer-app.js', import.meta.url), 'utf8');

test('the Windows step offers no vent tile', () => {
  assert.ok(!(c.WINDOW_CATS || []).some(x => x.cat === 'vent'));
  assert.equal(c.ITEM_STEP.vent, 'Add-Ons');
  assert.equal(c.ITEM_STEP.window, 'Windows');
});

test('the stock build comes with two included gable vents, and starters keep them', () => {
  assert.equal(c.ventsData.length, 2);
  assert.deepEqual(c.ventsData.map(v => v.wall).join(','), 'front,back');
  assert.match(src, /if\(!cfg\.vents\) c\.vents=JSON\.parse\(JSON\.stringify\(\(STOCK_CONFIG&&STOCK_CONFIG\.vents\)/);
});
