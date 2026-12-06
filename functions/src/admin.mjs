import { getApps, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';
import { z } from 'zod';

if (!getApps().length) initializeApp();

const db = getFirestore();
const auth = getAuth();

const USERS = 'schoolWorkDeskUsers';
const ADMIN_AUDIT = 'schoolWorkDeskAdminAudit';
const MASTER_EMAILS = new Set(
  (process.env.MASTER_ADMIN_EMAILS ?? process.env.MASTER_ADMIN_EMAIL ?? 'ketarou85@gmail.com,ketarou85@dc.es.kr')
    .split(',')
    .map((value) => value.trim().toLowerCase())
    .filter(Boolean),
);

const EmailSchema = z.string().trim().toLowerCase().email().max(200);
const RoleSchema = z.enum(['teacher', 'staff', 'admin']);
const PasswordSchema = z.string().min(8, '비밀번호는 8자 이상이어야 합니다.').max(100);
const CreateUserSchema = z.object({
  email: EmailSchema,
  displayName: z.string().trim().min(1).max(80),
  role: RoleSchema,
  department: z.string().trim().max(80).default(''),
  active: z.boolean().default(true),
  password: PasswordSchema,
});
const UpdateUserSchema = z.object({
  displayName: z.string().trim().min(1).max(80).optional(),
  role: RoleSchema.optional(),
  department: z.string().trim().max(80).optional(),
  active: z.boolean().optional(),
  password: PasswordSchema.optional(),
});

class AdminError extends Error {
  constructor(code, message, status = 400) {
    super(message);
    this.name = 'AdminError';
    this.code = code;
    this.status = status;
  }
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'Content-Length': Buffer.byteLength(body),
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  });
  res.end(body);
}

function cors(res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Authorization, Content-Type');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
}

function isMasterEmail(email) {
  return MASTER_EMAILS.has(String(email ?? '').toLowerCase());
}

function defaultDepartment(role) {
  if (role === 'admin') return '관리자';
  if (role === 'staff') return '교무행정실';
  return '교사';
}

function serialize(email, data) {
  return {
    id: email,
    email,
    displayName: data.displayName,
    role: data.role,
    department: data.department ?? defaultDepartment(data.role),
    active: Boolean(data.active),
    isMaster: isMasterEmail(email),
    uid: data.uid ?? undefined,
    createdAt: data.createdAt ?? '',
    updatedAt: data.updatedAt ?? '',
    lastLoginAt: data.lastLoginAt ?? undefined,
  };
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object' && !Buffer.isBuffer(req.body)) return req.body;
  if (typeof req.body === 'string' && req.body.trim()) return JSON.parse(req.body);
  if (Buffer.isBuffer(req.rawBody) && req.rawBody.length) return JSON.parse(req.rawBody.toString('utf8'));
  if (typeof req.rawBody === 'string' && req.rawBody.trim()) return JSON.parse(req.rawBody);
  const chunks = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size > 256 * 1024) throw new AdminError('REQUEST_TOO_LARGE', '요청이 너무 큽니다.', 413);
    chunks.push(chunk);
  }
  const raw = Buffer.concat(chunks).toString('utf8');
  if (!raw) return {};
  return JSON.parse(raw);
}

async function touchUser(email, decoded, { login = false } = {}) {
  const ref = db.collection(USERS).doc(email);
  const doc = await ref.get();
  const now = new Date().toISOString();
  const master = isMasterEmail(email);

  if (!doc.exists) {
    if (!master) {
      throw new AdminError(
        'NOT_REGISTERED',
        '등록되지 않은 계정입니다. 마스터 관리자에게 사용자 추가를 요청해 주세요.',
        403,
      );
    }
    const data = {
      email,
      displayName: decoded.name?.trim() || '마스터 관리자',
      role: 'admin',
      department: '관리자',
      active: true,
      isMaster: true,
      uid: decoded.uid,
      createdAt: now,
      updatedAt: now,
      lastLoginAt: login ? now : '',
      createdBy: email,
    };
    await ref.set(data);
    return { email, ...data };
  }

  const data = doc.data();
  if (master) {
    const patch = {
      email,
      role: 'admin',
      active: true,
      isMaster: true,
      uid: decoded.uid,
      displayName: data.displayName?.trim() || decoded.name?.trim() || '마스터 관리자',
      department: data.department?.trim() || '관리자',
      updatedAt: now,
      ...(login ? { lastLoginAt: now } : {}),
    };
    await ref.set(patch, { merge: true });
    return { email, ...data, ...patch };
  }

  if (data.active !== true) {
    throw new AdminError('ACCOUNT_INACTIVE', '사용이 중지된 계정입니다. 마스터 관리자에게 문의해 주세요.', 403);
  }

  const patch = {
    email,
    uid: decoded.uid,
    ...(login ? { lastLoginAt: now } : {}),
  };
  if (login) await ref.set(patch, { merge: true });
  return { email, ...data, ...patch };
}

