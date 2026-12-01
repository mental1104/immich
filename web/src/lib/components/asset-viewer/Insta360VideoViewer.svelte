<script lang="ts">
  import VideoPanoramaViewer from '#lib/components/asset-viewer/VideoPanoramaViewer.svelte';
  import { getAssetMediaUrl, getAssetPlaybackUrl } from '#lib/utils.ts';
  import { getBaseUrl, type AssetResponseDto } from '@immich/sdk';
  import { Icon, LoadingSpinner } from '@immich/ui';
  import { mdiPlay } from '@mdi/js';
  import { onDestroy } from 'svelte';
  import { t } from 'svelte-i18n';

  /** 原始 INSV 的显式播放门禁；组件挂载只显示封面，不创建视频或请求生成接口。 */
  interface Props {
    asset: AssetResponseDto;
    onVideoStarted?: () => void;
  }
  let { asset, onVideoStarted }: Props = $props();
  let previewState = $state<'idle' | 'processing' | 'ready' | 'failed'>('idle');
  let busy = $state(false);
  let request: AbortController | undefined;
  let timer: ReturnType<typeof setTimeout> | undefined;

  /** @param suffix 可选 HLS 清单路径。@returns 保留应用基路径与共享链接凭据的同源地址。 */
  function endpoint(suffix = ''): string {
    const query = getAssetPlaybackUrl({ id: asset.id }).split('?', 2)[1];
    return `${getBaseUrl()}/fork/insta360-preview/${asset.id}/stream${suffix}${query ? '?' + query : ''}`;
  }

  /**
  只有点击播放或失败后的重试调用；轮询 GET 不会启动新任务，切换资产时中止网络轮询。
  @returns 首批分片就绪后挂载自适应播放器，不等待整段生成；错误保留显式重试入口。
  */
  async function play(): Promise<void> {
    if (previewState === 'processing') return;
    request?.abort();
    const controller = new AbortController();
    request = controller;
    previewState = 'processing';
    busy = false;
    try {
      let method = 'POST';
      while (!controller.signal.aborted) {
        const response = await fetch(endpoint(), { method, signal: controller.signal });
        if (!response.ok) {
          busy = response.status === 503;
          throw new Error('Panorama preview unavailable');
        }
        const result = await response.json();
        if (result.state === 'ready') {
          previewState = 'ready';
          onVideoStarted?.();
          return;
        }
        if (result.state !== 'processing') throw new Error('Panorama preview failed');
        method = 'GET';
        await new Promise<void>((resolve) => {
          timer = setTimeout(resolve, 500);
        });
      }
    } catch {
      if (!controller.signal.aborted) previewState = 'failed';
    }
  }

  /** 关闭页面只停止客户端等待；已启动的单个任务继续完成缓存，重新打开后可复用。 */
  onDestroy(() => {
    request?.abort();
    clearTimeout(timer);
  });
</script>

{#if previewState === 'ready'}
  <VideoPanoramaViewer {asset} sourceUrl={endpoint('/master.m3u8')} autoPlay />
{:else}
  <div class="relative flex size-full items-center justify-center bg-black">
    <img src={getAssetMediaUrl({ id: asset.id })} alt="" class="absolute size-full object-contain" />
    <div class="z-10 flex max-w-lg flex-col items-center gap-4 rounded-xl bg-black/70 p-6 text-center text-white">
      {#if previewState === 'processing'}
        <LoadingSpinner />
        <p role="status">{$t('panorama_preparing_stream')}</p>
      {:else}
        {#if previewState === 'failed'}
          <p role="alert">{busy ? $t('panorama_prepare_busy') : $t('errors.unable_to_play_video')}</p>
        {/if}
        <button
          type="button"
          class="rounded-full bg-white/20 p-5 hover:bg-white/30"
          aria-label={$t('play')}
          onclick={play}
        >
          <Icon icon={mdiPlay} size="48" />
        </button>
      {/if}
    </div>
  </div>
{/if}
