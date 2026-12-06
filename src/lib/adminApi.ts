import { auth } from './firebaseAuth';
import { STATIC_DEMO } from './deployment';
import type { ManagedUser, Role, SchoolAffiliation } from '../types';

const REMOTE_ADMIN_API = 'https://school-work-desk-app.web.app';

function resolveBase(): string {
  const configured = (import.meta.env.VITE_AUTH_API_BASE as string | undefined)?.trim();
  if (configured) return configured.replace(/\/+$/, '');
  if (STATIC_DEMO) return '';
  if (import.meta.env.DEV) return REMOTE_ADMIN_API;
  return '';
}

const API_BASE = resolveBase();

export class AdminApiError extends Error {
  code: string;
  status: number;

  constructor(code: string, message: string, status = 0) {
    super(message);
    this.name = 'AdminApiError';
    this.code = code;
    this.status = status;
  }
}

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new AdminApiError('AUTH_REQUIRED', 'Google 로그인이 필요합니다.', 401);
  }
  const token = await user.getIdToken();
  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, {
      ...options,
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        Authorization: `Bearer ${token}`,
        ...(options.headers ?? {}),
      },
    });
  } catch {
    throw new AdminApiError('NETWORK', '관리자 서버에 연결하지 못했습니다.', 503);
  }
  const payload = (await response.json().catch(() => null)) as
    | (T & { error?: { code?: string; message?: string } })
    | null;
  if (!response.ok) {
    throw new AdminApiError(
      payload?.error?.code ?? 'ADMIN_FAILED',
      payload?.error?.message ?? '관리자 요청을 처리하지 못했습니다.',
      response.status,
    );
  }
  if (!payload) throw new AdminApiError('ADMIN_BAD_RESPONSE', '관리자 서버 응답을 읽지 못했습니다.', 502);
  return payload;
}

export async function fetchSession(): Promise<ManagedUser> {
  const result = await request<{ user: ManagedUser }>('/api/session');
  return result.user;
}

export async function fetchManagedUsers(): Promise<{ users: ManagedUser[]; masterEmails: string[] }> {
  return request<{ users: ManagedUser[]; masterEmails: string[] }>('/api/admin/users', { method: 'GET' });
}

export interface WorkspaceSchool {
  name: string;
  district: string;
  updatedAt?: string;
  updatedBy?: string;
  source?: 'firestore' | 'default';
}

export interface WorkspaceContext {
  school: WorkspaceSchool;
  mine: SchoolAffiliation;
}

export async function fetchWorkspace(): Promise<WorkspaceContext> {
  return request<WorkspaceContext>('/api/workspace');
}

export async function updateMyAffiliation(input: SchoolAffiliation): Promise<WorkspaceContext> {
  return request<WorkspaceContext>('/api/workspace', {
    method: 'POST',
    body: JSON.stringify({ scope: 'user', ...input }),
  });
}

export async function updateWorkspaceSchool(
  input: Pick<WorkspaceSchool, 'name' | 'district'>,
): Promise<WorkspaceContext> {
  return request<WorkspaceContext>('/api/workspace', {
    method: 'POST',
    body: JSON.stringify({ scope: 'workspace', ...input }),
  });
}

export interface ManagedUserInput {
  email: string;
  displayName: string;
  role: Role;
  department: string;
  schoolName?: string;
  district?: string;
  active: boolean;
  password?: string;
}

export async function createManagedUser(input: ManagedUserInput): Promise<ManagedUser[]> {
  const result = await request<{ users: ManagedUser[] }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ action: 'create', user: input }),
  });
  return result.users;
}

export async function updateManagedUser(
  email: string,
  patch: Partial<Omit<ManagedUserInput, 'email'>>,
): Promise<ManagedUser[]> {
  const result = await request<{ users: ManagedUser[] }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ action: 'update', email, patch }),
  });
  return result.users;
}

export async function updateMasterProfile(
  email: string,
  patch: { displayName: string; department: string },
): Promise<ManagedUser[]> {
  const result = await request<{ users: ManagedUser[] }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ action: 'updateMaster', email, patch }),
  });
  return result.users;
}

export async function deleteManagedUser(email: string): Promise<ManagedUser[]> {
  const result = await request<{ users: ManagedUser[] }>('/api/admin/users', {
    method: 'POST',
    body: JSON.stringify({ action: 'delete', email }),
  });
  return result.users;
}
