const test = require('node:test'), assert = require('node:assert');
const { search } = require('../public/search.js');
const top = q => { const r = search(q); return [r.kind, r.results[0] && r.results[0].title]; };
test('exact matches', () => {
  assert.deepEqual(top('pricing'), ['match', 'Pricing: free check, $20 kit, no cut']);
  assert.equal(top('how much does it cost')[1], 'Pricing: free check, $20 kit, no cut');
  assert.equal(top('register my songs')[0], 'match');
  assert.match(top('register my songs')[1], /Registration Kit|register/i);
  assert.equal(top('splits')[1], 'Writers, splits and ISRCs');
  assert.equal(top('distrokid')[1], 'Doesn’t my distributor already collect this?');
  assert.equal(top('delete my data')[1], 'Privacy');
  assert.equal(top('refund')[1], 'Terms');
  assert.equal(top('share')[1], 'Share your results');
  assert.equal(top('Instant check')[1], 'Instant royalty check');
});
test('close matches for typos', () => {
  assert.equal(top('registr')[0], 'match'); // prefix
  assert.deepEqual(search('pricng').kind, 'close');
  assert.equal(search('pricng').results[0].title, 'Pricing: free check, $20 kit, no cut');
  assert.equal(search('soundexchnge').kind, 'close');
  assert.equal(search('privasy').results[0].title, 'Privacy');
});
test('no results', () => {
  assert.equal(search('pizza delivery').kind, 'none');
  assert.equal(search('xyzzy').kind, 'none');
  assert.equal(search('   ').kind, 'empty');
});
