# 실제 원격 AI 품질 평가·Firebase Functions 이전 계획

| 항목 | 내용 |
|---|---|
| 문서 버전 | 1.0 |
| 작성일 | 2026-12-06 |
| 기준 문서 | `docs/PLAN_AI_BRIDGE.md`, `docs/IMPLEMENTATION_PLAN.md` |
| 이번 단계 | 실제 OpenCode 키 품질 평가 + AI·HWPX Functions 이전 |
| 상태 | 품질 평가·Functions 코드·에뮬레이터 완료, Firebase Blaze 연결 대기 |

## 1. 실제 OpenCode 연결

기존 서버 브리지는 OpenAI 호환 `chat/completions`를 호출했지만, OpenCode Go는 다음 두 가지를 추가로 요구했다.

- 일반 HTTP 라이브러리 User-Agent가 아닌 클라이언트 User-Agent
- 대화별 `x-opencode-session` 헤더

`server/ai.mjs`에 다음을 추가했다.

- `User-Agent: school-work-desk/0.1 (+GitHub 저장소)`
- 요청 메시지 해시 기반의 안정적인 `x-opencode-session`
- 세션 헤더를 1차 호출과 `response_format` 제거 재시도 모두에 적용

키는 `.env.local` 또는 Functions 환경에서만 읽고, 브라우저 번들·로그·문서에 넣지 않는다.

## 2. 품질 평가

`scripts/eval-real-ai.mjs`는 실제 `/api/ai`를 호출해 4개 작업을 결정 가능한 기준으로 검사한다.

| 작업 | 검사 |
|---|---|
| `docGenerate` | 제목 후보 3개, 필수 항목 7개, 예산 합계 1,106,000원, 유효 인용, 동의서·안전 요원 |
| `policyAsk` | 7일 기한, 출처 1개 이상, 제5조 2항, 신뢰도 high/medium |
| `noticeExtract` | 마감일·시간, 필요 서류, 원문 근거 |
| `briefingGenerate` | 이번 주·지연·다음 주·문서 필요 언급 |

평가 중 발견하고 수정한 문제:

1. 문서 초안 JSON이 중간에 끊기거나 스키마를 통과하지 못함
   - 문서 작업 출력 한도를 6,000 → 16,000 토큰으로 늘림
   - `finish_reason=length`를 감지해 명확한 오류로 처리
   - 스키마 실패 시 경로·코드만 로그에 남기고 원문은 남기지 않음
2. 주간 브리핑이 “다음 주 준비”를 빠뜨림
   - 브리핑 프롬프트에 이번 주·지연·다음 주·문서 필요 4가지를 모두 언급하도록 명시
   - 출력 한도를 1,000 → 2,500 토큰으로 늘림
3. 규정 질문 직접 링크가 원격 AI가 아닌 로컬로 답함
   - 자동 질문 시점에 AI 상태가 아직 로드되지 않은 경쟁 조건
   - 질문 실행 시 `getAiStatus()`를 한 번 더 확인하도록 수정
   - 브리핑도 같은 방식으로 수정

실제 평가 결과:

- 1차 평가: 문서·브리핑 실패 → 수정
- 수정 후 4개 작업 전체 통과
- 전체 3회 연속 실행 12/12 통과
- 문서 초안 약 20~22초, 나머지 약 3~13초
- 실제 모델 `deepseek-v4.1-flash`, 문서 초안 6개 유효 인용
- 브라우저에서 원격 문서 초안·규정 답변의 `model=deepseek-v4.1-flash` 확인

## 3. Firebase Functions 구조

개발 서버와 Functions가 같은 구현을 사용하도록 서버 코드를 `functions/src/`로 옮기고,
기존 `server/ai.mjs`·`server/hwpx.mjs`는 re-export shim으로 남긴다.

```
functions/
  index.js            ai, hwpx HTTP Functions
  src/ai.mjs          기존 AI 브리지
  src/hwpx.mjs        기존 kordoc HWPX 브리지
firebase.json         Hosting rewrite + Functions 설정
.firebaserc           기본 프로젝트
server/ai.mjs         export * from ../functions/src/ai.mjs
server/hwpx.mjs       export * from ../functions/src/hwpx.mjs
```

Firebase Hosting rewrite:

- `/api/ai` → `ai`
- `/api/hwpx` → `hwpx`
- 그 외 → `/index.html` (일반 BrowserRouter 빌드)

Functions 실행 옵션:

- `us-central1`, Node.js 22
- AI: 1GiB, 300초
- HWPX: 2GiB, 300초
- `kordoc`를 Functions 의존성으로 설치하고 `require.resolve`로 CLI 경로를 찾음
- Functions 요청 본문은 `req.body`/`req.rawBody`가 이미 파싱된 경우를 처리

## 4. 에뮬레이터 검증

`firebase emulators:start --only functions`로 확인했다.

- `ai` 상태: `configured:true`, `mode:remote`
- `policyAsk`: `deepseek-v4.1-flash`, `opencode`, 실제 인용 포함
- `hwpx` preview: SVG 조판 미리보기 반환
- Functions 환경의 `.env.<project>` 로드 확인

## 5. 실배포 차단 사항

새 Firebase 프로젝트 `school-work-desk-wbmaker2`는 생성했지만 Spark(무료) 플랜이다.
Cloud Functions 2세대는 Blaze(종량제) 플랜과 결제 계정 연결이 필요하다.

현재 로그인한 Firebase 계정으로는 새 프로젝트의 Secret Manager/Artifact Registry API를
활성화할 권한이 없어 결제 연결을 진행하지 못했다. 결제 연결은 비용이 발생할 수 있는
작업이므로 임의로 진행하지 않는다.

배포 준비는 완료되어 있으며, 다음 중 하나가 준비되면 바로 배포할 수 있다.

1. `school-work-desk-wbmaker2`를 Blaze로 업그레이드하고 배포 권한 부여
2. Functions가 이미 활성화된 기존 Blaze 프로젝트 ID 지정
3. 새 전용 Firebase 프로젝트와 결제 계정을 콘솔에서 연결

## 6. 수용 기준

1. 실제 OpenCode 키로 4개 작업이 모두 통과한다. (완료)
2. 실제 모델명·토큰 사용량·인용이 감사 로그와 화면에 표시된다. (완료)
3. 개발 서버와 Functions가 같은 코드를 사용한다. (완료)
4. Functions 에뮬레이터에서 AI·HWPX가 동작한다. (완료)
5. `firebase deploy --only hosting,functions`로 Hosting과 Functions가 함께 배포된다. (Blaze 연결 후)
6. 배포 URL에서 HWPX 생성·미리보기와 원격 AI가 동작한다. (Blaze 연결 후)
7. `npm test`, `npm run typecheck`, `npm run build`가 통과한다. (완료)
