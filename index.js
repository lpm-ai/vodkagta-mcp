#!/usr/bin/env node
import {createHash} from 'node:crypto'
import {createReadStream} from 'node:fs'
import {stat} from 'node:fs/promises'
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {z} from 'zod'

const root = 'https://vodkagta.com/'
const version = '1.1.0'
const snapshotRelease = {
  tag: 'v0.7.7',
  publishedAt: '2026-12-17T02:01:35Z',
  url: 'https://github.com/skuza-oss/vodka/releases/tag/v0.7.7',
  changelogUrl: root + 'changelog',
  shaderRebuildFromPrev: true,
  highlights: 'PGO build: +6.4% to +13.0% FPS vs v0.7.6 on RTX 3070 8GB, -92.6% driving hitches >=50ms (0 >=100ms), -917 MB median VRAM (5,655 MB), one-time VSH5 shader rebuild from v0.7.6 (keep cache folder).'
}

const server = new McpServer({name: 'vodkagta-mcp', version})

function tool(name, description, inputSchema, run, openWorld = false) {
  server.registerTool(name, {
    description,
    inputSchema,
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: openWorld
    }
  }, async args => {
    const out = await run(args)
    return {content: [{type: 'text', text: JSON.stringify(out)}]}
  })
}

tool(
  'check_pc',
  'Check a VODKA PC profile against the Vodka GTA v0.7.7 guide (RTX or RDNA 2+ required). Returns state, tailored starting advice and links. No FPS prediction.',
  {
    gpu: z.enum(['rtx', 'rdna2+', 'intel']),
    vramGB: z.number().int().min(1).max(512),
    avx2: z.boolean(),
    os: z.enum(['windows', 'linux'])
  },
  ({gpu, vramGB, avx2, os}) => {
    const amd = gpu === 'rdna2+'
    const linux = os === 'linux'
    const result = (state, advice, page) => ({
      state,
      advice,
      url: root + page,
      latestBuild: snapshotRelease.tag,
      scope: 'Independent Vodka GTA guide (v0.7.7 snapshot). Verify x86-64-v3, Shader Model 6.6, hardware DXR and current upstream requirements. No guarantee of playability.',
      upstream: 'https://github.com/skuza-oss/vodka/releases',
      ...([6, 8, 12].includes(vramGB) || vramGB >= 16
        ? {checker: root + '#rig=' + [amd ? 'amd' : gpu === 'rtx' ? 'nvidia' : 'intel', Math.min(vramGB, 16), avx2 ? 'yes' : 'no', linux ? 'linux' : 'win'].join('.')}
        : {})
    })
    if (!avx2) return result('cpu_blocked', 'Verify CPU support for AVX2 (x86-64-v3) before tuning graphics. Older non-AVX2 CPUs cannot run VODKA.', 'requirements')
    if (gpu === 'intel') return result('unsupported_gpu', 'Intel Arc and integrated GPUs are outside the tested upstream path.', 'requirements')
    if (vramGB < 8) {
      const sixGbNote = vramGB >= 6
        ? ' On 6 GB cards, Windows WDDM/DWM reserves ~0.8–0.9 GB so the launcher shows ~5.0–5.1 GB usable VRAM (normal). Start on Xbox Series S, 1080p, DLSS Balanced + Intel XeSS 2x FG (uses less VRAM than DLSS FG), and use the launcher VRAM fit bar + Trim to fit.'
        : ' Below 6 GB VRAM expect severe stutter or out-of-memory crashes.'
      return result('low_vram', '8 GB is the suggested starting point.' + sixGbNote + ' Update to v0.7.7 for reworked tight-VRAM handling.', vramGB >= 6 ? 'benchmarks/6gb-vram' : 'requirements')
    }
    const preset = vramGB > 8 && !amd ? 'Start with Series S (higher presets can exceed 10–13 GB VRAM). ' : 'Start with Series S at 1080p. '
    const vendor = amd
      ? 'Start with FSR and frame generation OFF (NVIDIA features off). Upstream Radeon support is experimental; also check the VGLALALA/vodka-rdna fork (larp-amd was taken offline via DMCA on Dec 16, 2026).'
      : 'Use DLSS Quality and NVIDIA Reflex. If 3x/4x DLSS FG causes judder or VRAM spikes on 8 GB, try Intel XeSS 2x Frame Generation. Note: v0.7.7 triggers a one-time VSH5 shader rebuild from v0.7.6 (keep your cache folder).'
    const osNote = linux ? ' Linux Proton is experimental; use vodka-linux-x86_64.tar.gz with current Mesa RADV/VKD3D-Proton.' : ''
    return result(
      amd || linux ? 'experimental' : vramGB === 8 ? 'baseline' : 'primary',
      preset + 'Keep hardware RT enabled. ' + vendor + osNote,
      amd || linux ? 'amd-linux-guide' : 'settings'
    )
  }
)

