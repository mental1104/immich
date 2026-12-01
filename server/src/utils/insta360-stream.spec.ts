import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { startInsta360Preview, type Insta360Preview } from 'src/utils/insta360-preview.js';
import {
  inspectInsta360Stream,
  insta360StreamDirectory,
  insta360StreamFile,
  insta360StreamStatus,
} from 'src/utils/insta360-stream.js';

/** 用真实 OS 锁与渐进文件发布证明首段可播和整段完成是不同状态。 */
describe('Insta360 progressive HLS cache', () => {
  let root: string, preview: Insta360Preview;
  beforeEach(async () => {
    root = await mkdtemp(path.join(os.tmpdir(), 'insta360-stream-test-'));
    preview = { root, key: 'c'.repeat(64), input: '/fixtures/source.insv' };
  });
  afterEach(async () => {
    await rm(root, { recursive: true, force: true });
  });

  it('starts playback while generation is still active and deduplicates another click', async () => {
    const worker = path.join(root, 'worker.mjs');
    await writeFile(
      worker,
      String.raw`import fs from 'node:fs/promises';
      const [root,key]=process.argv.slice(2),dir=root+'/'+key+'.hls';
      await fs.writeFile(root+'/active.json',JSON.stringify({key,state:'processing'}));
      await fs.mkdir(dir); await fs.writeFile(dir+'/master.m3u8','#EXTM3U');
      for(const level of ['low','medium','high']){await fs.writeFile(dir+'/'+level+'.m3u8','#EXTM3U');await fs.writeFile(dir+'/'+level+'-000000.ts','segment');}
      await fs.writeFile(root+'/'+key+'.stream.json',JSON.stringify({key,state:'processing',complete:false,startedAt:Date.now()}));
      process.stdout.write('STARTED\n');
      await new Promise(resolve=>setTimeout(resolve,900));
      await fs.writeFile(root+'/'+key+'.stream.json',JSON.stringify({key,state:'ready',complete:true,startedAt:Date.now()}));`,
    );
    expect(await startInsta360Preview(preview, worker, inspectInsta360Stream)).toBe('processing');
    expect(await insta360StreamStatus(preview)).toEqual({
      state: 'ready',
      complete: false,
      durationSeconds: undefined,
    });
    expect(await startInsta360Preview(preview, worker, inspectInsta360Stream)).toBe('ready');
    await expect
      .poll(async () => {
        const state = await insta360StreamStatus(preview);
        return state.complete;
      })
      .toBe(true);
    expect(await inspectInsta360Stream(preview)).toBe('ready');
  });

  it('never mistakes interrupted partial files for completed playback', async () => {
    const directory = insta360StreamDirectory(preview);
    await mkdir(directory);
    await writeFile(path.join(root, 'active.json'), JSON.stringify({ key: preview.key, state: 'processing' }));
    for (const name of [
      'master.m3u8',
      'low.m3u8',
      'medium.m3u8',
      'high.m3u8',
      'low-000000.ts',
      'medium-000000.ts',
      'high-000000.ts',
    ])
      await writeFile(path.join(directory, name), 'partial');
    expect(await inspectInsta360Stream(preview)).toBe('failed');
  });

  it('denies directory traversal, internal shaders and state files', () => {
    for (const name of [
      '../source.insv',
      '.stitch.glsl',
      'active.json',
      '/etc/passwd',
      'low-000000.ts/../../source.insv',
    ])
      expect(() => insta360StreamFile(preview, name)).toThrow('Invalid stream file');
    expect(insta360StreamFile(preview, 'low-000000.ts')).toBe(
      path.join(insta360StreamDirectory(preview), 'low-000000.ts'),
    );
  });

  it('reads idle state without creating a generation artifact', async () => {
    expect(await inspectInsta360Stream(preview)).toBe('idle');
    await expect(readFile(path.join(root, 'active.json'))).rejects.toThrow();
  });
});
