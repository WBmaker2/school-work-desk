# 학교 업무 데스크 설계문서

> **한 줄 정의:** 교사의 공문서 작성, 규정 확인, 공지에서 마감 추출을 한 앱 안의 세 개의 방에서 처리하는 학교 내부 업무용 웹앱.

| 항목 | 내용 |
|---|---|
| 문서 버전 | 0.1 (초안) |
| 작성일 | 2026-12-06 |
| 대상 사용자 | 초·중·고 **교사와 학교 행정직** (파일럿은 초등학교 우선) |
| 플랫폼 | 웹 (PC 우선, 태블릿 대응), 학교 내부 배포 |
| 프론트엔드 | React 19 + TypeScript + Vite |
| 백엔드 | Firebase Functions v2 (Node 20, `asia-northeast3`) |
| 데이터 | Firebase Auth, Firestore, Storage, Hosting, App Check |
| AI | Gemini 3.5 Flash Lite (`gemini-3.5-flash-lite`), 사용자별 Gemini API 키(BYOK) |
| 앱 범위 | **학교 내부 업무용**. 학생·학부모 공개용 아님 |
| 프로젝트 경로 | `/Volumes/ External Drive 256G/Dev2/opencode/school-work-desk` |
| 상태 | 검토용. `17. 확정 사항과 남은 이슈`를 먼저 확인한다. |

> **가정:** 한 학교가 한 workspace를 가지고, 교사·행정직이 로그인해 사용한다. 파일럿은 초등학교 1곳, 교사 5~10명을 기준으로 한다.

---

## 1. 제품 개요

### 1.1 왜 이 앱인가

학교 업무는 세 가지 반복 작업으로 요약된다.

1. **문서를 쓴다.** 계획서, 보고서, 기안문, 가정통신문.
2. **규정을 확인한다.** 학교 규정, 교육청 지침, 안전 매뉴얼.
3. **마감을 챙긴다.** 공지, 제출일, 행사 준비.

지금은 이 세 가지가 각각 다른 폴더, 메신저, 개인 메모에 흩어져 있다. 학교 업무 데스크는 이 흐름을 한 앱 안의 **세 개의 방**으로 묶는다.

```
학교 업무 데스크
  ├─ 문서실      공문서 초안·서식·HWPX
  ├─ 규정 레이더  규정 Q&A·출처 인용
  └─ 마감 레이더  공지 → 일정·체크리스트
```

### 1.2 세 개의 방

| 방 | 해결하는 일 | 핵심 결과물 |
|---|---|---|
| 문서실 | 공문서·계획서·보고서 초안 작성 | HWPX/PDF 문서, 누락 체크리스트 |
| 규정 레이더 | 규정·지침을 찾고 근거 확인 | 출처가 붙은 답변, 인용문 |
| 마감 레이더 | 공지에서 할 일·마감 추출 | 일정, 체크리스트, 주간 브리핑 |

세 방은 따로 놀지 않는다.

- 규정 레이더의 인용을 문서실 초안에 바로 넣는다.
- 마감 레이더의 공지에서 “이 공문에 대한 계획서”를 만들면 문서실로 연결된다.
- 문서실에서 확인한 규정을 다시 규정 레이더에 질문할 수 있다.

### 1.3 핵심 원칙

1. **AI는 초안과 보조만 한다.** 최종 발송·결재·제출은 사람이 한다.
2. **모든 AI 결과에는 출처 또는 확인 표시를 붙인다.** 규정·날짜·금액은 특히.
3. **민감 정보는 AI에 보내지 않는다.** 학생·건강·상담·징계·인사 기록은 빨강 등급.
4. **HWPX는 코드가 만든다.** AI는 내용과 구조를 만들고, 서식은 검증된 변환기가 처리한다.
5. **학교마다 다른 문서함이 자산이다.** 템플릿·규정·공지가 쌓일수록 앱이 유용해진다.
6. **한 화면에서 끝낸다.** 문서를 쓰다가 규정을 찾고, 마감을 확인할 수 있어야 한다.

### 1.4 대상과 범위

| 구분 | 내용 |
|---|---|
| 1차 사용자 | 담임교사, 부장교사, 교무행정직 |
| 2차 사용자 | 교감·교장 (읽기·승인 검토) |
| 파일럿 | 초등학교 1곳, 교사 5~10명 |
| 문서 범위 | 계획서, 보고서, 기안문, 가정통신문, 통지문 |
| 규정 범위 | 학교 규정, 교육청 지침, 안전 매뉴얼, 교육과정 편성 자료 |
| 마감 범위 | 교육청 공지, 학교 학사일정, 행사 준비 |
| 제외 | 학생 성적·건강·상담·징계, 인사 기록, 자동 발송, 자동 결재 |

### 1.5 민감도 3단계

모든 문서·공지·첨부 파일에 민감도 배지를 붙인다.

| 등급 | 예 | AI 사용 | 화면 표시 |
|---|---|---|---|
| **초록** | 공개 공문, 빈 서식, 일반 규정, 학교 소개 | 전체 허용 | 초록 배지 |
| **노랑** | 내부 초안, 교직원 이름, 예산 초안, 행사 계획 | 이름·연락처 마스킹 후 허용 | 노랑 배지 + 마스킹 미리보기 |
| **빨강** | 학생 개인정보, 건강, 상담, 징계, 인사 기록 | **AI 전송 금지** | 빨강 배지 + 잠금 |

- 빨강 문서는 AI 입력창에 첨부할 수 없다.
- 노랑 문서는 전송 전에 이름·전화번호·이메일·학번을 자동 마스킹하고, 교사가 확인한다.
- 민감도는 문서를 만들 때 기본값을 자동 추정하되, 교사가 바꿀 수 있다.

---

## 2. 사용자와 업무 시나리오

### 2.1 교사

1. Google 계정으로 로그인한다.
2. 학교 workspace에 들어간다.
3. 대시보드에서 오늘의 문서·규정·마감을 본다.
4. 문서실에서 새 문서를 만들거나, 마감 레이더의 공지에서 문서를 연다.
5. 규정 레이더에서 근거를 찾아 인용한다.
6. HWPX로 내보내거나, 학교 문서함에 저장한다.

### 2.2 부장·행정직

1. 학교 문서함의 템플릿과 규정을 관리한다.
2. 교사가 만든 초안을 검토한다.
3. 마감 레이더에서 학교 전체 마감을 본다.
4. 감사 로그와 AI 사용량을 확인한다.

### 2.3 하루 흐름

| 시간 | 할 일 | 화면 |
|---|---|---|
| 아침 | 오늘 마감·새 공지 확인 | 대시보드 |
| 오전 | 공지에서 할 일 추출 | 마감 레이더 |
| 오후 | 계획서 초안 작성 + 규정 확인 | 문서실 + 규정 레이더 |
| 퇴근 전 | HWPX 내보내기, 주간 브리핑 확인 | 문서실 / 마감 레이더 |