const models = (
  'rtx-2060-super rtx-3060-12gb rtx-3060-laptop-6gb rtx-3060-ti rtx-3070 rtx-3080-10gb ' +
  'rtx-4050-laptop-6gb rtx-4060 rtx-4060-laptop-8gb rtx-4060-ti-16gb rtx-4060-ti-8gb ' +
  'rtx-4070 rtx-4070-super rtx-4070-ti-super rtx-4080 rtx-4090 ' +
  'rtx-5060 rtx-5060-ti-16gb rtx-5060-ti-8gb rtx-5070 rtx-5070-ti rtx-5070-ti-laptop-12gb rtx-5080 rtx-5090 ' +
  'rx-6600 rx-6600-xt rx-6600m-8gb rx-6700-xt rx-6750-xt rx-6800 rx-6800-xt ' +
  'rx-7600 rx-7800-xt rx-7900-xt rx-9060-xt-16gb rx-9070-xt'
).split(' ')

const norm = s => s.toLowerCase().replace(/^(nvidia|geforce|amd|radeon)\s+/g, '').replace(/[^a-z0-9]/g, '')

tool(
  'gpu_guide',
  'Find a specific VODKA GPU guide (36 verified models) by exact or fuzzy model name, or omit model to list all supported slugs.',
  {
    model: z.string().trim().min(1).max(64).regex(/^[a-z0-9 -]+$/i).optional()
  },
  ({model}) => {
    if (!model) return {matched: false, count: models.length, models, url: root + 'tools/gpu-tier-list'}
    const q = norm(model)
    const exact = models.find(m => norm(m) === q)
    if (exact) return {matched: true, model: exact, url: root + 'gpu/' + exact}
    const suggestions = models.filter(m => norm(m).includes(q))
    if (suggestions.length === 1) return {matched: true, model: suggestions[0], url: root + 'gpu/' + suggestions[0], fuzzy: true}
    return {
      matched: false,
      ...(suggestions.length ? {suggestions} : {}),
      models,
      url: root + 'tools/gpu-tier-list'
    }
  }
)

const fixes = {
  shader_stutter: ['troubleshooting/shader-compilation', 'Check whether the Compiling Pipelines counter is still moving. Note that upgrading to v0.7.7 triggers a one-time VSH5 shader rebuild—keep your cache folder so compatible driver blobs reuse.'],
  driving_fps: ['troubleshooting/fps-drop-after-driving', 'Compare frame times and VRAM at the start and end of the same drive. Repeat with Series S and try DLSS + XeSS 2x FG on 6–8 GB GPUs.'],
  launch: ['troubleshooting/launch-crashes-and-errors', 'Record the first error code, build and driver. For missing nvngx_latewarp.dll, install dlss-latewarp via System → Get Runtimes in the launcher (never from third-party DLL sites).'],
  artifacts: ['troubleshooting/visual-glitches-and-artifacts', 'Record the scene and build. Test default settings with frame generation off and toggle DLSS Ray Reconstruction if testing reflections on v0.7.7.'],
  controller: ['troubleshooting/controls-and-dualsense', 'Close Steam Input, DS4Windows, DSX and reWASD so only one input layer reads the pad. Avoid binding keyboard macros to Alt when using mouse look (Alt triggers right-stick mode).'],
  audio: ['troubleshooting/audio-no-sound-missing-voices', 'For missing/quiet cutscene voices, enable Mono (single-channel) audio in-game or turn off 5.1/7.1 surround and Spatial Sound. For no sound or dropouts, set Windows playback to 24-bit, 48000 Hz (Studio Quality).'],
  saves_backup: ['guides/saves-migration-and-mods', 'Windows saves live in %APPDATA%\\app.skuza.vodka\\data (back up before updating). Create an empty vodka-portable.txt next to vodka-launcher.exe for portable mode. Roll back via Settings → Game & Paths → Previous versions.'],
  trainer_mods: ['guides/gtavi-master-trainer', 'For single-player trainer features, use the open-source dliedke/gta6master-vodka (MIT, Lua 5.4) strictly from GitHub. Back up saves first and verify vanilla VODKA boots cleanly before injecting.']
}

