# 학교 업무 데스크 구현 계획

| 항목 | 내용 |
|---|---|
| 문서 버전 | 1.0 |
| 작성일 | 2026-12-06 |
| 기준 문서 | `docs/DESIGN.md` v0.1 |
| 구현 범위 | 파일럿 MVP (세 개의 방 전체) + 로컬 실행 모드 |
| 현재 단계 | Phase 0~16 구현 완료, 실제 문서·규정·이미지 OCR·사용자별 소속·Google 로그인·빈 workspace 검증 완료 |

## 1. 구현 전략

### 1.1 왜 로컬 파일럿 모드부터인가

이 저장소에는 Firebase 프로젝트, Google OAuth 클라이언트, AI API 키가 아직 연결되어 있지 않다.
설계의 화면과 업무 흐름을 먼저 검증할 수 있도록, **외부 자격 증명 없이도 끝까지 동작하는 로컬 파일럿 모드**를 먼저 구현한다.

- 데이터: 브라우저 `localStorage`에 학교·문서·규정·공지·업무 저장
- 로그인: Google 계정 로그인 (마스터 관리자가 등록한 이메일만 허용)
- AI: 규칙 기반 로컬 초안·검색·추출 엔진. 같은 입출력 계약을 사용해 이후 DeepSeek/OpenCode API로 교체
- HWPX: 로컬 Node 변환 서버가 kordoc으로 실제 `.hwpx` 생성·검증·미리보기
- Firebase: `lib/`의 저장소·AI 경계를 어댑터로 두고, Phase 4에서 Functions/Hosting으로 이전

설계의 제품 원칙(민감도 게이트, 출처 우선, AI는 초안만, 금액은 코드가 계산, HWPX는 kordoc)은
로컬 모드에서도 동일하게 지킨다.

### 1.2 아키텍처

```
[React 19 + Vite]
  ├─ app shell / router / 3 rooms
  ├─ stores (zustand + persist)  ── localStorage (파일럿)
  ├─ engines
  │   ├─ ai/localDraft.ts        ── 문서 초안 계약
  │   ├─ ai/localPolicy.ts       ── BM25식 규정 검색 + 인용 계약
  │   ├─ ai/localNotice.ts       ── 날짜·서류·형식 추출 계약
  │   └─ ai/localBriefing.ts     ── 주간 브리핑 계약
  ├─ lib/hwpx.ts / hwpxFill.ts ── POST /api/hwpx
  └─ lib/ai/remote.ts ── POST /api/ai
                        │
[Node local server / Vite middleware]
  ├─ kordoc generate → validate → render(SVG)
  ├─ kordoc fill --dry-run → fill → validate → render(SVG)
  └─ OpenCode OpenAI 호환 API (키 없으면 로컬 폴백)
```

### 1.3 이후 Firebase 이전 지점

| 로컬 구현 | Firebase 이전 |
|---|---|
| `store/session` | Firebase Auth + `joinSchool` callable |
| `store` persist | Firestore 컬렉션 + Storage |
| `ai/local*` | `docGenerate`, `policyAsk`, `noticeExtract`, `briefingGenerate` Functions |
| `server/index.mjs` HWPX | `docExportHwpx` Function (생성·서식 채우기·검증 포함) |
| 로컬 감사 로그 | `auditLogs` (클라이언트 쓰기 금지) |

## 2. Phase 계획

### Phase 0 — 기반 (완료)

- [x] React 19 + TypeScript + Vite 프로젝트
- [x] 디자인 토큰(종이·잉크·네이비·틸·앰버), 타이포그래피, 접근성 기준
- [x] 앱 셸, 3개 방 라우터, 반응형 레일
- [x] 학교·멤버·역할, 세션 유지 (체험 로그인은 2026-12-06 제거)
- [x] 시드 데이터(학교, 교사 5명, 템플릿, 규정, 공지, 업무)
- [x] 감사 로그, AI 사용량 저장 구조
- [x] 업데이트 내역 모달(`docs/UPDATELOG.md` 연동)

### Phase 1 — 문서실 (완료)

