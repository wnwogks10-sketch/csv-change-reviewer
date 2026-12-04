'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const {parseCSV, compare, LIMITS} = require('../core.js');

test('total field and input character limits are enforced', () => {
  const header = Array.from({length: 200}, (_, i) => 'c' + i).join(',');
  const row = Array(200).fill('x').join(',');
  assert.throws(() => parseCSV(header + '\n' + (row + '\n').repeat(2500)), /500,000/);
  assert.throws(() => parseCSV('x'.repeat(LIMITS.bytes + 1)), /5 MB/);
});

test('large differences stop before unbounded report construction', () => {
  const headers = ['id', ...Array.from({length: 20}, (_, i) => 'c' + i)];
  const make = value => parseCSV(headers.join(',') + '\n' + Array.from({length: 5001}, (_, i) => [i, ...Array(20).fill(value)].join(',')).join('\n'));
  assert.throws(() => compare(make('before'), make('after'), {keys: ['id']}), /100,000/);
});