### 2.4 대표 시나리오

**시나리오 A. 현장체험학습 계획서**

1. 마감 레이더에 교육청 공지가 들어온다.
2. “현장체험학습 계획서 제출” 업무가 추출된다.
3. `문서실에서 계획서 만들기`를 누른다.
4. 문서실이 작년 계획서와 관련 규정을 참고해 초안을 만든다.
5. 규정 레이더가 “학부모 동의서”, “안전 요원”, “보험 가입” 조항을 인용한다.
6. 교사가 수정하고 HWPX로 내보낸다.

**시나리오 B. 학부모 안내문**

1. 문서실에서 “가정통신문” 템플릿을 고른다.
2. 행사 정보와 유의 사항을 메모로 넣는다.
3. AI가 3가지 어조의 초안을 만든다.
4. 교사가 선택·수정하고 HWPX로 내보낸다.
5. 민감도 노랑이면 학생 이름을 마스킹한다.

**시나리오 C. 교육청 공지 정리**

1. 공지 PDF를 마감 레이더에 올린다.
2. AI가 제출일·담당·제출 서류·형식을 추출한다.
3. 교사가 날짜를 확인한다.
4. 주간 체크리스트와 캘린더에 추가한다.
5. 관련 문서가 있으면 문서실로 연결한다.

---

## 3. 제품 구조

### 3.1 하나의 앱, 세 개의 방

- 하나의 Vite 앱, 하나의 Firebase 프로젝트, 하나의 Functions 배포.
- 왼쪽 레일에서 세 방을 전환한다.
- 대시보드는 세 방의 요약을 한 화면에 보여준다.
- 문서·규정·마감은 같은 `schoolId` 아래에 저장된다.

### 3.2 정보 구조

```
/                       랜딩 (교사 우선)
/login                  Google 로그인
/desk                   대시보드 (세 방 요약)
/doc                    문서실
/doc/new                새 문서
/doc/:id                문서 편집기
/doc/:id/check          누락·서식 체크
/doc/:id/compare        신구대조표
/doc/templates          템플릿 라이브러리
/policy                 규정 레이더
/policy/ask             질문
/policy/sources         규정 문서함
/policy/sources/:id     규정 상세
/deadline               마감 레이더
/deadline/inbox         공지 인박스
/deadline/calendar      캘린더
/deadline/briefing      주간 브리핑
/settings               학교·멤버·감사·AI 사용량
```

### 3.3 공유 자산

| 자산 | 쓰는 곳 |
|---|---|
| 학교 문서함 | 문서실 템플릿, 규정 레이더 출처, 마감 레이더 공지 |
| 출처 인용 엔진 | 규정 답변, 문서 초안, 마감 메모 |
| HWPX 변환기 | 문서실 내보내기 |
| 민감도 게이트 | 모든 방의 입력·첨부 |
| 감사 로그 | 모든 AI 호출·내보내기 |
| 디자인 시스템 | 세 방 공통 |

---

## 4. 문서실

### 4.1 문제

- 문서 종류마다 서식이 다르다.
- 작년 문서를 찾아 고치는 데 시간이 걸린다.
- 규정에 맞는지 확인할 사람이 없다.
- HWPX 서식·항목부호·여백을 다시 맞춰야 한다.

### 4.2 흐름

```
문서 종류 선택
  → 템플릿 선택 (빈 문서 / 작년 문서 / 기존 HWPX)
  → 메모·참고 자료 입력
  → AI 초안 + 누락 체크 + 인용
  → 교사 수정
  → 서식 검증
  → HWPX/PDF 내보내기
```

### 4.3 문서 유형

| 유형 | 예 | 필수 항목 |
|---|---|---|
| 계획서 | 현장체험학습, 운동회, 축제 | 목적, 기간, 대상, 일정, 예산, 안전, 붙임 |
| 보고서 | 행사 결과, 점검 결과 | 개요, 추진 내용, 결과, 개선점, 붙임 |
| 기안문 | 시행, 협조, 보고 | 두문, 본문, 붙임, 시행일 |
| 가정통신문 | 안내, 동의서, 설문 | 제목, 대상, 일시, 유의, 문의 |
| 통지문 | 개별 통지 | 수신자, 내용, 기한, 문의 |

### 4.4 AI 초안

**입력**

- 문서 종류, 학교명, 부서, 담당자
- 간단한 메모 (누가, 언제, 무엇을, 왜)
- 참고 문서 (작년 계획서, 관련 규정, 예산표)
- 민감도 등급

**출력**

- 제목 후보 3개
- 목차/본문 초안
- 일정표
- 예산표 (숫자는 코드가 계산)
- 안전 계획
- 붙임 목록
- 누락 체크리스트
- 규정 인용

**AI가 하지 않는 일**

- 금액 합계 계산 (코드가 한다)
- 날짜 확정 (교사가 확인)
- 규정에 없는 내용 단정
- 최종 결재 문구 확정

### 4.5 HWPX 파이프라인

AI는 HWPX 바이너리를 직접 만들지 않는다.

```
AI → 구조화된 문서 JSON/Markdown
  → 템플릿 매핑
  → kordoc HWPX 생성/채우기
  → 서식 검증
  → 다운로드
```

**지원 모드**

| 모드 | 설명 |
|---|---|
| 새로 만들기 | Markdown/JSON → 공문서 HWPX |
| 서식 채우기 | 기존 HWPX 템플릿의 빈칸 채우기 |
| 견본 따라 쓰기 | 견본 HWPX를 읽고 내용만 새로 써서 patch |
| 신구대조표 | 두 문서를 비교해 표로 정리 |

**검증 항목**

- 항목부호 8단계: `1. → 가. → 1) → 가) → (1) → (가) → ① → ㉮`
- 둘째 줄 내어쓰기 정렬
- 여백: 위 20mm, 아래 10mm, 좌우 20mm
- 본문 명조 15pt, 줄간격
- 날짜 표기, 붙임 표기, 끝 표기
- 페이지 수, 표/이미지 깨짐
- 파일명 규칙

### 4.6 신구대조표

- 작년 문서와 올해 초안을 비교한다.
- 변경된 항목, 추가/삭제, 근거 규정을 표로 만든다.
- 교사가 “왜 바뀌었는지” 메모를 붙인다.
- HWPX 표로 내보낼 수 있다.

### 4.7 MVP

- 계획서·보고서·가정통신문 3종
- 텍스트 초안 + 누락 체크
- HWPX 새로 만들기 + 기존 서식 채우기 1종
- 신구대조표는 이후 확장

**주의:** HWPX 서식은 학교마다 다르다. 파일럿 학교의 실제 템플릿 2~3개로 먼저 검증한다.

