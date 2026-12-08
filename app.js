'use strict';
const $ = id => document.getElementById(id);
const format = n => n.toLocaleString('ko-KR');
const sampleBefore = 'id,item,quantity,status\nA001,가상 노트,10,대기\nA002,가상 펜,20,진행\nA003,가상 파일,5,완료\nA004,가상 봉투,12,대기\n';
const sampleAfter = 'id,item,quantity,status\nA001,가상 노트,10,완료\nA002,가상 펜,25,진행\nA004,가상 봉투,12,대기\nA005,가상 카드,8,대기\n';
let tables = null, result = null, generation = 0, view = 'changed';
let names = {before: '', after: ''}, savedSelection = null, sampleMode = false;

let interactionRevision = 0;
function invalidate(message = '설정이 바뀌었습니다. 비교하기를 눌러 주세요.') {
  interactionRevision++;
  result = null; $('results').hidden = true; $('sample-guide').hidden = true;
  $('download-csv').disabled = $('download-json').disabled = true;
  $('status').textContent = message; $('error').textContent = '';
}
function selected(group) { return [...$(group).querySelectorAll('input:checked')].map(x => x.value); }
function syncKeys() {
  const keys = selected('keys');
  for (const box of $('columns').querySelectorAll('input')) {
    if (keys.includes(box.value)) { box.disabled = true; box.checked = false; }
    else if (box.disabled) { box.disabled = false; box.checked = true; }
  }
  $('compare').disabled = $('save-preset').disabled = !keys.length;
}
function populate(orderedSelection = null) {
  const previous = savedSelection;
  $('keys').replaceChildren(); $('columns').replaceChildren();
  const common = tables.before.headers.filter(h => tables.after.headers.includes(h));
  for (const group of ['keys', 'columns']) {
    const chosen = orderedSelection?.[group];
    const namesInOrder = chosen ? [...chosen, ...common.filter(name => !chosen.includes(name))] : common;
    for (const name of namesInOrder) {
      const label = document.createElement('label'); label.className = 'check';
      const input = document.createElement('input'); input.type = 'checkbox'; input.value = name;
      input.checked = previous ? previous[group].includes(name) : group === 'columns';
      input.addEventListener('change', () => { if (group === 'keys') syncKeys(); savedSelection = {keys: selected('keys'), columns: selected('columns')}; invalidate(); });
      label.append(input, document.createTextNode(name)); $(group).append(label);
    }
  }
  for (const side of ['before', 'after']) $(side + '-meta').textContent = `${names[side]} · ${format(tables[side].rows.length)}행 · ${tables[side].headers.length}열`;
  $('settings').hidden = false;
  const missingKeys = previous?.keys.filter(name => !common.includes(name)) || [];
  if (missingKeys.length) for (const box of $('keys').querySelectorAll('input')) box.checked = false;
  syncKeys();
  $('status').textContent = !common.length ? '공통 열이 없습니다. 열 이름과 구분자를 확인해 주세요.'
    : missingKeys.length ? `기존 기준 열 ${missingKeys.join(', ')}이 두 파일에 모두 있지 않습니다. 기준 열을 다시 선택해 주세요.`
    : previous?.keys.length ? '선택한 기준 열과 비교 열을 유지했습니다. 확인 후 비교하기를 눌러 주세요.'
    : '같은 항목을 찾을 기준 열을 선택해 주세요.';
  if (previous && !missingKeys.length) {
    const missingColumns = previous.columns.filter(name => !common.includes(name));
    if (missingColumns.length) $('status').textContent += ` 빠진 비교 열: ${missingColumns.join(', ')}.`;
    const newColumns = common.filter(name => !previous.keys.includes(name) && !previous.columns.includes(name));
    if (newColumns.length) $('status').textContent += ' 선택하지 않은 열은 값 비교에 포함되지 않습니다.';
  }
}
function fileOptions(side) {
  return {encoding: $(side + '-encoding').value, delimiter: $(side + '-delimiter').value};
}
async function readFile(side, options = fileOptions(side), file = $(side + '-file').files[0]) {
  if (!file) return null;
  if (file.size > CSVReview.LIMITS.bytes) throw Error(`${side === 'before' ? '이전' : '이후'} 파일: 5 MB 이하로 나눠 주세요.`);
  let text;
  try { text = new TextDecoder(options.encoding, {fatal: true}).decode(await file.arrayBuffer()); }
  catch { throw Error(`${side === 'before' ? '이전' : '이후'} 파일의 문자를 읽지 못했습니다. 인코딩 선택을 확인해 주세요.`); }
  const value = options.delimiter;
  try { return {name: file.name, table: CSVReview.parseCSV(text, value === 'tab' ? '\t' : value)}; }
  catch (error) { throw Error(`${side === 'before' ? '이전' : '이후'} 파일: ${error.message}`); }
}
async function reload() {
  const token = ++generation; sampleMode = false;
  if (tables) savedSelection = {keys: selected('keys'), columns: selected('columns')};
  invalidate('파일을 읽고 있습니다.'); tables = null;
  $('settings').hidden = true; $('compare').disabled = $('save-preset').disabled = true;
  updatePresetButtons();
  for (const side of ['before', 'after']) $(side + '-meta').textContent = $(side + '-file').files[0]?.name || '선택한 파일 없음';
  try {
    const [before, after] = await Promise.all([readFile('before'), readFile('after')]);
    if (token !== generation) return;
    if (!before || !after) { $('status').textContent = '이전 파일과 이후 파일을 모두 선택해 주세요.'; return; }
    tables = {before: before.table, after: after.table}; names = {before: before.name, after: after.name}; populate();
  } catch (error) { if (token === generation) { $('error').textContent = error.message; $('status').textContent = '파일을 확인한 뒤 다시 선택해 주세요.'; } }
}
function addStat(label, value, className = '') {
  const div = document.createElement('div'); div.className = 'stat ' + className;
  const span = document.createElement('span'); span.textContent = label;
  const strong = document.createElement('strong'); strong.textContent = format(value);
  div.append(span, strong); $('stats').append(div);
}
function warning(text) { const p = document.createElement('p'); p.className = 'warning'; p.textContent = text; $('warnings').append(p); }
function showResult() {
  const s = result.summary;
  $('stats').replaceChildren();
  addStat('추가 항목', s.added, 'added'); addStat('삭제 항목', s.removed, 'removed');
  addStat('변경 항목', s.changed, 'changed'); addStat('동일 항목', s.unchanged); addStat('비교 제외 행', s.excludedBefore + s.excludedAfter);
  $('reconcile').textContent = `이전 ${format(s.beforeRows)}행 = 삭제 ${format(s.removed)} + 변경 ${format(s.changed)} + 동일 ${format(s.unchanged)} + 제외 ${format(s.excludedBefore)} · 이후 ${format(s.afterRows)}행 = 추가 ${format(s.added)} + 변경 ${format(s.changed)} + 동일 ${format(s.unchanged)} + 제외 ${format(s.excludedAfter)}`;
  $('warnings').replaceChildren();
  if (s.excludedBefore + s.excludedAfter) warning(`이전 ${s.excludedBefore}행, 이후 ${s.excludedAfter}행을 비교에서 제외했습니다. 한쪽에서 기준값이 중복되면 다른 쪽의 같은 기준값도 제외합니다. '비교 제외'에서 확인하세요.`);
  if (result.schema.added.length || result.schema.removed.length) warning(`열 구조가 다릅니다. 추가 열: ${result.schema.added.join(', ') || '없음'} / 삭제 열: ${result.schema.removed.join(', ') || '없음'}. 이 열들은 값 비교에 포함되지 않습니다.`);
  if (!result.settings.columns.length) warning('값을 비교할 열을 선택하지 않았습니다. 추가·삭제와 기준값 중복만 확인하며, 일치하는 항목은 동일로 표시합니다.');
  $('status').textContent = `비교 완료 · 기준 열 ${result.settings.keys.join(' + ')} · 비교 열 ${result.settings.columns.length}개`;
  $('sample-guide').hidden = !sampleMode;
  $('results').hidden = false; $('download-csv').disabled = $('download-json').disabled = false;
  view = 'changed'; renderTable();
}
function renderTable() {
  if (!result) return;
  document.querySelectorAll('[data-view]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.view === view)));
  const keyText = values => JSON.stringify(values);
  let headers, rows;
  if (view === 'changed') {
    headers = ['기준값', '이전 줄', '이후 줄', '바뀐 열', '이전 값', '이후 값'];
    rows = result.changed.flatMap(r => r.changes.map(c => [keyText(r.key), r.beforeLine, r.afterLine, c.column, c.before, c.after]));
  } else if (view === 'issues') {
    const reasons = {empty_key: '빈 기준값', duplicate_key: '중복 기준값', ambiguous_match: '반대쪽 기준값 중복'};
    headers = ['파일', '시작 줄', '기준값', '제외 이유', '행 내용'];
    rows = result.issues.map(r => [r.side === 'before' ? '이전' : '이후', r.line, keyText(r.key), reasons[r.reason], JSON.stringify(Object.fromEntries(result.schema[r.side].map((h, i) => [h, r.values[i]])))]);
  } else {
    const side = view === 'added' ? 'after' : 'before';
    headers = ['시작 줄', ...result.schema[side]];
    rows = result[view].map(r => [r.line, ...r.values]);
  }
  $('head').replaceChildren(); $('body').replaceChildren();
  const tr = document.createElement('tr');
  for (const text of headers) { const th = document.createElement('th'); th.scope = 'col'; th.textContent = text; tr.append(th); }
  $('head').append(tr);
  for (const row of rows.slice(0, 200)) {
    const tr = document.createElement('tr');
    row.forEach((value, index) => {
      const td = document.createElement('td'); td.textContent = String(value);
      if (view === 'changed' && index === 4) td.className = 'old';
      if (view === 'changed' && index === 5) td.className = 'new';
      tr.append(td);
    }); $('body').append(tr);
  }
  $('empty').hidden = rows.length !== 0;
  $('view-meta').textContent = `총 ${format(rows.length)}${view === 'changed' ? '개 변경 셀' : '행'} · 화면은 처음 200개까지 표시합니다. 저장 파일에는 전체 내역이 담깁니다.`;
}
function run() {
  if (!tables) return;
  invalidate();
  try { result = CSVReview.compare(tables.before, tables.after, {keys: selected('keys'), columns: selected('columns'), trim: $('trim').checked}); showResult(); }
  catch (error) { $('error').textContent = error.message; $('status').textContent = '비교 기준을 확인해 주세요.'; }
}
function download(name, content, type) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const a = document.createElement('a'); a.href = url; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
}
let pendingPreset = null;
let presetRequest = 0;
let applyingPreset = false;

