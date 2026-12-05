/* 6" CONCRETE PAD UPGRADE (Nando, 4 Dec 2026).
 *
 * Offered only while "Concrete Pad - Poured by Us" is picked, priced from the
 * worker's optionPrices.foundation.pad6 ($4.50 per sq ft of the pad, already
 * worked out for this size), and sent with the design as config.pad6 so the
 * CRM quote gets the "6" concrete pad upgrade (thicker slab)" line.
 *
 * Run: node --test tests/ui/pad6.test.mjs
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadDesigner } from '../harness.mjs';

const { c } = loadDesigner();
// The stub DOM is too thin to paint the foundation list; the state rules are
// what is under test here, and the browser check covers the drawing.
c._foundApply = () => {};
if (c.__stubLights) c.__stubLights();

function priced() {
  c.quoteCache = c.quoteCache || {};
  c.quoteCache.optionPrices = Object.assign({}, c.quoteCache.optionPrices || {}, { foundation: { pad: 3500, gravel: 1500, pad6: 900 } });
}

test('pad6 is only sent on a concrete pad we pour, and only when picked', () => {
  priced();
  c.setFoundation('pad');
  assert.equal(c.getDesignConfig().pad6, undefined, 'not picked: no key, so share codes do not change');
  c.setPad6(true);
  assert.equal(c.PAD6, true);
  assert.equal(c.getDesignConfig().pad6, true);
  c.setFoundation('gravel');
  assert.equal(c.PAD6, false, 'moving off the pad drops it');
  assert.equal(c.getDesignConfig().pad6, undefined);
  c.setFoundation('existing');
  c.setPad6(true);
  assert.equal(c.PAD6, false, 'not on the customer\'s own slab');
  c.setFoundation('blocks');
  c.setPad6(true);
  assert.equal(c.PAD6, false, 'not on blocks');
});

test('the price shown is the worker\'s figure for this size', () => {
  priced();
  assert.equal(c.pad6Price(), 900);
  c.quoteCache.optionPrices.foundation.pad6 = 540;
  assert.equal(c.pad6Price(), 540);
  delete c.quoteCache.optionPrices.foundation.pad6;
  assert.equal(c.pad6Price(), 0, 'an older worker without it: no price, never a guess');
});

test('a saved design with pad6 reopens with it picked; one without does not', () => {
  priced();
  c.setFoundation('pad'); c.setPad6(true);
  const cfg = JSON.parse(JSON.stringify(c.getDesignConfig()));
  c.setFoundation('blocks');
  assert.equal(c.PAD6, false);
  if (typeof c.applyDesignConfig === 'function') {
    c.applyDesignConfig(cfg);
    assert.equal(c.PAD6, true);
    delete cfg.pad6;
    c.applyDesignConfig(cfg);
    assert.equal(c.PAD6, false);
  }
});
