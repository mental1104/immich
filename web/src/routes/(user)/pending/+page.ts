import { getAllAlbums } from '@immich/sdk';
import { authenticate } from '$lib/utils/auth';
import { getFormatter } from '$lib/utils/i18n';
import type { PageLoad } from './$types';

/** url 为当前页面地址；鉴权后只加载本人待整理相簿，返回相簿和标题，失败沿用路由错误处理。 */
export const load = (async ({ url }) => {
  await authenticate(url);
  const ownedAlbums = await getAllAlbums({ isOwned: true });
  const albums = ownedAlbums.filter((album) => album.customGroupName?.trim() === '待整理');
  const $t = await getFormatter();
  return { albums, meta: { title: $t('pending_albums') } };
}) satisfies PageLoad;