- [x] 문서 목록·검색·상태 필터
- [x] 새 문서 마법사(유형 → 템플릿 → 메모 → 초안 확인)
- [x] AI 초안 계약: 제목 후보 3, 목차/본문, 일정, 예산(코드 합산), 붙임, 체크리스트, 인용
- [x] 가정통신문 3가지 어조
- [x] 편집기(마크다운/미리보기, 자동 저장, 민감도 배지, 인용 패널)
- [x] 누락·서식 체크(항목부호·날짜·붙임·필수 항목)
- [x] HWPX 생성·구조 검증·SVG 조판 미리보기·다운로드
- [x] 인쇄(PDF 저장) 스타일
- [x] 신구대조표(문단 diff → 표, HWPX 내보내기)
- [x] 민감도 3단계 게이트 + 마스킹 미리보기
- [x] 내보내기 버전·감사 로그

### Phase 2 — 규정 레이더 (완료)

- [x] 규정 문서함(시드 규정 5종, 조항별 chunk)
- [x] BM25식 한국어 검색(조항 제목 가중치 + 바이그램)
- [x] 답변 + 출처 인용 + 신뢰도 + 적용 조건/예외
- [x] 자료에 없으면 “찾지 못함”, 민감/법률 해석 질문 차단
- [x] “문서에 인용” → 초안 인용 패널로 전달
- [x] 도움됨/아님 피드백
- [x] 관리자 자료 추가(txt/md/PDF 텍스트 추출)

### Phase 3 — 마감 레이더 (완료)

- [x] 공지 인박스(텍스트·PDF·txt/md 입력)
- [x] 업무·마감·제출처·형식·필요 서류 추출
- [x] 날짜 후보를 모두 보여주고 교사가 확정
- [x] 주간 캘린더, 업무 상세, 수동 업무 추가
- [x] ICS 내보내기
- [x] 업무 → 문서실 연결
- [x] 주간 브리핑(이번 주·지연·다음 주·문서 없는 일)
- [x] 업무 완료 스탬프 모션

### Phase 4 — 파일럿 준비 (완료/일부)

- [x] 단위 테스트(민감도·마스킹·검색·추출·ICS·서식·diff)
- [x] 접근성 기준(키보드, 44px, reduced motion, 200% 확대)
- [x] 랜딩·업데이트 내역·설정·감사·AI 사용량
- [ ] 실제 학교 HWPX 템플릿 2~3종으로 서식 검증 (파일럿 과제)
- [x] 기존 HWPX 서식의 빈칸 채우기(`fill`) 모드 연결
- [ ] Firebase Auth/Firestore/Functions 배포 (자격 증명 준비 후)
- [ ] 교사 5~10명 4주 파일럿

> “새 HWPX 생성”과 “기존 HWPX 양식의 빈칸 채우기” 모두 실제 kordoc으로 동작하며,
> 생성·채운 파일을 구조 검증한 뒤 SVG 조판 미리보기와 다운로드까지 제공한다.
> 남은 실제 학교 양식 2~3종 최종 검증과 Firebase 실배포는 파일럿 학교 파일·프로젝트 자격 증명이 준비된 뒤 진행한다.

### Phase 4.5 — HWPX 양식 채우기 (완료)

- [x] HWPX 양식 업로드·ZIP 시그니처·8MB 제한
- [x] kordoc `fill --dry-run` 라벨 탐지와 중복 라벨 정리
- [x] 라벨별 값 입력 UI, 빈칸/기존 값 표시
- [x] 문서 초안에서 학교명·담당·일시·대상·장소·안전 요원·예산 자동 제안
- [x] kordoc `fill` 원본 서식 보존 채우기
- [x] 채운 HWPX 구조 검증·SVG 조판 미리보기·다운로드
- [x] 업로드 양식 브라우저 저장·재사용·감사 로그
- [x] 예시 현장체험학습 HWPX 양식 제공
- [x] 실제 채운 HWPX를 kordoc `validate`로 재검증
- [x] 단위 테스트·axe 접근성 확인

> 상세 계획과 API 계약은 `docs/PLAN_HWPX_FILL.md`에 있다.

### Phase 5 — 실제 AI 연결 (완료/키 준비 후 운영)

