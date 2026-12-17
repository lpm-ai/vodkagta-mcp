import test from 'node:test'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {writeFileSync, unlinkSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'

test('MCP client can query all 6 tools, 48 profiles, 36 GPUs, SHA-256 and reject invalid inputs', async t => {
  const client = new Client({name: 'qa', version: '1.1.0'})
  await client.connect(new StdioClientTransport({command: process.execPath, args: [process.argv[2] || 'index.js']}))
  t.after(() => client.close())

  const list = await client.listTools()
  assert.equal(list.tools.length, 6)

  const call = async (name, args) => {
    const r = await client.callTool({name, arguments: args})
    assert(!r.isError, `${name} failed: ${JSON.stringify(r)}`)
    return JSON.parse(r.content[0].text)
  }

  for (const gpu of ['rtx', 'rdna2+', 'intel']) {
    for (const vramGB of [6, 8, 12, 16]) {
      for (const avx2 of [true, false]) {
        for (const os of ['windows', 'linux']) {
          const r = await call('check_pc', {gpu, vramGB, avx2, os})
          const expected = !avx2 ? 'cpu_blocked' : gpu === 'intel' ? 'unsupported_gpu' : vramGB < 8 ? 'low_vram' : gpu === 'rdna2+' || os === 'linux' ? 'experimental' : vramGB === 8 ? 'baseline' : 'primary'
          assert.equal(r.state, expected)
          if (avx2 && gpu === 'rdna2+' && vramGB >= 8) assert.match(r.advice, /vodka-rdna/)
          if (avx2 && gpu === 'rtx' && vramGB === 6) {
            assert.match(r.url, /benchmarks\/6gb-vram$/)
            assert.match(r.advice, /XeSS/)
          }
        }
      }
    }
  }

  const allGpus = await call('gpu_guide', {})
  assert.equal(allGpus.models.length, 36)
  assert.match((await call('gpu_guide', {model: 'RTX 3060 Ti'})).url, /3060-ti$/)
  assert.match((await call('gpu_guide', {model: '5080'})).url, /rtx-5080$/)
  const ambig = await call('gpu_guide', {model: 'RTX 3060'})
  assert.equal(ambig.matched, false)
  assert.ok(ambig.suggestions.length >= 2)

  assert.match((await call('troubleshoot', {issue: 'shader_stutter'})).url, /shader-compilation/)
  assert.match((await call('troubleshoot', {issue: 'audio'})).url, /audio-no-sound-missing-voices/)
  assert.match((await call('troubleshoot', {issue: 'saves_backup'})).url, /saves-migration-and-mods/)
  assert.match((await call('troubleshoot', {issue: 'trainer_mods'})).url, /gtavi-master-trainer/)

  const ft = await call('frame_times', {milliseconds: [10, 10, 10, 50]})
  assert.equal(ft.p99ms, 50)
  assert.equal(ft.onePercentLowFps, 20)
  assert.equal(ft.over100ms, 0)

  const tmpFile = join(tmpdir(), `vodkagta-mcp-test-${process.pid}.bin`)
  const payload = Buffer.from('vodka-v0.7.7-test-payload')
  writeFileSync(tmpFile, payload)
  t.after(() => { try { unlinkSync(tmpFile) } catch {} })
  const digest = createHash('sha256').update(payload).digest('hex')
  const vOk = await call('verify_sha256', {filePath: tmpFile, expectedSha256: digest.toUpperCase()})
  assert.equal(vOk.match, true)
  const vBad = await call('verify_sha256', {filePath: tmpFile, expectedSha256: '0'.repeat(64)})
  assert.equal(vBad.match, false)

  const rel = await call('latest_release', {})
  assert.ok(['live', 'snapshot'].includes(rel.source))
  assert.match(rel.tag, /^v\d+\.\d+\.\d+/)

  for (const [name, args] of [
    ['check_pc', {}],
    ['gpu_guide', {model: '../'}],
    ['frame_times', {milliseconds: [0, 4]}],
    ['verify_sha256', {filePath: tmpFile, expectedSha256: 'not-a-hash'}]
  ]) {
    assert((await client.callTool({name, arguments: args})).isError)
  }
})
