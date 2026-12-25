# 실제 AI 연결 계층 구현 계획

> 2026-12-20 전환 메모: 공용 OpenCode/DeepSeek 키 연결은 제거하고, 사용자별 Gemini API 키를 연결하는 BYOK 방식(`gemini-3.5-flash-lite`)으로 바꿨습니다. 최신 구조와 실행 방법은 `README.md`와 `docs/DESIGN.md`를 기준으로 합니다. 아래 내용은 전환 전 구현 기록입니다.

| 항목 | 내용 |
|---|---|
| 문서 버전 | 1.0 |
| 작성일 | 2026-12-06 |
| 기준 문서 | `docs/DESIGN.md` 7장 공유 AI 계층, 10장 JSON 스키마 |
| 이번 단계 | OpenCode/DeepSeek 호환 AI 서버 브리지 + 로컬 폴백 |
| 상태 | 구현·모의 서버 검증 완료 |

## 1. 왜 이 단계인가

Firebase Functions 실배포는 Firebase 프로젝트와 AI API 키가 필요하다. 현재 환경에는 둘 다 없다.
그래서 배포 전에 **AI 호출 계층 자체를 실제 제공자 계약으로 완성**한다.

- 브라우저는 AI API를 직접 호출하지 않는다.
- 로컬 Node 서버가 OpenCode OpenAI 호환 API를 호출한다.
- 키가 없거나 호출에 실패하면 기존 로컬 규칙 엔진으로 자동 폴백한다.
- 같은 handler를 이후 Firebase Functions로 옮길 수 있게 입출력 계약을 분리한다.
- 실제 키 없이도 OpenAI 호환 모의 서버로 전체 경로를 검증한다.

## 2. 아키텍처

```
[브라우저]
  │ POST /api/ai  { task, input }
  ▼
[Node 로컬 서버 server/ai.mjs]
  │ 1. task·입력 스키마 검증
  │ 2. 민감도 재확인 + 노랑 마스킹
  │ 3. 요청 제한·타임아웃
  │ 4. OpenCode API 호출
  │ 5. JSON 파싱·Zod 검증·1회 복구
  │ 6. 인용을 서버 보유 evidence와 대조
  ▼
[OpenCode API → DeepSeek V4.1 Flash]
  │ JSON 응답
  ▼
[브라우저] → UI에 표시, 사용량·감사 로그 기록
```

로컬 규칙 엔진은 그대로 유지한다.

```
원격 AI 시도
  ├─ 성공 → 원격 결과 사용
  └─ 키 없음/타임아웃/오류/JSON 실패 → 로컬 결과로 폴백 + 안내
```

## 3. 환경 설정

서버에서만 읽는다. 클라이언트 번들에 포함하지 않는다.

| 변수 | 기본값 | 설명 |
|---|---|---|
| `OPENCODE_API_KEY` | 없음 | OpenCode API 키 |
| `OPENCODE_BASE_URL` | `https://opencode.ai/inference/go/v1` | OpenAI 호환 base URL |
| `OPENCODE_MODEL` | `deepseek-v4.1-flash` | 모델명 |
| `AI_LOCAL_ONLY` | 없음 | `1`이면 원격 호출 비활성화 |

`.env.local` 또는 실행 환경 변수로 설정한다. `.env.example`에는 이름만 둔다.

## 4. API 계약

### GET `/api/ai`

```json
{
  "configured": true,
  "mode": "remote",
  "model": "deepseek-v4.1-flash"
}
```

키가 없으면 `configured:false`, `mode:"local"`.

### POST `/api/ai`

```json
{ "task": "docGenerate", "input": { "...": "..." } }
```

응답:

```json
{
  "data": { "...": "..." },
  "usage": { "tokensIn": 4200, "tokensOut": 1900 },
  "model": "deepseek-v4.1-flash",
  "provider": "opencode"
}
```

실패:

```json
{
  "error": {
    "code": "AI_UNAVAILABLE",
    "message": "AI 데스크가 잠깐 쉬고 있어요.",
    "retryable": true
  }
}
```

## 5. 지원 작업

| task | 입력 | 출력 |
|---|---|---|
| `docGenerate` | 문서 유형, 필수 항목, 메모, 민감도, 관련 조항 evidence | `GeneratedDraft` 호환 JSON |
| `policyAsk` | 질문, 관련 조항 evidence | `PolicyAnswer` 호환 JSON |
| `noticeExtract` | 공지 원문, 날짜 후보, 발신처 | `NoticeExtraction` 호환 JSON |
| `briefingGenerate` | 주간 업무 요약(원문 없음) | 브리핑 문장 |

