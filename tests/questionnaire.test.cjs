const test = require('node:test');
const assert = require('node:assert/strict');
const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { createHash } = require('node:crypto');
const vm = require('node:vm');

const html = readFileSync(join(__dirname, '..', 'index.html'), 'utf8');
const source = html.match(/<script>\s*([\s\S]*?)\/\/ Browser interface/);
assert.ok(source, 'The inline script must expose its pure logic before the browser interface.');
const app = vm.runInNewContext(`${source[1]}\n({ questions, categories, sanitizeAnswers, encodeAnswers, decodeAnswers, estimateRemainingSeconds, scoreCategory });`);
const plain = value => JSON.parse(JSON.stringify(value));
const strings = answers => Object.fromEntries(Object.entries(answers).map(([key, value]) => [key, String(value)]));

// Captured from the original questionnaire; this freezes wording, order, and legacy links.
const originalDigest = '0dd3f86786cd80fecc73b870d08b559a73f081f95af6b82b88d122d4498b1f6d';
const categorySizes = {
  ED: 5, AB: 8, MA: 5, SI: 5, DS: 6, FA: 6, DI: 8, VH: 6, EM: 7, SB: 5,
  SS: 6, FLC: 4, EC: 5, US: 7, ET: 6, IS: 7, AS: 5, NP: 6, PUS: 5, PUO: 4,
};
const originalIds = Object.entries(categorySizes).flatMap(([id, count]) => Array.from({ length: count }, (_, i) => `${id}${i + 1}`));
const alphabet = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const completeAnswers = Object.fromEntries(originalIds.map((id, i) => [id, String(i % 6 + 1)]));
const legacyEncode = answers => Object.entries(answers).map(([id, value]) => {
  const index = originalIds.indexOf(id);
  return index < 62 ? `${alphabet[index]}${value}` : `${alphabet[index - 62]}${'abcdef'[Number(value) - 1]}`;
}).join('');

test('all 116 original statements retain their wording, order, and category', () => {
  const questions = plain(app.questions).map(({ id, text }) => ({ id, text: text.replace(/\s+/g, ' ').trim() }));
  assert.equal(questions.length, 116);
  assert.deepEqual(questions.map(question => question.id), originalIds);
  assert.equal(createHash('sha256').update(JSON.stringify(questions)).digest('hex'), originalDigest);
  assert.deepEqual(plain(app.categories).map(category => category.id), Object.keys(categorySizes));
  for (const category of app.categories) {
    assert.ok(category.name.trim());
    assert.ok(category.description.trim().length > 20, `Missing explanation for ${category.id}`);
  }
});

test('all six original response labels remain available', () => {
  for (const label of [
    'Completely untrue of me', 'Mostly untrue of me', 'Slightly more true than untrue',
    'Moderately true of me', 'Mostly true of me', 'Describes me perfectly',
  ]) assert.ok(html.includes(label), `Missing response label: ${label}`);
});

test('new links use the original 232-character encoding', () => {
  const encoded = app.encodeAnswers(completeAnswers);
  assert.equal(encoded.length, 232);
  assert.equal(encoded, legacyEncode(completeAnswers));
  assert.deepEqual(strings(app.decodeAnswers(encoded)), completeAnswers);
  assert.ok(encoded.includes(`0${completeAnswers.EM4}`), 'First-map zero key is preserved.');
  assert.ok(encoded.includes(`0${'abcdef'[Number(completeAnswers.PUO3) - 1]}`), 'Second-map zero key is preserved.');
});

test('previous links decode regardless of answer insertion order', () => {
  const reversed = Object.fromEntries(Object.entries(completeAnswers).reverse());
  assert.deepEqual(strings(app.decodeAnswers(legacyEncode(reversed))), reversed);
  assert.equal(app.encodeAnswers(reversed), app.encodeAnswers(completeAnswers));
  for (let value = 1; value <= 6; value++) {
    const uniform = Object.fromEntries(originalIds.map(id => [id, String(value)]));
    assert.deepEqual(strings(app.decodeAnswers(legacyEncode(uniform))), uniform);
  }
});

test('malformed, incomplete, and duplicate shared payloads are rejected', () => {
  const valid = legacyEncode(completeAnswers);
  for (const invalid of [
    '', null, undefined, 123, valid.slice(2), `${valid}a1`,
    `@1${valid.slice(2)}`, `a7${valid.slice(2)}`, `a0${valid.slice(2)}`,
    `${valid.slice(0, 124)}9a${valid.slice(126)}`,
    `${valid.slice(0, 124)}ag${valid.slice(126)}`,
    `${valid.slice(0, 2)}${valid.slice(0, 2)}${valid.slice(4)}`,
  ]) assert.equal(app.decodeAnswers(invalid), null, `Accepted malformed payload: ${String(invalid).slice(0, 20)}`);
});

test('stored answers keep only recognized questions and valid ratings', () => {
  assert.deepEqual(strings(app.sanitizeAnswers({ ED1: '1', ED2: 6, ED3: '3', unknown: 2 })), { ED1: '1', ED2: '6', ED3: '3' });
  for (const invalid of [null, undefined, [], 'answers', 7]) {
    assert.deepEqual(plain(app.sanitizeAnswers(invalid)), {});
  }
  for (const invalid of [0, 7, -1, 1.5, NaN, Infinity, true, false, null, '', '01', '2x', [], {}]) {
    assert.deepEqual(plain(app.sanitizeAnswers({ ED1: invalid })), {}, `Accepted invalid rating: ${String(invalid)}`);
  }
});

test('time estimate begins with a guess and adapts to active answering time', () => {
  assert.equal(app.estimateRemainingSeconds(0, 0, 0), 116 * 12);
  assert.equal(app.estimateRemainingSeconds(2, 100000, 2), 114 * 12);
  assert.equal(app.estimateRemainingSeconds(3, 36000, 3), 113 * 12);
  assert.equal(app.estimateRemainingSeconds(10, 150000, 10), 106 * 15);
  assert.equal(app.estimateRemainingSeconds(10, 1000, 10), 106 * 4);
  assert.equal(app.estimateRemainingSeconds(10, 99999999, 10), 106 * 120);
  assert.equal(app.estimateRemainingSeconds(116, 150000, 10), 0);
});

test('category scores remain simple means of their original ratings', () => {
  for (const [category, count] of Object.entries(categorySizes)) {
    const expected = Array.from({ length: count }, (_, i) => Number(completeAnswers[`${category}${i + 1}`]))
      .reduce((sum, value) => sum + value, 0) / count;
    assert.equal(app.scoreCategory(category, completeAnswers), expected);
  }
  assert.equal(app.scoreCategory('ED', { ED1: '1', ED2: '6', AB1: '2' }), 3.5);
});

test('the application has no external script or stylesheet dependencies', () => {
  assert.doesNotMatch(html, /<script\b[^>]*\bsrc\s*=/i);
  assert.doesNotMatch(html, /<link\b[^>]*\brel\s*=\s*["']stylesheet["']/i);
});
