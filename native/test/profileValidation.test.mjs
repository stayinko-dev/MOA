import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeUsername, toggleInterest, usernameError } from '../lib/profileValidation.ts';

test('normalizes a username before saving', () => {
  assert.equal(normalizeUsername('  Mina.Travels  '), 'mina.travels');
});

test('accepts supported usernames and rejects invalid characters or length', () => {
  assert.equal(usernameError('mina_27'), null);
  assert.match(usernameError('ab') ?? '', /3–20/);
  assert.match(usernameError('mina travels') ?? '', /lowercase/);
});

test('adds and removes an interest and caps the list at ten', () => {
  const ten = Array.from({ length: 10 }, (_, i) => `Topic ${i}`);
  assert.equal(toggleInterest(ten, 'Extra'), ten);
  assert.deepEqual(toggleInterest(['Travel'], 'Cooking'), ['Travel', 'Cooking']);
  assert.deepEqual(toggleInterest(['Travel', 'Cooking'], 'Travel'), ['Cooking']);
});
