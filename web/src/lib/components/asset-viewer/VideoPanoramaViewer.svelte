<script lang="ts">
  import { getAssetPlaybackUrl, getAssetUrl } from '#lib/utils.ts';
  import type { AssetResponseDto } from '@immich/sdk';
  import { LoadingSpinner } from '@immich/ui';
  import { t } from 'svelte-i18n';
  import { fade } from 'svelte/transition';

  interface Props {
    asset: AssetResponseDto;
    assetId?: string;
    playOriginalVideo?: boolean;
    sourceUrl?: string;
    autoPlay?: boolean;
  }

  const { asset, assetId, playOriginalVideo = false, sourceUrl, autoPlay = false }: Props = $props();
  const playbackId = $derived(assetId ?? asset.id);
  const originalSource = $derived(getAssetUrl({ asset: { ...asset, id: playbackId }, forceOriginal: true })!);

  const modules = Promise.all([
    import('./PhotoSphereViewerAdapter.svelte').then((module) => module.default),
    import('./PanoramaVideoAdapter.ts').then((module) => module.PanoramaVideoAdapter),
    import('@photo-sphere-viewer/video-plugin').then((module) => module.VideoPlugin),
    import('@photo-sphere-viewer/video-plugin/index.css'),
  ]);
</script>

<div transition:fade={{ duration: 150 }} class="flex h-full place-content-center place-items-center select-none">
  {#await modules}
    <LoadingSpinner />
  {:then [PhotoSphereViewer, adapter, videoPlugin]}
    <PhotoSphereViewer
      panorama={{
        source: sourceUrl ?? (playOriginalVideo ? originalSource : getAssetPlaybackUrl({ id: playbackId })),
      }}
      originalPanorama={sourceUrl ? undefined : { source: originalSource }}
      plugins={[videoPlugin]}
      adapter={[adapter, { fallbackSource: sourceUrl ?? originalSource, autoplay: autoPlay }]}
      navbar
    />
  {:catch}
    {$t('errors.failed_to_load_asset')}
  {/await}
</div>
