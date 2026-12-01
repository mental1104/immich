import { execFile } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, stat, utimes, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { promisify } from 'node:util';
import {
  inspectInsta360Preview,
  reserveInsta360Cache,
  runInsta360Exporter,
  type Insta360Preview,
  type Insta360PreviewState,
} from 'src/utils/insta360-preview.js';

const execute = promisify(execFile);
export const INSTA360_STREAM_VERSION = 'template-v2-qsv-vulkan-hls';
export const INSTA360_STREAM_FILE = /^(master\.m3u8|(?:low|medium|high)(?:\.m3u8|-\d{6}\.ts))$/;

/** 三档网络预算，均保留完整 2:1 球面，弱网降档不裁掉可拖拽的视角。 */
export const INSTA360_RENDITIONS = [
  { name: 'low', width: 480, height: 240, bitrate: 280_000, maximum: 330_000 },
  { name: 'medium', width: 960, height: 480, bitrate: 1_000_000, maximum: 1_200_000 },
  { name: 'high', width: 1920, height: 960, bitrate: 4_000_000, maximum: 5_000_000 },
] as const;

/** ready 表示已有可播放分片，complete 表示整段全部完成；不会把中断的部分缓存当成完成。 */
interface StreamMetadata {
  key: string;
  state: Insta360PreviewState;
  complete: boolean;
  durationSeconds?: number;
  startedAt: number;
  finishedAt?: number;
}

/** @param preview 服务器构造的缓存身份。@returns 与旧 MP4 缓存分离的 HLS 目录。 */
export const insta360StreamDirectory = ({ root, key }: Insta360Preview) => path.join(root, `${key}.hls`);

/** @param file 内部状态路径。@param value 任务状态值。@returns 原子发布，不让 HTTP 读到半条记录。 */
async function publish(
  file: string,
  value: StreamMetadata | { key: string; state: Insta360PreviewState },
): Promise<void> {
  const temporary = `${file}.${randomUUID()}.tmp`;
  await writeFile(temporary, JSON.stringify(value), { mode: 0o600 });
  await rename(temporary, file);
}

/** @param preview 缓存身份。@returns 缺失或中断写入的记录返回 undefined。 */
async function metadata(preview: Insta360Preview): Promise<StreamMetadata | undefined> {
  try {
    return JSON.parse(await readFile(path.join(preview.root, `${preview.key}.stream.json`), 'utf8'));
  } catch {
    return undefined;
  }
}

/** @param preview 缓存身份。@returns 三档首段和清单都已原子发布时返回 true。 */
async function hasInitialSegments(preview: Insta360Preview): Promise<boolean> {
  const directory = insta360StreamDirectory(preview);
  const names = [
    'master.m3u8',
    ...INSTA360_RENDITIONS.flatMap((item) => [`${item.name}.m3u8`, `${item.name}-000000.ts`]),
  ];
  const checks = await Promise.all(
    names.map((name) =>
      stat(path.join(directory, name))
        .then((info) => info.size > 0)
        .catch(() => false),
    ),
  );
  return checks.every(Boolean);
}

/** @param preview 流式缓存身份。@returns 活动任务有首段即可播放，失去锁的半成品必须重试。 */
export async function inspectInsta360Stream(preview: Insta360Preview): Promise<Insta360PreviewState> {
  const record = await metadata(preview);
  if (record?.complete && (await hasInitialSegments(preview))) return 'ready';
  const job = await inspectInsta360Preview(preview);
  if (job === 'processing') return (await hasInitialSegments(preview)) ? 'ready' : 'processing';
  if (job === 'failed' || record?.state === 'failed') return 'failed';
  return 'idle';
}

/** @param preview 已授权身份。@returns 客户端状态，ready 无需等待整段完成。 */
export async function insta360StreamStatus(preview: Insta360Preview) {
  const record = await metadata(preview);
  return {
    state: await inspectInsta360Stream(preview),
    complete: record?.complete ?? false,
    durationSeconds: record?.durationSeconds,
  };
}

