import Hls from 'hls.js';

/** 查看器独占的媒体和释放入口，不把 HLS 会话或视频元素跨查看器共享。 */
export interface PanoramaVideoSource {
  readonly video: HTMLVideoElement;
  dispose(): void;
}

/**
创建普通视频或自适应 HLS 媒体；生成请求仍由外层点击门禁负责。
@param source 已鉴权的播放 URL，不接受命令或本地文件路径。
@param maximumHeight 可选解码档位上限，软件视口使用较小档位以限制客户端开销。
@param onProgress 可选媒体进度回调，参数为播放秒数及是否正在播放；仅供点击后的窗口请求使用。
@returns 归调用者独占的视频与释放入口；无可用 HLS 解码器时抛错。
*/
export function createPanoramaVideoSource(
  source: string,
  maximumHeight?: number,
  onProgress?: (seconds: number, playing: boolean) => void,
): PanoramaVideoSource {
  const video = document.createElement('video');
  video.crossOrigin = 'anonymous';
  video.setAttribute('playsinline', '');
  video.preload = 'auto';
  video.muted = true;
  let stream: Hls | undefined;
  let disposed = false;
  const events = new AbortController();
  if (onProgress) {
    /** @returns 上报本媒体的真实时钟，不模拟播放位置，不发出网络请求。 */
    const update = () => onProgress(video.currentTime, !video.paused && !video.ended);
    for (const name of ['play', 'pause', 'timeupdate', 'ended'])
      video.addEventListener(name, update, { signal: events.signal });
  }
  /** @returns 终止分片请求并释放媒体；不修改原片或服务端缓存。 */
  const dispose = () => {
    if (disposed) return;
    disposed = true;
    events.abort();
    stream?.destroy();
    video.pause();
    video.removeAttribute('src');
    video.load();
  };
  if (/\.m3u8(?:[?#]|$)/i.test(source)) {
    // Chromium 的原生 HLS 对增长中的 EVENT 清单可能跳片，MSE 可用时优先 hls.js。
    if (Hls.isSupported()) {
      stream = new Hls({
        startLevel: 0,
        startPosition: 0,
        lowLatencyMode: false,
        maxBufferLength: 12,
        maxMaxBufferLength: 24,
        backBufferLength: 20,
        maxBufferSize: 20 * 1024 * 1024,
        abrEwmaDefaultEstimate: 400_000,
        abrEwmaFastLive: 1,
        abrEwmaSlowLive: 3,
        abrEwmaFastVoD: 1,
        abrEwmaSlowVoD: 3,
        abrBandWidthFactor: 0.8,
        abrBandWidthUpFactor: 0.7,
        maxStarvationDelay: 2,
        maxLoadingDelay: 2,
        liveDurationInfinity: false,
      });
      const owned = stream;
      if (maximumHeight !== undefined) {
        owned.on(Hls.Events.MANIFEST_PARSED, () => {
          const allowed = owned.levels.findLastIndex((level) => level.height <= maximumHeight);
          owned.autoLevelCapping = Math.max(0, allowed);
        });
      }
      owned.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) video.dispatchEvent(new Event('error'));
      });
      owned.loadSource(source);
      owned.attachMedia(video);
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = source;
    } else {
      dispose();
      throw new Error('HLS playback is unavailable');
    }
  } else video.src = source;
  return { video, dispose };
}
