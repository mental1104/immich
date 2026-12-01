import { BadRequestException, ServiceUnavailableException } from '@nestjs/common';
import { AccessRepository } from 'src/repositories/access.repository.js';
import { AssetRepository } from 'src/repositories/asset.repository.js';
import { Insta360PreviewService } from 'src/services/insta360-preview.service.js';
import { inspectInsta360Preview, locateInsta360Preview, startInsta360Preview } from 'src/utils/insta360-preview.js';
import { newAccessRepositoryMock } from 'test/repositories/access.repository.mock.js';
import { newAssetRepositoryMock } from 'test/repositories/asset.repository.mock.js';
import { factory } from 'test/small.factory.js';

vi.mock('src/utils/insta360-preview.js', () => ({
  locateInsta360Preview: vi.fn(),
  inspectInsta360Preview: vi.fn(),
  startInsta360Preview: vi.fn(),
  insta360Output: vi.fn(),
  touchInsta360Preview: vi.fn(),
}));

/** 用官方授权规则核验自定义预览入口；缓存命中也必须先检查资产访问权。 */
describe(Insta360PreviewService.name, () => {
  const auth = factory.auth(),
    id = '00000000-0000-4000-8000-000000000001';
  const access = newAccessRepositoryMock(),
    assets = newAssetRepositoryMock();
  let service: Insta360PreviewService;
  beforeEach(() => {
    vi.stubEnv('IMMICH_FORK_INSTA360_ENABLED', 'true');
    vi.clearAllMocks();
    access.asset.checkOwnerAccess.mockResolvedValue(new Set([id]));
    assets.getForVideo.mockResolvedValue({ originalPath: '/fixtures/source.insv', encodedVideoPath: null });
    vi.mocked(locateInsta360Preview).mockResolvedValue({ root: '/cache', key: 'key', input: '/fixtures/source.insv' });
    service = new Insta360PreviewService(access as unknown as AccessRepository, assets as unknown as AssetRepository);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('keeps status reads idle without invoking generation', async () => {
    vi.mocked(inspectInsta360Preview).mockResolvedValue('idle');
    expect(await service.status(auth, id)).toEqual({ state: 'idle' });
    expect(startInsta360Preview).not.toHaveBeenCalled();
  });
  it('rejects unauthorized access before touching the cache', async () => {
    access.asset.checkOwnerAccess.mockResolvedValue(new Set());
    await expect(service.prepare(auth, id)).rejects.toBeInstanceOf(BadRequestException);
    expect(locateInsta360Preview).not.toHaveBeenCalled();
    expect(startInsta360Preview).not.toHaveBeenCalled();
  });
  it('rejects other media formats without starting a renderer', async () => {
    assets.getForVideo.mockResolvedValue({ originalPath: '/fixtures/source.mp4', encodedVideoPath: null });
    await expect(service.prepare(auth, id)).rejects.toBeInstanceOf(BadRequestException);
    expect(startInsta360Preview).not.toHaveBeenCalled();
  });
  it('starts only for explicit playback requests and reports capacity errors', async () => {
    vi.mocked(startInsta360Preview).mockResolvedValue('processing');
    expect(await service.prepare(auth, id)).toEqual({ state: 'processing' });
    vi.mocked(startInsta360Preview).mockResolvedValue('busy');
    await expect(service.prepare(auth, id)).rejects.toBeInstanceOf(ServiceUnavailableException);
  });
  it('honors the deployment feature switch before looking up a source', async () => {
    vi.stubEnv('IMMICH_FORK_INSTA360_ENABLED', 'false');
    await expect(service.prepare(auth, id)).rejects.toBeInstanceOf(ServiceUnavailableException);
    expect(assets.getForVideo).not.toHaveBeenCalled();
  });
});
