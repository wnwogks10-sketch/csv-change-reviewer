'use strict';

const CSVPresets = (() => {
  const format = 'csv-change-reviewer-settings';
  const maxBytes = 64 * 1024;
  function hasFields(value, fields) {
    return value !== null && typeof value === 'object' && !Array.isArray(value) &&
      Object.keys(value).length === fields.length && fields.every(field => Object.hasOwn(value, field));
  }
  function validFileOptions(options) {
    return hasFields(options, ['encoding', 'delimiter']) &&
      ['utf-8', 'euc-kr'].includes(options.encoding) && [',', 'tab', ';'].includes(options.delimiter);
  }
  function validate(preset) {
    if (preset?.format !== format) throw Error('비교 설정 JSON을 선택해 주세요. 전체 결과 JSON은 불러올 수 없습니다.');
    if (preset.version !== 1) throw Error('지원하지 않는 설정 파일 버전입니다.');
    if (!hasFields(preset, ['format', 'version', 'keys', 'columns', 'trim', 'before', 'after']) ||
        !Array.isArray(preset.keys) || !preset.keys.length || !Array.isArray(preset.columns) ||
        typeof preset.trim !== 'boolean' || !validFileOptions(preset.before) || !validFileOptions(preset.after)) {
      throw Error('설정 파일의 열 선택이나 파일 읽기 옵션을 확인해 주세요.');
    }
    const names = [...preset.keys, ...preset.columns];
    if (names.some(name => typeof name !== 'string' || !name.trim()) || new Set(names).size !== names.length) {
      throw Error('기준 열과 비교 열에는 빈 이름이나 중복된 이름을 쓸 수 없습니다.');
    }
    return preset;
  }
  function serialize({keys, columns, trim, before, after}) {
    const pick = ({encoding, delimiter}) => ({encoding, delimiter});
    const preset = validate({format, version: 1, keys, columns, trim, before: pick(before), after: pick(after)});
    const text = JSON.stringify(preset, null, 2) + '\n';
    if (new TextEncoder().encode(text).length > maxBytes) throw Error('설정 파일은 64 KiB까지 저장할 수 있습니다.');
    return text;
  }
  function parse(text) {
    if (new TextEncoder().encode(text).length > maxBytes) throw Error('64 KiB 이하의 설정 파일을 선택해 주세요.');
    let value;
    try { value = JSON.parse(text); } catch { throw Error('설정 파일을 읽지 못했습니다. JSON 형식을 확인해 주세요.'); }
    return validate(value);
  }
  function checkHeaders(preset, beforeHeaders, afterHeaders) {
    const missing = [...preset.keys, ...preset.columns].filter(name => !beforeHeaders.includes(name) || !afterHeaders.includes(name));
    if (missing.length) throw Error('두 파일에 공통으로 있는 열인지 확인해 주세요. 찾을 수 없는 열: ' + missing.join(', '));
  }
  return {maxBytes, serialize, parse, checkHeaders};
})();

if (typeof module !== 'undefined' && module.exports) module.exports = CSVPresets;
