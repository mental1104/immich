import { type Viewer } from '@photo-sphere-viewer/core';
import {
  EquirectangularVideoAdapter,
  type EquirectangularVideoAdapterConfig,
} from '@photo-sphere-viewer/equirectangular-video-adapter';

/** 视频查看器的原片回退选项，不更改官方适配器的其他配置。 */
interface Config extends EquirectangularVideoAdapterConfig {
  fallbackSource: string;
}

/** 拒绝只有音频的黑屏纹理，转码视频不可解码时只尝试一次原片。 */
export class PanoramaVideoAdapter extends EquirectangularVideoAdapter {
  private readonly fallbackSource: string;

  /**
  创建仅在初次加载失败时启用原片回退的适配器。
  @param viewer 由查看器持有的上游实例，生命周期由父组件管理。
  @param config 原片 URL 与上游视频配置；原片失败后直接报告加载失败。
  */
  constructor(viewer: Viewer, config: Config) {
    const { fallbackSource, ...videoConfig } = config;
    super(viewer, videoConfig);
    this.fallbackSource = fallbackSource;
  }

  /**
  优先加载当前视频，失败时尝试原片并保留本次加载的对象身份。
  @param args 上游全景描述及加载参数，保留投影数据与加载语义。
  @returns 可解码的视频纹理；预览与原片均失败时拒绝，不循环重试。
  */
  override async loadTexture(
    ...args: Parameters<EquirectangularVideoAdapter['loadTexture']>
  ): ReturnType<EquirectangularVideoAdapter['loadTexture']> {
    try {
      return await this.loadPlayableTexture(...args);
    } catch (error) {
      if (args[0].source === this.fallbackSource) {
        throw error;
      }
      const fallback = await this.loadPlayableTexture({ ...args[0], source: this.fallbackSource }, args[1], args[2]);
      // 上游通过对象身份判断加载是否过期；回退仍属于同一次视口请求。
      return { ...fallback, panorama: args[0] };
    }
  }

  /**
  检查实际视频尺寸，拒绝被浏览器降级成纯音频的媒体。
  @param args 上游加载参数；不修改传入全景描述。
  @returns 含有效视频尺寸的纹理；只有音频时释放纹理及媒体资源并拒绝。
  */
  private async loadPlayableTexture(
    ...args: Parameters<EquirectangularVideoAdapter['loadTexture']>
  ): ReturnType<EquirectangularVideoAdapter['loadTexture']> {
    const data = await super.loadTexture(...args);
    const video: HTMLVideoElement = data.texture.image;
    // loadedmetadata 也可能仅代表音轨可播放，不能据此认定浏览器能解码视频。
    if (video.videoWidth === 0 || video.videoHeight === 0) {
      this.disposeTexture(data);
      video.pause();
      video.removeAttribute('src');
      video.load();
      throw new Error('Video stream cannot be decoded');
    }
    return data;
  }
}
