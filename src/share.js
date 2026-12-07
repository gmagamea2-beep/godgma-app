// 공유 모드: 실존 인물 이름을 가린다.
// 규칙(가릴 이름)은 앱 코드가 아니라 비공개 데이터 저장소의 share_rules.json 에 있다.
// 앱 코드는 공개될 수 있으므로 여기에 이름을 적지 않는다.
//
// share_rules.json 형식:
// {
//   "replace": [["찾을 문자열", "바꿀 문자열"], ...],              // 위에서부터 순서대로 적용
//   "regex":   [{"pattern": "...", "flags": "gi", "replace": "..."}],
//   "check":   ["가린 뒤 남아 있으면 안 되는 문자열", ...]
// }

/** 화면에 보이는 가림 표시. 원래 이름 길이와 상관없이 늘 이 모양이다. */
export const MASK = '███';
// █ 만 맞춘다. 원본에는 ■ □ 같은 다른 네모 문자가 본문(게이지 등)으로 쓰이므로 건드리지 않는다.
const MASK_RUN = /█{2,}/g;

/**
 * @returns {{ mask: (s: string) => string, leftovers: (s: string) => string[] } | null}
 */
export function createMasker(rulesText) {
  if (!rulesText) return null;
  let rules;
  try {
    rules = JSON.parse(rulesText);
  } catch (e) {
    console.warn('[share] share_rules.json 형식이 잘못되었다', e);
    return null;
  }
  const replace = (Array.isArray(rules.replace) ? rules.replace : []).filter(
    (r) => Array.isArray(r) && typeof r[0] === 'string' && r[0] && typeof r[1] === 'string',
  );
  const regex = [];
  for (const r of Array.isArray(rules.regex) ? rules.regex : []) {
    try {
      const flags = String(r.flags || 'g');
      regex.push([new RegExp(r.pattern, flags.includes('g') ? flags : flags + 'g'), String(r.replace ?? '')]);
    } catch (e) {
      console.warn('[share] 잘못된 정규식 규칙을 건너뛴다', r, e);
    }
  }
  const check = (Array.isArray(rules.check) ? rules.check : []).filter((c) => typeof c === 'string' && c);
  if (!replace.length && !regex.length) return null;

  const mask = (s) => {
    let t = s;
    for (const [from, to] of replace) t = t.split(from).join(to);
    for (const [re, to] of regex) t = t.replace(re, to);
    // 가림 표시 칸 수가 글자 수(성 포함 3글자 / 이름만 2글자)를 드러내지 않게 모두 같은 길이로 맞춘다.
    return t.replace(MASK_RUN, MASK);
  };
  // 남은 이름 검사: 한글 정규화(NFC)·대소문자·글자 사이 공백과 상관없이 찾는다.
  // regex 규칙(로마자 표기 등)에 맞는 말이 가린 뒤에도 남아 있으면 그 규칙의 바꿀 말을 대신 알린다(이름은 알리지 않음).
  const squash = (x) => x.normalize('NFC').toLowerCase().replace(/[\s​-‍⁠﻿]+/g, '');
  const leftovers = (s) => {
    const flat = squash(s);
    const left = check.filter((c) => flat.includes(squash(c)));
    for (const [re, to] of regex) {
      re.lastIndex = 0;
      if (re.test(s)) left.push(`(규칙 ${to || '빈칸'})`);
      re.lastIndex = 0;
    }
    return left;
  };
  return { mask, leftovers };
}
