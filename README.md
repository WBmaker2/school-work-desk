# 학교 업무 데스크

교사의 **문서실**, **규정 레이더**, **마감 레이더**를 한 화면에 모은 학교 내부 업무용 웹앱입니다.
설계는 [`docs/DESIGN.md`](docs/DESIGN.md), 구현 계획은 [`docs/IMPLEMENTATION_PLAN.md`](docs/IMPLEMENTATION_PLAN.md),
변경 기록은 [`docs/UPDATELOG.md`](docs/UPDATELOG.md)에 있습니다.

## 지금 바로 실행

```bash
npm install
npm run dev
```

- 앱: <http://localhost:5173>
- 로그인은 **Google 계정 로그인만** 사용합니다. 마스터 관리자가 등록한 Google 이메일로 로그인합니다.
- 데이터는 브라우저 `localStorage`에 저장됩니다. 로그인 계정의 이름·역할·소속은 Firestore에 저장됩니다. 설정의 **workspace 데이터 초기화**로 언제든 빈 상태로 돌릴 수 있습니다.
- HWPX 변환은 Vite 개발 서버가 함께 띄우는 로컬 kordoc API(`/api/hwpx`)가 처리합니다.
- **문서실 → 템플릿 → HWPX 양식 채우기**에서 예시 양식으로 라벨 탐지·값 채우기·구조 검증·미리보기·다운로드를 바로 확인할 수 있습니다.
- AI는 기본적으로 로컬 규칙 엔진으로 동작합니다. 서버에 OpenCode 키를 연결하면 문서 초안·규정 답변·공지 추출·브리핑이 원격 AI를 거치고, 실패하면 자동으로 로컬로 돌아옵니다.
- 문서 편집기의 **기록**에서 HWPX 내보내기 전·복원 전 본문을 자동 보관하고, 직접 저장·비교·복원할 수 있습니다.
- 공지 인박스의 **공지 추가 → 파일 선택**에서 PNG·JPG·WEBP 화면 캡처를 올리면 브라우저 OCR로 텍스트를 추출합니다. 이미지는 외부 AI로 보내지 않습니다. 팝업이 열려 있을 때 **Ctrl+V**로 캡처를 붙여넣어도 됩니다.
- 설정 → 학교·멤버 → **내 소속**에서 내 학교 이름과 교육지원청을 등록하면 사이드바·대시보드·문서 머리말에 그 값이 표시됩니다. 비워 두면 관리자가 정한 학교 기본 정보가 표시됩니다.

### 프로덕션 빌드·실행

```bash
npm run build
npm start
```

- <http://localhost:4173>
- 정적 파일과 HWPX API를 함께 제공하는 로컬 Node 서버입니다.

### Firebase Hosting·Functions 배포

GitHub Pages 정적 데모는 2026-12-06에 중지했습니다. 앞으로 배포는 **Firebase Hosting만** 사용합니다.

실제 OpenCode Go 키를 서버 환경에 연결하면 문서 초안·규정 답변·공지 추출·브리핑이
`deepseek-v4.1-flash`로 동작합니다. 키는 브라우저에 넣지 않습니다.

```bash
cp .env.example .env.local
# OPENCODE_API_KEY 설정 후
npm run dev
node scripts/eval-real-ai.mjs   # 실제 원격 AI 품질 점검
```

Firebase Functions·Hosting 배포 코드는 `functions/`, `firebase.json`에 있습니다.

```bash
npm run functions:emulator  # Functions 에뮬레이터
npm run deploy:firebase    # Hosting 사이트 + ai/hwpx Functions
```