/**
构造硬解、GPU 模板拼接、多档硬编和渐进 HLS 参数，不接受用户提交的命令片段。
@param preview 原片身份。@param framesPerSegment 两秒分片对应的整数帧数。@param audio 是否有可映射音轨。
@returns FFmpeg 参数数组；分片和清单均用 temp_file 原子发布。
*/
export function insta360StreamArguments(preview: Insta360Preview, framesPerSegment: number, audio: boolean): string[] {
  const directory = insta360StreamDirectory(preview);
  const shader = path.join(directory, '.stitch.glsl');
  const device = process.env.IMMICH_FORK_INSTA360_RENDER_DEVICE || '/dev/dri/renderD128';
  const graph =
    '[0:v:0]scale_qsv=1280:1280:format=nv12,hwdownload,format=nv12[f];' +
    '[0:v:1]scale_qsv=1280:1280:format=nv12,hwdownload,format=nv12[b];' +
    `[f][b]hstack=inputs=2,libplacebo=w=1920:h=960:custom_shader_path=${shader}:` +
    'colorspace=bt709:color_primaries=bt709:color_trc=bt709:range=tv,format=nv12,split=3[high][m0][l0];' +
    '[m0]scale=960:480,format=nv12[medium];[l0]scale=480:240,format=nv12[low]';
  const args = [
    '-hide_banner',
    '-loglevel',
    'error',
    '-nostdin',
    '-init_hw_device',
    `qsv=qs:hw,child_device=${device}`,
    '-init_hw_device',
    'vulkan=vk:0',
    '-filter_hw_device',
    'vk',
    '-hwaccel',
    'qsv',
    '-hwaccel_output_format',
    'qsv',
    '-noautorotate',
    '-i',
    preview.input,
    '-filter_complex',
    graph,
  ];
  for (const item of INSTA360_RENDITIONS) {
    args.push('-map', `[${item.name}]`);
    if (audio) args.push('-map', '0:a:0');
  }
  args.push(
    '-c:v',
    'h264_qsv',
    '-preset',
    'veryfast',
    '-look_ahead',
    '0',
    '-async_depth',
    '1',
    '-bf',
    '0',
    '-g',
    String(framesPerSegment),
  );
  for (const [index, item] of INSTA360_RENDITIONS.entries())
    args.push(
      `-b:v:${index}`,
      String(item.bitrate),
      `-maxrate:v:${index}`,
      String(item.maximum),
      `-bufsize:v:${index}`,
      String(item.maximum * 2),
    );
  if (audio) args.push('-c:a', 'aac', '-ac', '2', '-ar', '48000', '-b:a', '48k');
  args.push(
    '-map_metadata',
    '-1',
    '-map_chapters',
    '-1',
    // GPU 滤镜启动时音频可能先到；禁用按时间差提前冲刷，避免首分片包含整段音频。
    '-max_interleave_delta',
    '0',
    '-f',
    'hls',
    '-hls_time',
    '2',
    '-hls_list_size',
    '0',
    '-hls_playlist_type',
    'event',
    '-hls_flags',
    'independent_segments+temp_file',
    '-hls_segment_filename',
    path.join(directory, '%v-%06d.ts'),
    '-master_pl_name',
    'master.m3u8',
    '-var_stream_map',
    INSTA360_RENDITIONS.map((item, index) => `v:${index}${audio ? `,a:${index}` : ''},name:${item.name}`).join(' '),
    path.join(directory, '%v.m3u8'),
  );
  return args;
}