---

## 5. 규정 레이더

### 5.1 문제

- 규정이 여러 문서에 흩어져 있다.
- 작년 지침과 올해 지침이 섞여 있다.
- 담당자에게 물어보는 시간이 걸린다.
- AI에게 물으면 그럴듯한 거짓 조항을 말할 수 있다.

### 5.2 문서 수집

| 출처 | 예 | 처리 |
|---|---|---|
| 학교 규정 | 학교운영위원회 규정, 학칙 | HWPX/PDF → 텍스트 |
| 교육청 지침 | 공문, 계획, 매뉴얼 | PDF → 텍스트 |
| 안전 매뉴얼 | 현장체험학습, 급식, 시설 | PDF → 텍스트 |
| 교육과정 | 2022 개정 교육과정 편성 | PDF → 텍스트 |
| 학교 문서 | 작년 계획서, 회의록 | HWPX → 텍스트 |

**메타데이터**

- 문서명, 발행처, 문서번호, 시행일, 폐기일, 담당 부서
- 버전, 페이지/조항, 민감도
- 원본 파일 링크
- 긴 원문은 Storage에, 조항별 검색 단위(chunk)는 Firestore에 저장

### 5.3 Q&A 흐름

```
질문 입력
  → 관련 문서 검색 (BM25 + 조항 제목)
  → 상위 조항 + 주변 문맥
  → AI 답변 + 출처 인용
  → 신뢰도·적용 조건·예외 표시
  → “문서에 인용” 버튼
```

**답변 형식**

```json
{
  "answer": "현장체험학습 신청은 체험일 7일 전까지 학부모 동의서를 받아야 합니다.",
  "citations": [
    {
      "sourceId": "reg-2026-003",
      "title": "현장체험학습 운영 지침",
      "clause": "제5조 2항",
      "page": 3,
      "quote": "체험일 7일 전까지 학부모 동의서를 제출받아야 한다."
    }
  ],
  "conditions": ["학교장 승인", "안전 요원 1명 이상"],
  "exceptions": ["긴급 재난 시 별도 지침"],
  "confidence": "high",
  "needsHumanCheck": false
}
```

### 5.4 출처와 신뢰도

| 신뢰도 | 조건 | 표시 |
|---|---|---|
| 높음 | 조항이 직접 일치, 최신 버전 | “근거를 찾았습니다” |
| 보통 | 관련 조항 2개 이상, 일부 해석 필요 | “담당자 확인 권장” |
| 낮음 | 간접 근거만 있음 | “확인 필요” |
| 없음 | 자료에서 찾지 못함 | “자료에서 찾지 못했습니다” |

- **자료에 없으면 답하지 않는다.** 일반 상식으로 답하지 않는다.
- 오래된 문서는 “시행일”과 “폐기일”을 표시한다.
- 답변에는 항상 원문 인용을 붙인다.

### 5.5 답하지 않아야 할 때

- 규정에 없는 내용
- 법률 해석이 필요한 내용
- 인사·징계·개인정보
- 학교 예산의 최종 집행 판단

이 경우 “담당 부서에 확인하세요”로 안내하고, 관련 문서 링크만 제공한다.

### 5.6 MVP

- 학교 규정집 1개, 교육청 지침 10개
- 질문 30개
- BM25 + 조항 제목 검색
- 출처 패널, 답변 복사, “문서에 인용”
- 피드백(도움됨/아님)

**Phase 2:** 임베딩 검색, 문서 버전 비교, 답변 히스토리.

---

## 6. 마감 레이더

### 6.1 문제

- 공지가 PDF·메일·메신저·게시판에 흩어져 있다.
- 마감일이 여러 번 바뀐다.
- “이번 주에 뭐가 있는지” 한눈에 안 보인다.
- 공지와 실제 문서 작성이 연결되지 않는다.

### 6.2 공지 수집

- 텍스트 붙여넣기
- PDF/이미지 업로드
- 교육청 공지 링크 (Phase 2)
- 학교 학사일정 (CSV/수동)

### 6.3 추출·확인·일정

```
공지 입력
  → AI가 업무·마감·담당·제출 형식 추출
  → 교사가 필드별 확인·수정
  → 캘린더·체크리스트에 추가
  → 관련 문서실 초안 연결
```

**추출 항목**

| 항목 | 예 |
|---|---|
| 업무명 | 현장체험학습 계획서 제출 |
| 마감일 | 2026-04-10 17:00 |
| 제출처 | 교육지원청 체험교육팀 |
| 제출 형식 | HWPX 1부, PDF 1부 |
| 필요 서류 | 계획서, 안전계획, 동의서 |
| 담당 | 3학년 부장 |
| 우선순위 | 높음 |
| 원문 근거 | “4월 10일까지 제출” |

**확인 원칙**

- 날짜는 AI가 확정하지 않는다. 교사가 확인해야 캘린더에 들어간다.
- 원문 인용을 함께 보여준다.
- 날짜가 여러 개면 후보를 모두 보여주고 교사가 고른다.

### 6.4 주간 브리핑

- 이번 주 마감
- 다음 주 준비
- 지연된 일
- 문서가 필요한 일
- 담당자별 요약

**예시**

> 이번 주 마감 3개. 현장체험학습 계획서(4/10), 급식 만족도 설문(4/12), 안전 점검표(4/13). 계획서는 아직 초안이 없어 문서실에서 시작하는 것을 권장합니다.

### 6.5 MVP

- 텍스트/PDF 공지 입력
- 업무·마감 추출
- 주간 보기
- ICS 내보내기
- 문서실 연결

**Phase 2:** 이미지 공지 판독, 반복 일정, 담당자 알림.

---

## 7. 공유 AI 계층

### 7.1 아키텍처

```
[브라우저]
  │ Firebase Auth ID token + App Check token
  ▼
[Firebase Hosting]
  │ /api/** → Functions (asia-northeast3)
  ▼
[Callable Functions]
  │ auth → school → role → sensitivity → quota → validation
  ▼
[Gemini API]
  │ https://generativelanguage.googleapis.com/v1beta/models/gemini-3.5-flash-lite:generateContent
  ▼
[Gemini 3.5 Flash Lite]
```

- 브라우저는 AI API를 직접 호출하지 않는다.
- 모든 AI 요청은 Functions를 통과한다.
- API 키는 사용자가 설정에서 연결한 자기 키(BYOK)를 요청 때만 전달받고 서버에 저장·로그하지 않는다.
- 민감도 게이트를 Functions에서 한 번 더 확인한다. 클라이언트가 보낸 민감도 값을 신뢰하지 않는다.

### 7.2 함수 목록

