# 정적 배포·데모 모드 구현 계획

| 항목 | 내용 |
|---|---|
| 문서 버전 | 1.0 |
| 작성일 | 2026-12-06 |
| 기준 문서 | `docs/DESIGN.md` 15.2 Phase 4, `docs/IMPLEMENTATION_PLAN.md` |
| 이번 단계 | GitHub Pages 정적 배포 + API 없는 환경의 안전한 데모 모드 |
| 상태 | 2026-12-06 배포 중지 (과거 기록) |

> **2026-12-06 중지:** GitHub Pages 정적 데모 배포를 중지했다. 이 문서는 당시의 구현 기록이며,
> 현재 배포는 Firebase Hosting만 사용한다. `.github/workflows/deploy-pages.yml`과
> `build:pages` 스크립트는 삭제했다.

## 1. 왜 이 단계인가

지금 앱은 Vite 개발 서버 또는 `npm start` Node 서버에서 HWPX 변환(`/api/hwpx`)과 원격 AI(`/api/ai`)를 사용한다.
GitHub Pages 같은 정적 호스팅에는 이 서버가 없으므로, 그대로 배포하면 HWPX 버튼이 실패한다.

이번 단계는 배포 가능한 **정적 데모 모드**를 추가한다.

- 정적 데모에서도 문서실·규정 레이더·마감 레이더·품질 콘솔·본문 기록은 모두 동작한다.
- AI는 자동으로 로컬 규칙 엔진을 사용한다.
- HWPX 변환과 원격 AI가 필요한 지점은 “로컬 실행에서 사용”이라고 명확히 안내한다.
- GitHub Pages 하위 경로(`/school-work-desk/`)에서 자산·라우터·예시 양식이 깨지지 않는다.
- `main` 브랜치 푸시 시 GitHub Actions가 빌드·배포한다.

전체 HWPX 기능은 기존처럼 `npm run dev` 또는 `npm start` 로컬 실행에서 사용한다.

## 2. 범위

### 이번 단계에서 하는 것

- `VITE_STATIC_DEMO=1` 빌드 모드
- GitHub Pages base path(`/school-work-desk/`) 지원
- 정적 데모에서는 HashRouter 사용
- 정적 데모 배너와 HWPX/원격 AI 안내
- `/api` 호출을 시도하지 않고 로컬 AI로 바로 동작
- HWPX 호출 시 친절한 로컬 실행 안내
- 예시 HWPX 양식 경로를 base path에 맞게 수정
- GitHub Actions Pages 배포 워크플로
- README·업데이트 내역·구현 계획 갱신

### 이번 단계에서 하지 않는 것

- 정적 호스팅에서 HWPX 변환 실행 (Node/kordoc 서버 필요)
- Firebase Functions 실배포 (프로젝트·결제 계정 준비 후)
- 실제 OpenCode 키 연결
- GitHub Pages 커스텀 도메인

## 3. 배포 구조

```
main 브랜치 push
  └─ GitHub Actions
       ├─ npm ci
       ├─ npm run build:pages
       │    ├─ tsc -b
       │    ├─ VITE_STATIC_DEMO=1
       │    ├─ GITHUB_PAGES=1 → base /school-work-desk/
       │    └─ vite build → dist/
       └─ actions/deploy-pages → https://wbmaker2.github.io/school-work-desk/
```

- 정적 데모는 HashRouter를 사용해 새로고침·직접 링크에서도 404가 나지 않는다.
- `npm run build` 기본 빌드는 기존처럼 루트(`/`) 기준이며 Node 서버와 함께 사용한다.

## 4. 정적 데모 동작

| 기능 | 정적 데모 | 로컬 실행 |
|---|---|---|
| 문서실·템플릿 | 동작 | 동작 |
| AI 초안·규정 답변·공지 추출·브리핑 | 로컬 규칙 엔진 | 로컬 + 원격 AI |
| 본문 기록·복원 | 동작 (브라우저) | 동작 (브라우저) |
| 품질 콘솔·회귀 점검 | 동작 | 동작 |
| HWPX 생성·미리보기 | 안내 후 비활성 | 동작 |
| HWPX 양식 채우기 | 안내 후 비활성 | 동작 |
| 데이터 저장 | 브라우저 localStorage | 브라우저 localStorage |