async function authenticate(req) {
  const header = String(req.headers.authorization ?? '');
  if (!header.startsWith('Bearer ')) {
    throw new AdminError('AUTH_REQUIRED', '로그인이 필요합니다.', 401);
  }
  let decoded;
  try {
    decoded = await auth.verifyIdToken(header.slice(7).trim());
  } catch {
    throw new AdminError('AUTH_INVALID', '로그인 정보가 만료되었습니다. 다시 로그인해 주세요.', 401);
  }
  const email = String(decoded.email ?? '').trim().toLowerCase();
  if (!email) throw new AdminError('AUTH_EMAIL_REQUIRED', '이메일이 있는 계정만 사용할 수 있습니다.', 403);
  if (decoded.email_verified === false) {
    throw new AdminError('AUTH_EMAIL_UNVERIFIED', '이메일 인증이 필요합니다.', 403);
  }
  return { decoded, email };
}

async function listUsers() {
  const snapshot = await db.collection(USERS).get();
  return snapshot.docs
    .map((doc) => serialize(doc.id, doc.data()))
    .sort((a, b) => {
      if (a.isMaster !== b.isMaster) return a.isMaster ? -1 : 1;
      if (a.active !== b.active) return a.active ? -1 : 1;
      return a.displayName.localeCompare(b.displayName, 'ko');
    });
}

async function audit(actor, action, targetEmail, detail) {
  await db.collection(ADMIN_AUDIT).add({
    actor,
    action,
    targetEmail,
    detail,
    createdAt: new Date().toISOString(),
  });
}

async function findAuthUser(email) {
  try {
    return await auth.getUserByEmail(email);
  } catch (error) {
    if (error && typeof error === 'object' && 'code' in error && error.code === 'auth/user-not-found') return null;
    throw error;
  }
}

async function upsertAuthUser(email, input) {
  const existing = await findAuthUser(email);
  if (existing) {
    const patch = {
      displayName: input.displayName,
      disabled: input.active === false,
      emailVerified: true,
      ...(input.password ? { password: input.password } : {}),
    };
    return auth.updateUser(existing.uid, patch);
  }
  if (!input.password) {
    throw new AdminError('PASSWORD_REQUIRED', '처음 등록하는 사용자는 초기 비밀번호가 필요합니다.', 400);
  }
  return auth.createUser({
    email,
    password: input.password,
    displayName: input.displayName,
    emailVerified: true,
    disabled: input.active === false,
  });
}

async function revokeIfPossible(email, data) {
  if (!data?.uid) return;
  try {
    await auth.revokeRefreshTokens(data.uid);
  } catch (error) {
    console.warn('[admin] revoke failed', email, error instanceof Error ? error.message : error);
  }
}

async function handleSession(req, res) {
  const { decoded, email } = await authenticate(req);
  const profile = await touchUser(email, decoded, { login: true });
  sendJson(res, 200, { user: serialize(email, profile) });
}