| 함수 | 호출자 | 역할 | 타임아웃 |
|---|---|---|---|
| `joinSchool` | 교사 | 학교 workspace 참여 | 15s |
| `docGenerate` | 교사 | 문서 초안 생성 | 120s |
| `docCheck` | 교사 | 누락·서식 체크 | 60s |
| `docCompare` | 교사 | 신구대조표 | 90s |
| `docExportHwpx` | 교사 | HWPX 생성·검증 | 90s |
| `policyAsk` | 교사 | 규정 Q&A + 인용 | 60s |
| `policyIngest` | 관리자 | 규정 문서 수집·색인 | 120s |
| `noticeExtract` | 교사 | 공지에서 업무·마감 추출 | 60s |
| `briefingGenerate` | 교사 | 주간 브리핑 | 30s |
| `taskUpdate` | 교사 | 일정·상태 변경 | 15s |
| `auditList` | 관리자 | 감사 로그 조회 | 15s |
| `usageSummary` | 관리자 | AI 사용량 | 15s |
| `adminHealth` | 관리자 | 키·모델·예산 상태 | 15s |

> 모든 함수는 `asia-northeast3`에 배포하고, 클라이언트에서 `getFunctions(app, 'asia-northeast3')`로 연결한다.

**권한**

- 교사: 학교 workspace 멤버, 자기 문서·질문·마감만.
- 부장·행정: 학교 전체 문서·규정·마감.
- 관리자: 멤버·규정 수집·감사 로그.
- 학생·학부모 계정은 없다.

### 7.3 모델 파라미터

| 작업 | effort | temperature | maxTokens |
|---|---|---|---|
| 문서 초안 | high | 0.4 | 6,000 |
| 누락·서식 체크 | high | 0.1 | 2,000 |
| 신구대조표 | high | 0.1 | 4,000 |
| 규정 Q&A | high | 0.1 | 1,500 |
| 공지 추출 | low | 0.1 | 1,500 |
| 주간 브리핑 | low | 0.3 | 1,000 |

**JSON 처리**

1. `response_format: { type: 'json_object' }`로 요청한다.
2. `JSON.parse` 후 Zod로 검증한다.
3. 실패하면 “JSON만 다시 출력해.”로 1회 복구한다.
4. 그래도 실패하면 폴백한다.

### 7.4 장애 대응

| 상황 | 사용자 메시지 | 서버 동작 |
|---|---|---|
| 키 없음/401 | “AI 데스크가 잠깐 쉬고 있어요.” | `AI_UNAVAILABLE`, 관리자 알림 |
| 429 | “요청이 몰려서 잠깐 기다려야 해요.” | 2초 후 1회 재시도 |
| 타임아웃 | “문서를 읽는 데 시간이 걸리고 있어요.” | 1회 재시도, 실패 시 템플릿 초안 |
| JSON 깨짐 | “초안을 정리하다가 놓쳤어요.” | 복구 1회, 실패 시 수동 편집 |
| 민감도 빨강 | “이 문서는 AI에 보낼 수 없어요.” | 요청 차단 |
| 쿼터 초과 | “오늘 AI 사용량을 다 썼어요.” | `resource-exhausted` |
| 예산 초과 | “AI 사용이 잠시 멈췄어요.” | AI 기능 중지, 템플릿·검색 유지 |

**폴백:** AI가 없어도 템플릿 기반 문서, 키워드 규정 검색, 수동 마감 입력은 동작한다.

### 7.5 비용 추정

| 작업 | 입력 토큰(예상) | 출력 토큰(예상) | 비용(대략) |
|---|---|---|---|
| 문서 초안 | 8,000 | 5,000 | $0.005 |
| 규정 Q&A | 6,000 | 1,000 | $0.002 |
| 공지 추출 | 3,000 | 1,000 | $0.001 |
| 주간 브리핑 | 2,000 | 800 | $0.001 |

- 교사 1명 월 40회 사용: 약 $0.1~0.2
- 10명 파일럿: 월 $1~2 수준
- 실제 사용량을 측정해 학교별 상한을 둔다.

---

## 8. 데이터 모델

### 8.1 Firestore 컬렉션

```
users/{uid}
schools/{schoolId}
schools/{schoolId}/members/{uid}
documentTemplates/{templateId}
sourceDocuments/{docId}
sourceDocuments/{docId}/chunks/{chunkId}
documentDrafts/{draftId}
policyQueries/{queryId}
notices/{noticeId}
tasks/{taskId}
auditLogs/{logId}
aiUsage/{uid}_{YYYY-MM-DD}
```

### 8.2 주요 스키마

```ts
interface School {
  id: string;
  name: string;
  district: string;
  createdAt: Timestamp;
}

interface Member {
  uid: string;
  schoolId: string;
  role: 'teacher' | 'staff' | 'admin';
  displayName: string;
  createdAt: Timestamp;
}

interface DocumentTemplate {
  id: string;
  schoolId: string;
  type: 'plan' | 'report' | 'draft' | 'letter' | 'notice';
  title: string;
  description: string;
  requiredSections: string[];
  hwpxTemplatePath?: string;
  sensitivity: 'green' | 'yellow' | 'red';
  updatedAt: Timestamp;
}

interface SourceDocument {
  id: string;
  schoolId: string;
  type: 'regulation' | 'guideline' | 'manual' | 'curriculum';
  title: string;
  publisher: string;
  documentNumber?: string;
  effectiveDate?: string;
  expiresDate?: string;
  department?: string;
  sensitivity: 'green' | 'yellow' | 'red';
  storagePath: string;
  textStoragePath: string;
  chunkCount: number;
  pageCount?: number;
  updatedAt: Timestamp;
}

interface SourceChunk {
  id: string;
  sourceId: string;
  heading: string;
  clause?: string;
  page?: number;
  text: string;
}

interface DocumentDraft {
  id: string;
  schoolId: string;
  authorUid: string;
  templateId: string;
  title: string;
  type: 'plan' | 'report' | 'draft' | 'letter' | 'notice';
  sensitivity: 'green' | 'yellow' | 'red';
  status: 'draft' | 'review' | 'exported' | 'archived';
  contentMarkdown: string;
  citations: Citation[];
  checklist: ChecklistItem[];
  hwpxPath?: string;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface Citation {
  sourceId: string;
  title: string;
  clause?: string;
  page?: number;
  quote: string;
}

interface ChecklistItem {
  id: string;
  label: string;
  checked: boolean;
  required?: boolean;
}

interface Notice {
  id: string;
  schoolId: string;
  title: string;
  publisher: string;
  receivedAt: string;
  rawText: string;
  storagePath?: string;
  sensitivity: 'green' | 'yellow' | 'red';
  status: 'new' | 'extracted' | 'confirmed';
  extractedTaskIds: string[];
  createdAt: Timestamp;
}

interface PolicyQuery {
  id: string;
  schoolId: string;
  uid: string;
  question: string;
  answer: string;
  citations: Citation[];
  confidence: 'high' | 'medium' | 'low' | 'none';
  needsHumanCheck: boolean;
  feedback?: 'helpful' | 'not_helpful';
  createdAt: Timestamp;
}
```

