# 마스터 관리자·사용자 관리 구현 계획

> 2026-12-20 전환 메모: Google 로그인과 사용자 관리 화면을 제거하고 로그인 없는 로컬 세션 + 제미나이 API key BYOK 방식으로 바꿨습니다. 아래 내용은 전환 전 기록입니다.

| 항목 | 내용 |
|---|---|
| 문서 버전 | 1.0 |
| 작성일 | 2026-12-06 |
| 기준 문서 | `docs/PLAN_FIREBASE_FUNCTIONS.md`, `docs/DESIGN.md` |
| 이번 단계 | Firebase 로그인 + 마스터 관리자 사용자 관리 |
| 상태 | 구현·배포·검증 완료 |

## 1. 목표

마스터 계정을 지정하고, 마스터가 관리자 페이지에서
로그인할 수 있는 선생님을 추가·수정·삭제할 수 있게 한다.

- 마스터 관리자만 `/admin/users`에 접근한다.
- 마스터가 등록한 이메일과 초기 비밀번호로 로그인한다.
- 마스터는 사용자 이메일·이름·역할·부서·사용 여부·비밀번호를 관리한다.
- 등록되지 않았거나 사용 중지·삭제된 계정은 로그인 직후 차단된다.
- 기존 체험 계정 로그인은 로컬 데모용으로 유지한다.

> 첫 요청의 `ketaoru85@gmail.com`은 실제 Firebase 로그인 계정인
> 첫 요청의 마스터 이메일 표기는 실제 Firebase 로그인 계정의 오타로 보고, 실제 계정 기준으로 구현했다.
> 마스터 계정은 비공개 환경값으로 관리한다.
> 필요하면 `MASTER_ADMIN_EMAILS` 환경값으로 변경할 수 있다.
>
> Google OAuth는 커스텀 Hosting 사이트의 OAuth 클라이언트 origin을
> Google Cloud Console에서 수동 등록해야 해서, 이번 배포에서는 같은 Google
> 이메일을 사용하는 Firebase 이메일·비밀번호 로그인으로 구현했다.
> 로그인 화면의 “비밀번호 재설정 메일 받기”로 본인 비밀번호를 설정한다.
>
> **2026-12-06 후속 변경:** Google 로그인으로 전환했다. Firebase Google 로그인
> 제공자와 `school-work-desk-app.web.app` 승인 도메인이 이미 설정되어 있어
> 콘솔 추가 없이 동작한다. 새 사용자는 비밀번호 없이 등록하며, 이메일·비밀번호
> 로그인과 기존 계정의 Google 연결 화면은 같은 날 제거했다.
> 체험 계정으로 둘러보기 기능도 제거했다.
> 아래 이메일·비밀번호 관련 설명은 2026-12-06 이전 기록이다.
> 자세한 내용은 `docs/PLAN_GOOGLE_LOGIN.md`에 있다.

## 2. 인증 구조

```
[브라우저]
  ├─ Firebase Auth 이메일·비밀번호 로그인
  └─ Firebase ID token
        │ Authorization: Bearer <ID token>
        ▼
[Firebase Functions adminApi]
  ├─ verifyIdToken()
  ├─ Firestore schoolWorkDeskUsers/{email}
  ├─ 마스터 이메일 확인
  ├─ Firebase Auth 사용자 생성·비밀번호 변경·삭제
  └─ /api/session, /api/admin/users
```

- Firebase Web config는 공개 클라이언트 식별자이며 비밀값이 아니다.
- 마스터 이메일은 `MASTER_ADMIN_EMAILS` 시크릿(쉼표 구분)으로 관리한다. 코드와 공개 문서에는 실제 이메일을 두지 않는다.
- 마스터는 첫 로그인 때 Firestore 사용자 문서가 자동 생성된다.
- 일반 사용자는 마스터가 이메일·초기 비밀번호로 등록하며, 없거나 `active=false`이면 403.
- 관리자 API는 사용자 추가·수정 시 Firebase Auth 사용자를 만들고 이메일 인증 상태로 표시한다.
- 삭제 시 Firebase Auth 로그인 계정도 함께 삭제한다.

## 3. 데이터 모델

Firestore 컬렉션 `schoolWorkDeskUsers/{email}`:

```ts
{
  email: string;
  displayName: string;
  role: 'teacher' | 'staff' | 'admin';
  department: string;
  active: boolean;
  isMaster: boolean;
  uid?: string;
  createdAt: string;
  updatedAt: string;
  lastLoginAt?: string;
  createdBy?: string;
}
```

- 문서 ID는 소문자 이메일이다.
- 마스터 여부는 저장된 `isMaster`가 아니라 서버의 `MASTER_ADMIN_EMAILS`와
  이메일을 비교해 판정한다. 설정 변경 시 이전 계정에 권한이 남지 않는다.
- 관리자 작업은 `schoolWorkDeskAdminAudit`에 기록한다.
- 기존 `experiment-design-studio` 프로젝트의 Firestore를 사용하되 컬렉션 이름을 분리한다.

## 4. API

