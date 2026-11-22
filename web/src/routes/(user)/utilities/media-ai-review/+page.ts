import { getBaseUrl } from '@immich/sdk';
import { authenticate } from '$lib/utils/auth';
import { getFormatter } from '$lib/utils/i18n';
import type { PageLoad } from './$types';

/** fetch 为同源页面请求，url 为当前地址；保留生产已有的鉴权快照检查，不启动任何 AI 任务。 */
export const load = (async ({ fetch, url }) => {
  await authenticate(url);
  const base = `${getBaseUrl()}/fork/media-ai-review`;
  const response = await fetch(`${base}/available`, { credentials: 'same-origin' });
  const available = response.ok && (await response.json()).available === true;
  const $t = await getFormatter();
  return { available, snapshotUrl: `${base}/snapshot`, meta: { title: $t('media_ai_review') } };
}) satisfies PageLoad;