### 8.3 보안 규칙 요약

| 컬렉션 | 교사 | 부장·행정 | 관리자 |
|---|---|---|---|
| `schools` | 자기 학교 읽기 | 자기 학교 읽기 | 자기 학교 수정 |
| `members` | 자기 문서 읽기 | 같은 학교 읽기 | 전체 관리 |
| `sourceDocuments` | 같은 학교 읽기 | 같은 학교 CRUD | 전체 |
| `sourceDocuments.chunks` | 같은 학교 읽기 | 같은 학교 CRUD | 전체 |
| `documentDrafts` | 자기 문서 CRUD | 같은 학교 읽기 | 전체 |
| `policyQueries` | 자기 질문 읽기 | 같은 학교 읽기 | 전체 |
| `tasks` | 자기 업무 CRUD | 같은 학교 CRUD | 전체 |
| `auditLogs` | 접근 불가 | 읽기 | 읽기 |
| `aiUsage` | 본인 읽기 | 학교 읽기 | 전체 |

**중요**

- `documentDrafts`, `tasks`, `policyQueries`의 AI 결과 필드는 Functions만 쓴다.
- `sourceDocuments`와 `chunks`는 같은 학교 멤버만 읽는다.
- 긴 규정 원문은 Firestore 문서에 넣지 않고 Storage에 둔다. Firestore에는 메타데이터와 조항별 chunk만 둔다.
- `auditLogs`는 클라이언트 쓰기 금지.
- 민감도 빨강 문서는 Storage에서도 별도 경로·권한으로 분리한다.

### 8.4 Storage

```
schools/{schoolId}/templates/{templateId}.hwpx
schools/{schoolId}/sources/{docId}.pdf
schools/{schoolId}/sources/{docId}.txt    ← 추출 텍스트 (긴 원문)
schools/{schoolId}/drafts/{draftId}.hwpx
schools/{schoolId}/sensitive/{docId}      ← 빨강 전용
```

- 다운로드 URL은 짧은 만료 시간.
- 빨강 문서는 관리자·담당자만 접근.

---

## 9. HWPX·문서 파이프라인

### 9.1 kordoc 활용

| 모드 | 쓰는 곳 |
|---|---|
| `generate` | Markdown/JSON → 공문서 HWPX |
| `fill` | 기존 HWPX 템플릿 빈칸 채우기 |
| `patch` | 견본 문서를 읽고 내용만 새로 쓰기 |
| `compare` | 두 문서 비교·신구대조표 |

### 9.2 공문서 규칙

- 항목부호 8단계
- 둘째 줄 내어쓰기 정렬
- 여백: 위 20mm, 아래 10mm, 좌우 20mm
- 본문 명조 15pt
- 날짜·붙임·끝 표기
- 표·이미지 캡션

### 9.3 변환·검증

1. AI가 `DocumentDraft` JSON을 만든다.
2. 서버가 스키마·필수 항목을 검증한다.
3. 템플릿 매핑표에 따라 Markdown을 만든다.
4. kordoc으로 HWPX를 생성한다.
5. HWPX를 다시 열어 항목부호·여백·페이지를 검증한다.
6. 실패하면 오류 코드와 함께 교사에게 수동 편집을 안내한다.

### 9.4 템플릿 채우기

- 템플릿의 빈칸을 `{{학교명}}`, `{{기간}}`, `{{대상}}` 같은 필드로 정의한다.
- AI는 필드 값을 채운다.
- 코드가 HWPX를 patch한다.
- 원본 템플릿은 덮어쓰지 않는다.

### 9.5 버전·보관

- 문서를 내보낼 때마다 버전을 남긴다.
- `v1`, `v2`, 최종본을 구분한다.
- 최종본은 수정 잠금.
- 감사 로그에 누가 언제 내보냈는지 남긴다.

---

## 10. JSON 스키마

### 10.1 `DocumentDraft`

```json
{
  "type": "plan",
  "title": "2026학년도 1학기 현장체험학습 계획서",
  "sensitivity": "yellow",
  "sections": [
    { "heading": "1. 목적", "body": "..." },
    { "heading": "2. 운영 개요", "body": "..." },
    { "heading": "3. 세부 일정", "body": "..." },
    { "heading": "4. 안전 계획", "body": "..." }
  ],
  "schedule": [
    { "date": "2026-04-10", "item": "신청서 제출" }
  ],
  "budget": [
    { "item": "차량", "amount": 300000, "note": "..." }
  ],
  "attachments": ["붙임 1. 안전 계획", "붙임 2. 학부모 동의서"],
  "citations": [
    { "sourceId": "reg-2026-003", "clause": "제5조 2항", "quote": "..." }
  ],
  "checklist": [
    { "id": "c1", "label": "학교장 승인", "checked": false },
    { "id": "c2", "label": "학부모 동의서", "checked": false }
  ]
}
```

### 10.2 `FormatCheck`

```json
{
  "score": 86,
  "issues": [
    {
      "severity": "major",
      "field": "attachments",
      "message": "붙임 목록에 안전 계획이 빠졌습니다.",
      "fix": "붙임 2. 안전 계획을 추가하세요."
    }
  ],
  "rules": {
    "numbering": "pass",
    "margins": "pass",
    "font": "pass",
    "date": "warn",
    "attachments": "fail"
  }
}
```

### 10.3 `PolicyAnswer`

```json
{
  "answer": "현장체험학습 신청은 체험일 7일 전까지 학부모 동의서를 받아야 합니다.",
  "citations": [
    {
      "sourceId": "reg-2026-003",
      "title": "현장체험학습 운영 지침",
      "clause": "제5조 2항",
      "page": 3,
      "quote": "체험일 7일 전까지 학부모 동의서를 제출받아야 한다."
    }
  ],
  "conditions": ["학교장 승인", "안전 요원 1명 이상"],
  "exceptions": ["긴급 재난 시 별도 지침"],
  "confidence": "high",
  "needsHumanCheck": false
}
```

### 10.4 `NoticeExtraction`

```json
{
  "noticeTitle": "2026학년도 현장체험학습 계획 제출 안내",
  "publisher": "○○교육지원청",
  "receivedAt": "2026-03-20",
  "tasks": [
    {
      "title": "현장체험학습 계획서 제출",
      "dueDate": "2026-04-10",
      "dueTime": "17:00",
      "submissionTo": "체험교육팀",
      "format": "HWPX 1부, PDF 1부",
      "requiredDocuments": ["계획서", "안전계획", "동의서"],
      "priority": "high",
      "sourceQuote": "4월 10일 17시까지 제출"
    }
  ],
  "ambiguities": ["제출처 담당자 이름이 명시되지 않음"]
}
```