- **전체 기능 배포**: <https://school-work-desk-app.web.app>
  - Firebase Hosting + Functions(us-central1)
  - Hosting 사이트만 분리해 기존 Blaze 프로젝트의 다른 앱과 충돌하지 않게 배포했습니다.
  - `/api/ai`: 실제 `deepseek-v4.1-flash` 원격 AI
  - `/api/hwpx`: kordoc HWPX 생성·검증·미리보기·다운로드
  - 두 API의 POST 요청은 등록된 사용 중 계정의 로그인 토큰이 필요합니다. 확인 코드는 `functions/src/access.mjs`에 있습니다.
  - 1인당 하루 한도는 AI 100회, HWPX 200회입니다. `functions/.env`의 `AI_DAILY_LIMIT`, `HWPX_DAILY_LIMIT`로 바꾼 뒤 다시 배포합니다.
  - 새 화면이 토큰을 보내야 하므로 **Hosting을 먼저, Functions를 나중에** 배포합니다.
    `npm run build && firebase deploy --only hosting:school-work-desk` 다음에 `firebase deploy --only functions:ai,functions:hwpx`를 실행합니다.
  - 배포된 앱을 `eval-real-ai.mjs`나 `verify:real`로 점검할 때는 `SCHOOL_DESK_ID_TOKEN`에 등록 계정의 Firebase ID 토큰을 넣습니다.
  - `npm run dev`와 `npm start`로 띄운 로컬 서버는 로그인 확인과 한도를 적용하지 않습니다.
- 실제 배포 환경에서 4개 AI 작업 품질 점검 4/4 통과, HWPX 미리보기·다운로드 확인.
- 상세 결과와 배포 구성은 `docs/PLAN_FIREBASE_FUNCTIONS.md`에 있습니다.

### 실제 문서 검증

```bash
npm run verify:real
# 다른 실제 HWPX를 쓸 때
REAL_HWPX="/path/to/form.hwpx" npm run verify:real
```

- 실제 2026학년도 겨울 현장체험학습 HWPX로 라벨 탐지·값 5개 채우기·구조 검증·SVG 미리보기·다운로드 재파싱을 확인합니다.
- **2026 서울 현장체험학습 운영 길라잡이**(서울교육 2026-48)의 실제 구간 18개를 규정 레이더에 추가했습니다.
- 실제 문서 기준 로컬 검색 7개·원격 AI 4개·HWPX 4개, 총 15개 검증을 실행합니다.
- 결과와 한계는 `docs/PLAN_REAL_DOC_QA.md`에 정리했습니다.

> 현재 확보한 HWPX는 빈 양식이 아니라 작성 완료된 계획서입니다. 빈 학교 양식 2~3종은 추가로 확보해야 합니다.

### 마스터 관리자·사용자 관리

- **관리자 페이지**: <https://school-work-desk-app.web.app/admin/users>
- 마스터 계정은 Firebase Functions 시크릿(`MASTER_ADMIN_EMAILS`)으로 관리하며, 공개 문서에는 이메일을 적지 않습니다.
- 로그인 화면에서 마스터 Google 계정으로 로그인하면 관리자 페이지로 이동합니다.
- 마스터는 선생님의 Google 로그인 이메일·이름·역할·부서·소속 학교·소속 교육지원청·사용 여부를 추가·수정·삭제할 수 있습니다. 사용자는 등록된 Google 계정으로만 로그인합니다.
- 로그인한 사용자는 설정 → 학교·멤버 → **내 소속**에서 자기 학교·교육지원청을 직접 등록할 수 있습니다. 내 소속이 없으면 관리자의 학교 기본 정보가 표시됩니다.
- 현재 문서·규정·공지 데이터는 하나의 workspace를 함께 사용합니다. 소속은 표시 이름을 바꾸는 단계이며, 학교별 데이터 분리는 다음 단계입니다.
- 등록되지 않았거나 사용 중지·삭제된 계정은 Google 로그인 후에도 접근할 수 없습니다.
- 이메일·비밀번호 로그인은 지원하지 않습니다. 기존 이메일·비밀번호 Firebase 계정이 남아 있으면 Google 로그인이 충돌할 수 있으므로, 관리자가 해당 계정을 삭제한 뒤 Google 이메일로 다시 등록해야 합니다.
- Google 로그인은 Firebase Authentication에서 활성화되어 있고, `school-work-desk-app.web.app` 도메인이 승인되어 있습니다. 상세 계획·검증은 `docs/PLAN_GOOGLE_LOGIN.md`와 `docs/PLAN_MASTER_ADMIN.md`에 있습니다.

### 테스트

```bash
npm test
```

민감도·마스킹, 규정 검색, 공지 날짜 추출, 예산 계산, ICS, 신구대조표, 서식 체크, 주간 브리핑, HWPX 양식 채우기, AI 인용 검증, 파일럿 품질 지표·회귀 fixture, 본문 기록·복원, 사용자별 소속 우선순위, AI·HWPX 로그인 확인과 하루 한도를 테스트합니다. 총 88개 테스트입니다.