async function handleUsers(req, res, actorEmail) {
  if (req.method === 'GET') {
    sendJson(res, 200, { users: await listUsers(), masterEmails: [...MASTER_EMAILS] });
    return;
  }
  if (req.method !== 'POST') {
    throw new AdminError('METHOD_NOT_ALLOWED', '지원하지 않는 요청입니다.', 405);
  }

  const body = await readJsonBody(req);
  const action = String(body.action ?? '');
  if (action === 'list') {
    sendJson(res, 200, { users: await listUsers(), masterEmails: [...MASTER_EMAILS] });
    return;
  }

  if (action === 'create') {
    const parsed = CreateUserSchema.safeParse(body.user);
    if (!parsed.success) throw new AdminError('VALIDATION', '사용자 정보를 확인해 주세요.', 400);
    const input = parsed.data;
    if (isMasterEmail(input.email)) throw new AdminError('MASTER_PROTECTED', '마스터 관리자는 수정할 수 없습니다.', 403);
    const ref = db.collection(USERS).doc(input.email);
    if ((await ref.get()).exists) throw new AdminError('USER_EXISTS', '이미 등록된 이메일입니다.', 409);
    const authUser = await upsertAuthUser(input.email, input);
    const now = new Date().toISOString();
    const data = {
      email: input.email,
      displayName: input.displayName,
      role: input.role,
      department: input.department || defaultDepartment(input.role),
      active: input.active,
      isMaster: false,
      uid: authUser.uid,
      createdAt: now,
      updatedAt: now,
      createdBy: actorEmail,
    };
    await ref.set(data);
    await audit(actorEmail, 'create', input.email, `${input.displayName} · ${input.role}`);
    sendJson(res, 200, { users: await listUsers() });
    return;
  }

  const targetEmail = EmailSchema.parse(String(body.email ?? ''));
  const ref = db.collection(USERS).doc(targetEmail);
  const doc = await ref.get();
  if (!doc.exists) throw new AdminError('USER_NOT_FOUND', '사용자를 찾지 못했습니다.', 404);
  if (isMasterEmail(targetEmail)) throw new AdminError('MASTER_PROTECTED', '마스터 관리자는 수정할 수 없습니다.', 403);

  if (action === 'update') {
    const parsed = UpdateUserSchema.safeParse(body.patch);
    if (!parsed.success) throw new AdminError('VALIDATION', '수정할 사용자 정보를 확인해 주세요.', 400);
    const { password, ...profilePatch } = parsed.data;
    const authUser = await upsertAuthUser(targetEmail, {
      displayName: parsed.data.displayName ?? doc.data()?.displayName ?? targetEmail,
      active: parsed.data.active ?? doc.data()?.active !== false,
      password,
    });
    const patch = {
      ...profilePatch,
      uid: authUser.uid,
      updatedAt: new Date().toISOString(),
    };
    await ref.set(patch, { merge: true });
    if (patch.active === false || patch.role || password) await revokeIfPossible(targetEmail, { ...doc.data(), uid: authUser.uid });
    await audit(actorEmail, 'update', targetEmail, Object.entries(parsed.data).map(([key, value]) => `${key}=${value}`).join(' · '));
    sendJson(res, 200, { users: await listUsers() });
    return;
  }

  if (action === 'delete') {
    await revokeIfPossible(targetEmail, doc.data());
    const authUser = await findAuthUser(targetEmail);
    if (authUser) {
      try {
        await auth.deleteUser(authUser.uid);
      } catch (error) {
        console.warn('[admin] auth delete failed', targetEmail, error instanceof Error ? error.message : error);
      }
    }
    await ref.delete();
    await audit(actorEmail, 'delete', targetEmail, doc.data()?.displayName ?? targetEmail);
    sendJson(res, 200, { users: await listUsers() });
    return;
  }

  throw new AdminError('UNKNOWN_ACTION', '알 수 없는 작업입니다.', 400);
}

export async function handleAdminRequest(req, res) {
  cors(res);
  if (req.method === 'OPTIONS') {
    res.writeHead(204);
    res.end();
    return;
  }
  try {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (path === '/api/session') {
      if (req.method !== 'GET') throw new AdminError('METHOD_NOT_ALLOWED', '지원하지 않는 요청입니다.', 405);
      await handleSession(req, res);
      return;
    }
    if (path === '/api/admin/users' || path.startsWith('/api/admin/users/')) {
      const { decoded, email } = await authenticate(req);
      const profile = await touchUser(email, decoded, { login: false });
      if (!profile.isMaster && !isMasterEmail(email)) {
        throw new AdminError('FORBIDDEN', '마스터 관리자만 접근할 수 있습니다.', 403);
      }
      await handleUsers(req, res, email);
      return;
    }
    throw new AdminError('NOT_FOUND', '요청한 API를 찾지 못했습니다.', 404);
  } catch (error) {
    if (error instanceof AdminError) {
      sendJson(res, error.status, { error: { code: error.code, message: error.message } });
      return;
    }
    if (error instanceof z.ZodError) {
      const message = error.issues?.[0]?.message ?? '입력 값을 확인해 주세요.';
      sendJson(res, 400, { error: { code: 'VALIDATION', message } });
      return;
    }
    if (error && typeof error === 'object' && 'code' in error && String(error.code).startsWith('auth/')) {
      const code = String(error.code);
      const message =
        code === 'auth/email-already-exists'
          ? '이미 Firebase 로그인 계정이 있는 이메일입니다.'
          : code === 'auth/invalid-password'
            ? '비밀번호는 8자 이상이어야 합니다.'
            : 'Firebase 로그인 계정을 처리하지 못했습니다.';
      sendJson(res, 400, { error: { code: 'AUTH_USER_FAILED', message } });
      return;
    }
    console.error('[admin] unhandled', error instanceof Error ? error.message : error);
    sendJson(res, 500, { error: { code: 'ADMIN_FAILED', message: '관리자 요청을 처리하지 못했습니다.' } });
  }
}

export { MASTER_EMAILS, isMasterEmail };
