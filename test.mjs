// index.html 안의 계산 규칙을 검사합니다. 사용법: node test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const part = name => page.split(`// ${name}-START`)[1].split('\n').slice(1).join('\n').split(`// ${name}-END`)[0];
const {V, build, notes} = new Function(`${part('DATA')}${part('LOGIC')}return {V,build,notes}`)();
const at = id => V.find(v => v.id === id);
const make = (kind, from, to) => { const {description, ...rest} = build(kind, at(from), at(to), 'x').pack; return rest; };

// 한 버전만
assert.deepEqual(make('data', '1.21', '1.21'), {pack_format: 48});
assert.deepEqual(make('data', '1.21.11', '1.21.11'), {min_format: [94, 1], max_format: 94});
// 옛 규칙 안의 범위, 새 규칙 안의 범위, 둘을 넘나드는 범위
assert.deepEqual(make('data', '1.21', '1.21.8'), {pack_format: 48, supported_formats: [48, 81]});
assert.deepEqual(make('resource', '1.21.9', '26.4'), {min_format: 69, max_format: 104});
assert.deepEqual(make('data', '1.21', '26.4.1'), {pack_format: 48, supported_formats: [48, 129], min_format: 48, max_format: 129});
// 최신 게임이 오류로 처리하지 않도록 최저 번호를 15로 올림
assert.deepEqual(make('data', '1.16', '26.4.1'), {pack_format: 15, supported_formats: [15, 129], min_format: 15, max_format: 129});
// 범위를 읽는 게임이 없으면 범위를 적지 않음
assert.deepEqual(make('data', '1.16', '1.19'), {pack_format: 5});
assert.deepEqual(notes('data', at('1.20.6'), at('1.21'), false), ['folders']);
assert.deepEqual(notes('data', at('1.16'), at('26.4.1'), true), ['floor', 'folders', 'latest']);
assert.deepEqual(notes('resource', at('1.19'), at('1.20.2'), false), ['oldRange']);
// 두 언어에 같은 문구가 모두 있는지 확인
const T = new Function(`${page.slice(page.indexOf('const T={'), page.indexOf('const $='))}return T`)();
assert.deepEqual(Object.keys(T.en), Object.keys(T.ko));
for (const [, key] of page.matchAll(/data-[ta]="(\w+)"/g)) assert.ok(T.en[key], key);
console.log('모두 통과');
if (process.argv[2] === '--dump') { // 다른 검사기에 넘길 모든 조합
  const rows = [];
  for (const kind of ['data', 'resource']) V.forEach((hi, i) => V.slice(i).forEach(lo =>
    rows.push([kind, lo.id, hi.id, JSON.stringify(build(kind, lo, hi, 'x').pack)].join('\t'))));
  const {writeFileSync} = await import('node:fs');
  writeFileSync(process.argv[3], rows.join('\n'));
  writeFileSync(process.argv[3] + '.versions', V.map(v => [v.id, ...v.data, ...v.resource].join('\t')).join('\n'));
}