| 경로 | 메서드 | 권한 | 역할 |
|---|---|---|---|
| `/api/session` | GET | 이메일 로그인 | 프로필 확인·마스터 자동 생성·마지막 로그인 |
| `/api/admin/users` | GET | 마스터 | 사용자 목록 |
| `/api/admin/users` | POST `create` | 마스터 | 사용자 추가 |
| `/api/admin/users` | POST `update` | 마스터 | 이름·역할·부서·사용 여부 수정 |
| `/api/admin/users` | POST `delete` | 마스터 | 사용자 삭제 |

에러 코드:

- `AUTH_REQUIRED`, `AUTH_INVALID`: 로그인 필요·만료
- `NOT_REGISTERED`: 등록되지 않은 계정
- `ACCOUNT_INACTIVE`: 사용 중지
- `FORBIDDEN`: 마스터 아님
- `MASTER_PROTECTED`: 마스터 계정 수정·삭제 시도
- `USER_EXISTS`, `USER_NOT_FOUND`, `VALIDATION`

## 5. 화면

### 로그인 `/login`

- 이메일·비밀번호 로그인 폼
- 마스터 계정 안내
- **비밀번호 재설정 메일 받기**
- 등록되지 않은 계정·중지·삭제 오류 안내
- 기존 체험 계정 로그인은 “또는 체험 계정으로 둘러보기”로 분리
- 정적 데모에서는 로그인 폼 대신 안내 표시

### 사용자 관리 `/admin/users`

- 전체·사용 가능·교사·관리자 요약
- 마스터 계정 보호 안내
- 이름·이메일·부서 검색, 역할 필터
- 사용자 목록: 이름·이메일·역할·부서·상태·최근 로그인
- 사용자 추가/수정 모달
- 삭제 확인 모달
- 마스터 계정은 수정·삭제 불가
- 모바일에서 카드형 목록으로 전환

## 6. 보안 원칙

- 관리자 API는 모든 요청에서 Firebase ID token을 검증한다.
- 마스터 여부는 클라이언트가 아니라 서버가 이메일로 판정한다.
- 사용자 삭제·중지·역할 변경 시 Firebase refresh token을 폐기한다.
- 비밀번호는 Firebase Auth가 관리하고 Firestore에는 저장하지 않는다.
- 초기 비밀번호는 8자 이상이며, 마스터가 사용자에게 전달한다.
- 감사 기록에 사용자 추가·수정·삭제를 남긴다.
- 기존 프로젝트의 다른 앱 데이터·Hosting 사이트·함수는 건드리지 않는다.

## 7. 수용 기준

1. 마스터 Google 계정으로 마스터 관리자 로그인할 수 있다.
2. 마스터만 `/admin/users`에서 사용자 목록을 볼 수 있다.
3. 사용자 추가·수정·삭제가 Firestore와 Firebase Auth에 반영된다.
4. 등록되지 않은 계정은 로그인할 수 없다.
5. 사용 중지·삭제된 계정은 다음 로그인부터 차단된다.
6. 마스터 계정은 삭제·수정할 수 없다.
7. 관리자 페이지가 데스크톱·모바일에서 동작하고 axe 접근성 검사를 통과한다.
8. `npm test`, `npm run typecheck`, `npm run build`가 통과한다.

## 8. 이번 단계의 한계

- 문서·규정·공지 데이터는 아직 브라우저 localStorage에 저장된다.
  사용자 계정은 서버에서 관리하지만, 같은 브라우저에서 다른 계정으로 로그인하면
  기존 로컬 데이터가 보일 수 있다.
- Firestore로 문서 데이터를 이전하는 것은 다음 단계다.
- Google OAuth 로그인은 OAuth 클라이언트 origin을 Console에서 등록한 뒤 추가할 수 있다.
- 마스터·사용자 비밀번호는 Firebase Auth가 관리하며 이 시스템의 Firestore에는 저장하지 않는다.

## 9. 테스트

- 로그인 전 Google 버튼·마스터 안내·체험 계정 분리 확인
- 마스터 로그인 후 사용자 목록·요약 카드 확인
- 사용자 추가 → 목록 반영 → 수정 → 사용 중지 → 삭제
- 등록되지 않은 계정 로그인 차단
- 마스터 계정 보호 확인
- 모바일 목록·모달 가로 스크롤 확인
- axe WCAG 2 A/AA 위반 0건

## 10. 구현·검증 결과 (2026-12-06)

- 배포 URL: <https://school-work-desk-app.web.app>
- 관리자 페이지: <https://school-work-desk-app.web.app/admin/users>
- 마스터 계정은 비공개 환경값으로 관리한다.
- Functions: `adminApi` (us-central1)
- Firestore 컬렉션: `schoolWorkDeskUsers`, `schoolWorkDeskAdminAudit`
- 실제 검증:
  - 마스터 이메일·비밀번호 로그인 → `/admin/users` 이동
  - 사용자 추가(초기 비밀번호 포함) → 목록 반영
  - 사용자 수정(이름·부서·비밀번호) → 목록 반영
  - 교사 계정 로그인 → 대시보드, 관리자 메뉴 숨김, `/admin/users` 접근 차단
  - 사용자 삭제 → 해당 계정 로그인 차단
  - 마스터 계정 수정·삭제 버튼 없음(보호 배지)
  - 데스크톱·390px 모바일 가로 스크롤 없음
  - 관리자·로그인 화면 axe WCAG 2 A/AA 위반 0건
- `npm test`: 61개 통과
- `npm run typecheck`, `npm run build`: 성공
