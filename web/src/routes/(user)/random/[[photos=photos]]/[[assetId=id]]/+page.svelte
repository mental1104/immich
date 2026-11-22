<script lang="ts">
  import UserPageLayout from '$lib/components/layouts/UserPageLayout.svelte';
  import GalleryViewer from '$lib/components/shared-components/gallery-viewer/GalleryViewer.svelte';
  import AssetSelectControlBar from '$lib/components/timeline/AssetSelectControlBar.svelte';
  import { assetMultiSelectManager } from '$lib/managers/asset-multi-select-manager.svelte';
  import { getAssetBulkActions } from '$lib/services/asset.service';
  import { ActionButton, Button } from '@immich/ui';
  import { mdiShuffleVariant } from '@mdi/js';
  import { t } from 'svelte-i18n';
  import { onMount } from 'svelte';
  import { AssetTypeEnum, AssetVisibility, searchRandom, type AssetResponseDto } from '@immich/sdk';
  import { handleError } from '$lib/utils/handle-error';

  let isLoading = $state(false);
  let hasLoaded = $state(false);
  let viewport = $state({ width: 0, height: 0 });
  let scrollTop = $state(0);
  let scrollContainer = $state<HTMLDivElement>();
  let assets = $state<AssetResponseDto[]>([]);

  /** event 来自当前内部滚动容器；同步偏移供网格计算可见缩略图，无返回值。 */
  const handleScroll = (event: Event & { currentTarget: HTMLDivElement }) => {
    scrollTop = event.currentTarget.scrollTop;
  };

  /** 无参数；串行抽取一批可见照片。失败保留旧批次并显示已有错误提示，不写入图库。 */
  const refresh = async () => {
    if (isLoading) return;
    isLoading = true;
    assetMultiSelectManager.clear();
    scrollTop = 0;
    scrollContainer?.scrollTo({ top: 0 });
    try {
      assets = await searchRandom({
        randomSearchDto: {
          type: AssetTypeEnum.Image,
          visibility: AssetVisibility.Timeline,
          size: 60,
          withDeleted: false,
        },
      });
      hasLoaded = true;
    } catch (error) {
      handleError(error, $t('errors.something_went_wrong'));
    } finally {
      isLoading = false;
    }
  };

  // 同一路由的查看器往返复用组件，只在首次进入和用户换批时抽取。
  onMount(() => {
    void refresh();
  });
</script>

<UserPageLayout title={$t('random_photos')} hideNavbar={assetMultiSelectManager.selectionActive} scrollbar={false}>
  {#snippet buttons()}
    <Button leadingIcon={mdiShuffleVariant} disabled={isLoading} onclick={refresh}>{$t('shuffle_photos')}</Button>
  {/snippet}
  <div
    class="h-full overflow-y-auto"
    bind:this={scrollContainer}
    bind:clientHeight={viewport.height}
    onscroll={handleScroll}
  >
    <div bind:clientWidth={viewport.width}>
      <GalleryViewer bind:assets assetInteraction={assetMultiSelectManager} {viewport} {scrollTop} onReload={refresh} />
      {#if hasLoaded && assets.length === 0}<p class="mt-10 text-center">{$t('no_assets_message')}</p>{/if}
    </div>
  </div>
</UserPageLayout>

{#if assetMultiSelectManager.selectionActive}
  <AssetSelectControlBar>
    {const actions = $derived(getAssetBulkActions($t))}
    <ActionButton action={actions.AddToAlbum} />
    <ActionButton action={actions.CreateSharedLink} />
  </AssetSelectControlBar>
{/if}