tool(
  'troubleshoot',
  'Get a targeted diagnostic step and guide URL for a VODKA symptom (shader_stutter, driving_fps, launch, artifacts, controller, audio, saves_backup, trainer_mods).',
  {
    issue: z.enum(Object.keys(fixes))
  },
  ({issue}) => ({step: fixes[issue][1], url: root + fixes[issue][0]})
)

tool(
  'frame_times',
  'Summarize 2–4096 consecutive frame durations in milliseconds: mean FPS, 1% low FPS, P99 ms, and hitch counts (>50 ms and >100 ms).',
  {
    milliseconds: z.array(z.number().positive().max(60000)).min(2).max(4096)
  },
  ({milliseconds: a}) => {
    const sorted = [...a].sort((x, y) => x - y)
    const n = a.length
    const meanMs = a.reduce((x, y) => x + y, 0) / n
    const p99ms = sorted[Math.ceil(0.99 * n) - 1]
    return {
      frames: n,
      meanFps: Number((1000 / meanMs).toFixed(2)),
      onePercentLowFps: Number((1000 / p99ms).toFixed(2)),
      p99ms,
      over50ms: a.filter(x => x > 50).length,
      over100ms: a.filter(x => x > 100).length,
      url: root + '#frame-time'
    }
  }
)

tool(
  'latest_release',
  'Check the latest official skuza-oss/vodka GitHub release (tag, date, URL and changelog link). Falls back to the bundled snapshot if offline or rate-limited.',
  {},
  async () => {
    try {
      const ctrl = new AbortController()
      const timer = setTimeout(() => ctrl.abort(), 5000)
      const res = await fetch('https://api.github.com/repos/skuza-oss/vodka/releases/latest', {
        headers: {'Accept': 'application/vnd.github+json', 'User-Agent': `vodkagta-mcp/${version}`},
        signal: ctrl.signal
      })
      clearTimeout(timer)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()
      return {
        source: 'live',
        tag: data.tag_name,
        publishedAt: data.published_at,
        url: data.html_url,
        changelogUrl: root + 'changelog',
        assets: Array.isArray(data.assets) ? data.assets.map(a => ({name: a.name, sizeBytes: a.size})) : []
      }
    } catch {
      return {source: 'snapshot', ...snapshotRelease}
    }
  },
  true
)

tool(
  'verify_sha256',
  'Compute the SHA-256 hash of a local VODKA download file (streams safely for large files) and optionally compare it against an expected 64-char hex hash from SHA256SUMS.txt.',
  {
    filePath: z.string().trim().min(1).max(1024),
    expectedSha256: z.string().trim().regex(/^[a-f0-9]{64}$/i, 'Expected a 64-character hexadecimal SHA-256 digest').optional()
  },
  async ({filePath, expectedSha256}) => {
    const info = await stat(filePath)
    if (!info.isFile()) throw new Error('Path is not a regular file')
    const hash = createHash('sha256')
    await new Promise((resolve, reject) => {
      const s = createReadStream(filePath)
      s.on('data', chunk => hash.update(chunk))
      s.on('error', reject)
      s.on('end', resolve)
    })
    const actualSha256 = hash.digest('hex')
    const expected = expectedSha256 ? expectedSha256.toLowerCase() : undefined
    return {
      filePath,
      sizeBytes: info.size,
      actualSha256,
      ...(expected ? {expectedSha256: expected, match: actualSha256 === expected} : {}),
      checkerUrl: root + 'tools/sha256-checker'
    }
  }
)

server.connect(new StdioServerTransport())
