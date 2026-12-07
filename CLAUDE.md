# 설정집 뷰어 PWA (Claude Code용)

비공개 GitHub 저장소(`godgma-data`)의 Markdown 설정 데이터를 읽어 폰에서 보여 주는 PWA.
이 폴더는 **공개될 수 있는 앱 코드만** 담는다. 데이터·실명은 절대 넣지 않는다.

## 환경

| 항목 | 값 |
|---|---|
| 빌드 | Vite 8.3.5 + 바닐라 JS (ES 모듈) |
| PWA | vite-plugin-pwa 2.0.0 (generateSW, autoUpdate) |
| 의존성 | marked 18.1.1 (Markdown), dompurify 3.4.17 (HTML 정화) |
| Node | 24 (npm 11) |
| 명령 | `npm install` / `npm run dev` / `npm run build` → `dist/` / `npm run preview` |
| 아이콘 | `python tools/make_icons.py` → `public/icons/` (표준 라이브러리만 사용) |

## 구조

```
index.html
vite.config.js      개발 서버 전용 로컬 데이터 미들웨어(/__local-data) + PWA 설정
src/main.js         화면·라우팅·이벤트·동기화 흐름
src/sync.js         GitHub API(커밋 sha → 트리 → 바뀐 blob 만) / 개발용 로컬 폴더
src/db.js           IndexedDB 스냅샷 (오프라인 표시)
src/settings.js     기기별 설정(localStorage, 토큰 포함)
src/model.js        스냅샷 → 화면 모델, frontmatter, 공유 모드 적용
src/share.js        공유 모드 가리기 (규칙은 데이터 저장소의 share_rules.json)
src/markdown.js     marked + DOMPurify, 한국어 굵게/기울임 보정, 물결표 취소선 방지
src/search.js       전체 검색, "정할 것" 모으기
src/style.css       다크/라이트 테마, 인쇄용 CSS
tools/build_bundles.mjs  사이트 배포본(share.json / full.enc.json) 생성
tools/check_dist.mjs     배포 직전 검사: dist 에 share_rules.json 의 check 말(공백·대소문자·\uXXXX 숨김 포함)이나 regex 규칙에 맞는 말이 있으면 실패
src/account.js      계정(Firebase 구글 로그인, Firestore 역할: 독자·작가·주인, secrets/app)
src/ai.js           Gemini 호출(작가 이상). 설정집은 항상 이름을 가린 채 보낸다. 모드: 질문·집필·설정 추가(JSON 수정안)
src/ai-edit.js      설정 추가 수정안을 godgma-data 에 커밋(GitHub contents API, 쓰기 토큰은 기기 localStorage 에만)
firebase/firestore.rules  보안 규칙(콘솔에 붙여 넣음). 주인은 이메일 SHA-256 해시로만 적는다
```

## 지킬 것

- **실명을 코드에 쓰지 않는다.** 가릴 이름 목록은 비공개 데이터 저장소의 `share_rules.json` 에만 둔다.
  이름의 **로마자 표기·초성·성만 따로 쓴 것도 이름이다** (이 저장소는 공개라 워크플로·주석·시험 파일에도 쓰지 않는다).
  빌드 후 `node tools/check_dist.mjs <godgma-data 폴더> dist` 로 이름이 없는지 확인한다(배포 때도 자동으로 돈다).
- 토큰은 기기의 localStorage 에만 저장한다. 코드·저장소·URL 에 넣지 않는다.
- 해시 경로에는 탭 id 와 순번만 쓴다 (페이지 id·파일 이름에 실명이 들어 있을 수 있다).
- GitHub API 응답은 서비스 워커로 캐시하지 않는다 (데이터는 IndexedDB 에만).
- 데이터 형식(frontmatter, `- [ ]`, `☐`, `> ※`)은 `godgma-data/CLAUDE.md` 와 맞춘다.

## 개발 중 로컬 데이터로 보기

`npm run dev` 후 더보기 → 저장소 연결 → 데이터 출처를 "로컬 godgma-data 폴더"로 바꾼다.
기본 경로는 `../../godgma-data`, 다른 곳이면 환경 변수 `GODGMA_DATA_DIR`. 빌드 결과물에는 이 기능이 없다.

## 사이트 배포본 자동 갱신

