import test from 'node:test';
import assert from 'node:assert/strict';
import { getDiagnosticTier } from '@lpf/shared';

test('getDiagnosticTier classifies Weak (< 50%), Good (50%-74.99%), Very Good (>= 75%)', () => {
  const weak = getDiagnosticTier(49.99);
  assert.equal(weak.tier, 'Weak');
  assert.equal(weak.color, 'red');
  assert.equal(weak.label, 'Weak (Below 50%)');

  const goodLow = getDiagnosticTier(50);
  assert.equal(goodLow.tier, 'Good');
  assert.equal(goodLow.color, 'amber');
  assert.equal(goodLow.label, 'Good (50% - 74%)');

  const goodHigh = getDiagnosticTier(74.99);
  assert.equal(goodHigh.tier, 'Good');
  assert.equal(goodHigh.color, 'amber');

  const veryGood = getDiagnosticTier(75);
  assert.equal(veryGood.tier, 'Very Good');
  assert.equal(veryGood.color, 'green');
  assert.equal(veryGood.label, 'Very Good (75%+)');
});

test('getDiagnosticTier supports long label style for Student Portal', () => {
  assert.equal(getDiagnosticTier(40, 'long').label, 'Weak (below 50%)');
  assert.equal(getDiagnosticTier(85, 'long').label, 'Very Good (75% and above)');
});