- [x] 서버 경유 OpenCode OpenAI 호환 API 브리지
- [x] `docGenerate`·`policyAsk`·`noticeExtract`·`briefingGenerate` 계약
- [x] Zod 검증과 1회 JSON 복구
- [x] 서버 evidence 인용 검증·가짜 인용 제거
- [x] 법률·인사·징계 질문 가드
- [x] 서버 측 민감도 차단·노랑 마스킹
- [x] 키 없음/타임아웃/429/JSON 실패 폴백
- [x] AI 연결 상태·모델·자동/로컬 선택 UI
- [x] OpenAI 호환 모의 서버와 브라우저 검증
- [ ] 실제 OpenCode 키로 품질 평가 (키 준비 후)
- [ ] Firebase Functions로 브리지 이전 (프로젝트 준비 후)

> 상세 계획과 계약은 `docs/PLAN_AI_BRIDGE.md`에 있다.

### Phase 6 — 파일럿 품질·피드백 콘솔 (완료)

- [x] 문서 초안·공지 추출 결과에 도움됨/아님·의견 피드백
- [x] 규정 답변 기존 피드백을 품질 지표에 포함
- [x] `/quality` 품질 콘솔(부장·행정·관리자 전용)
- [x] AI 초안·HWPX 검증·출처율·공지 반영·도움됨·비용·검토 필요 지표
- [x] 문서 4·규정 5·공지 2 고정 fixture 로컬 회귀 점검
- [x] 점검 pass/fail·소요 시간·카테고리 요약
- [x] 품질 리포트 JSON 내보내기
- [x] 피드백 upsert와 감사 로그(의견 원문 미기록)
- [x] 교사 계정 품질 콘솔 접근 제한
- [x] 단위 테스트·axe 접근성 확인

> 상세 계획은 `docs/PLAN_PILOT_QUALITY.md`에 있다. 실제 원격 AI 품질 점수화는
> OpenCode 키가 준비된 뒤 같은 콘솔에 비교 항목으로 추가한다.

### Phase 7 — 문서 본문 기록·복원 (완료)

- [x] `DraftSnapshot` 모델과 문서당 최대 15개 보관
- [x] HWPX 내보내기 전 자동 기록
- [x] 기록 복원 전 현재 본문 자동 백업
- [x] 교사가 이름을 붙여 현재 본문 직접 기록
- [x] 기록 목록·본문 미리보기·현재 본문 비교
- [x] 기록 시점으로 제목·본문 복원
- [x] 감사 로그(`draft.snapshot`, `draft.restore`)
- [x] 브라우저 저장 v2 마이그레이션
- [x] 단위 테스트·axe 접근성·모바일 확인

> 상세 계획과 검증 결과는 `docs/PLAN_DOC_HISTORY.md`에 있다.
> AI 초안 적용 저장소 경로도 같은 자동 기록 규칙을 사용한다.

### Phase 8 — 정적 배포·데모 모드 (완료, 2026-12-06 배포 중지)

- [x] GitHub Pages 하위 경로(`/school-work-desk/`) 빌드
- [x] 정적 데모 HashRouter와 새로고침 대응
- [x] 정적 데모 배너·landing 안내
- [x] 원격 AI 호출 없이 로컬 규칙 엔진 사용
- [x] HWPX 내보내기·양식 채우기 안내 및 비활성화
- [x] 예시 HWPX 양식 base path 수정
- [x] GitHub Actions `main` 푸시 자동 배포
- [x] README·업데이트 내역에 배포 URL 기록

> 2026-12-06: GitHub Pages 정적 데모 배포를 중지했다. 현재 배포는 Firebase Hosting만 사용한다.
> 상세 계획과 검증 결과는 `docs/PLAN_STATIC_DEPLOY.md`에 있다.

### Phase 9 — 실제 원격 AI 품질·Firebase Functions 이전 (완료/배포 대기)

- [x] 실제 OpenCode Go 키로 원격 AI 연결
- [x] `User-Agent`·`x-opencode-session` 헤더 추가
- [x] 문서 출력 한도·브리핑 프롬프트 개선
- [x] 규정 자동 질문의 AI 상태 경쟁 조건 수정
- [x] `scripts/eval-real-ai.mjs` 실제 품질 점검 4개 작업
- [x] 실제 모델 3회 연속 12/12 통과
- [x] `functions/src` 공유 구현 + `server/*` re-export
- [x] `ai`·`hwpx` Functions와 Hosting rewrite 구성
- [x] Functions 에뮬레이터에서 원격 AI·HWPX 미리보기 확인
- [x] 기존 Blaze 프로젝트에 새 Hosting 사이트·`ai`·`hwpx` Functions 배포
- [x] 배포 URL에서 원격 AI 4/4 품질 점검·HWPX 미리보기·다운로드 확인

