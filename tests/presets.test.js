'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const presets = require('../presets');
const {parseCSV, compare} = require('../core');

const source = {
  keys: ['sku', 'site'], columns: ['qty'], trim: false,
  before: {encoding: 'euc-kr', delimiter: ';'}, after: {encoding: 'utf-8', delimiter: 'tab'}
};

test('saved settings contain only comparison options, even when given data or filenames', () => {
  const text = presets.serialize({...source, rows: [['private value']], name: 'private.csv',
    before: {...source.before, filename: 'private.csv'}});
  assert.deepEqual(JSON.parse(text), {format: 'csv-change-reviewer-settings', version: 1, ...source});
  assert.deepEqual(presets.parse(text), JSON.parse(text));
});

test('round trip keeps composite keys, leading zeros and the choice of value columns', () => {
  const before = parseCSV('sku;site;qty;price\n001;A;10;50\n002;A;5;70\n003;B;4;90\n004;A;1;20', ';');
  const after = parseCSV('sku\tsite\tqty\tprice\n001\tA\t12\t50\n002\tA\t5\t80\n004\tA\t1\t20\n005\tB\t6\t30', '\t');
  const preset = presets.parse(presets.serialize(source));
  presets.checkHeaders(preset, before.headers, after.headers);
  const restored = compare(before, after, preset);
  assert.deepEqual(restored, compare(before, after, source));
  const {added, removed, changed, unchanged} = restored.summary;
  assert.deepEqual([added, removed, changed, unchanged], [1, 1, 1, 2]);
  assert.deepEqual(restored.changed[0].key, ['001', 'A']);
});

test('empty value-column selection and exact column names survive a round trip', () => {
  const options = {...source, keys: [' SKU ', '__proto__'], columns: [], trim: true};
  const restored = presets.parse(presets.serialize(options));
  assert.deepEqual(restored.keys, options.keys);
  assert.deepEqual(restored.columns, []);
  assert.equal(restored.trim, true);
  assert.throws(() => presets.checkHeaders(restored, options.keys, ['SKU', '__proto__']), /찾을 수 없는 열/);
});

test('rejects result exports, malformed files, foreign fields and unsupported settings', () => {
  const valid = presets.parse(presets.serialize(source));
  for (const patch of [{format: 'other'}, {version: 2}, {keys: []}, {columns: [1]}, {columns: ['qty', 'qty']},
    {keys: ['sku', 'sku']}, {columns: ['sku']}, {trim: 'false'}, {after: {encoding: 'utf-8', delimiter: ':'}},
    {before: {...source.before, encoding: 'unknown'}}, {rows: []}]) {
    assert.throws(() => presets.parse(JSON.stringify({...valid, ...patch})));
  }
  for (const text of ['null', '{', '[]', '{"version":1,"summary":{}}']) assert.throws(() => presets.parse(text));
});

test('size limit applies to both import and export and counts UTF-8 bytes', () => {
  const large = '가'.repeat(Math.ceil(presets.maxBytes / 3));
  assert.throws(() => presets.serialize({...source, keys: [large]}), /64 KiB/);
  assert.throws(() => presets.parse(large), /64 KiB/);
});

test('missing selected columns on either side prevent partial application', () => {
  assert.throws(() => presets.checkHeaders(source, ['sku', 'site', 'qty'], ['sku', 'qty']), /site/);
  assert.throws(() => presets.checkHeaders(source, ['sku', 'site'], ['sku', 'site', 'qty']), /qty/);
});
