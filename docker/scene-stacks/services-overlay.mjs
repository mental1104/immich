/** 同版本发布叠加层：保留当前镜像全部服务，只增加只读相似分组服务。 */
import { services as baseServices } from './index.scene-base.js';
import { SceneStackService } from './scene-stack.service.js';

export const services = [...baseServices, SceneStackService];