### 10.5 `Task`

```json
{
  "id": "task_001",
  "schoolId": "school_1",
  "title": "현장체험학습 계획서 제출",
  "dueDate": "2026-04-10",
  "dueTime": "17:00",
  "ownerUid": "uid_teacher",
  "status": "todo",
  "priority": "high",
  "sourceNoticeId": "notice_001",
  "linkedDraftId": "draft_001",
  "createdAt": "2026-03-20T09:00:00Z"
}
```

### 10.6 `Briefing`

```json
{
  "week": "2026-04-06 ~ 2026-04-12",
  "dueThisWeek": 3,
  "items": [
    {
      "title": "현장체험학습 계획서 제출",
      "due": "2026-04-10 17:00",
      "status": "draft_missing",
      "action": "문서실에서 계획서 시작"
    }
  ],
  "delayed": [],
  "nextWeek": ["안전 점검표 제출"]
}
```

### 10.7 `ErrorEnvelope`

```json
{
  "error": {
    "code": "AI_BUSY",
    "message": "요청이 몰려서 잠깐 기다려야 해요.",
    "retryable": true,
    "requestId": "req_01H..."
  }
}
```

---

## 11. 화면 설계

### 11.1 대시보드

```
┌─────────────────────────────────────────────┐
│ 학교 업무 데스크        ○○초   [설정]        │
├──────────────┬──────────────┬───────────────┤
│ 문서실        │ 규정 레이더   │ 마감 레이더    │
│ 초안 2개      │ 최근 질문 3개 │ 이번 주 마감 3 │
│ [새 문서]     │ [규정에 묻기] │ [공지 정리]    │
├──────────────┴──────────────┴───────────────┤
│ 오늘의 업무                                  │
│ □ 현장체험학습 계획서 (4/10)                 │
│ □ 급식 만족도 설문 (4/12)                    │
└─────────────────────────────────────────────┘
```

- 세 방의 요약 카드.
- 오늘의 업무, 이번 주 마감.
- 최근 문서, 최근 규정 질문.
- “AI 초안” 배지가 붙은 문서는 교사 확인 필요.

### 11.2 문서실

- 왼쪽: 문서 목록, 템플릿, 최근 문서.
- 가운데: 편집기. Markdown/리치 텍스트.
- 오른쪽: 누락 체크, 인용, 민감도, HWPX 내보내기.
- 상단: 문서 유형, 제목, 상태.
- 하단: 저장, 미리보기, 내보내기.

### 11.3 규정 레이더

- 왼쪽: 규정 문서함, 최근 질문.
- 가운데: 질문·답변.
- 오른쪽: 출처 패널(문서명, 조항, 인용문, 시행일).
- 답변 아래: “문서에 인용”, “도움됨/아님”.
- 신뢰도 배지.

### 11.4 마감 레이더

- 왼쪽: 인박스(새 공지), 이번 주, 지연.
- 가운데: 주간 캘린더.
- 오른쪽: 선택한 업무 상세(마감, 담당, 제출 형식, 원문).
- 상단: `공지 정리` 버튼.

### 11.5 설정·감사

- 학교 정보, 멤버·역할.
- 문서 템플릿 관리.
- 규정 문서함 관리.
- AI 사용량, 감사 로그.
- 보존 기간.

### 11.6 화면 목록

```
/                       랜딩
/login                  Google 로그인
/desk                   대시보드
/doc                    문서실
/doc/new                새 문서
/doc/:id                편집기
/doc/:id/check          누락·서식 체크
/doc/:id/compare        신구대조표
/doc/templates          템플릿
/policy                 규정 레이더
/policy/ask             질문
/policy/sources         규정 문서함
/policy/sources/:id     규정 상세
/deadline               마감 레이더
/deadline/inbox         공지 인박스
/deadline/calendar      캘린더
/deadline/briefing      주간 브리핑
/settings               설정
```

### 11.7 핵심 컴포넌트

| 컴포넌트 | 설명 |
|---|---|
| `RoomSwitcher` | 세 방 전환 |
| `DocCanvas` | 문서 편집기 |
| `TemplatePicker` | 템플릿 선택 |
| `ChecklistPanel` | 누락 체크 |
| `CitationPanel` | 출처 인용 |
| `SensitivityBadge` | 민감도 배지 |
| `HwpxExport` | HWPX 내보내기 |
| `PolicyAnswer` | 규정 답변 |
| `SourceViewer` | 규정 원문 |
| `NoticeInbox` | 공지 인박스 |
| `DeadlineCalendar` | 주간 캘린더 |
| `TaskCard` | 업무 카드 |
| `BriefingCard` | 주간 브리핑 |
| `AuditTable` | 감사 로그 |

---

## 12. 디자인 시스템

### 12.1 브랜드 방향

**키워드:** 교무실, 문서함, 스탬프, 캘린더, 차분한 신뢰.

- 밝은 종이 배경, 잉크색 본문, 네이비·틸·앰버 포인트.
- 문서실은 네이비, 규정 레이더는 틸, 마감 레이더는 앰버.
- 서류 폴더, 탭, 스탬프, 달력 모눈 모티프.
- 학생용 앱처럼 귀엽게 만들지 않는다. 교사가 매일 쓰는 업무 도구답게 차분하게.
- AI스러운 보라색 그라데이션, 네온, 유리질 카드는 쓰지 않는다.

### 12.2 컬러 토큰

```css
:root {
  --paper: #F7F4EC;
  --paper-2: #EFE9DC;
  --ink: #20251F;
  --ink-soft: #5D6459;
  --navy: #243B53;
  --navy-deep: #172A3D;
  --teal: #167D6D;
  --amber: #C47A1A;
  --gold: #E9C46A;
  --red: #B83A3A;
  --success: #2F8F5B;
  --line: #D6CDBC;
}
```

- 본문은 `--ink`.
- 문서실 포인트는 `--navy`, 규정은 `--teal`, 마감은 `--amber`.
- `--red`는 빨강 민감도·오류에만.
- 모든 텍스트 대비는 WCAG AA(4.5:1) 이상.
- 상태를 색만으로 구분하지 않는다. 아이콘·라벨을 함께 쓴다.

### 12.3 타이포그래피

| 역할 | 폰트 | 크기 |
|---|---|---|
| 문서 제목 | Gowun Batang | 24~32px |
| 화면 제목 | Pretendard Bold | 22~28px |
| 본문 | Pretendard | 15~17px |
| 문서 본문 | Pretendard | 16px |
| 날짜·숫자 | JetBrains Mono | 13~16px |
| 배지 | Pretendard Bold | 12~14px |

