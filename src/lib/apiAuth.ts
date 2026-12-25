import { auth, currentIdToken } from './firebaseAuth';

/** AI·HWPX 요청에 붙일 로그인 정보. 로그인 전이면 비워 두고, 거절은 서버가 판단한다. */
export async function authHeaders(): Promise<Record<string, string>> {
  await auth.authStateReady();
  const token = await currentIdToken();
  return token ? { Authorization: `Bearer ${token}` } : {};
}