- `public/share.json`(공개본, 이름 가림·파일 이름 f0.md…)과 `public/full.enc.json`(실명본, 실명 보기 코드로 AES-GCM 암호화)은
  `tools/build_bundles.mjs <godgma-data 폴더>` 로 만든다. 실명본은 환경 변수 `SHARE_CODE` 가 있을 때만 만든다.
- 배포 워크플로가 Secrets `DATA_TOKEN`(godgma-data 읽기 전용) · `SHARE_CODE` 로 매 배포마다 두 파일을 다시 만든다.
  둘 중 하나라도 없으면 배포가 멈춘다 (2026-12-07부터).
- **두 파일은 이 공개 저장소에 커밋하지 않는다** (`.gitignore`). 실명본은 옛 코드로 잠긴 것이 기록에 남으면
  옛 코드를 아는 사람이 열 수 있기 때문이다. 로컬에서 보려면 `node tools/build_bundles.mjs ../../godgma-data` 로 만든다.
- 실명 보기 코드는 12자 이상(숫자·글자 섞어서). 실명본은 누구나 내려받을 수 있어 짧은 코드는 하나씩 넣어 보는 방법에 약하다.
- godgma-data 에 커밋하면 그쪽 `notify-app.yml` 이 `repository_dispatch(data-updated)` 를 보내 이 저장소의 배포가 돈다.
  (godgma-data 쪽 Secret: `APP_DISPATCH_TOKEN`, godgma-app 에 Contents 읽기·쓰기)


## 계정 · AI

- Firebase 웹 설정은 `src/firebase.config.json`(비밀 아님, 프로젝트 gmaworld-7a1b9). 저장소 Variables `FIREBASE_CONFIG` 가 있으면 그것이 우선.
- 역할: 가입하면 독자(가림본), 주인이 작가로 지정(실명본 자동 열기 + AI), 주인은 한 사람(규칙의 이메일 해시).
- Gemini 키·모델·실명 보기 코드는 Firestore `secrets/app`(작가 이상 읽기, 주인만 쓰기). 코드·저장소에 넣지 않는다.
- AI 에 보내는 설정집은 share_rules.json 으로 가린 것만. 가릴 수 없으면 보내지 않는다.
- 주인 이메일을 코드·규칙에 평문으로 쓰지 않는다.
- AI 창은 대화형(기록은 기기 localStorage). 설정 추가 수정안에 ███ 가 남아 있으면 커밋하지 않는다(작가가 실제 이름으로 고친 뒤 반영).

## 함정 (가림)

- 2026-12-07 사고: AI 설정 추가가 실명과 한 글자만 다른 이름을 만들었고, 변경 기록·명단 메모에 "가린 인물 문서에 잘못 붙은
  ○○○ 내용" 이라고 남아 공개본에서 성(첫 글자)이 드러났다. **가린 인물과 연결되는 다른 이름·설명도 가려야 한다.**
  비슷한 이름이 새로 생기면 데이터 저장소 `share_rules.json` 의 replace 와 check 에 같이 넣는다.
- 가림 표시는 원래 이름 길이와 상관없이 늘 `███`(share.js `MASK`). 칸 수로 글자 수(성 포함/이름만)가 드러나지 않게 (2026-12-07).
  █ 만 맞춘다 — 원본에 ■ □ 등은 본문으로 쓰인다.
- 남은 약한 단서: 가림 뒤 조사(는/가/를/야)는 마지막 글자에 받침이 없다는 것만 알려 준다. 문장을 어색하게 만들지 않으려고 그대로 둔다.
- 실명본 `id` 는 코드를 열쇠로 한 HMAC (그냥 해시면 공개본에 이름 후보를 넣어 맞춰 볼 수 있다). 실명본은 64KB 단위로 빈칸을 채워 길이를 감춘다(`pad`, 앱은 `files` 만 읽음).
- `public/robots.txt` 로 검색엔진 수집을 막는다 (`index.html` 의 noindex 와 함께).
- 공개 저장소 Actions 로그(2026-11-11~11-26 실행분)에 옛 검사 명령의 로마자 이름이 찍혀 있다. 지우려면 실행 기록 로그 삭제가 필요하다(사용자 결정).
  git 기록의 옛 deploy.yml·옛 실명본(옛 코드로 잠김)도 기록 다시 쓰기(force push) 전에는 남는다.
