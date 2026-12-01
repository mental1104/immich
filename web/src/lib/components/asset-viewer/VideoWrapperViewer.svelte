<script lang="ts">
  import VideoNativeViewer from '#lib/components/asset-viewer/VideoNativeViewer.svelte';
  import VideoPanoramaViewer from '#lib/components/asset-viewer/VideoPanoramaViewer.svelte';
  import { usePanoramaVideo, type VideoProjectionOverride } from '#lib/components/asset-viewer/video-projection.ts';
  import type { AssetResponseDto } from '@immich/sdk';
  import { t } from 'svelte-i18n';

  interface Props {
    asset: AssetResponseDto;
    assetId?: string;
    projectionType: string | null | undefined;
    cacheKey: string | null;
    loopVideo: boolean;
    playOriginalVideo: boolean;
    extendedControls?: boolean;
    onClose?: () => void;
    onPreviousAsset?: () => void;
    onNextAsset?: () => void;
    onVideoEnded?: () => void;
    onVideoStarted?: () => void;
  }

  let {
    asset,
    assetId,
    projectionType,
    cacheKey,
    loopVideo,
    playOriginalVideo,
    extendedControls = false,
    onPreviousAsset,
    onClose,
    onNextAsset,
    onVideoEnded,
    onVideoStarted,
  }: Props = $props();

  const effectiveAssetId = $derived(assetId ?? asset.id);
  // 按实际播放资源保存选择，切换照片或 Live Photo 视频时不会沿用上一个资源的手动模式。
  let panoramaOverride = $state<VideoProjectionOverride>();
  const panoramaEnabled = $derived(
    usePanoramaVideo(effectiveAssetId, projectionType, panoramaOverride, asset.type === 'VIDEO' ? asset : undefined),
  );
  // INSV 沿用视频播放端点；切换投影只控制显示，不代替双鱼眼拼接。
  const canTogglePanorama = $derived(/\.(mp4|insv)$/i.test(asset.originalFileName));

  /** 切换当前 MP4 或 INSV 的显示投影；只影响本地查看器，不写入资产元数据。 */
  const togglePanorama = () => {
    panoramaOverride = { id: effectiveAssetId, enabled: !panoramaEnabled };
  };
</script>

{#if canTogglePanorama}
  <button
    type="button"
    class="absolute top-20 right-4 z-10 rounded-lg bg-black/70 px-3 py-2 text-white"
    aria-pressed={panoramaEnabled}
    onclick={togglePanorama}
  >
    {$t('panorama')}
  </button>
{/if}

{#if panoramaEnabled}
  {#key effectiveAssetId}
    <VideoPanoramaViewer {asset} assetId={effectiveAssetId} {playOriginalVideo} />
  {/key}
{:else}
  <VideoNativeViewer
    {loopVideo}
    {cacheKey}
    {asset}
    assetId={effectiveAssetId}
    {playOriginalVideo}
    {extendedControls}
    {onPreviousAsset}
    {onNextAsset}
    {onVideoEnded}
    {onVideoStarted}
    {onClose}
  />
{/if}
