import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import test from 'node:test';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const read = (name) => readFileSync(join(root, name), 'utf8');

test('public pages no longer advertise a 30% deposit or a one-week-before due date', () => {
  const pages = [
    'faq.html',
    'chicken-coops.html',
    'contact.html',
    'llms.txt',
    'llms-full.txt',
    'index.html',
    'designer.html',
    '3d-shed-designer.html',
    'gallery.html',
    'about.html',
    'terms.html',
    'privacy.html',
  ];
  for (const page of pages) {
    const text = read(page);
    assert.doesNotMatch(text, /30%\s*deposit/i, `${page} still mentions a 30% deposit`);
    assert.doesNotMatch(text, /deposit is due at least one week/i, `${page} still uses the old deposit timing`);
  }
});

test('FAQ and coop pages state the 50% upfront / 50% on completion policy', () => {
  const faq = read('faq.html');
  assert.match(faq, /A 50% deposit is due upfront so we can lock in your date and materials\. The remaining 50% is due on completion\./);
  assert.match(faq, /A 50% deposit is due upfront, and the remaining 50% is due on completion\./);
  assert.equal((faq.match(/A 50% deposit is due upfront/g) || []).length, 4, 'FAQ HTML + JSON-LD should both carry the two deposit answers');

  const coops = read('chicken-coops.html');
  assert.match(coops, /A 50% deposit locks in the work, and the remaining 50% is due on completion\./);
  assert.match(coops, /A 50% deposit is required upfront, and the remaining 50% is due on completion\./);
});

test('contact page does not list financing as a payment method', () => {
  const contact = read('contact.html');
  assert.doesNotMatch(contact, /Financing\s*·/);
  assert.match(contact, /Cashier's check · Secure online payment \(Stripe\)/);
});

test('FAQ still says ShedPro does not pull permits (left unchanged pending Nando)', () => {
  const faq = read('faq.html');
  assert.equal((faq.match(/ShedPro does not pull permits/g) || []).length, 8);
});