> 전체 배포: <https://school-work-desk-app.web.app>
> 상세 계획·품질 결과·배포 구성은 `docs/PLAN_FIREBASE_FUNCTIONS.md`에 있다.

### Phase 10 — 마스터 관리자·사용자 관리 (완료)

- [x] Firebase Auth 이메일·비밀번호 로그인
- [x] `ketarou85@gmail.com`·`ketarou85@dc.es.kr` 마스터 지정
- [x] `/admin/users` 마스터 전용 사용자 관리
- [x] 사용자 추가·수정·삭제와 초기 비밀번호 설정
- [x] Firestore 사용자 목록·감사 기록
- [x] Firebase Auth 계정 생성·비활성화·삭제 연동
- [x] 등록되지 않은 계정·중지·삭제 계정 로그인 차단
- [x] 마스터 계정 수정·삭제 보호
- [x] 비밀번호 재설정 메일
- [x] 데스크톱·모바일·axe 접근성 확인
- [ ] Google OAuth 로그인 (OAuth 클라이언트 origin 콘솔 등록 후)

> 배포: <https://school-work-desk-app.web.app>
> 관리자: <https://school-work-desk-app.web.app/admin/users>
> 상세 계획·검증은 `docs/PLAN_MASTER_ADMIN.md`에 있다.

### Phase 11 — 실제 HWPX·규정 문서 최종 검증 (완료)

- [x] 실제 2026 겨울 현장체험학습 HWPX 라벨 17개 탐지
- [x] 실제 HWPX 값 5개 채우기·구조 검증·SVG 미리보기
- [x] 채운 HWPX 다운로드 후 kordoc 재파싱
- [x] 2026 서울 현장체험학습 운영 길라잡이 실제 구간 18개 추가
- [x] 실제 문서 기반 로컬 검색 7개 검증
- [x] 실제 evidence 기반 원격 AI 4개 검증
- [x] 검색 길이 패널티·heading 가산·2토큰 미만 “찾지 못함” 개선
- [x] `npm run verify:real` 15/15 통과
- [ ] 빈 학교 HWPX 양식 2~3종 확보 후 자동 제안 범위 확대
- [ ] 학교규정집 원본 확보 후 규정 검색 최종 비교

> 상세 계획·결과·한계는 `docs/PLAN_REAL_DOC_QA.md`에 있다.

### Phase 12 — 공지 화면 캡처 OCR (완료)

- [x] 공지 추가 파일 선택에 PNG·JPG·WEBP·BMP 지원
- [x] 브라우저 Tesseract.js `kor+eng` OCR
- [x] 이미지 크기 조정·회색조·대비·어두운 화면 자동 반전
- [x] OCR 진행률·상태·완료 토스트
- [x] 인식 실패·네트워크 실패 안내
- [x] 이미지를 외부 AI로 전송하지 않음
- [x] 기존 PDF·TXT·MD 추출 유지
- [x] 실제 한글 공지 캡처로 추출 확인
- [ ] 스캔 PDF OCR (다음 단계)
- [ ] 표 구조 보존·자동 교정 (다음 단계)

> 상세 계획·검증은 `docs/PLAN_IMAGE_OCR.md`에 있다.

### Phase 13 — 사용자별 소속·학교 기본 정보 (완료)

- [x] 설정 → 학교·멤버 → 내 소속에서 학교 이름·교육지원청 등록
- [x] 내 소속을 Firestore 사용자 문서에 저장
- [x] 내 소속이 있으면 사이드바·대시보드·문서 머리말에 우선 표시
- [x] 내 소속이 없으면 관리자의 학교 기본 정보 표시
- [x] 관리자 전용 학교 기본 정보 저장
- [x] 사용자 관리에서 다른 사용자의 소속 등록·수정
- [x] 마스터 관리자 이름·부서 수정
- [x] 체험 모드·정적 데모는 로컬 저장 유지 (체험 로그인은 2026-12-06 제거)
- [x] 임시 교사·관리자 계정으로 실제 배포 사이트 검증
- [x] `npm test` 68개, typecheck, build 통과
- [ ] 학교별 문서·규정·공지 데이터 분리 (다음 단계)