`docCheck`·`docCompare`는 규칙 기반 코드 검사를 유지한다.

## 6. 안전장치

### 민감도

- `sensitivity === 'red'` → 서버에서 403 `AI_SENSITIVITY_BLOCKED`
- 노랑 문서는 서버에서도 전화번호·이메일·주민번호·학번을 한 번 더 마스킹
- 메모/질문/공지에서 빨강 신호를 발견하면 AI 호출 자체를 차단

### 규정 답변

- 서버가 받은 evidence의 `sourceId`·`clause`·원문에 존재하는 인용만 통과
- 모델이 만든 가짜 출처는 제거
- 유효한 인용이 0개면 `confidence:"none"`과 “자료에서 찾지 못함”으로 덮어쓴다
- 법률 해석·인사·징계 질문은 호출 전에 거부

### 문서 초안

- 모델이 반환한 인용을 evidence와 대조해 가짜 인용 제거
- 필수 항목이 빠지면 notes에 남겨 서식 체크에서 확인
- 금액 합계는 브라우저 코드가 계산
- 날짜·금액은 교사 확인 문구를 notes에 포함

### 서버

- 요청 본문 512KB 제한
- IP 기준 분당 요청 제한
- 401·429·타임아웃·JSON 실패 처리
- 프롬프트·원문·키는 로그에 남기지 않음. task·상태·소요 시간·토큰만 기록
- JSON 검증 실패 시 “JSON만 다시” 1회 복구
- 429는 2초 후 1회 재시도

## 7. UI

- 상단 배지: `AI 초안 · 로컬 모드` / `AI 초안 · DeepSeek`
- 설정 > AI 사용량: 현재 연결 상태, 모델, “자동/로컬만” 선택
- 원격 호출 실패 시 빨간 오류로 막지 않고, 로컬 폴백 사실을 노란 토스트로 안내
- 원격 결과도 감사 로그에 모델명과 토큰 수를 남긴다

## 8. 모의 서버

`scripts/mock-ai-server.mjs`가 OpenAI 호환 응답을 만든다.

```bash
npm run mock:ai
OPENCODE_API_KEY=mock OPENCODE_BASE_URL=http://127.0.0.1:9099/v1 npm run dev
```

검증 포인트:
- 원격 모드 배지 표시
- 문서 초안 원격 응답 표시
- 규정 답변에서 가짜 인용 제거
- 원격 서버 중단 시 로컬 폴백

## 9. 수용 기준

1. 키가 없어도 앱이 기존과 동일하게 동작한다.
2. 키가 연결되면 문서 초안·규정 답변·공지 추출·브리핑이 서버 경유로 동작한다.
3. 가짜 규정 인용이 응답에 남지 않는다.
4. 원격 실패 시 로컬 폴백이 동작하고 사용자에게 안내한다.
5. 빨강 문서는 원격 서버에서도 차단된다.
6. 원격 사용량이 감사 로그와 AI 사용량에 남는다.
7. 모의 서버로 전체 경로를 검증한다.
8. `npm test`, `npm run build`가 통과한다.

## 10. 검증 결과 (2026-12-06)

- 단위 테스트 46개 통과
- 모의 OpenAI 서버로 `docGenerate`·`policyAsk`·`noticeExtract`·`briefingGenerate` 4개 경로 확인
- 모의 규정 답변의 가짜 출처가 서버에서 제거되고 실제 evidence 인용만 남는 것 확인
- 모의 문서 초안의 가짜 인용도 제거되는 것 확인
- 원격 모드 배지(`AI 초안 · DeepSeek`)와 답변 모델 표시 확인
- 모의 서버 중단 후 로컬 폴백과 안내 토스트 확인
- 키가 없는 기본 실행에서 `/api/ai`가 `configured:false`로 응답하고 로컬 모드로 동작하는 것 확인
- 개인정보가 포함된 규정 질문은 서버에서 차단되는 것 확인

## 11. 이번 단계에서 하지 않는 것

- 실제 OpenCode 키로 품질 평가 (키 준비 후)
- Firebase Functions 배포 (프로젝트 자격 증명 준비 후)
- 프롬프트의 학교별 세밀 튜닝 (파일럿 피드백 후)
- 원격 AI의 HWPX 직접 생성 (HWPX는 계속 kordoc이 담당)