- 교사 화면은 14px 이상.
- 문서 편집기는 16px, 줄 길이 70자 이내.
- 글자 크기 토글(100/115/130%).

### 12.4 레이아웃

- 4px 기반 간격: 4/8/12/16/24/32/48/64.
- 최대 폭: 대시보드 1280px, 편집기 1440px.
- 3열: 목록 / 작업 / 보조 패널.
- 모바일에서는 탭으로 전환. 문서 편집은 PC 우선.

### 12.5 컴포넌트

| 컴포넌트 | 설명 |
|---|---|
| `RoomCard` | 세 방 요약 카드 |
| `DocList` | 문서 목록 |
| `DocEditor` | 문서 편집 |
| `CitationChip` | 인용 배지 |
| `SensitivityBadge` | 민감도 |
| `TaskList` | 마감 목록 |
| `WeekCalendar` | 주간 캘린더 |
| `SourceDrawer` | 출처 패널 |
| `AuditLog` | 감사 로그 |
| `ExportDialog` | HWPX 내보내기 |

### 12.6 접근성

- WCAG AA 목표.
- 44px 터치 영역, 키보드 포커스 링.
- 문서 편집: 키보드 단축키, 저장 상태 안내.
- 표·캘린더: 스크린리더 라벨.
- 색약 대비: 민감도·상태에 아이콘·텍스트.
- `prefers-reduced-motion`: 애니메이션 끔.
- 200% 확대에서 레이아웃 유지.
- 인쇄 스타일: 문서 미리보기.

### 12.7 모션

- 기본 150~250ms.
- 방 전환: 폴더 탭이 넘어가는 느낌.
- 체크 완료: 스탬프.
- `prefers-reduced-motion`에서는 즉시.

### 12.8 다음 단계 버튼

- `새 문서 만들기`, `AI 초안 만들기`, `HWPX로 내보내기`, `규정에 묻기`, `문서에 인용`, `공지 정리`, `일정에 추가`, `공개하기`에 `btn-pulse` 금빛 링을 적용한다.
- `prefers-reduced-motion`에서는 애니메이션을 끈다.

### 12.9 업데이트 내역

- 랜딩 하단과 설정에 `업데이트 내역` 버튼.
- `docs/UPDATELOG.md`를 기반으로 날짜별 변경 사항을 모달에 표시.
- 처음 앱 제작일부터 현재까지 순서대로 보여준다.

---

## 13. 보안·개인정보·감사

### 13.1 민감도 게이트

- 초록: AI 허용.
- 노랑: 마스킹 후 허용.
- 빨강: AI 차단.
- Functions가 문서 메타데이터의 민감도를 다시 확인한다.
- 빨강 문서를 AI 입력에 넣으려 하면 403.

### 13.2 마스킹

- 이름, 전화번호, 이메일, 학번, 주소.
- 마스킹 미리보기: “이렇게 바뀝니다”를 보여주고 교사가 확인.
- 마스킹 결과는 원본과 분리 저장.
- 원본은 권한 있는 사용자만.

### 13.3 권한

| 역할 | 권한 |
|---|---|
| teacher | 자기 문서·질문·업무 |
| staff | 같은 학교 문서·규정·업무 |
| admin | 멤버·템플릿·규정·감사 |

- 학교 workspace 밖 접근 금지.
- 문서 공유는 같은 학교 멤버만.
- 외부 공유 링크는 MVP에서 금지.

### 13.4 감사 로그

- 누가, 언제, 어떤 문서를 생성·수정·내보냈는지.
- 어떤 AI 모델을 호출했는지, 토큰 수.
- 원문 내용은 로그에 남기지 않는다.
- 보존 1년.

### 13.5 보존·삭제

- 문서 초안: 학교 정책에 따라. 기본 1년.
- AI 로그: 90일.
- 규정 문서: 삭제 전 관리자 확인.
- 학교 workspace 삭제 시 관련 데이터 일괄 삭제.

### 13.6 AI 제공자

- Gemini 3.5 Flash Lite는 사용자가 연결한 Gemini API 키로 호출하며, 서버에 공용 키를 두지 않는다.
- 그래도 민감 정보는 보내지 않는다.
- 학교 개인정보 보호 지침과 교육청 지침을 확인한다.

### 13.7 금지 행위

- AI가 학부모에게 자동 발송
- AI가 공문을 자동 결재·제출
- 학생 개인정보·건강·상담·징계 기록 AI 전송
- 규정에 없는 내용을 사실처럼 답변
- 감사 로그 없이 문서 내보내기

---

## 14. 테스트

### 14.1 단위 테스트

- 문서 템플릿 검증
- 필수 항목 체크
- 민감도 게이트
- 마스킹
- 날짜·금액 계산
- 인용 매칭
- 권한 정책
- HWPX 검증 규칙

### 14.2 에뮬레이터 테스트

- Auth + Firestore + Functions + Storage
- `joinSchool → docGenerate → docCheck → docExportHwpx`
- `policyAsk` with citations
- `noticeExtract → taskUpdate → briefingGenerate`
- Firestore 규칙: 다른 학교 문서 접근 차단
- 빨강 문서 AI 차단

### 14.3 프롬프트 회귀 테스트

- 문서 10종: 계획서, 보고서, 기안문, 가정통신문 등
- 규정 질문 20개: 답이 있는 것, 없는 것, 오래된 것
- 공지 10개: 날짜 1개, 여러 개, 모호한 것
- 기대:
  - 문서 필수 항목 누락 없음
  - 규정 답변에 출처 100%
  - 자료에 없으면 “찾지 못함”
  - 날짜 후보를 모두 표시

### 14.4 HWPX 검증

- 실제 학교 템플릿 3종으로 생성·채우기.
- 항목부호, 여백, 글꼴, 표, 페이지 확인.
- kordoc으로 다시 열어 오류 확인.
- 인쇄 미리보기.

### 14.5 E2E 테스트

- 교사: 로그인 → 대시보드 → 문서실 → 초안 → HWPX
- 규정: 질문 → 출처 → 문서에 인용
- 마감: 공지 → 추출 → 일정 → 브리핑
- 오류: 429, 타임아웃, 잘못된 JSON, 민감도 차단
- 권한: 다른 학교 접근 차단

### 14.6 접근성 테스트

- axe-core
- 키보드 전체 플로우
- 스크린리더로 문서·표·캘린더
- 200% 확대
- `prefers-reduced-motion`
- 색약 시뮬레이션

### 14.7 파일럿

- 1개 학교, 교사 5~10명, 4주.
- 사용 시나리오: 계획서 3건, 규정 질문 20건, 공지 10건.
- 관찰:
  - 문서 작성 시간이 줄었는가?
  - HWPX가 바로 쓸 수 있는가?
  - 규정 답변을 믿을 수 있는가?
  - 마감을 놓치지 않았는가?
  - 민감도 게이트가 업무를 방해하지 않는가?

