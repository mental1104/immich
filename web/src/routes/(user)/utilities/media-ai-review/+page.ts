import { getBaseUrl } from '@immich/sdk';
import { authenticate } from '$lib/utils/auth';
import { getFormatter } from '$lib/utils/i18n';
import type { PageLoad } from './$types';

/** 3.3.6 通过页面加载器沿用浏览器登录，读取当前用户的快照可用状态。 */
export const load = (async ({ fetch, url }) => {
  await authenticate(url);
  const base = getBaseUrl() + '/fork/media-ai-review';
  const response = await fetch(base + '/available', { credentials: 'same-origin' });
  const available = response.ok && (await response.json()).available === true;
  const $t = await getFormatter();
  return { available, snapshotUrl: base + '/snapshot', meta: { title: $t('media_ai_review') } };
}) satisfies PageLoad;