> 상세 계획·검증은 `docs/PLAN_WORKSPACE_SYNC.md`에 있다.

### Phase 14 — Google 로그인 전환 (완료)

- [x] Firebase Google 로그인 제공자 활성화 확인
- [x] `school-work-desk-app.web.app` 승인 도메인 확인
- [x] 로그인 화면을 Google 계정 로그인 중심으로 변경
- [x] Google 로그인 팝업 차단 시 리디렉션 폴백
- [x] 등록된 Google 계정만 접근하도록 서버 사용자 확인 유지
- [x] 새 사용자를 비밀번호 없이 등록
- [x] 기존 이메일·비밀번호 계정의 임시 로그인 경로 유지 (2026-12-06 제거)
- [x] 기존 계정을 Google 계정과 연결하는 1회 비밀번호 확인 (2026-12-06 제거)
- [x] 마스터 Google 로그인·관리자 페이지 접근 확인
- [x] 임시 Google 전용 사용자 생성·로그인·삭제 확인
- [x] `npm test` 68개, typecheck, build 통과
- [x] 기존 이메일 로그인 완전 제거 (2026-12-06)

> 상세 계획·검증은 `docs/PLAN_GOOGLE_LOGIN.md`에 있다.

### Phase 15 — 체험 계정 로그인 제거 (완료)

- [x] 로그인 화면의 체험 계정 선택 카드 제거
- [x] “다른 이름·역할로 시작하기” 제거
- [x] 체험 세션 생성 액션 제거
- [x] 기존 브라우저에 남은 체험 세션 무효화
- [x] 체험 계정 안내 문구 제거
- [x] 테스트는 Google 세션과 동일한 비체험 세션으로 전환
- [x] `npm test` 68개, typecheck, build 통과
- [x] 기존 이메일 로그인 완전 제거 (2026-12-06)

> 체험 계정 없이 Google 로그인만 사용한다. 상세 내용은 `docs/PLAN_GOOGLE_LOGIN.md`와 `docs/UPDATELOG.md`에 있다.

### Phase 16 — 이메일 로그인 제거·예시 데이터 정리 (완료)

- [x] 로그인 화면의 이메일·비밀번호 로그인 제거
- [x] 비밀번호 재설정·기존 계정 Google 연결 화면 제거
- [x] 관리자 사용자 추가·수정의 비밀번호 입력 제거
- [x] 서버의 비밀번호 기반 Auth 사용자 생성 제거
- [x] 샘플 멤버·문서·규정·공지·업무·감사·사용량·품질 피드백 제거
- [x] 기본 문서 템플릿 6종과 앱 설정 유지
- [x] 학교 기본값을 `우리 학교`·`교육지원청`으로 변경
- [x] 저장 형식 버전 3으로 기존 예시 데이터 초기화
- [x] 설정 초기화 버튼을 workspace 데이터 초기화로 변경
- [x] `npm test` 69개, typecheck, build 통과

> 상세 내용은 `docs/PLAN_GOOGLE_LOGIN.md`와 `docs/UPDATELOG.md`에 있다.

## 3. 화면 목록

| 경로 | 화면 | 상태 |
|---|---|---|
| `/` | 랜딩 | 완료 |
| `/login` | Google 로그인 | 완료 |
| `/desk` | 대시보드 | 완료 |
| `/doc` | 문서실 | 완료 |
| `/doc/new` | 새 문서 마법사 | 완료 |
| `/doc/:id` | 문서 편집기 | 완료 |
| `/doc/:id/check` | 누락·서식 체크 | 완료 |
| `/doc/:id/compare` | 신구대조표 | 완료 |
| `/doc/templates` | 템플릿 | 완료 |
| `/policy` | 규정 레이더 | 완료 |
| `/policy/ask` | 규정 질문 | 완료 |
| `/policy/sources` | 규정 문서함 | 완료 |
| `/policy/sources/:id` | 규정 상세 | 완료 |
| `/deadline` | 마감 레이더 | 완료 |
| `/deadline/inbox` | 공지 인박스 | 완료 |
| `/deadline/calendar` | 주간 캘린더 | 완료 |
| `/deadline/briefing` | 주간 브리핑 | 완료 |
| `/settings` | 설정·감사 | 완료 |
| `/quality` | 파일럿 품질·피드백 (부장·행정·관리자) | 완료 |
| `/admin/users` | 마스터 관리자 사용자 관리 | 완료 |

