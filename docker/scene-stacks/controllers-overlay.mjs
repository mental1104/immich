/** 同版本发布叠加层：保留当前镜像全部控制器，包括尚未汇入基线的已部署Fork入口。 */
import { controllers as baseControllers } from './index.scene-base.js';
import { SceneStackController } from './scene-stack.controller.js';

export const controllers = [...baseControllers, SceneStackController];
