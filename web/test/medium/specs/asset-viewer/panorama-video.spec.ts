import { Route } from '#lib/route.ts';
import { factory } from '#test/common/factories.ts';
import { expect, test } from '#test/medium/fixtures.ts';
import { AssetTypeEnum } from '@immich/sdk';
import { readFileSync } from 'node:fs';

// FFmpeg testsrc2 生成的公开合成帧，不含私人媒体或相机元数据。
const video = readFileSync('test/medium/fixtures/panorama.mp4');

/** 在生产 Web 构建中验证真实视频纹理、默认入口及显示切换。 */
test.describe('panorama video', () => {
  /** 使用合成视频接管播放与原片请求，避免接触真实图库。 */
  test.beforeEach(async ({ page, api }) => {
    api.on({
      getForkLocalizedNames: () => ({ json: [] }),
      playAssetVideo: () => ({ body: video, contentType: 'video/mp4' }),
      downloadAsset: () => ({ body: video, contentType: 'video/mp4' }),
    });
    await page.addInitScript(() => {
      // about:blank 等不透明来源不可访问存储；只对应用页面关闭旁路查询。
      if (location.protocol.startsWith('http')) {
        localStorage.setItem('immich.scene-stacks', 'false');
      }
    });
  });

  /** 已拼接 MP4 默认打开透视视口，暂停后拖动必须改变渲染画面。 */
  test('defaults a matching MP4 to panorama and supports dragging', async ({ page, data }) => {
    const asset = factory.asset({
      type: AssetTypeEnum.Video,
      originalFileName: 'panorama.mp4',
      originalMimeType: 'video/mp4',
      exifInfo: { make: 'Arashi Vision', model: 'Insta360 X5', exifImageWidth: 512, exifImageHeight: 256 },
    });
    data.addAssets(asset);
    await page.goto(Route.viewAsset({ id: asset.id }));
    const button = page.getByRole('button', { name: 'panorama', exact: true });
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    const canvas = page.locator('.psv-canvas');
    await expect(canvas).toBeVisible();
    await expect(page.locator('.psv-video-bigbutton')).toBeVisible();
    // 全景适配器的视频元素不附加到 DOM；中央播放按钮出现时首帧已解码且暂停。
    const before = await canvas.screenshot();
    const box = (await canvas.boundingBox())!;
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
    await page.mouse.down();
    await page.mouse.move(box.x + box.width / 2 + 180, box.y + box.height / 2 + 40, { steps: 12 });
    await page.mouse.up();
    await expect
      .poll(async () => {
        const after = await canvas.screenshot();
        return after.equals(before);
      })
      .toBe(false);
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(canvas).toHaveCount(0);
  });

  /** INSV 中已经确认的等距柱状画面复用同一视频视口，并能返回普通播放。 */
  test('uses the panorama player for explicitly projected INSV', async ({ page, data }) => {
    const asset = factory.asset({
      type: AssetTypeEnum.Video,
      originalFileName: 'panorama.insv',
      originalMimeType: 'video/mp4',
      exifInfo: { projectionType: 'EQUIRECTANGULAR' },
    });
    data.addAssets(asset);
    await page.goto(Route.viewAsset({ id: asset.id }));
    const button = page.getByRole('button', { name: 'panorama', exact: true });
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(page.locator('.psv-canvas')).toBeVisible();
    await expect(page.locator('.psv-video-bigbutton')).toBeVisible();
    await button.click();
    await expect(button).toHaveAttribute('aria-pressed', 'false');
    await expect(page.locator('.psv-canvas')).toHaveCount(0);
  });
});