---

## 15. MVP와 마일스톤

### 15.1 MVP 범위

- 학교 workspace, Google 로그인, 역할
- 문서실: 3개 템플릿, 텍스트 초안, 누락 체크, HWPX 1종
- 규정 레이더: 규정집 1개, Q&A, 출처 패널, 문서 인용
- 마감 레이더: 텍스트/PDF 공지, 업무 추출, 주간 보기, ICS
- 민감도 게이트
- 감사 로그
- 대시보드

**MVP에서 하지 않는 것**

- 학생·학부모 계정
- 자동 발송·자동 결재
- 나이스 연동
- 다학교 지원
- 음성 회의록
- 모바일 앱
- 빨강 문서 AI 처리

### 15.2 Phase

**Phase 0 — 기반 (2일)**

- Firebase 프로젝트, Auth, Firestore, Storage, Hosting, Functions
- 학교 workspace, 멤버·역할
- 디자인 토큰, 대시보드 뼈대
- 목 AI

**Phase 1 — 문서실 (5~7일)**

- 템플릿 3종
- 문서 초안, 누락 체크
- HWPX 생성·검증 1종
- 민감도 게이트
- 감사 로그

**Phase 2 — 규정 레이더 (4~6일)**

- 규정 문서 수집·색인
- Q&A + 출처
- 문서에 인용
- “찾지 못함” 처리
- 피드백

**Phase 3 — 마감 레이더 (4~6일)**

- 공지 입력
- 업무·마감 추출
- 확인 UI
- 주간 캘린더, ICS
- 문서실 연결
- 주간 브리핑

**Phase 4 — 파일럿 (5일)**

- 1개 학교, 5~10명
- HWPX 템플릿 맞춤
- 프롬프트·UX 수정
- 접근성
- 교사 가이드, 업데이트 내역, 랜딩

> 1인 개발 기준 대략 4~5주. HWPX 템플릿과 규정 문서 수집에 시간이 더 걸릴 수 있다.

### 15.3 파일 구조

```
school-work-desk/
  src/
    app/
      router.tsx
      providers.tsx
    pages/
      Landing.tsx
      Login.tsx
      Desk.tsx
      doc/
        DocHome.tsx
        DocNew.tsx
        DocEditor.tsx
        DocCheck.tsx
        DocCompare.tsx
        Templates.tsx
      policy/
        PolicyHome.tsx
        PolicyAsk.tsx
        SourceList.tsx
        SourceDetail.tsx
      deadline/
        DeadlineHome.tsx
        Inbox.tsx
        Calendar.tsx
        Briefing.tsx
      Settings.tsx
    components/
      ui/
      doc/
      policy/
      deadline/
    features/
      doc/
        useDocumentDraft.ts
        useHwpxExport.ts
      policy/
        usePolicyAsk.ts
      deadline/
        useNoticeExtract.ts
    lib/
      firebase.ts
      functions.ts
      sensitivity.ts
      dates.ts
    styles/
      tokens.css
      global.css
  functions/
    src/
      index.ts
      ai/
        gemini.ts
        parse.ts
        prompts.ts
      doc/
        generate.ts
        check.ts
        compare.ts
        exportHwpx.ts
      policy/
        ask.ts
        ingest.ts
      deadline/
        extract.ts
        briefing.ts
      shared/
        auth.ts
        sensitivity.ts
        quota.ts
        rateLimit.ts
        validate.ts
        errors.ts
        logger.ts
    package.json
    tsconfig.json
  shared/
    contracts/
      doc.ts
      policy.ts
      deadline.ts
      errors.ts
    prompts/
      doc.generate.v1.md
      doc.check.v1.md
      policy.answer.v1.md
      deadline.extract.v1.md
      briefing.v1.md
    rubrics/
      doc-format.json
  docs/
    DESIGN.md
    UPDATELOG.md
  firebase.json
  firestore.rules
  firestore.indexes.json
  storage.rules
```

---

## 16. 성공 지표

| 지표 | 목표 | 측정 |
|---|---|---|
| 문서 작성 시간 | 50% 감소 | 파일럿 전후 비교 |
| HWPX 내보내기 성공률 | 95% 이상 | 생성 성공 / 시도 |
| 규정 답변 출처 일치율 | 90% 이상 | 교사 검토 |
| 마감 추출 정확도 | 90% 이상 | 교사 수정 전후 |
| 주간 활성 교사 | 60% 이상 | 로그인·사용 |
| 교사 재사용 의향 | 70% 이상 | 설문 |
| AI 비용 | 교사당 월 $5 이하 | 사용량 |
| 빨강 데이터 AI 전송 | 0건 | 감사 로그 |
| P1 보안 사고 | 0건 | 신고 |

---

## 17. 확정 사항과 남은 이슈

### 17.1 현재 가정

| 항목 | 가정 |
|---|---|
| 학교 수 | 1개 학교 파일럿 |
| 사용자 | 교사·행정직 5~10명 |
| 문서 | 계획서·보고서·가정통신문 우선 |
| 규정 | 학교 규정집 + 교육청 지침 10개 |
| 마감 | 텍스트/PDF 공지 |
| 로그인 | Google + 학교 workspace |
| AI | Gemini 3.5 Flash Lite (사용자별 BYOK) |
| HWPX | kordoc 기반 생성·채우기 |

### 17.2 남은 이슈

| # | 질문 | 추천 |
|---|---|---|
| 1 | 한 학교만 지원할까? | 파일럿은 1학교. 이후 multi-school |
| 2 | HWPX 새로 만들기 vs 서식 채우기? | 둘 다. 채우기부터 검증 |
| 3 | 규정 검색은 BM25로 충분할까? | 파일럿은 BM25, 이후 임베딩 |
| 4 | 문서 저장은 Firebase Storage? | 파일럿은 Storage. 학교 파일서버 연동은 이후 |
| 5 | 역할은? | teacher / staff / admin 3개 |
| 6 | 결재 워크플로? | MVP는 없음. 교사 검토만 |
| 7 | 보존 기간? | 초안 1년, AI 로그 90일 |
| 8 | 알림은? | MVP는 앱 내. 이메일·메신저는 이후 |

---

## 18. 문서 변경 이력

| 날짜 | 버전 | 내용 |
|---|---|---|
| 2026-12-06 | 0.1 | 학교 업무 데스크 설계 초안. 문서실·규정 레이더·마감 레이더, 민감도 3단계, HWPX 파이프라인, 데이터 모델, MVP 범위 포함. |

> 구현을 시작하면 프로젝트의 `docs/UPDATELOG.md`에 날짜별 변경 사항을 기록하고, 랜딩페이지의 `업데이트 내역` 모달에 반영한다.