## 세 개의 방

| 방 | 할 수 있는 일 |
|---|---|
| 문서실 | 템플릿 선택 → AI 초안 → 편집 → 누락·서식 체크 → HWPX 생성·검증·미리보기·다운로드, 신구대조표, 기존 HWPX 양식 라벨 탐지·빈칸 채우기, 본문 기록·비교·복원 |
| 규정 레이더 | 규정 문서함, 조항 단위 검색, 출처·시행일·적용 조건이 붙은 답변, “문서에 인용”, 자료 추가(txt/md/PDF) |
| 마감 레이더 | 공지 인박스(PDF·TXT·MD·화면 캡처 이미지 OCR), 업무·마감·서류 추출, 교사 확인 후 일정 추가, 주간 캘린더, ICS, 주간 브리핑 |
| 품질 콘솔 | AI 결과 피드백, 핵심 파일럿 지표, 문서·규정·공지 고정 fixture 회귀 점검, 품질 리포트 JSON (부장·행정·관리자) |
| 사용자 관리 | 등록된 로그인 사용자 추가·수정·삭제, 역할·부서·소속 학교·교육지원청·사용 여부 관리 (마스터 관리자) |

## 안전 원칙

- **AI는 초안까지**: 발송·결재·제출은 사람이 합니다.
- **출처 없는 규정 답변 없음**: 자료에서 찾지 못하면 “찾지 못했습니다”로 답합니다.
- **민감도 3단계**: 초록은 AI 허용, 노랑은 마스킹 확인 후 허용, 빨강은 AI 전송을 차단합니다.
- **금액 계산은 코드**: 예산 합계는 AI가 아니라 코드가 계산합니다.
- **HWPX는 코드가 생성**: AI는 Markdown을 만들고 kordoc이 서식·구조를 담당합니다.

## 현재 범위

배포 사이트와 로컬 개발 모드 모두 Firebase Google 로그인을 사용합니다. 체험 계정 로그인은 2026-12-06 제거했습니다.
문서·규정·공지 데이터는 아직 브라우저 `localStorage`에 저장되며, 계정·소속·사용자 관리 정보는 Firestore에 저장됩니다.
기존 HWPX 양식 채우기는 이제 `server/hwpx.mjs`의 `fill` 경로와 문서실 템플릿 화면에서 동작합니다.
실제 학교 양식 2~3종의 최종 서식 검증은 파일럿 학교 파일을 받은 뒤 진행합니다.
파일럿 품질 콘솔(`/quality`)은 교사 피드백과 로컬 회귀 점검을 모읍니다. 계획은 `docs/PLAN_PILOT_QUALITY.md`에 있습니다.
문서 본문 기록은 브라우저에만 저장되며 AI로 전송하지 않습니다. 계획은 `docs/PLAN_DOC_HISTORY.md`에 있습니다.

### 실제 AI 연결

키는 브라우저 번들에 넣지 않고 서버 프로세스에서만 읽습니다.

```bash
cp .env.example .env.local
# .env.local의 OPENCODE_API_KEY를 채운 뒤
npm run dev
```

- `OPENCODE_BASE_URL` 기본값: `https://opencode.ai/inference/go/v1`
- `OPENCODE_MODEL` 기본값: `deepseek-v4.1-flash`
- `AI_LOCAL_ONLY=1`이면 원격 호출을 끕니다.
- 설정 → AI 사용량에서 연결 상태를 확인하고 **자동(원격 우선)** 또는 **로컬만**을 고를 수 있습니다.
- 실제 키 없이 경로를 확인하려면:

```bash
npm run mock:ai
OPENCODE_API_KEY=mock OPENCODE_BASE_URL=http://127.0.0.1:9099/v1 npm run dev
```

모의 서버는 개발 검증용이며 실제 학교 데이터나 실제 AI 품질 평가에 사용하지 않습니다.

## 주요 명령

| 명령 | 설명 |
|---|---|
| `npm run dev` | 개발 서버 + HWPX API |
| `npm run build` | 타입 검사 + 프로덕션 빌드 |
| `npm start` | 빌드 결과 + HWPX API 서버 |
| `npm test` | 단위 테스트 |
| `npm run mock:ai` | OpenAI 호환 모의 AI 서버 (검증용) |
