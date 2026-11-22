<script lang="ts">
  import Albums from '$lib/components/album-page/AlbumsList.svelte';
  import UserPageLayout from '$lib/components/layouts/UserPageLayout.svelte';
  import { AlbumFilter, AlbumGroupBy, albumViewSettings } from '$lib/stores/preferences.store';
  import { t } from 'svelte-i18n';
  import type { PageData } from './$types';

  /** data 是鉴权加载器返回的本人待整理相簿与页面标题。 */
  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();
  // 入口始终展示本人待整理相簿，不让普通相簿的共享筛选或折叠分组隐藏此处内容。
  const settings = $derived({ ...$albumViewSettings, filter: AlbumFilter.Owned, groupBy: AlbumGroupBy.None });
</script>

<UserPageLayout title={data.meta.title}>
  <p class="mb-4 text-sm text-gray-500 dark:text-gray-400">{$t('pending_albums_description')}</p>
  <Albums ownedAlbums={data.albums} userSettings={settings} allowEdit>
    {#snippet empty()}
      <p class="mt-10 text-center text-gray-500 dark:text-gray-400">{$t('pending_albums_empty')}</p>
    {/snippet}
  </Albums>
</UserPageLayout>
