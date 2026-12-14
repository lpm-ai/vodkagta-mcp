#!/usr/bin/env node
import {McpServer} from '@modelcontextprotocol/sdk/server/mcp.js'
import {StdioServerTransport} from '@modelcontextprotocol/sdk/server/stdio.js'
import {z} from 'zod'
const root='https://vodkagta.com/'
const server=new McpServer({name:'vodkagta-mcp',version:'1.0.0'})
function tool(name,description,inputSchema,run){
  server.registerTool(name,{description,inputSchema,annotations:{
    readOnlyHint:true,destructiveHint:false,idempotentHint:true,openWorldHint:false
  }},args=>({content:[{type:'text',text:JSON.stringify(run(args))}]}))
}
tool('check_pc','Check a VODKA PC profile against the Vodka GTA v53 guide. Use RTX or RDNA 2 and newer only for the corresponding GPU families. No FPS prediction.',{
  gpu:z.enum(['rtx','rdna2+','intel']),vramGB:z.number().int().min(1).max(512),
  avx2:z.boolean(),os:z.enum(['windows','linux'])
},({gpu,vramGB,avx2,os})=>{
  const amd=gpu==='rdna2+',linux=os==='linux'
  const result=(state,advice,page)=>({
    state,advice,url:root+page,
    scope:'Independent v53 guide. Verify x86-64-v3, Shader Model 6.6, hardware RT and current upstream requirements. No guarantee of playability.',
    upstream:'https://github.com/skuza-oss/vodka/releases',
    ...([6,8,12].includes(vramGB)||vramGB>=16?{checker:root+'#rig='+[amd?'amd':gpu==='rtx'?'nvidia':'intel',Math.min(vramGB,16),avx2?'yes':'no',linux?'linux':'win'].join('.')}: {})
  })
  if(!avx2)return result('cpu_blocked','Verify CPU support for AVX2 before tuning graphics.','requirements')
  if(gpu==='intel')return result('unsupported_gpu','Intel Arc and integrated GPUs are outside the tested path.','requirements')
  if(vramGB<8)return result('low_vram','8 GB is a suggested starting point. Expect higher stutter or crash risk below it.','requirements')
  return result(amd||linux?'experimental':vramGB===8?'baseline':'primary',
    (vramGB>8&&!amd?'Start with Series S. Higher presets can exceed 10–13 GB VRAM. ':'Start with Series S at 1080p. ')+'Keep hardware RT enabled. '+
    (amd?'Use FSR with frame generation and NVIDIA features off. Radeon support is experimental.':'Use DLSS Quality and Reflex.')+
    (linux?' Linux Proton is experimental.':''),
    amd||linux?'amd-linux-guide':'settings')
})
const models='rtx-3060-12gb rtx-3060-ti rtx-3070 rtx-4060-laptop-8gb rtx-4060 rtx-4070 rtx-5060 rtx-5070 rx-6600 rx-6600m-8gb rx-6700-xt rx-6800-xt rx-9060-xt-16gb rx-9070-xt'.split(' ')
const key=s=>s.toLowerCase().replace(/^(nvidia|amd) +/,'').replace(/[ -]/g,'')
tool('gpu_guide','Find a specific GPU guide by exact model, or list available models. Include VRAM for variants.',{
  model:z.string().trim().min(1).max(64).regex(/^[a-z0-9 -]+$/i).optional()
},({model})=>{
  const found=model&&models.find(m=>key(m)===key(model))
  return found?{matched:true,model:found,url:root+'gpu/'+found}:{matched:false,models,url:root+'tools/gpu-tier-list'}
})
const fixes={
 shader_stutter:['shader-compilation','Let shader compilation finish. Compare the same route on a second run before changing settings.'],
 driving_fps:['fps-drop-after-driving','Compare frame times and VRAM at the start and end of the same drive. Repeat with Series S.'],
 launch:['launch-crashes-and-errors','Record the first error, build and driver. Check CPU and GPU support before changing settings.'],
 artifacts:['visual-glitches-and-artifacts','Record the scene and build. Compare the same scene at default settings with frame generation disabled.'],
 controller:['controls-and-dualsense','Test one input device and one controller mapping layer at a time.']
}
tool('troubleshoot','Get one reversible diagnostic step and the relevant VODKA guide.',{
 issue:z.enum(Object.keys(fixes))
},({issue})=>({step:fixes[issue][1],url:root+'troubleshooting/'+fixes[issue][0]}))
tool('frame_times','Summarize 2–4096 consecutive frame durations in milliseconds. P99 uses nearest rank. Small samples are illustrative.',{
 milliseconds:z.array(z.number().positive().max(60000)).min(2).max(4096)
},({milliseconds:a})=>{
 const sorted=[...a].sort((x,y)=>x-y),n=a.length
 return {frames:n,meanFps:Number((1000/(a.reduce((x,y)=>x+y,0)/n)).toFixed(2)),
   p99ms:sorted[Math.ceil(.99*n)-1],over50ms:a.filter(x=>x>50).length,
   url:root+'#frame-time'}
})
server.connect(new StdioServerTransport())
