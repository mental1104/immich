<script lang="ts">
  import UserPageLayout from '$lib/components/layouts/UserPageLayout.svelte';
  import { t } from 'svelte-i18n';
  import type { PageData } from './$types';

  /** 由经登录校验的路由提供页面标题。 */
  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();
</script>

<UserPageLayout title={data.meta.title} scrollbar={false}>
  {#if data.available}
    <!-- 内容只在沙箱内执行，不共享 Immich 的脚本权限或账户存储。 -->
    <iframe
      class="block h-full min-h-80 w-full rounded-xl border-0"
      title={data.meta.title}
      sandbox="allow-scripts"
      referrerpolicy="no-referrer"
      src={data.snapshotUrl}
    ></iframe>
  {:else}
    <p class="p-6 text-sm text-gray-600 dark:text-gray-300">{$t('media_ai_review_unavailable')}</p>
  {/if}
</UserPageLayout>
