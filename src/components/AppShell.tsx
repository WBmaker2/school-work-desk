import {
  BarChart3,
  CalendarDays,
  ChevronRight,
  CloudOff,
  FileText,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Plus,
  Scale,
  Settings as SettingsIcon,
  ShieldCheck,
  Sparkles,
  X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { cn } from '../lib/utils';
import { formatKoreanDate, isWithinWeek, todayISO, weekStartOfWeek } from '../lib/dates';
import { useAiStatus } from '../lib/ai/useAiStatus';
import { REPO_URL, STATIC_DEMO } from '../lib/deployment';
import { signOutFirebase } from '../lib/firebaseAuth';
import { useAppStore } from '../store/useAppStore';
import { UpdateLogModal } from './UpdateLogModal';
import { Badge, IconButton, ToastViewport } from './ui';

const PRIMARY_NAV = [
  { to: '/desk', label: '대시보드', icon: LayoutDashboard, exact: true },
  { to: '/doc', label: '문서실', icon: FileText, exact: false, room: 'doc' },
  { to: '/policy', label: '규정 레이더', icon: Scale, exact: false, room: 'policy' },
  { to: '/deadline', label: '마감 레이더', icon: CalendarDays, exact: false, room: 'deadline' },
];

const SUB_NAV: Record<string, Array<{ to: string; label: string }>> = {
  doc: [
    { to: '/doc', label: '문서 목록' },
    { to: '/doc/new', label: '새 문서' },
    { to: '/doc/templates', label: '템플릿' },
  ],
  policy: [
    { to: '/policy', label: '규정 레이더' },
    { to: '/policy/ask', label: '규정에 묻기' },
    { to: '/policy/sources', label: '규정 문서함' },
  ],
  deadline: [
    { to: '/deadline', label: '마감 현황' },
    { to: '/deadline/inbox', label: '공지 인박스' },
    { to: '/deadline/calendar', label: '주간 캘린더' },
    { to: '/deadline/briefing', label: '주간 브리핑' },
  ],
};

const PAGE_LABELS: Record<string, string> = {
  '/desk': '대시보드',
  '/doc': '문서실',
  '/doc/new': '새 문서',
  '/doc/templates': '템플릿 라이브러리',
  '/policy': '규정 레이더',
  '/policy/ask': '규정에 묻기',
  '/policy/sources': '규정 문서함',
  '/deadline': '마감 레이더',
  '/deadline/inbox': '공지 인박스',
  '/deadline/calendar': '주간 캘린더',
  '/deadline/briefing': '주간 브리핑',
  '/settings': '설정',
  '/admin/users': '사용자 관리',
};

function roomFromPath(path: string): 'dashboard' | 'doc' | 'policy' | 'deadline' | 'settings' {
  if (path === '/desk') return 'dashboard';
  if (path.startsWith('/doc')) return 'doc';
  if (path.startsWith('/policy')) return 'policy';
  if (path.startsWith('/deadline')) return 'deadline';
  if (path.startsWith('/settings')) return 'settings';
  return 'dashboard';
}

function breadcrumbFor(path: string): { room: string; page: string } {
  if (path.startsWith('/doc/') && path.includes('/check')) return { room: '문서실', page: '누락·서식 체크' };
  if (path.startsWith('/doc/') && path.includes('/compare')) return { room: '문서실', page: '신구대조표' };
  if (path.startsWith('/doc/') && path !== '/doc/new' && path !== '/doc/templates') return { room: '문서실', page: '문서 편집기' };
  if (path.startsWith('/policy/sources/')) return { room: '규정 레이더', page: '규정 상세' };
  if (path.startsWith('/doc')) return { room: '문서실', page: PAGE_LABELS[path] ?? '문서실' };
  if (path.startsWith('/policy')) return { room: '규정 레이더', page: PAGE_LABELS[path] ?? '규정 레이더' };
  if (path.startsWith('/deadline')) return { room: '마감 레이더', page: PAGE_LABELS[path] ?? '마감 레이더' };
  if (path.startsWith('/admin')) return { room: '마스터 관리자', page: '사용자 관리' };
  if (path.startsWith('/settings')) return { room: '설정', page: '설정·감사' };
  return { room: '학교 업무 데스크', page: '대시보드' };
}

export function AppShell() {
  const location = useLocation();
  const navigate = useNavigate();
  const session = useAppStore((state) => state.session);
  const school = useAppStore((state) => state.school);
  const tasks = useAppStore((state) => state.tasks);
  const settings = useAppStore((state) => state.settings);
  const aiStatus = useAiStatus();
  const remoteActive = (settings.aiProvider ?? 'auto') !== 'local' && aiStatus.configured;
  const signOut = useAppStore((state) => state.signOut);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [updateOpen, setUpdateOpen] = useState(false);
  const room = roomFromPath(location.pathname);
  const breadcrumb = breadcrumbFor(location.pathname);
  const pendingThisWeek = tasks.filter(
    (task) =>
      task.status !== 'done' &&
      isWithinWeek(task.dueDate, weekStartOfWeek()) &&
      (session?.role !== 'teacher' || task.ownerUid === session?.uid),
  ).length;

  useEffect(() => {
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    const isEditor = /^\/doc\/[^/]+$/.test(location.pathname) && location.pathname !== '/doc/new';
    if (!isEditor) document.title = `${breadcrumb.page} · 학교 업무 데스크`;
  }, [breadcrumb.page, location.pathname]);

  const handleLogout = () => {
    void signOutFirebase().catch(() => undefined);
    signOut();
    navigate('/login');
  };

  return (
    <div className={cn('app-shell', `room-${room}`)} data-room={room}>
      <a href="#main-content" className="skip-link">
        본문으로 바로가기
      </a>

      <aside className={cn('sidebar', mobileOpen && 'is-open')} aria-label="주 메뉴">
        <div className="sidebar-head">
          <Link to="/desk" className="brand" aria-label="학교 업무 데스크 대시보드">
            <span className="brand-mark" aria-hidden>
              <span />
            </span>
            <span className="brand-text">
              <strong>학교 업무 데스크</strong>
              <small>교무실의 세 개의 방</small>
            </span>
          </Link>
          <IconButton label="메뉴 닫기" className="mobile-only" onClick={() => setMobileOpen(false)}>
            <X />
          </IconButton>
        </div>

        <div className="school-chip">
          <span className="school-seal" aria-hidden>{school.name.trim().slice(0, 1) || '한'}</span>
          <div>
            <strong>{school.name}</strong>
            <span>{school.district}</span>
          </div>
        </div>

        <nav className="nav">
          {PRIMARY_NAV.map((item) => (
            <div key={item.to} className="nav-group">
              <NavLink
                to={item.to}
                end={item.exact || item.to === '/doc' || item.to === '/policy' || item.to === '/deadline'}
                className={({ isActive }) =>
                  cn(
                    'nav-item',
                    item.room && `nav-${item.room}`,
                    isActive && 'is-active',
                    item.room === room && 'is-room-active',
                  )
                }
              >
                <item.icon className="nav-icon" aria-hidden />
                <span>{item.label}</span>
                {item.room === 'deadline' && pendingThisWeek > 0 && <span className="nav-count">{pendingThisWeek}</span>}
                <ChevronRight className="nav-chevron" aria-hidden />
              </NavLink>
              {item.room && room === item.room && (
                <div className="subnav">
                  {SUB_NAV[item.room].map((sub) => (
                    <NavLink
                      key={sub.to}
                      to={sub.to}
                      end={sub.to === item.to}
                      className={({ isActive }) => cn('subnav-item', isActive && 'is-active')}
                    >
                      {sub.label}
                    </NavLink>
                  ))}
                </div>
              )}
            </div>
          ))}
        </nav>

        <div className="sidebar-prompt">
          <div className="sidebar-prompt-icon"><Sparkles aria-hidden /></div>
          <strong>AI는 초안까지</strong>
          <p>최종 발송과 결재는 선생님이 확인합니다.</p>
        </div>

        <div className="sidebar-foot">
          <button type="button" className="sidebar-link" onClick={() => setUpdateOpen(true)}>
            <History aria-hidden />
            <span>업데이트 내역</span>
          </button>
          <NavLink to="/settings" className={({ isActive }) => cn('sidebar-link', isActive && 'is-active')}>
            <SettingsIcon aria-hidden />
            <span>설정·감사</span>
          </NavLink>
          {session?.role !== 'teacher' && (
            <NavLink to="/quality" className={({ isActive }) => cn('sidebar-link', isActive && 'is-active')}>
              <BarChart3 aria-hidden />
              <span>품질·피드백</span>
            </NavLink>
          )}
          {session?.isMaster && (
            <NavLink to="/admin/users" className={({ isActive }) => cn('sidebar-link', isActive && 'is-active')}>
              <ShieldCheck aria-hidden />
              <span>사용자 관리</span>
            </NavLink>
          )}
          <div className="user-card">
            <div className="avatar" aria-hidden>{session?.name.slice(0, 1)}</div>
            <div className="user-meta">
              <strong>{session?.name}</strong>
              <span>
                {session?.isMaster
                  ? '마스터 관리자'
                  : `${session?.role === 'admin' ? '관리자' : session?.role === 'staff' ? '부장·행정' : '교사'} · ${session?.demo ? '체험 모드' : '로그인'}`}
              </span>
            </div>
            <IconButton label="로그아웃" onClick={handleLogout}>
              <LogOut />
            </IconButton>
          </div>
        </div>
      </aside>

      {mobileOpen && <button type="button" className="sidebar-scrim mobile-only" aria-label="메뉴 닫기" onClick={() => setMobileOpen(false)} />}

      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <IconButton label="메뉴 열기" className="mobile-only" onClick={() => setMobileOpen(true)}>
              <Menu />
            </IconButton>
            <div className="breadcrumb" aria-label="현재 위치">
              <span>{breadcrumb.room}</span>
              <ChevronRight aria-hidden />
              <strong>{breadcrumb.page}</strong>
            </div>
          </div>
          <div className="topbar-right">
            <span className="today-label">{formatKoreanDate(todayISO(), { withWeekday: true })}</span>
            <Badge tone={remoteActive ? 'navy' : 'teal'} className="ai-mode-badge" title={remoteActive ? aiStatus.model : '로컬 규칙 엔진'}>
              <span className="status-dot" aria-hidden /> AI 초안 · {remoteActive ? 'DeepSeek' : '로컬 모드'}
            </Badge>
            <Link to="/doc/new" className="btn btn-secondary btn-sm topbar-new">
              <Plus aria-hidden />
              <span>새 문서</span>
            </Link>
          </div>
        </header>

        {STATIC_DEMO && (
          <div className="static-demo-bar" role="status">
            <CloudOff aria-hidden />
            <p>
              <strong>정적 데모</strong>
              <span>AI는 로컬 엔진으로 동작하고, HWPX 변환은 로컬 실행에서 사용할 수 있습니다.</span>
            </p>
            <a href={REPO_URL} target="_blank" rel="noreferrer">로컬 실행 안내</a>
          </div>
        )}

        <main id="main-content" className="content" tabIndex={-1}>
          <Outlet />
        </main>
      </div>

      <UpdateLogModal open={updateOpen} onClose={() => setUpdateOpen(false)} />
      <ToastViewport />
    </div>
  );
}
