import {
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  FileDown,
  FileText,
  History,
  KeyRound,
  LockKeyhole,
  Quote,
  Scale,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { GeminiKeyDialog } from '../components/GeminiKeyDialog';
import { UpdateLogModal } from '../components/UpdateLogModal';
import { SensitivityBadge } from '../components/ui';
import { updateLogSections } from '../lib/updatelog';
import { REPO_URL, STATIC_DEMO } from '../lib/deployment';
import { formatKoreanDate } from '../lib/dates';

const ROOMS = [
  {
    number: '01',
    icon: FileText,
    name: '문서실',
    className: 'room-card-doc',
    line: '쓰는 일',
    description: STATIC_DEMO
      ? '계획서·보고서·가정통신문 초안을 만들고, 빠진 항목과 서식을 확인합니다. HWPX 변환은 로컬 실행에서 사용합니다.'
      : '계획서·보고서·가정통신문 초안을 만들고, 빠진 항목과 서식을 확인한 뒤 HWPX로 내보냅니다.',
    bullets: ['제목 후보 3개와 목차 초안', '금액은 코드가 합산', STATIC_DEMO ? 'HWPX는 로컬 실행' : 'kordoc HWPX 생성·검증'],
    to: '/doc',
  },
  {
    number: '02',
    icon: Scale,
    name: '규정 레이더',
    className: 'room-card-policy',
    line: '확인하는 일',
    description: '학교 규정과 교육청 지침에서 근거를 찾아 조항·페이지·원문 인용을 붙여 답합니다.',
    bullets: ['자료에 없으면 답하지 않음', '출처·시행일·적용 조건 표시', '답변을 문서에 바로 인용'],
    to: '/policy',
  },
  {
    number: '03',
    icon: CalendarDays,
    name: '마감 레이더',
    className: 'room-card-deadline',
    line: '챙기는 일',
    description: '공지에서 업무·마감·제출 서류를 뽑고, 교사가 확인한 일정만 캘린더에 넣습니다.',
    bullets: ['날짜 후보를 모두 표시', '주간 캘린더·ICS 내보내기', '마감 업무를 문서실로 연결'],
    to: '/deadline',
  },
];

export default function Landing() {
  const navigate = useNavigate();
  const [updateOpen, setUpdateOpen] = useState(false);
  const [keyOpen, setKeyOpen] = useState(false);
  const latest = updateLogSections[0];

  return (
    <div className="landing">
      <a href="#landing-main" className="skip-link">본문으로 바로가기</a>
      <header className="landing-nav">
        <Link to="/" className="brand brand-on-paper">
          <span className="brand-mark" aria-hidden><span /></span>
          <span className="brand-text">
            <strong>학교 업무 데스크</strong>
            <small>School Work Desk</small>
          </span>
        </Link>
        <nav aria-label="랜딩 메뉴">
          <a href="#rooms">세 개의 방</a>
          <a href="#safety">안전 기준</a>
          <a href="#pipeline">HWPX</a>
          <button type="button" className="nav-text-button" onClick={() => setUpdateOpen(true)}>
            업데이트 내역
          </button>
        </nav>
        <div className="landing-nav-actions">
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setKeyOpen(true)}>
            <KeyRound aria-hidden /> 제미나이 API key 입력
          </button>
          <Link to="/desk" className="btn btn-primary btn-sm btn-pulse">
            교무실 들어가기 <ArrowRight aria-hidden />
          </Link>
        </div>
      </header>

      <main id="landing-main">
        <section className="hero">
          <div className="hero-copy">
            <div className="eyebrow">
              <span className="eyebrow-rule" aria-hidden />
              학교 내부 업무용 · 파일럿 로컬 모드
            </div>
            <h1>
              교무실의 세 가지 일을,
              <br />
              <em>한 책상 위에.</em>
            </h1>
            <p className="hero-lead">
              공문서 초안은 <strong>문서실</strong>에서, 근거 확인은 <strong>규정 레이더</strong>에서,
              공지 속 마감은 <strong>마감 레이더</strong>에서. 서로 다른 폴더를 오가지 않아도 됩니다.
            </p>
            <div className="hero-actions">
              <Link to="/desk" className="btn btn-primary btn-lg btn-pulse">
                업무 데스크 열기 <ArrowRight aria-hidden />
              </Link>
              <a href="#rooms" className="btn btn-ghost btn-lg">
                세 개의 방 둘러보기
              </a>
            </div>
            <dl className="hero-facts">
              <div>
                <dt>HWPX</dt>
                <dd>{STATIC_DEMO ? '로컬 실행에서 변환' : '실제 생성 + 구조 검증'}</dd>
              </div>
              <div>
                <dt>출처</dt>
                <dd>모든 규정 답변에 인용</dd>
              </div>
              <div>
                <dt>민감도</dt>
                <dd>빨강 문서 AI 차단</dd>
              </div>
            </dl>
          </div>

          <div className="hero-visual" aria-label="세 개의 방을 폴더로 표현한 미리보기">
            <div className="desk-visual">
              <div className="desk-calendar">
                <span>12월</span>
                <strong>11</strong>
                <small>금 · 계획서 마감</small>
              </div>
              <div className="folder folder-policy">
                <span className="folder-tab">규정 레이더</span>
                <div className="folder-content">
                  <Scale aria-hidden />
                  <div>
                    <strong>현장체험학습 운영 지침</strong>
                    <span>제5조 2항 · 체험일 7일 전 동의서</span>
                  </div>
                  <span className="folder-badge">출처</span>
                </div>
              </div>
              <div className="folder folder-deadline">
                <span className="folder-tab">마감 레이더</span>
                <div className="folder-content">
                  <CalendarDays aria-hidden />
                  <div>
                    <strong>현장체험학습 계획서 제출</strong>
                    <span>12. 11. (금) 오후 5:00 · 교육지원청</span>
                  </div>
                  <span className="folder-badge">확인</span>
                </div>
              </div>
              <div className="folder folder-doc">
                <span className="folder-tab">문서실</span>
                <div className="folder-sheet">
                  <div className="paper-line paper-title">2026학년도 겨울 현장체험학습 계획서</div>
                  <div className="paper-line" />
                  <div className="paper-line short" />
                  <div className="paper-table">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="paper-sign">
                    <span>초안</span>
                    <span className="paper-check"><Check aria-hidden /> 확인</span>
                  </div>
                </div>
              </div>
              <div className="desk-stamp" aria-hidden>
                <CheckCircle2 />
                <span>근거 확인</span>
              </div>
              <div className="desk-clip" aria-hidden />
            </div>
            <p className="hero-visual-caption">문서를 쓰다가 근거를 찾고, 마감을 확인한 뒤 다시 문서로 돌아옵니다.</p>
          </div>
        </section>

        <section className="principle-strip" aria-label="제품 원칙">
          <div><ShieldCheck aria-hidden /><span>AI는 초안과 보조만</span></div>
          <div><Quote aria-hidden /><span>출처 없는 규정 답변 없음</span></div>
          <div><LockKeyhole aria-hidden /><span>민감 정보는 AI로 보내지 않음</span></div>
          <div><FileDown aria-hidden /><span>HWPX는 코드가 생성</span></div>
        </section>

        <section className="section rooms-section" id="rooms">
          <div className="section-head">
            <div>
              <div className="eyebrow">세 개의 방</div>
              <h2>흩어진 업무를, 서로 이어지는 방으로</h2>
            </div>
            <p>
              세 방은 같은 학교 문서함과 출처 엔진을 공유합니다. 규정 답변을 문서에 넣고, 공지에서 시작한 문서를
              다시 마감에 연결합니다.
            </p>
          </div>
          <div className="room-grid">
            {ROOMS.map((room) => (
              <article key={room.name} className={`room-card ${room.className}`}>
                <div className="room-card-top">
                  <span className="room-number">{room.number}</span>
                  <span className="room-line">{room.line}</span>
                </div>
                <div className="room-icon"><room.icon aria-hidden /></div>
                <h3>{room.name}</h3>
                <p>{room.description}</p>
                <ul>
                  {room.bullets.map((bullet) => (
                    <li key={bullet}><Check aria-hidden /> {bullet}</li>
                  ))}
                </ul>
                <Link to={room.to} className="room-card-link">
                  방 열어 보기 <ArrowRight aria-hidden />
                </Link>
              </article>
            ))}
          </div>
        </section>

        <section className="section workflow-section">
          <div className="section-head">
            <div>
              <div className="eyebrow">하나의 흐름</div>
              <h2>공지 한 장에서 제출 문서까지</h2>
            </div>
            <p>같은 일이 폴더·메신저·개인 메모로 흩어지지 않도록, 세 방이 한 업무를 이어 받습니다.</p>
          </div>
          <ol className="workflow">
            <li>
              <span className="workflow-no">1</span>
              <div className="workflow-room">마감 레이더</div>
              <h3>공지에서 할 일을 뽑습니다</h3>
              <p>제출일·제출처·필요 서류·형식을 추출하고, 날짜 후보를 모두 보여줍니다.</p>
              <div className="workflow-sample deadline-sample">
                <CalendarDays aria-hidden />
                <span>계획서 제출 · 12. 11. 17:00</span>
              </div>
            </li>
            <li>
              <span className="workflow-no">2</span>
              <div className="workflow-room">문서실 + 규정 레이더</div>
              <h3>초안을 쓰고 근거를 붙입니다</h3>
              <p>AI는 목차와 문안을 만들고, 금액은 코드가 합산합니다. 규정 답변은 조항·페이지와 함께 인용됩니다.</p>
              <div className="workflow-sample policy-sample">
                <Quote aria-hidden />
                <span>“체험일 7일 전까지 학부모 동의서를…”</span>
              </div>
            </li>
            <li>
              <span className="workflow-no">3</span>
              <div className="workflow-room">문서실</div>
              <h3>서식을 검증하고 HWPX로</h3>
              <p>항목부호·필수 항목·붙임을 확인하고 kordoc으로 HWPX를 생성해 구조 검증까지 실행합니다.</p>
              <div className="workflow-sample hwpx-sample">
                <FileText aria-hidden />
                <span>계획서.hwpx · 검증 통과</span>
              </div>
            </li>
          </ol>
        </section>

        <section className="safety-band" id="safety">
          <div className="safety-copy">
            <div className="eyebrow eyebrow-on-dark">민감도 3단계</div>
            <h2>보낼 수 없는 문서는<br />보내지 않습니다.</h2>
            <p>
              교사가 고른 등급을 클라이언트에서만 믿지 않습니다. 모든 AI 입력은 민감도 게이트를 한 번 더 확인하고,
              노랑 문서는 이름·연락처·학번을 마스킹한 미리보기를 거칩니다.
            </p>
            <Link to="/settings" className="text-link text-link-on-dark">
              감사 로그와 보존 기준 보기 <ArrowRight aria-hidden />
            </Link>
          </div>
          <div className="safety-levels">
            <div className="safety-level safety-green">
              <SensitivityBadge level="green" />
              <p>공개 공문, 빈 서식, 일반 규정</p>
              <span>AI 사용 가능</span>
            </div>
            <div className="safety-level safety-yellow">
              <SensitivityBadge level="yellow" />
              <p>내부 초안, 교직원 이름, 예산 초안</p>
              <span>마스킹 확인 후 사용</span>
            </div>
            <div className="safety-level safety-red">
              <SensitivityBadge level="red" />
              <p>학생 개인정보, 건강, 상담, 징계</p>
              <span>AI 전송 차단</span>
            </div>
          </div>
        </section>

        <section className="section pipeline-section" id="pipeline">
          <div className="pipeline-copy">
            <div className="eyebrow">HWPX 파이프라인</div>
            <h2>AI가 한글 파일을 직접 만들지 않습니다</h2>
            <p>
              AI는 구조화된 문서를 만들고, kordoc이 공문서 서식으로 변환합니다. 새 문서를 만드는 것뿐 아니라
              학교에서 쓰던 HWPX 양식의 라벨을 찾아 빈칸만 채울 수도 있습니다.
            </p>
            {STATIC_DEMO && (
              <div className="landing-static-note">
                <strong>지금은 정적 데모입니다</strong>
                <p>
                  AI는 로컬 엔진으로 동작합니다. HWPX 변환·양식 채우기는 저장소를 내려받아
                  <code> npm run dev</code>로 실행할 때 사용할 수 있습니다.
                </p>
                <a href={REPO_URL} target="_blank" rel="noreferrer">로컬 실행 안내 보기 <ArrowRight aria-hidden /></a>
              </div>
            )}
            <ul className="pipeline-checks">
              <li><CheckCircle2 aria-hidden /> 항목부호 8단계와 필수 항목 체크</li>
              <li><CheckCircle2 aria-hidden /> 위 20mm · 아래 10mm · 좌우 20mm 프리셋</li>
              <li><CheckCircle2 aria-hidden /> 기존 학교 양식의 빈칸 채우기</li>
              <li><CheckCircle2 aria-hidden /> ZIP 구조·필수 파트 검증</li>
              <li><CheckCircle2 aria-hidden /> 내려받기 전 SVG 조판 미리보기</li>
            </ul>
          </div>
          <div className="pipeline-visual">
            <div className="pipeline-step">
              <span>01</span>
              <div><strong>구조화된 초안</strong><small>제목 · 목차 · 일정 · 예산 · 붙임</small></div>
            </div>
            <div className="pipeline-connector" aria-hidden />
            <div className="pipeline-step">
              <span>02</span>
              <div><strong>kordoc 변환·채우기</strong><small>새 문서 생성 + 기존 HWPX 빈칸 채우기</small></div>
            </div>
            <div className="pipeline-connector" aria-hidden />
            <div className="pipeline-step">
              <span>03</span>
              <div><strong>검증 · 미리보기</strong><small>구조 검증 통과 후 .hwpx 다운로드</small></div>
            </div>
            <div className="pipeline-file">
              <FileText aria-hidden />
              <div><strong>2026학년도_겨울현장체험학습_계획서.hwpx</strong><span>검증 통과 · 1페이지</span></div>
              <CheckCircle2 aria-hidden />
            </div>
          </div>
        </section>

        <section className="section update-section">
          <div className="update-card">
            <History aria-hidden />
            <div>
              <div className="eyebrow">업데이트 내역</div>
              <h2>만들어 온 과정을 날짜별로</h2>
              <p>
                {latest
                  ? `${formatKoreanDate(latest.date)} · ${latest.items[0] ?? '최근 변경 사항을 확인하세요.'}`
                  : '설계부터 구현까지의 기록을 확인할 수 있습니다.'}
              </p>
            </div>
            <button type="button" className="btn btn-secondary" onClick={() => setUpdateOpen(true)}>
              업데이트 내역 열기
            </button>
          </div>
        </section>

        <section className="landing-cta">
          <Sparkles aria-hidden />
          <h2>오늘의 문서와 마감을<br />한 화면에서 시작하세요.</h2>
          <p>제미나이 API key를 연결하면 문서·규정·공지에 Gemini 3.5 Flash Lite를 사용할 수 있습니다. 키 없이도 로컬 엔진으로 바로 시작할 수 있습니다.</p>
          <div className="landing-cta-actions">
            <Link to="/desk" className="btn btn-primary btn-lg btn-pulse">
              교무실 들어가기 <ArrowRight aria-hidden />
            </Link>
            <button type="button" className="btn btn-secondary btn-lg" onClick={() => setKeyOpen(true)}>
              <KeyRound aria-hidden /> 제미나이 API key 입력
            </button>
          </div>
        </section>
      </main>

      <footer className="landing-footer">
        <div className="brand brand-on-paper">
          <span className="brand-mark" aria-hidden><span /></span>
          <span className="brand-text"><strong>학교 업무 데스크</strong><small>파일럿 로컬 모드 · v0.1</small></span>
        </div>
        <p>학생·학부모 공개용이 아닌 학교 내부 업무 도구입니다. AI 결과는 교사 확인 전에는 확정되지 않습니다.</p>
        <div className="landing-footer-links">
          <button type="button" className="text-link" onClick={() => setUpdateOpen(true)}>업데이트 내역</button>
          <button type="button" className="text-link" onClick={() => setKeyOpen(true)}>제미나이 API key 입력</button>
        </div>
      </footer>

      <UpdateLogModal open={updateOpen} onClose={() => setUpdateOpen(false)} />
      <GeminiKeyDialog
        open={keyOpen}
        onClose={() => setKeyOpen(false)}
        onConnected={() => {
          setKeyOpen(false);
          navigate('/desk');
        }}
      />
    </div>
  );
}
