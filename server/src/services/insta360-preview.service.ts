import { BadRequestException, Injectable, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AuthDto } from 'src/dtos/auth.dto.js';
import { CacheControl, Permission } from 'src/enum.js';
import { AccessRepository } from 'src/repositories/access.repository.js';
import { AssetRepository } from 'src/repositories/asset.repository.js';
import { requireAccess } from 'src/utils/access.js';
import { ImmichFileResponse } from 'src/utils/file.js';
import {
  inspectInsta360Preview,
  insta360Output,
  locateInsta360Preview,
  startInsta360Preview,
  touchInsta360Preview,
} from 'src/utils/insta360-preview.js';

/** 仅为显式播放提供 INSV 派生预览；全部读取仍遵守官方资产权限，不注册后台全库任务。 */
@Injectable()
export class Insta360PreviewService {
  /** @param accessRepository 官方资产授权组件。@param assetRepository 原片位置查询组件。 */
  constructor(
    private readonly accessRepository: AccessRepository,
    private readonly assetRepository: AssetRepository,
  ) {}

  /** @param auth 当前账号或共享链接身份。@param id 资产 UUID。@returns 已授权的原片与缓存身份；不启动生成。 */
  private async locate(auth: AuthDto, id: string) {
    await requireAccess(this.accessRepository, { auth, permission: Permission.AssetView, ids: [id] });
    if (process.env.IMMICH_FORK_INSTA360_ENABLED !== 'true')
      throw new ServiceUnavailableException('Panorama preview disabled');
    const asset = await this.assetRepository.getForVideo(id);
    if (!asset) throw new NotFoundException('Video not found');
    if (path.extname(asset.originalPath).toLowerCase() !== '.insv')
      throw new BadRequestException('Expected INSV video');
    return locateInsta360Preview(id, asset.originalPath);
  }

  /** @param auth 当前身份。@param id 资产 UUID。@returns 状态只读查询，未播放的资产保持 idle。 */
  async status(auth: AuthDto, id: string) {
    return { state: await inspectInsta360Preview(await this.locate(auth, id)) };
  }

  /** @param auth 当前身份。@param id 用户显式播放的资产 UUID。@returns 生成状态；忙碌时以可重试 503 明确拒绝。 */
  async prepare(auth: AuthDto, id: string) {
    const preview = await this.locate(auth, id);
    const worker = fileURLToPath(new URL('../bin/insta360-preview.js', import.meta.url));
    const state = await startInsta360Preview(preview, worker);
    if (state === 'busy') throw new ServiceUnavailableException('Panorama renderer busy; retry shortly');
    return { state };
  }

  /** @param auth 当前身份。@param id 资产 UUID。@returns 完整 MP4 的鉴权 Range 响应；读取文件不会启动拼接。 */
  async playback(auth: AuthDto, id: string) {
    const preview = await this.locate(auth, id);
    if ((await inspectInsta360Preview(preview)) !== 'ready') throw new NotFoundException('Panorama preview not ready');
    await touchInsta360Preview(preview);
    return new ImmichFileResponse({
      path: insta360Output(preview),
      contentType: 'video/mp4',
      cacheControl: CacheControl.PrivateWithCache,
    });
  }
}
