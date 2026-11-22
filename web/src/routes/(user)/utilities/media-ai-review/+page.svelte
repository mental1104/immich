<script lang="ts">
  import UserPageLayout from '$lib/components/layouts/UserPageLayout.svelte';
  import { t } from 'svelte-i18n';
  import type { PageData } from './$types';

  /** data 为当前登录账号的快照可用状态、同源地址与标题，不含其他用户快照。 */
  interface Props {
    data: PageData;
  }

  let { data }: Props = $props();
</script>

<UserPageLayout title={data.meta.title} scrollbar={false}>
  {#if data.available}
    <!-- 与当前生产页面一致：脚本只在不共享账户存储的沙箱内运行。 -->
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
