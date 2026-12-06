import {
  AlertTriangle,
  CheckCircle2,
  Crown,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Badge,
  Button,
  Checkbox,
  EmptyState,
  Field,
  Input,
  Modal,
  PageHeader,
  Panel,
  Select,
} from '../components/ui';
import { ROLE_META } from '../lib/constants';
import {
  AdminApiError,
  createManagedUser,
  deleteManagedUser,
  fetchManagedUsers,
  updateManagedUser,
  updateMasterProfile,
  type ManagedUserInput,
} from '../lib/adminApi';
import { formatShortKorean } from '../lib/dates';
import { useAppStore } from '../store/useAppStore';
import type { ManagedUser, Role } from '../types';

type RoleFilter = 'all' | Role;

const DEFAULT_FORM: ManagedUserInput = {
  email: '',
  displayName: '',
  role: 'teacher',
  department: '교사',
  schoolName: '',
  district: '',
  active: true,
  password: '',
};

function roleDefaultDepartment(role: Role): string {
  if (role === 'admin') return '관리자';
  if (role === 'staff') return '교무행정실';
  return '교사';
}

function roleTone(role: Role): 'teal' | 'navy' | 'amber' {
  if (role === 'admin') return 'navy';
  if (role === 'staff') return 'amber';
  return 'teal';
}

