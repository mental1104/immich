import { Controller, Get, Header, HttpCode, HttpStatus, Next, Param, Post, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import type { NextFunction, Response } from 'express';
import type { AuthDto } from 'src/dtos/auth.dto.js';
import { Permission } from 'src/enum.js';
import { Auth, Authenticated, FileResponse } from 'src/middleware/auth.guard.js';
import { LoggingRepository } from 'src/repositories/logging.repository.js';
import { Insta360PreviewService } from 'src/services/insta360-preview.service.js';
import { sendFile } from 'src/utils/file.js';
import { UUIDParamDto } from 'src/validation.js';

/** Fork 私有按需播放接口；不改变官方播放 API、移动端 SDK 或资产元数据。 */
@ApiExcludeController()
@Controller('fork/insta360-preview')
export class Insta360PreviewController {
  /** @param service 显式生成与只读播放服务。@param logger 文件响应日志组件。 */
  constructor(
    private readonly service: Insta360PreviewService,
    private readonly logger: LoggingRepository,
  ) {}

  /** @param auth 当前身份。@param params 资产 UUID。@returns 当前状态，不启动生成。 */
  @Get(':id')
  @Authenticated({ permission: Permission.AssetView, sharedLink: true })
  @Header('Cache-Control', 'private, no-store')
  status(@Auth() auth: AuthDto, @Param() { id }: UUIDParamDto) {
    return this.service.status(auth, id);
  }

  /** @param auth 当前身份。@param params 用户显式点击播放的资产 UUID。@returns 已启动或已完成的状态。 */
  @Post(':id')
  @Authenticated({ permission: Permission.AssetView, sharedLink: true })
  @Header('Cache-Control', 'private, no-store')
  @HttpCode(HttpStatus.OK)
  prepare(@Auth() auth: AuthDto, @Param() { id }: UUIDParamDto) {
    return this.service.prepare(auth, id);
  }

  /** @param auth 当前身份。@param params 资产 UUID。@param res 文件响应。@param next 文件发送错误处理。 */
  @Get(':id/video.mp4')
  @FileResponse()
  @Authenticated({ permission: Permission.AssetView, sharedLink: true })
  async playback(
    @Auth() auth: AuthDto,
    @Param() { id }: UUIDParamDto,
    @Res() res: Response,
    @Next() next: NextFunction,
  ) {
    await sendFile(res, next, () => this.service.playback(auth, id), this.logger);
  }
}
