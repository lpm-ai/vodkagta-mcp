import test from 'node:test'
import assert from 'node:assert/strict'
import {Client} from '@modelcontextprotocol/sdk/client/index.js'
import {StdioClientTransport} from '@modelcontextprotocol/sdk/client/stdio.js'
test('MCP client can query all hardware combinations, find guides and reject invalid inputs', async t=>{
 const client=new Client({name:'qa',version:'1.0.0'})
 await client.connect(new StdioClientTransport({command:process.execPath,args:[process.argv[2]||'index.js']}))
 t.after(()=>client.close())
 const list=await client.listTools()
 assert.equal(list.tools.length,4)
 const call=async(name,args)=>{const r=await client.callTool({name,arguments:args});assert(!r.isError);return JSON.parse(r.content[0].text)}
 for(const gpu of ['rtx','rdna2+','intel']) for(const vramGB of [6,8,12,16]) for(const avx2 of [true,false]) for(const os of ['windows','linux']){
 const r=await call('check_pc',{gpu,vramGB,avx2,os})
 assert.equal(r.state,!avx2?'cpu_blocked':gpu==='intel'?'unsupported_gpu':vramGB<8?'low_vram':gpu==='rdna2+'||os==='linux'?'experimental':vramGB===8?'baseline':'primary')
 if(avx2&&gpu==='rdna2+'&&vramGB>=8)assert.match(r.advice,/FSR/)
 }
 assert.match((await call('gpu_guide',{model:'RTX 3060 Ti'})).url,/3060-ti$/)
 assert.equal((await call('gpu_guide',{model:'RTX 3060'})).matched,false)
 assert.match((await call('troubleshoot',{issue:'shader_stutter'})).url,/shader-compilation/)
 assert.equal((await call('frame_times',{milliseconds:[10,10,10,50]})).p99ms,50)
 for(const [name,args] of [['check_pc',{}],['gpu_guide',{model:'../'}],['frame_times',{milliseconds:[0,4]}]])assert((await client.callTool({name,arguments:args})).isError)
})