function updatePresetButtons() {
  const hasPair = sampleMode || ($('before-file').files.length && $('after-file').files.length);
  $('apply-preset').disabled = !pendingPreset || !hasPair || applyingPreset;
}
function clearPreset(message = '') {
  presetRequest++;
  pendingPreset = null;
  applyingPreset = false;
  $('preset-file').value = '';
  $('preset-confirm').hidden = true;
  $('preset-preview').textContent = '';
  $('preset-status').textContent = message;
  updatePresetButtons();
}
function describeOptions(options) {
  const encoding = options.encoding === 'utf-8' ? 'UTF-8' : 'EUC-KR / CP949';
  return encoding + ' · ' + ({',': '쉼표', ';': '세미콜론', tab: '탭'})[options.delimiter];
}
$('save-preset').addEventListener('click', () => {
  try {
    const content = CSVPresets.serialize({keys: selected('keys'), columns: selected('columns'),
      trim: $('trim').checked, before: fileOptions('before'), after: fileOptions('after')});
    download('csv-comparison-settings.json', content, 'application/json');
    $('preset-status').textContent = '비교 설정을 저장합니다. 다음 비교에 쓸 JSON 파일을 보관하세요.';
  } catch (error) { $('preset-status').textContent = error.message; }
});
$('preset-file').addEventListener('change', async () => {
  const file = $('preset-file').files[0];
  clearPreset();
  if (!file) return;
  const request = presetRequest;
  try {
    if (file.size > CSVPresets.maxBytes) throw Error('64 KiB 이하의 설정 파일을 선택해 주세요.');
    const preset = CSVPresets.parse(new TextDecoder('utf-8', {fatal: true}).decode(await file.arrayBuffer()));
    if (request !== presetRequest) return;
    pendingPreset = preset;
    $('preset-preview').textContent = [
      '기준 열: ' + preset.keys.join(' + '), '비교 열: ' + (preset.columns.join(', ') || '없음 (추가·삭제만 비교)'),
      '앞뒤 공백: ' + (preset.trim ? '무시' : '구분'), '이전 파일: ' + describeOptions(preset.before),
      '이후 파일: ' + describeOptions(preset.after)
    ].join('\n');
    $('preset-confirm').hidden = false;
    $('preset-status').textContent = '두 CSV를 선택한 뒤 내용을 확인하고 설정 적용을 눌러 주세요.';
    updatePresetButtons();
  } catch (error) {
    if (request === presetRequest) $('preset-status').textContent = error instanceof TypeError ? 'UTF-8로 저장한 설정 JSON을 선택해 주세요.' : error.message;
  }
});
$('cancel-preset').addEventListener('click', () => clearPreset('설정 불러오기를 취소했습니다.'));
$('apply-preset').addEventListener('click', async () => {
  const preset = pendingPreset;
  if (!preset || $('apply-preset').disabled) return;
  const request = presetRequest;
  const revision = interactionRevision;
  applyingPreset = true;
  updatePresetButtons();
  try {
    // Stage both reads and check every column before changing the current comparison.
    const readSide = side => {
      if (!sampleMode) return readFile(side, preset[side]);
      const csv = side === 'before' ? sampleBefore : sampleAfter;
      return readFile(side, preset[side], new File([csv], names[side]));
    };
    const [before, after] = await Promise.all([readSide('before'), readSide('after')]);
    if (request !== presetRequest || revision !== interactionRevision) return;
    CSVPresets.checkHeaders(preset, before.table.headers, after.table.headers);
    generation++;
    for (const side of ['before', 'after']) {
      $(side + '-encoding').value = preset[side].encoding;
      $(side + '-delimiter').value = preset[side].delimiter;
    }
    tables = {before: before.table, after: after.table};
    names = {before: before.name, after: after.name};
    savedSelection = {keys: preset.keys, columns: preset.columns};
    $('trim').checked = preset.trim;
    invalidate();
    populate(savedSelection);
    clearPreset('설정을 적용했습니다. 비교하기를 눌러 새 결과를 확인하세요.');
    $('compare').focus();
  } catch (error) {
    if (request === presetRequest && revision === interactionRevision) $('preset-status').textContent = '설정을 적용하지 못했습니다. ' + error.message;
  } finally {
    if (request === presetRequest) {
      applyingPreset = false;
      if (revision !== interactionRevision) $('preset-status').textContent = '입력이 바뀌었습니다. 파일과 설정을 확인한 뒤 다시 적용해 주세요.';
      updatePresetButtons();
    }
  }
});

