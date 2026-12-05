'use strict';
(() => {
  const find = id => document.getElementById(id);
  const fields = ['feedback-task', 'feedback-result', 'feedback-reuse', 'feedback-detail', 'feedback-request'];
  let revision = 0;
  function invalidateFeedback() {
    revision++;
    find('feedback-output').hidden = true;
    find('feedback-preview').value = '';
    find('feedback-status').textContent = '의견을 수정했습니다. 의견 정리하기를 다시 눌러 주세요.';
  }
  for (const id of fields) for (const event of ['input', 'change']) find(id).addEventListener(event, invalidateFeedback);
  find('clear').addEventListener('click', () => {
    for (const id of fields) find(id).value = '';
    invalidateFeedback();
    find('feedback-status').textContent = '입력한 의견은 자동 전송되지 않습니다.';
  });
  find('prepare-feedback').addEventListener('click', () => {
    const result = find('feedback-result').value;
    const detail = find('feedback-detail').value.trim();
    if (!result || !detail) {
      find('feedback-status').textContent = '사용 결과와 도움이 된 점 또는 막힌 부분을 적어 주세요.';
      find(!result ? 'feedback-result' : 'feedback-detail').focus();
      return;
    }
    // Only explicit feedback fields are included. Never inspect source files or comparison state here.
    const text = [
      'CSV Change Reviewer 사용 후기',
      `작업: ${find('feedback-task').value.trim() || '미입력'}`,
      `사용 결과: ${result}`,
      `다시 쓸 의향: ${find('feedback-reuse').value || '미입력'}`,
      `도움이 된 점 또는 막힌 부분: ${detail}`,
      `바뀌면 좋을 점: ${find('feedback-request').value.trim() || '미입력'}`
    ].join('\n') + '\n';
    find('feedback-preview').value = text;
    find('feedback-output').hidden = false;
    find('feedback-status').textContent = '전달할 내용을 확인한 뒤 복사하거나 저장해 주세요. 아직 전송되지 않았습니다.';
  });
  find('copy-feedback').addEventListener('click', async () => {
    const text = find('feedback-preview').value;
    const token = revision;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      if (token !== revision) return;
      find('feedback-status').textContent = '의견을 복사했습니다. GitHub 사용 후기 칸이나 대화창에 붙여 넣어 주세요.';
    } catch {
      if (token !== revision) return;
      find('feedback-preview').focus(); find('feedback-preview').select();
      find('feedback-status').textContent = '자동 복사를 사용할 수 없어 내용을 선택했습니다. 직접 복사하거나 TXT로 저장해 주세요.';
    }
  });
  find('save-feedback').addEventListener('click', () => {
    const text = find('feedback-preview').value;
    if (!text) return;
    const url = URL.createObjectURL(new Blob([text], {type: 'text/plain;charset=utf-8'}));
    const a = document.createElement('a'); a.href = url; a.download = 'csv-review-feedback.txt';
    document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 1000);
    find('feedback-status').textContent = '의견 TXT 다운로드를 요청했습니다. 저장한 파일을 확인해 주세요.';
  });
  if (new URLSearchParams(location.search).get('demo') === '1') find('sample').click();
})();