export default function AdminUsers() {
  const session = useAppStore((state) => state.session);
  const setAuthSession = useAppStore((state) => state.setAuthSession);
  const showToast = useAppStore((state) => state.showToast);
  const [users, setUsers] = useState<ManagedUser[]>([]);
  const [masterEmails, setMasterEmails] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ManagedUser | null>(null);
  const [form, setForm] = useState<ManagedUserInput>(DEFAULT_FORM);
  const [password, setPassword] = useState('');
  const [formError, setFormError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<ManagedUser | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    setError('');
    try {
      const result = await fetchManagedUsers();
      setUsers(result.users);
      setMasterEmails(result.masterEmails);
    } catch (err) {
      setError(
        err instanceof AdminApiError
          ? err.message
          : '사용자 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.',
      );
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (session?.isMaster) void load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [session?.isMaster]);

  const filtered = useMemo(() => {
    const keyword = query.trim().toLowerCase();
    return users.filter((user) => {
      if (roleFilter !== 'all' && user.role !== roleFilter) return false;
      if (!keyword) return true;
      return [user.displayName, user.email, user.department, user.schoolName ?? '', user.district ?? ''].some((value) =>
        value.toLowerCase().includes(keyword),
      );
    });
  }, [users, query, roleFilter]);

  const stats = useMemo(
    () => ({
      total: users.length,
      active: users.filter((user) => user.active).length,
      teachers: users.filter((user) => user.role === 'teacher').length,
      admins: users.filter((user) => user.role === 'admin' || user.isMaster).length,
    }),
    [users],
  );

  if (!session?.isMaster) {
    return (
      <div className="admin-users-page">
        <PageHeader
          eyebrow="마스터 관리자"
          title="사용자 관리는 마스터 관리자만 할 수 있습니다"
          description="ketarou85@gmail.com 마스터 계정으로 로그인하면 사용자를 추가·수정·삭제할 수 있습니다."
        />
        <EmptyState
          icon={<ShieldCheck />}
          title="접근 권한이 없습니다"
          description="이 화면은 등록된 마스터 관리자 계정에만 열립니다. 일반 교사·행정 계정은 대시보드에서 업무를 사용할 수 있습니다."
          action={<Link to="/desk" className="btn btn-primary">대시보드로</Link>}
        />
      </div>
    );
  }

  const openCreate = () => {
    setEditing(null);
    setForm(DEFAULT_FORM);
    setPassword('');
    setFormError('');
    setFormOpen(true);
  };

  const openEdit = (user: ManagedUser) => {
    setEditing(user);
    setForm({
      email: user.email,
      displayName: user.displayName,
      role: user.role,
      department: user.department,
      schoolName: user.schoolName ?? '',
      district: user.district ?? '',
      active: user.active,
    });
    setPassword('');
    setFormError('');
    setFormOpen(true);
  };

  const setRole = (role: Role) => {
    setForm((current) => ({
      ...current,
      role,
      department:
        !current.department || current.department === roleDefaultDepartment(current.role)
          ? roleDefaultDepartment(role)
          : current.department,
    }));
  };

  const save = async () => {
    setFormError('');
    if (!form.email.trim() || !form.displayName.trim()) {
      setFormError('이메일과 이름을 입력해 주세요.');
      return;
    }
    if (password && password.length < 8) {
      setFormError('비밀번호를 입력할 경우 8자 이상이어야 합니다.');
      return;
    }
    setSaving(true);
    try {
      const nextUsers = editing?.isMaster
        ? await updateMasterProfile(editing.email, {
            displayName: form.displayName,
            department: form.department,
          })
        : editing
          ? await updateManagedUser(editing.email, {
              displayName: form.displayName,
              role: form.role,
              department: form.department,
              schoolName: form.schoolName ?? '',
              district: form.district ?? '',
              active: form.active,
              ...(password ? { password } : {}),
            })
          : await createManagedUser({
              ...form,
              email: form.email.trim().toLowerCase(),
              password: password || undefined,
            });
      setUsers(nextUsers);
      if (editing?.isMaster && session?.email?.toLowerCase() === editing.email.toLowerCase()) {
        const updated = nextUsers.find((user) => user.email === editing.email);
        if (updated) setAuthSession(updated);
      }
      setFormOpen(false);
      showToast({
        tone: 'success',
        title: editing?.isMaster
          ? '마스터 관리자 정보를 수정했습니다'
          : editing
            ? '사용자 정보를 수정했습니다'
            : '사용자를 추가했습니다',
        message: editing
          ? `${form.displayName} 선생님의 정보가 업데이트되었습니다.`
          : `${form.displayName} 선생님이 등록한 Google 계정으로 로그인할 수 있습니다.`,
      });
    } catch (err) {
      setFormError(
        err instanceof AdminApiError ? err.message : '사용자 정보를 저장하지 못했습니다.',
      );
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    try {
      const nextUsers = await deleteManagedUser(deleteTarget.email);
      setUsers(nextUsers);
      showToast({
        tone: 'success',
        title: '사용자를 삭제했습니다',
        message: `${deleteTarget.displayName} 선생님은 더 이상 로그인할 수 없습니다.`,
      });
      setDeleteTarget(null);
    } catch (err) {
      showToast({
        tone: 'danger',
        title: '사용자를 삭제하지 못했습니다',
        message: err instanceof AdminApiError ? err.message : '잠시 후 다시 시도해 주세요.',
      });
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="admin-users-page">
      <PageHeader
        eyebrow="마스터 관리자 · 사용자 관리"
        title="로그인할 수 있는 선생님을 관리합니다"
        description="등록된 Google 계정만 이 시스템에 로그인할 수 있습니다. 사용자를 추가하고 역할·부서·사용 여부를 관리하세요."
        actions={
          <>
            <Button variant="secondary" onClick={() => void load()} loading={loading} icon={<RefreshCw aria-hidden />}>
              새로고침
            </Button>
            <Button variant="primary" className="btn-pulse" onClick={openCreate} icon={<UserPlus aria-hidden />}>
              사용자 추가
            </Button>
          </>
        }
      />

      <div className="admin-user-summary">
        <div className="admin-user-stat">
          <span className="admin-stat-icon"><Users aria-hidden /></span>
          <div><strong>{stats.total}</strong><span>전체 사용자</span></div>
        </div>
        <div className="admin-user-stat">
          <span className="admin-stat-icon is-green"><CheckCircle2 aria-hidden /></span>
          <div><strong>{stats.active}</strong><span>로그인 가능</span></div>
        </div>
        <div className="admin-user-stat">
          <span className="admin-stat-icon is-teal"><Users aria-hidden /></span>
          <div><strong>{stats.teachers}</strong><span>교사</span></div>
        </div>
        <div className="admin-user-stat">
          <span className="admin-stat-icon is-navy"><Crown aria-hidden /></span>
          <div><strong>{stats.admins}</strong><span>관리자</span></div>
        </div>
      </div>

      <div className="admin-master-note">
        <Crown aria-hidden />
        <div>
          <strong>마스터 관리자</strong>
          <p>{masterEmails.join(', ') || 'ketarou85@gmail.com'} · Google 계정으로 로그인하면 이 화면에 들어올 수 있습니다.</p>
        </div>
        <Badge tone="gold">보호된 계정</Badge>
      </div>

      <Panel
        title="등록된 사용자"
        subtitle="사용자를 삭제하거나 사용 중지하면 다음 로그인부터 접근이 차단됩니다."
        actions={<Badge tone="muted">{filtered.length}명 표시</Badge>}
      >
        <div className="admin-toolbar">
          <div className="admin-search">
            <Search aria-hidden />
            <Input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="이름·이메일·부서 검색"
              aria-label="사용자 검색"
            />
          </div>
          <div className="filter-chips" role="group" aria-label="역할 필터">
            {(['all', 'teacher', 'staff', 'admin'] as const).map((role) => (
              <button
                key={role}
                type="button"
                className={roleFilter === role ? 'is-active' : ''}
                onClick={() => setRoleFilter(role)}
              >
                {role === 'all' ? '전체' : ROLE_META[role].label}
              </button>
            ))}
          </div>
        </div>

        {error && (
          <div className="form-error" role="alert">
            <AlertTriangle aria-hidden />
            <p>{error}</p>
            <Button variant="secondary" size="sm" onClick={() => void load()}>다시 시도</Button>
          </div>
        )}

        {loading ? (
          <div className="admin-user-loading">
            <RefreshCw className="spin" aria-hidden />
            <span>사용자 목록을 불러오는 중입니다</span>
          </div>
        ) : filtered.length ? (
          <div className="admin-user-table" role="table" aria-label="등록된 사용자 목록">
            <div className="admin-user-row admin-user-head" role="row">
              <span role="columnheader">사용자</span>
              <span role="columnheader">역할</span>
              <span role="columnheader">부서</span>
              <span role="columnheader">상태</span>
              <span role="columnheader">최근 로그인</span>
              <span role="columnheader">관리</span>
            </div>
            {filtered.map((user) => (
              <div key={user.email} className={`admin-user-row ${user.isMaster ? 'is-master' : ''}`} role="row">
                <div className="admin-user-person" role="cell">
                  <span className="admin-user-avatar" aria-hidden>{user.displayName.slice(0, 1)}</span>
                  <div>
                    <strong>
                      {user.displayName}
                      {user.isMaster && <Crown aria-label="마스터 관리자" />}
                    </strong>
                    <span>{user.email}</span>
                  </div>
                </div>
                <span role="cell" data-label="역할"><Badge tone={roleTone(user.role)}>{ROLE_META[user.role].label}</Badge></span>
                <span className="admin-user-department" role="cell" data-label="부서">{user.department || '—'}</span>
                <span role="cell" data-label="상태">
                  <Badge tone={user.active ? 'success' : 'danger'}>{user.active ? '사용' : '중지'}</Badge>
                </span>
                <span className="admin-user-date" role="cell" data-label="최근 로그인">
                  {user.lastLoginAt ? formatShortKorean(user.lastLoginAt.slice(0, 10)) : '로그인 전'}
                </span>
                <div className="admin-user-actions" role="cell" data-label="관리">
                  {user.isMaster ? (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(user)} icon={<Pencil aria-hidden />}>
                        수정
                      </Button>
                      <Badge tone="gold">보호</Badge>
                    </>
                  ) : (
                    <>
                      <Button variant="ghost" size="sm" onClick={() => openEdit(user)} icon={<Pencil aria-hidden />}>
                        수정
                      </Button>
                      <Button variant="ghost" size="sm" onClick={() => setDeleteTarget(user)} icon={<Trash2 aria-hidden />}>
                        삭제
                      </Button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <EmptyState
            icon={<Users />}
            title={users.length ? '검색 결과가 없습니다' : '아직 등록된 사용자가 없습니다'}
            description={users.length ? '검색어나 역할 필터를 바꿔 보세요.' : '사용자 추가로 선생님의 로그인 이메일을 등록하세요.'}
            action={<Button variant="primary" onClick={openCreate} icon={<Plus aria-hidden />}>사용자 추가</Button>}
          />
        )}
      </Panel>

      <div className="admin-user-help">
        <ShieldCheck aria-hidden />
        <p>
          사용자를 삭제하면 이 시스템의 로그인 계정과 접근 권한이 제거됩니다. Google 계정 자체는 삭제되지 않습니다.
          마스터 관리자 계정은 보호되어 수정·삭제할 수 없습니다.
        </p>
      </div>

      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing?.isMaster ? '마스터 관리자 정보 수정' : editing ? '사용자 정보 수정' : '로그인 사용자 추가'}
        description={editing?.isMaster ? '마스터 관리자의 이름과 부서만 수정할 수 있습니다. 이메일·역할·사용 여부는 보호됩니다.' : editing ? '이메일은 변경할 수 없습니다. 이름·역할·부서·소속·사용 여부를 수정합니다.' : '선생님이 Google 로그인에 사용할 이메일을 등록합니다.'}
        size="md"
        footer={
          <>
            <Button variant="secondary" onClick={() => setFormOpen(false)}>취소</Button>
            <Button variant="primary" onClick={() => void save()} loading={saving} icon={<UserPlus aria-hidden />}>
              {editing ? '수정 저장' : '사용자 추가'}
            </Button>
          </>
        }
      >
        {formError && (
          <div className="form-error" role="alert">
            <AlertTriangle aria-hidden />
            <p>{formError}</p>
          </div>
        )}
        <div className="admin-form-grid">
          <Field label="로그인 이메일" htmlFor="admin-user-email" required hint={editing ? '이메일은 변경할 수 없습니다.' : '이 Google 계정 이메일로 로그인합니다.'}>
            <Input
              id="admin-user-email"
              type="email"
              value={form.email}
              onChange={(event) => setForm((current) => ({ ...current, email: event.target.value }))}
              placeholder="teacher@school.kr"
              disabled={Boolean(editing)}
              autoComplete="off"
            />
          </Field>
          <Field label="이름" htmlFor="admin-user-name" required>
            <Input
              id="admin-user-name"
              value={form.displayName}
              onChange={(event) => setForm((current) => ({ ...current, displayName: event.target.value }))}
              placeholder="예: 김하늘"
            />
          </Field>
          <Field label="역할" htmlFor="admin-user-role" hint={ROLE_META[form.role].description}>
            <Select id="admin-user-role" value={form.role} onChange={(event) => setRole(event.target.value as Role)} disabled={Boolean(editing?.isMaster)}>
              <option value="teacher">교사</option>
              <option value="staff">부장·행정</option>
              <option value="admin">관리자</option>
            </Select>
          </Field>
          <Field label="부서" htmlFor="admin-user-department">
            <Input
              id="admin-user-department"
              value={form.department}
              onChange={(event) => setForm((current) => ({ ...current, department: event.target.value }))}
              placeholder="예: 3학년 담임"
            />
          </Field>
          {!editing?.isMaster && (
            <>
              <Field label="소속 학교" htmlFor="admin-user-school" hint="비워 두면 학교 기본 정보가 표시됩니다.">
                <Input
                  id="admin-user-school"
                  value={form.schoolName ?? ''}
                  onChange={(event) => setForm((current) => ({ ...current, schoolName: event.target.value }))}
                  placeholder="예: 한샘초등학교"
                />
              </Field>
              <Field label="소속 교육지원청" htmlFor="admin-user-district">
                <Input
                  id="admin-user-district"
                  value={form.district ?? ''}
                  onChange={(event) => setForm((current) => ({ ...current, district: event.target.value }))}
                  placeholder="예: 서울특별시동부교육지원청"
                />
              </Field>
            </>
          )}
          {!editing?.isMaster && (
            <Field
              label={editing ? '새 비밀번호 (선택)' : '기존 이메일 로그인용 비밀번호 (선택)'}
              htmlFor="admin-user-password"
              hint={
                editing
                  ? 'Google 로그인만 쓰면 비워 두세요. 기존 이메일 로그인 비밀번호를 바꿀 때만 입력합니다.'
                  : 'Google 로그인만 쓰면 비워 두세요. 기존 이메일 로그인도 허용할 때만 8자 이상 입력합니다.'
              }
              className="admin-password-field"
            >
              <Input
                id="admin-user-password"
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                autoComplete="new-password"
                placeholder={editing ? '변경하지 않으려면 비워 두세요' : '비워 두면 Google 로그인만 사용'}
              />
            </Field>
          )}
        </div>
        {!editing?.isMaster && (
          <Checkbox
            checked={form.active}
            onChange={(checked) => setForm((current) => ({ ...current, active: checked }))}
            label="로그인 허용"
            description="체크를 해제하면 이 사용자는 다음 로그인부터 접근할 수 없습니다."
          />
        )}
      </Modal>

      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="사용자를 삭제할까요?"
        description="이 시스템의 로그인 계정이 삭제됩니다. Google 계정 자체는 삭제되지 않습니다."
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteTarget(null)}>취소</Button>
            <Button variant="danger" onClick={() => void confirmDelete()} loading={deleting} icon={<Trash2 aria-hidden />}>
              삭제
            </Button>
          </>
        }
      >
        {deleteTarget && (
          <div className="admin-delete-target">
            <span className="admin-user-avatar" aria-hidden>{deleteTarget.displayName.slice(0, 1)}</span>
            <div><strong>{deleteTarget.displayName}</strong><span>{deleteTarget.email}</span></div>
          </div>
        )}
      </Modal>
    </div>
  );
}
