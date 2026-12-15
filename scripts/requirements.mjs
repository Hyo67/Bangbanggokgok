import { appendFileSync, readFileSync, writeFileSync } from 'node:fs';

const read = path => JSON.parse(readFileSync(path, 'utf8'));
const tests = read('coverage/vitest.json').testResults.flatMap(file =>
  file.assertionResults.map(t => ({ title: t.title, passed: t.status === 'passed' })));
function collect(suite) {
  for (const spec of suite.specs ?? []) {
    tests.push({ title: spec.title, passed: spec.tests.length > 0 && spec.tests.every(t =>
      t.status === 'expected' && t.results.at(-1)?.status === 'passed') });
  }
  for (const child of suite.suites ?? []) collect(child);
}
collect(read('test-results/browser.json'));

// 과제 2, 6절의 SS-1부터 SS-5까지. 여러 테스트에 연결된 FR은 모두 통과해야 집계한다.
const ids = [7, 6, 6, 7, 10].flatMap((count, i) =>
  Array.from({ length: count }, (_, n) => 'FR-' + (i + 1) + '.' + (n + 1)));
const links = new Map(ids.map(id => [id, []]));
for (const test of tests) {
  for (const id of test.title.match(/FR-\d+\.\d+/g) ?? []) {
    if (!links.has(id)) throw Error('Unknown requirement ' + id);
    links.get(id).push(test);
  }
}
let passed = 0;
const rows = ids.map(id => {
  const linked = links.get(id);
  const ok = linked.length > 0 && linked.every(t => t.passed);
  if (ok) passed++;
  const names = linked.map(t => t.title.replace(/FR-\d+\.\d+ /g, '').replaceAll('|', '\\|'));
  return '| ' + [id, ok ? '통과' : '미충족', names.join('<br>') || '연결 없음'].join(' | ') + ' |';
});
const title = '## 요구사항별 테스트 통과 현황 ' + passed + '/' + ids.length;
const report = [title, '', '요구사항별로 연결된 테스트가 모두 통과했는지 집계한다. 모든 입력과 사용 환경의 검증을 보장하지 않는다.',
  '', '| 요구사항 | 결과 | 연결된 테스트 |', '|---|---|---|', ...rows, ''].join('\n');
console.log(title);
writeFileSync('coverage/requirements.md', report);
if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, report);
if (passed !== ids.length || tests.some(t => !t.passed)) process.exitCode = 1;