/**
在共享 OS 锁内执行流式生成；首段发布即可播放，后续持续生成，异常不冒充完整缓存。
@param preview 原片及缓存身份。@returns 整段成功后发布 complete；失败保留诊断以供显式重试。
*/
export async function renderInsta360Stream(preview: Insta360Preview): Promise<void> {
  const { root, key, input } = preview;
  const directory = insta360StreamDirectory(preview);
  const existing = await metadata(preview);
  if (existing?.complete && (await hasInitialSegments(preview))) {
    process.stdout.write('CACHED\n');
    return;
  }
  // 重试先移除旧分片，再公开 processing，避免并发读取把上次中断的首段当成本次输出。
  await rm(directory, { recursive: true, force: true });
  const record: StreamMetadata = { key, state: 'processing', complete: false, startedAt: Date.now() };
  await publish(path.join(root, 'active.json'), { key, state: 'processing' });
  await publish(path.join(root, `${key}.stream.json`), record);
  process.stdout.write('STARTED\n');
  try {
    await reserveInsta360Cache(root);
    await mkdir(directory, { recursive: true });
    await writeFile(path.join(directory, '.access'), '');
    const probe = await execute(
      'ffprobe',
      [
        '-v',
        'error',
        '-show_entries',
        'format=duration:stream=codec_type,width,height,avg_frame_rate,start_time',
        '-of',
        'json',
        input,
      ],
      { timeout: 60_000, maxBuffer: 65_536 },
    );
    const data = JSON.parse(probe.stdout) as {
      format: { duration: string };
      streams: {
        codec_type: string;
        width?: number;
        height?: number;
        avg_frame_rate?: string;
        start_time?: string;
      }[];
    };
    const video = data.streams.filter((item) => item.codec_type === 'video');
    if (
      video.length !== 2 ||
      !video[0].width ||
      video.some((item) => item.width !== item.height || item.width !== video[0].width)
    )
      throw new Error('Unsupported INSV layout');
    const [numerator, denominator] = (video[0].avg_frame_rate ?? '').split('/').map(Number);
    const fps = numerator / denominator;
    const [backNumerator, backDenominator] = (video[1].avg_frame_rate ?? '').split('/').map(Number);
    const backFps = backNumerator / backDenominator;
    const starts = video.map((item) => Number(item.start_time));
    if (
      !Number.isFinite(fps) ||
      fps <= 0 ||
      !Number.isFinite(backFps) ||
      Math.abs(fps - backFps) > 0.001 ||
      starts.some((start) => !Number.isFinite(start)) ||
      Math.abs(starts[0] - starts[1]) > 0.25 / fps
    )
      throw new Error('Unsupported stream timestamps');
    record.durationSeconds = Number(data.format.duration);
    if (!Number.isFinite(record.durationSeconds) || record.durationSeconds <= 0) throw new Error('Missing duration');
    await publish(path.join(root, `${key}.stream.json`), record);
    const sdk = process.env.IMMICH_FORK_INSTA360_SDK_DIR || '/opt/insta360';
    await runInsta360Exporter(path.join(sdk, 'lib/ld-linux-x86-64.so.2'), [
      '--library-path',
      path.join(sdk, 'lib'),
      path.join(sdk, 'bin/insta360-export'),
      '--shader',
      input,
      path.join(directory, '.stitch.glsl'),
      '1920',
      '960',
    ]);
    await runInsta360Exporter(
      'ffmpeg',
      insta360StreamArguments(
        preview,
        Math.round(fps * 2),
        data.streams.some((item) => item.codec_type === 'audio'),
      ),
    );
    for (const item of INSTA360_RENDITIONS) {
      const playlist = await readFile(path.join(directory, `${item.name}.m3u8`), 'utf8');
      if (!playlist.includes('#EXT-X-ENDLIST') || !playlist.includes(`${item.name}-000000.ts`))
        throw new Error('Incomplete HLS output');
      const durations = playlist
        .matchAll(/^#EXTINF:([\d.]+),/gm)
        .map((match) => Number(match[1]))
        .toArray();
      const total = durations.reduce((sum, seconds) => sum + seconds, 0);
      if (durations.length === 0 || Math.abs(total - record.durationSeconds) > Math.max(0.25, 2 / fps))
        throw new Error('Incomplete HLS duration');
    }
    if (!(await hasInitialSegments(preview))) throw new Error('Missing HLS output');
    record.state = 'ready';
    record.complete = true;
    record.finishedAt = Date.now();
    await publish(path.join(root, `${key}.stream.json`), record);
    await publish(path.join(root, `${key}.json`), { key, state: 'ready' });
    await publish(path.join(root, 'active.json'), { key, state: 'ready' });
  } catch (error) {
    record.state = 'failed';
    record.finishedAt = Date.now();
    await publish(path.join(root, `${key}.stream.json`), record);
    await publish(path.join(root, `${key}.json`), { key, state: 'failed' });
    await publish(path.join(root, 'active.json'), { key, state: 'failed' });
    const message = error instanceof Error ? error.message : 'Stream failed';
    await writeFile(
      path.join(root, `${key}.stream-error.txt`),
      message.replaceAll(input, '[input]').replaceAll(directory, '[cache]'),
      { mode: 0o600 },
    );
    throw error;
  }
}

/** @param preview 已授权缓存。@param filename 固定格式的清单或 TS 名。@returns 受限路径，不允许目录穿越。 */
export function insta360StreamFile(preview: Insta360Preview, filename: string): string {
  if (!INSTA360_STREAM_FILE.test(filename)) throw new Error('Invalid stream file');
  return path.join(insta360StreamDirectory(preview), filename);
}

/** @param preview 已授权流缓存。@returns 更新本功能的保留时间，不改原片。 */
export async function touchInsta360Stream(preview: Insta360Preview): Promise<void> {
  const now = new Date();
  await utimes(path.join(insta360StreamDirectory(preview), '.access'), now, now);
}
