'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {parseCSV: parse, compare, csv, reportCSV, LIMITS} = require('../core.js');
const root = path.join(__dirname, '..');
const fixture = name => parse(fs.readFileSync(path.join(root, 'examples', name), 'utf8'));
const diff = (a, b, options = {}) => compare(parse(a), parse(b), {keys: ['id'], ...options});
function reconcile(r) {
  const s = r.summary;
  assert.equal(s.beforeRows, s.removed + s.changed + s.unchanged + s.excludedBefore);
  assert.equal(s.afterRows, s.added + s.changed + s.unchanged + s.excludedAfter);
}

test('BOM, quoted comma, escaped quotes, multiline fields and physical line numbers', () => {
  const r = parse('\uFEFFid,note\r\n1,"a,b"\r\n2,"line1\r\nline2 ""quoted"""\r\n3,end');
  assert.deepEqual(r.headers, ['id', 'note']);
  assert.deepEqual(r.rows.map(x => x.line), [2, 3, 5]);
  assert.equal(r.rows[1].values[1], 'line1\r\nline2 "quoted"');
});
test('a BOM on only one file does not break key matching on the first column', () => {
  const before = '주문번호,금액\r\n1001,30000\r\n1002,45000\r\n1003,15000\r\n';
  const after = '주문번호,금액\r\n1001,30000\r\n1002,47000\r\n1004,5000\r\n';
  const expected = diff(before, after, {keys: ['주문번호']});
  assert.deepEqual([expected.summary.added, expected.summary.removed, expected.summary.changed, expected.summary.unchanged], [1, 1, 1, 1]);
  assert.deepEqual(diff('\uFEFF' + before, after, {keys: ['주문번호']}), expected);
  assert.deepEqual(diff(before, '\uFEFF' + after, {keys: ['주문번호']}), expected);
});
test('blank physical lines are ignored; quoted empty records are retained', () => {
  const r = parse('id\n\n""\n001\n');
  assert.deepEqual(r.rows, [{values: [''], line: 3}, {values: ['001'], line: 4}]);
});
test('tabs and semicolons require explicit delimiters', () => {
  assert.deepEqual(parse('id\tvalue\n1\t2', '\t').rows[0].values, ['1', '2']);
  assert.equal(parse('id;value\n1;"two;three"', ';').rows[0].values[1], 'two;three');
  assert.throws(() => parse('id|v', '|'));
});
for (const [name, text] of Object.entries({empty: '', openQuote: 'id,v\n1,"x', trailingText: 'id,v\n1,"x"y', embeddedQuote: 'id,v\n1,a"b', ragged: 'id,v\n1', duplicateHeader: 'id,id\n1,2', emptyHeader: 'id,\n1,2'})) {
  test('reject malformed CSV: ' + name, () => assert.throws(() => parse(text)));
}
test('header-only tables and a trailing empty cell', () => {
  assert.equal(parse('id,v\n').rows.length, 0);
  assert.deepEqual(parse('id,v\n1,').rows[0].values, ['1', '']);
});
test('synthetic example has two changed items, one added, removed and unchanged', () => {
  const r = compare(fixture('before.csv'), fixture('after.csv'), {keys: ['id']});
  assert.deepEqual(r.summary, {beforeRows: 4, afterRows: 4, added: 1, removed: 1, changed: 2, changedCells: 2, unchanged: 1, excludedBefore: 0, excludedAfter: 0, duplicateGroups: 0});
  assert.deepEqual(r.changed[0].changes, [{column: 'status', before: '대기', after: '완료'}]); reconcile(r);
});
test('row order and column order do not create changes', () => {
  const r = diff('id,v\n1,a\n2,b', 'v,id\nb,2\na,1');
  assert.equal(r.summary.unchanged, 2); assert.equal(r.summary.changed, 0); reconcile(r);
});
test('schema changes are reported separately from selected common values', () => {
  const r = diff('id,v,old\n1,a,x', 'id,v,new\n1,a,y');
  assert.deepEqual(r.schema.added, ['new']); assert.deepEqual(r.schema.removed, ['old']); assert.equal(r.summary.unchanged, 1);
  const output = parse(reportCSV(r)); assert.deepEqual(output.rows.map(x => x.values[0]), ['column_added', 'column_removed']);
});
test('duplicate keys on one side exclude matching rows on both sides', () => {
  const r = compare(fixture('before.csv'), fixture('ambiguous-after.csv'), {keys: ['id']});
  assert.equal(r.summary.excludedBefore, 1); assert.equal(r.summary.excludedAfter, 3); assert.equal(r.summary.duplicateGroups, 1);
  assert.equal(r.summary.added, 0); assert.equal(r.summary.removed, 1); assert.equal(r.summary.changed, 1);
  assert.equal(r.issues.filter(x => x.reason === 'ambiguous_match').length, 1); reconcile(r);
});
test('duplicates on both sides and whitespace-only keys never match arbitrarily', () => {
  const r = diff('id,v\n1,a\n1,b\n ,x', 'id,v\n1,c\n1,d\n,missing');
  assert.equal(r.summary.excludedBefore, 3); assert.equal(r.summary.excludedAfter, 3); assert.equal(r.summary.changed, 0); reconcile(r);
});
test('composite keys cannot collide by separator concatenation', () => {
  const a = parse('a,b,v\nx|y,z,one\nx,y|z,two');
  const r = compare(a, parse('a,b,v\nx|y,z,one\nx,y|z,changed'), {keys: ['a', 'b']});
  assert.equal(r.summary.changed, 1); assert.deepEqual(r.changed[0].key, ['x', 'y|z']); reconcile(r);
});
test('string semantics preserve leading zeros and numeric formatting', () => {
  const r = diff('id,v\n001,1.0', 'id,v\n1,1');
  assert.equal(r.summary.added, 1); assert.equal(r.summary.removed, 1);
  assert.equal(diff('id,v\n001,1.0', 'id,v\n001,1').summary.changed, 1);
});
test('trim is opt-in and duplicate keys are detected after trimming', () => {
  assert.equal(diff('id,v\n1, x ', 'id,v\n1,x').summary.changed, 1);
  assert.equal(diff('id,v\n1, x ', 'id,v\n1,x', {trim: true}).summary.unchanged, 1);
  const r = diff('id,v\n1,a\n 1,b', 'id,v\n1,c', {trim: true}); assert.equal(r.summary.excludedBefore, 2); assert.equal(r.summary.excludedAfter, 1); reconcile(r);
});
test('selected columns and key-only mode do not imply full row equality', () => {
  assert.equal(diff('id,v\n1,a', 'id,v\n1,b', {columns: []}).summary.unchanged, 1);
  for (const options of [{keys: []}, {keys: ['missing']}, {keys: ['id', 'id']}, {columns: ['id']}, {columns: ['missing']}, {keys: 1}]) assert.throws(() => diff('id,v\n1,a', 'id,v\n1,b', options));
});
test('unusual headers remain ordinary string data', () => {
  const r = compare(parse('__proto__,constructor\n1,old'), parse('constructor,__proto__\nnew,1'), {keys: ['__proto__']});
  assert.equal(r.changed[0].changes[0].column, 'constructor');
});
test('inputs stay unchanged and JSON retains exact strings', () => {
  const a = parse('id,v\n1,old'), b = parse('id,v\n1,=1+1'), original = JSON.stringify([a, b]);
  const r = compare(a, b, {keys: ['id']}); assert.equal(JSON.stringify([a, b]), original);
  assert.equal(JSON.parse(JSON.stringify(r)).changed[0].changes[0].after, '=1+1');
});
test('CSV quotes newlines, commas and quotes and mitigates formula prefixes', () => {
  const values = ['normal', 'a,b', 'say "yes"', 'two\nlines', '=1+1', ' +SUM(A1)', '-2', '@value', '\t=1'];
  const actual = parse(csv([values])).headers;
  assert.deepEqual(actual, values.map((v, i) => i >= 4 ? "'" + v : v));
});
test('difference export includes whole added, removed and excluded rows', () => {
  const r = diff('id,v\n1,a\n2,b', 'id,v\n1,c\n3,d\n,empty');
  const out = parse(reportCSV(r)); assert.deepEqual(out.rows.map(x => x.values[0]), ['changed', 'added', 'removed', 'excluded']);
  assert.deepEqual(JSON.parse(out.rows[1].values[6]), {id: '3', v: 'd'});
});
test('round-trip literal Unicode and quoted fields without numeric coercion', () => {
  const rows = [['id', '한글'], ...Array.from({length: 50}, (_, i) => ['00' + i, ['쉼표,값', '"인용"', '한\n줄', '<script>literal</script>'][i % 4]])];
  const r = parse(csv(rows)); assert.deepEqual([r.headers, ...r.rows.map(x => x.values)], rows);
});
test('generated data reconciles changes and preserves row identity', () => {
  const rows = Array.from({length: 100}, (_, i) => [String(i), 'value' + i]);
  const before = parse(csv([['id', 'v'], ...rows]));
  const after = parse(csv([['id', 'v'], ...rows.slice(5).reverse().map(r => Number(r[0]) < 15 ? [r[0], 'changed'] : r), ...Array.from({length: 7}, (_, i) => ['new' + i, 'added'])]));
  const r = compare(before, after, {keys: ['id']}); assert.equal(r.summary.added, 7); assert.equal(r.summary.removed, 5); assert.equal(r.summary.changed, 10); assert.equal(r.summary.unchanged, 85); reconcile(r);
});
test('resource limits fail with useful messages', () => {
  assert.throws(() => parse('id\n' + 'x'.repeat(LIMITS.cell + 1)), /100,000/);
  assert.throws(() => parse(Array.from({length: 201}, (_, i) => 'col' + i).join(',')), /200/);
  assert.throws(() => parse('id\n' + '1\n'.repeat(LIMITS.rows + 1)), /20,000/);
});
