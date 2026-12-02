import {
  BadRequestException,
  GoneException,
  ServiceUnavailableException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { createHash } from 'node:crypto';
import { constants } from 'node:fs';
import { join } from 'node:path';
import {
  HLS_PREVIEW_RESOLUTION,
  HLS_SEGMENT_DURATION,
  HLS_SEGMENT_FILENAME_REGEX,
  HLS_VARIANTS,
  HLS_VERSION,
} from 'src/constants.js';
import { StorageCore } from 'src/cores/storage.core.js';
import { OnEvent } from 'src/decorators.js';
import { AuthDto } from 'src/dtos/auth.dto.js';
import { ConfigFFmpegDto } from 'src/dtos/config.dto.js';
import { CacheControl, ImmichWorker, Permission } from 'src/enum.js';
import type { ArgOf } from 'src/repositories/event.repository.js';
import { BaseService } from 'src/services/base.service.js';
import type { VideoPacketInfo, VideoStreamInfo } from 'src/types.js';
import { PendingEvents } from 'src/utils/event.js';
import { ImmichFileResponse } from 'src/utils/file.js';
import { getCodecString, getOutputSize } from 'src/utils/media.js';

type AssetWithStreamInfo = { videoStream: VideoStreamInfo & { timeBase: number }; packets: VideoPacketInfo };
type Segmentation = { fps: number; framesPerSegment: number; segmentCount: number; segmentDuration: number };
type ApiSession = { lastRequestedSegment: number | null; lastVariantIndex: number | null };

@Injectable()
export class HlsService extends BaseService {
  private pendingSegments = new PendingEvents<'HlsSegmentResult'>({ timeoutMs: 15_000 });
  private pendingInits = new PendingEvents<'HlsInitResult'>({ timeoutMs: 15_000 });
  private pendingSessions = new PendingEvents<'HlsSessionResult'>({ timeoutMs: 5000 });
  private sessions = new Map<string, ApiSession>();

  @OnEvent({ name: 'HlsSessionResult', server: true, workers: [ImmichWorker.Api] })
  onSessionResult(event: ArgOf<'HlsSessionResult'>) {
    this.pendingSessions.complete(event.sessionId, event);
    if (!event.error) {
      return;
    }

    this.sessions.delete(event.sessionId);
    this.pendingSegments.rejectByPrefix(`${event.sessionId}:`, event.error);
    this.pendingInits.rejectByPrefix(`${event.sessionId}:`, event.error);
  }

  @OnEvent({ name: 'HlsSessionEnd', server: true, workers: [ImmichWorker.Api] })
  onSessionEnd({ sessionId }: ArgOf<'HlsSessionEnd'>) {
    this.sessions.delete(sessionId);
    this.pendingSegments.rejectByPrefix(`${sessionId}:`, 'Session ended');
    this.pendingInits.rejectByPrefix(`${sessionId}:`, 'Session ended');
  }

  @OnEvent({ name: 'HlsSegmentResult', server: true, workers: [ImmichWorker.Api] })
  onSegmentResult(event: ArgOf<'HlsSegmentResult'>) {
    this.pendingSegments.complete(this.getSegmentKey(event), event);
  }

  @OnEvent({ name: 'HlsInitResult', server: true, workers: [ImmichWorker.Api] })
  onInitResult(event: ArgOf<'HlsInitResult'>) {
    this.pendingInits.complete(this.getInitKey(event), event);
  }

  /**
   * 为可访问的视频创建 HLS 会话并返回多码率主播放列表。
   * @param auth 视频访问权限上下文。
   * @param assetId 需要播放的视频 UUID。
   * @param variantPathPrefix 子播放列表 URL 前缀；默认空字符串保持原 HLS 接口兼容。
   * @returns 包含分支播放列表相对 URL 的 UTF-8 文本，配置或元数据不可用时抛出 HTTP 异常。
   */
  async getMainPlaylist(
    auth: AuthDto,
    assetId: string,
    variantPathPrefix = '',
    includePreviewVariant = false,
    reusableSessionId?: string,
  ) {
    await this.requireAccess({ auth, permission: Permission.AssetView, ids: [assetId] });
    const { ffmpeg } = await this.getConfig({ withCache: true });
    if (!ffmpeg.realtime.enabled) {
      throw new BadRequestException('Real-time transcoding is not enabled');
    }

    const asset = await this.videoStreamRepository.getForMainPlaylist(assetId);
    if (!asset) {
      throw new NotFoundException('Asset metadata is not yet ready for streaming');
    }

    // Sharing the sessionId allows only one microservices worker to successfully insert to the session table.
    // The microservices worker that creates a session owns the transcoding lifecycle for it.