## 5. 화면

- 앱 상단에 얇은 **정적 데모** 안내 바
  - “AI는 로컬 엔진, HWPX 변환은 로컬 실행에서”
  - GitHub 저장소의 로컬 실행 안내 링크
- HWPX 내보내기/양식 채우기 다이얼로그
  - 정적 데모 안내 카드
  - 실행 버튼 비활성 + 이유 설명
- 설정의 AI 연결 상태는 자동으로 `로컬 모드` 표시

## 6. 수용 기준

1. `npm run build:pages`가 성공하고 `dist/`가 `/school-work-desk/` 기준으로 만들어진다.
2. GitHub Pages에서 루트·문서실·규정·마감·설정·품질 화면이 새로고침해도 열린다.
3. 정적 데모에서 AI 초안이 로컬 엔진으로 생성된다.
4. HWPX 내보내기·양식 채우기는 실패 대신 “로컬 실행” 안내를 보여준다.
5. 예시 HWPX 양식 경로가 하위 경로 배포에서도 올바르다.
6. GitHub Actions가 `main` 푸시에서 빌드·배포를 완료한다.
7. `npm test`, `npm run typecheck`, `npm run build`가 통과한다.
8. 배포 URL을 README와 업데이트 내역에 기록한다.

## 7. 테스트

- `npm run build:pages` 산출물 확인
- `vite preview`로 하위 경로 정적 빌드 확인
- ego-lite로 배포 URL 접속
  - 대시보드·문서실·설정 이동
  - 정적 데모 배너 확인
  - 로컬 AI 문서 생성 확인
  - HWPX 다이얼로그 안내·비활성 확인
  - 새로고침 후 HashRouter 유지 확인
- GitHub Actions 실행 로그와 Pages 배포 상태 확인

## 8. 구현·검증 결과 (2026-12-06)

- `vite.config.ts`: `GITHUB_PAGES=1`일 때 base `/school-work-desk/`
- `src/main.tsx`: 정적 데모에서 HashRouter, 일반 실행에서 BrowserRouter
- `src/lib/deployment.ts`: 정적 데모 감지·저장소 URL·HWPX 안내·base 자산 경로
- `src/components/AppShell.tsx`: 정적 데모 상단 안내 바
- `src/pages/Landing.tsx`: 정적 데모에서 HWPX 표현을 “로컬 실행에서 변환”으로 변경
- `src/components/ExportDialog.tsx`, `src/components/HwpxFillDialog.tsx`: HWPX 안내와 버튼 비활성화
- `src/lib/hwpx.ts`, `src/lib/hwpxFill.ts`: 정적 데모에서 API 호출 전 안내, 예시 양식 base path 수정
- `.github/workflows/deploy-pages.yml`: `main` 푸시 시 `npm ci` → `npm run build:pages` → Pages 배포

검증:

- `npm test`: 58개 통과
- `npm run typecheck`: 통과
- `npm run build`, `npm run build:pages`: 성공
- GitHub Actions run `47606930098`: build·deploy 성공
- 배포 URL: <https://wbmaker2.github.io/school-work-desk/>
- 배포 사이트에서 확인:
  - 정적 데모 랜딩·안내 문구
  - 체험 로그인 → 대시보드(교사 역할)
  - 상단 정적 데모 안내 바와 `AI 초안 · 로컬 모드`
  - HWPX 내보내기 안내와 “서식 미리보기”·“HWPX 내려받기” 비활성화
  - 문서 편집기 해시 경로 새로고침
  - 390px 모바일 가로 스크롤 없음
  - 정적 데모 주요 화면 axe WCAG 2 A/AA 위반 0건
- 정적 미리보기에서 로컬 AI 문서 생성(모델 `local-rule-v1`) 확인
