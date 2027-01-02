// index.html 안의 계산 규칙을 검사합니다. 사용법: node test.mjs
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const page = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
const part = name => page.split(`// ${name}-START`)[1].split('\n').slice(1).join('\n').split(`// ${name}-END`)[0];
const {V, build, notes, check, covered, repair} = new Function(`${part('DATA')}${part('LOGIC')}return {V,build,notes,check,covered,repair}`)();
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
const T = new Function(`${page.slice(page.indexOf('const span=v'), page.indexOf('const $='))}return T`)();
assert.deepEqual(Object.keys(T.en), Object.keys(T.ko));
for (const [, key] of page.matchAll(/data-[ta]="(\w+)"/g)) assert.ok(T.en[key], key);
assert.deepEqual(Object.keys(T.en.err), Object.keys(T.ko.err));

// 파일 검사: 계산기가 만든 파일은 언제나 통과하고, 고른 버전을 모두 포함해야 함
for (const kind of ['data', 'resource']) V.forEach((hi, i) => V.slice(i).forEach((lo, j) => {
  const r = check(kind, JSON.stringify(build(kind, lo, hi, 'x')));
  assert.deepEqual(r.errors, [], `${kind} ${lo.id} ~ ${hi.id}`);
  // 범위를 읽지 못하는 옛 게임만 고른 경우와 최저 번호를 15로 올린 경우는 옛 버전이 빠짐
  if (lo[kind][0] >= 15) assert.ok(V.slice(i, i + j + 1).every(v => covered(kind, r.range).includes(v.id)));
}));
const errors = (kind, pack) => check(kind, typeof pack === 'string' ? pack : JSON.stringify({pack: {description: 'x', ...pack}})).errors;
assert.deepEqual(errors('data', '{"pack":{,}}'), [['json']]);
assert.deepEqual(errors('data', '[]'), [['noPack']]);
assert.deepEqual(errors('data', '{"pack":{"pack_format":48}}'), [['noDesc']]);
assert.deepEqual(errors('data', {}), [['noFormat']]);
assert.deepEqual(errors('data', {pack_format: '48'}), [['badNumber', 'pack_format']]);
assert.deepEqual(errors('data', {pack_format: 129}), [['needMinMax', 129, 129]]);
assert.deepEqual(errors('data', {pack_format: 48, min_format: 48, max_format: 129}), [['needSupported', 'supported_formats', 48, 129]]);
assert.deepEqual(errors('data', {min_format: 88}), [['half', 'max_format']]);
assert.deepEqual(errors('data', {pack_format: 5, supported_formats: [5, 129], min_format: 5, max_format: 129}), [['mainLow', 5]]);
for (const r of [errors('data', '{'), errors('data', {}), errors('data', {min_format: 1})].flat()) assert.ok(T.ko.err[r[0]](...r.slice(1)));

// overlays 검사
const overlay = (...entries) => check('data', JSON.stringify({pack: {description: 'x', pack_format: 48, supported_formats: [48, 129], min_format: 48, max_format: 129}, overlays: {entries}}));
const good = overlay({directory: 'old', formats: [48, 81], min_format: 48, max_format: 81}, {directory: 'new', formats: [88, 129], min_format: 88, max_format: 129});
assert.deepEqual([good.errors, good.overlayErrors, good.overlays.map(o => o.dir)], [[], [], ['old', 'new']]);
assert.equal(covered('data', good.overlays[0].range)[0], '1.21.8');
// 옛 버전용 overlay가 하나라도 있으면 나머지에도 formats가 필요함
assert.deepEqual(overlay({directory: 'old', formats: [48, 81]}, {directory: 'new', min_format: 88, max_format: 129}).overlayErrors, [['overlay', 'new', ['needSupported', 'formats', 88, 129]]]);
assert.deepEqual(overlay({directory: 'new', min_format: 88, max_format: 129}).overlayErrors, []);
assert.deepEqual(overlay({directory: '한글', formats: 48}).overlayErrors, [['overlay', '#1', ['overlayDir']]]);
assert.deepEqual(overlay({formats: 200}).overlayErrors.map(e => e[2][0]), ['overlayDir', 'needMinMax']);
assert.deepEqual(overlay({directory: 'a'}).overlayErrors, [['overlay', 'a', ['overlayEmpty']]]);
assert.deepEqual(overlay('a').overlayErrors, [['overlayList']]);
for (const lang of ['ko', 'en']) assert.match(T[lang].err.overlay('new', ['needSupported', 'formats', 88, 129]), /"new".*"formats": \[88, 129\]/);

// 고친 파일
const fix = (pack, more) => { const r = repair('data', JSON.stringify({pack, ...more}), '설명'); return r && JSON.parse(r); };
assert.deepEqual(fix({description: 'x', pack_format: 48, min_format: 48, max_format: 129}).pack, {description: 'x', pack_format: 48, supported_formats: [48, 129], min_format: 48, max_format: 129});
assert.deepEqual(fix({pack_format: '129'}).pack, {description: '설명', pack_format: 129, min_format: 129, max_format: 129});
assert.deepEqual(fix({description: 'x', pack_format: 12, supported_formats: [81, 48]}).pack, {description: 'x', pack_format: 48, supported_formats: [48, 81]});
// 적어 둔 범위와 다른 내용은 그대로 둠
assert.deepEqual(fix({description: 'x', pack_format: 5, supported_formats: [5, 129], min_format: 5, max_format: 129, id: 'keep'}, {filter: {block: []}}), {pack: {description: 'x', pack_format: 15, supported_formats: [5, 129], min_format: 5, max_format: 129, id: 'keep'}, filter: {block: []}});
// 짐작해야 하면 고치지 않음
assert.equal(fix({description: 'x', min_format: 88}), null);
assert.equal(fix({description: 'x'}), null);
assert.equal(repair('data', '{', ''), null);
assert.deepEqual(fix({description: 'x', pack_format: 48}, {overlays: {entries: [{directory: 'a', formats: [48, 81]}, {directory: 'b', min_format: 88, max_format: 129}]}}).overlays.entries[1], {directory: 'b', formats: [88, 129], min_format: 88, max_format: 129});
console.log('모두 통과');
if (process.argv[2] === '--dump') { // 다른 검사기에 넘길 모든 조합
  const rows = [];
  for (const kind of ['data', 'resource']) V.forEach((hi, i) => V.slice(i).forEach(lo =>
    rows.push([kind, lo.id, hi.id, JSON.stringify(build(kind, lo, hi, 'x').pack)].join('\t'))));
  const {writeFileSync} = await import('node:fs');
  writeFileSync(process.argv[3], rows.join('\n'));
  writeFileSync(process.argv[3] + '.versions', V.map(v => [v.id, ...v.data, ...v.resource].join('\t')).join('\n'));
}
