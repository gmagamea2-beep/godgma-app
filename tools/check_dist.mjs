// 배포 직전 검사: 빌드 결과물(dist)에 가려야 할 이름이 하나라도 남아 있으면 배포를 멈춘다.
//
// 사용: node tools/check_dist.mjs <godgma-data 폴더> [dist 폴더]
//
// 가릴 이름은 이 공개 저장소가 아니라 비공개 데이터 저장소의 share_rules.json 에만 있다.
// 이 파일(공개)에 이름이나 이름의 로마자 표기를 쓰지 않는다.
//   - check 목록의 말이 대소문자·한글 정규화(NFC/NFD)·글자 사이 공백과 상관없이 들어 있으면 실패
//   - regex 규칙(로마자 표기 등)에 맞는 말이 남아 있어도 실패
//   - 실명본(full.enc.json, 코드로 암호화)만 검사에서 뺀다
import { readFile, readdir } from 'node:fs/promises';
import { join, relative } from 'node:path';

const [dataDir, distDir = 'dist'] = process.argv.slice(2);
if (!dataDir) {
  console.error('사용: node tools/check_dist.mjs <godgma-data 폴더> [dist 폴더]');
  process.exit(2);
}

const rules = JSON.parse(await readFile(join(dataDir, 'share_rules.json'), 'utf8'));
const words = (Array.isArray(rules.check) ? rules.check : []).filter((w) => typeof w === 'string' && w.trim());
if (!words.length) {
  console.error('share_rules.json 의 check 목록이 비어 있어 검사할 수 없다.');
  process.exit(1);
}
const regexes = [];
for (const r of Array.isArray(rules.regex) ? rules.regex : []) {
  const flags = String(r.flags || '').replace(/[gy]/g, '');
  regexes.push(new RegExp(r.pattern, flags));
}

/** 비교용으로 고른다: 한글 NFC, 소문자, 공백·제로폭 문자 제거 */
const squash = (s) => s.normalize('NFC').toLowerCase().replace(/[\s​-‍⁠﻿]+/g, '');
const targets = words.map(squash);

// JS 번들 안의 \uXXXX 이스케이프로 숨은 한글도 잡는다
const unescape = (s) => s.replace(/\\u\{([0-9a-f]+)\}|\\u([0-9a-f]{4})/gi, (_, a, b) => String.fromCodePoint(parseInt(a || b, 16)));

async function* walk(dir) {
  for (const ent of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, ent.name);
    if (ent.isDirectory()) yield* walk(p);
    else yield p;
  }
}

const TEXT = /\.(html?|js|mjs|cjs|css|json|webmanifest|txt|md|svg|xml|map)$/i;
const problems = [];
let scanned = 0;
for await (const file of walk(distDir)) {
  const rel = relative(distDir, file).replace(/\\/g, '/');
  if (rel === 'full.enc.json') continue;
  if (!TEXT.test(rel)) continue;
  scanned++;
  const raw = await readFile(file, 'utf8');
  const forms = [raw, unescape(raw)];
  let hit = 0;
  for (const text of forms) {
    const flat = squash(text);
    hit += targets.filter((t) => flat.includes(t)).length;
    hit += regexes.filter((re) => re.test(text)).length;
  }
  if (rel.includes('__local-data') || forms.some((t) => t.includes('__local-data'))) hit++;
  // 이름은 로그에 찍지 않는다 (배포 로그도 공개될 수 있다). 파일 이름과 개수만.
  if (hit) problems.push(`${rel}: ${hit}건`);
}

if (problems.length) {
  console.error('배포 결과물에 가려야 할 말이 남아 있어 배포를 멈춘다:');
  for (const p of problems) console.error('  - ' + p);
  process.exit(1);
}
console.log(`검사 통과: 파일 ${scanned}개 (실명본 제외)`);
