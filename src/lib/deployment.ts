export const STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === '1';

export const REPO_URL = 'https://github.com/WBmaker2/school-work-desk';

export const DEPLOY_URL = 'https://wbmaker2.github.io/school-work-desk/';

export const LOCAL_RUN_HINT = 'HWPX 변환은 Node 서버가 필요합니다. 저장소를 내려받아 npm install 후 npm run dev로 실행해 주세요.';

export const STATIC_HWPX_MESSAGE = `정적 데모에서는 HWPX 변환 서버를 사용할 수 없습니다. ${LOCAL_RUN_HINT}`;

export function assetUrl(path: string): string {
  const clean = path.replace(/^\/+/, '');
  return `${import.meta.env.BASE_URL}${clean}`;
}

export function assertHwpxAvailable(): void {
  if (STATIC_DEMO) throw new Error(STATIC_HWPX_MESSAGE);
}