for (const side of ['before', 'after']) for (const suffix of ['file', 'encoding', 'delimiter']) $(side + '-' + suffix).addEventListener('change', reload);
$('trim').addEventListener('change', () => invalidate());
$('compare').addEventListener('click', run);
$('sample').addEventListener('click', () => {
  generation++; clearPreset(); sampleMode = true; savedSelection = null; invalidate(); $('trim').checked = false;
  for (const side of ['before', 'after']) { $(side + '-file').value = ''; $(side + '-encoding').value = 'utf-8'; $(side + '-delimiter').value = ','; }
  tables = {before: CSVReview.parseCSV(sampleBefore), after: CSVReview.parseCSV(sampleAfter)};
  names = {before: '가상_before.csv', after: '가상_after.csv'}; populate();
  $('keys').querySelector('input[value="id"]').checked = true; syncKeys(); run();
  $('results').focus({preventScroll: true}); $('results').scrollIntoView();
});
$('clear').addEventListener('click', () => {
  generation++; clearPreset(); sampleMode = false; tables = null; savedSelection = null; names = {before: '', after: ''}; invalidate('두 파일을 선택하거나 가상 예제로 시작하세요.');
  $('settings').hidden = true; $('compare').disabled = $('save-preset').disabled = true; $('trim').checked = false;
  for (const side of ['before', 'after']) { $(side + '-file').value = ''; $(side + '-encoding').value = 'utf-8'; $(side + '-delimiter').value = ','; $(side + '-meta').textContent = '파일당 5 MB 이하 · 첫 행은 열 이름'; }
});
document.querySelectorAll('[data-view]').forEach(b => b.addEventListener('click', () => { view = b.dataset.view; renderTable(); }));
$('download-csv').addEventListener('click', () => { if (result) download('csv-differences.csv', CSVReview.reportCSV(result), 'text/csv;charset=utf-8'); });
$('download-json').addEventListener('click', () => { if (result) download('csv-comparison.json', JSON.stringify({version: 1, ...result}, null, 2) + '\n', 'application/json'); });
