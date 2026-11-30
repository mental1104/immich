import { link, lstat, mkdtemp, readFile, readdir, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import { LoggingRepository } from 'src/repositories/logging.repository.js';
import { MetadataRepository } from 'src/repositories/metadata.repository.js';
import { prepareTimelineFile } from 'src/utils/timeline-date-file.js';
import { readEmbeddedTimelineDate, type TimelineDate } from 'src/utils/timeline-date.js';

/** 使用合成像素和真实 ExifTool 验证写入协议，不读取私人图库或连接数据库。 */
describe('timeline file preparation', () => {
  let root: string;
  let metadata: MetadataRepository;
  const date: TimelineDate = {
    instant: '2014-10-16T07:00:00.000Z',
    timeZone: 'Asia/Shanghai',
    source: 'manual',
    estimated: false,
    originalCaptureTimeRecovered: false,
  };
  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'immich-timeline-test-'));
    metadata = new MetadataRepository(LoggingRepository.create());
  });
  afterEach(async () => {
    await metadata.teardown();
    await rm(root, { recursive: true, force: true });
  });

  it.each(['jpeg', 'png'] as const)(
    'backs up %s without re-encoding pixels or modifying the original',
    async (format) => {
      const path = join(root, 'input.' + format);
      await sharp({ create: { width: 16, height: 8, channels: 3, background: '#478ac0' } })
        .toFormat(format)
        .toFile(path);
      const before = await readFile(path);
      const originalStat = await lstat(path, { bigint: true });
      const plan = await prepareTimelineFile(path, 'asset', date, metadata, join(root, 'backups'));
      const stagedStat = await lstat(plan.stage, { bigint: true });
      expect(stagedStat.mtimeNs).toBe(originalStat.mtimeNs);
      expect(stagedStat.mode).toBe(originalStat.mode);
      expect(stagedStat.uid).toBe(originalStat.uid);
      expect(stagedStat.gid).toBe(originalStat.gid);
      expect(await readFile(path)).toEqual(before);
      expect(await readFile(plan.backup)).toEqual(before);
      expect(readEmbeddedTimelineDate(await metadata.readBackupTags(plan.stage))).toEqual(date);
      expect(readEmbeddedTimelineDate(await metadata.readTimelineDateTags(plan.stage))).toEqual(date);
      expect(await sharp(plan.stage).raw().toBuffer()).toEqual(await sharp(path).raw().toBuffer());
      const names = await readdir(root);
      expect(names.filter((name) => name.endsWith('.xmp'))).toEqual([]);
      expect(plan.afterChecksum).not.toBe(plan.beforeChecksum);
    },
    30_000,
  );

  it('retains the original and removes the temporary file when verification fails', async () => {
    const path = join(root, 'input.png');
    await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } })
      .png()
      .toFile(path);
    const before = await readFile(path);
    const writer = {
      readBackupTags: metadata.readBackupTags.bind(metadata),
      /** @param stage 暂存副本；模拟工具误重编码，必须被严格编码指纹拒绝。 */
      writeTimelineTags: async (stage: string) => {
        await sharp({ create: { width: 8, height: 8, channels: 3, background: 'blue' } })
          .png()
          .toFile(stage);
      },
    };
    await expect(prepareTimelineFile(path, 'asset', date, writer, join(root, 'backups'))).rejects.toThrow(
      'TIMELINE_CONTENT_CHANGED',
    );
    expect(await readFile(path)).toEqual(before);
    const names = await readdir(root);
    expect(names.some((name) => name.startsWith('.immich-timeline-'))).toBe(false);
  }, 30_000);

  it('rejects symlinks and multiply linked files before writing', async () => {
    const path = join(root, 'input.png');
    await sharp({ create: { width: 8, height: 8, channels: 3, background: 'red' } })
      .png()
      .toFile(path);
    await symlink(path, join(root, 'symbol.png'));
    await expect(
      prepareTimelineFile(join(root, 'symbol.png'), 'asset', date, metadata, join(root, 'backups')),
    ).rejects.toThrow('UNSAFE_TIMELINE_FILE');
    await link(path, join(root, 'hard.png'));
    await expect(prepareTimelineFile(path, 'asset', date, metadata, join(root, 'backups'))).rejects.toThrow(
      'UNSAFE_TIMELINE_FILE',
    );
  });
});