## 4. 데이터·계약

- `src/types.ts`: 설계 8.2, 10장 스키마를 로컬 저장에 맞게 ISO 문자열로 표현
- `src/lib/sensitivity.ts`: 민감도 추정·마스킹·AI 전송 게이트
- `src/lib/ai/localDraft.ts`: `DocumentDraft` 생성 계약
- `src/lib/ai/localPolicy.ts`: `PolicyAnswer` 계약
- `src/lib/ai/localNotice.ts`: `NoticeExtraction` 계약
- `src/lib/formatCheck.ts`: `FormatCheck` 계약
- `src/lib/ics.ts`, `src/lib/diff.ts`, `src/lib/dates.ts`, `src/lib/budget.ts`
- `src/lib/versionHistory.ts`: 본문 기록 source·제한·비교
- `src/lib/deployment.ts`: 정적 데모 감지·자산 경로·HWPX 안내
- `functions/src/ai.mjs`, `functions/src/hwpx.mjs`: 개발 서버와 Functions 공유 구현
- `scripts/eval-real-ai.mjs`: 실제 원격 AI 품질 점검
- `functions/src/admin.mjs`: 세션·사용자 관리 API
- `src/lib/adminApi.ts`, `src/pages/AdminUsers.tsx`: 관리자 사용자 관리 화면
- `src/data/realFieldTripGuide.ts`: 실제 2026 서울 현장체험학습 길라잡이 검색 구간
- `scripts/verify-real-docs.ts`: 실제 HWPX·규정 문서 검증
- `src/lib/ocr.ts`: 브라우저 이미지 OCR

## 5. 수용 기준

1. 로그인 → 대시보드 → 세 방 이동이 모두 동작한다.
2. 규정 질문에 출처·조항·인용문이 100% 붙고, 자료에 없으면 답하지 않는다.
3. 공지에서 날짜 후보를 모두 보여주고, 교사 확정 전에는 업무가 생성되지 않는다.
4. 빨강 문서는 AI 초안 생성이 차단되고, 노랑 문서는 마스킹 확인 후에만 진행된다.
5. 문서 초안에서 HWPX를 내려받아 kordoc 구조 검증을 통과한다.
6. 감사 로그에 AI 호출·내보내기가 남고 원문은 남지 않는다.
7. 키보드만으로 로그인 → 문서 생성 → 규정 인용 → 내보내기 흐름을 완료할 수 있다.
8. HWPX 내보내기 전·복원 전 본문이 자동 기록되고, 기록으로 복원할 수 있다.
9. `npm test`, `npm run build`가 통과한다.
10. (2026-12-06 중지) GitHub Pages 정적 데모에서 로컬 AI·세 방·품질 콘솔·본문 기록이 동작하고, HWPX는 로컬 실행 안내를 보여준다.
11. 실제 OpenCode 키로 4개 AI 작업이 통과하고, Functions 에뮬레이터에서 AI·HWPX가 동작한다.
12. Firebase Hosting + Functions 배포 URL에서 원격 AI와 HWPX 생성·미리보기·다운로드가 동작한다.
13. 마스터 관리자만 로그인 사용자를 추가·수정·삭제할 수 있고, 등록되지 않은 계정은 로그인할 수 없다.
14. 실제 HWPX 값 채우기·재파싱과 실제 2026 서울 길라잡이 검색·원격 AI 인용 검증이 통과한다.
15. 공지 추가에서 화면 캡처 이미지를 올리면 브라우저 OCR로 텍스트가 추출된다.
16. 사용자가 등록한 학교·교육지원청이 있으면 그 값이 우선 표시되고, 없으면 관리자의 학교 기본 정보가 표시된다.
17. 관리자는 사용자 관리에서 다른 사용자의 소속을 등록·수정할 수 있다.

## 6. 실행

```bash
npm install
npm run dev        # http://localhost:5173 (HWPX API 포함)
npm test           # 단위 테스트
npm run build      # 프로덕션 빌드
npm start          # 빌드 결과 + HWPX API 서버 (http://localhost:4173)
```
