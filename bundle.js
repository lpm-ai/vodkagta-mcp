import {build} from 'esbuild'
import {mkdirSync,copyFileSync} from 'node:fs'
import {execFileSync} from 'node:child_process'
mkdirSync('dist/server',{recursive:true})
copyFileSync('manifest.json','dist/server/manifest.json')
await build({entryPoints:['index.js'],bundle:true,platform:'node',format:'cjs',target:'node22',outfile:'dist/server/server.cjs',legalComments:'eof'})
execFileSync(process.execPath,['test.js','dist/server/server.cjs'],{stdio:'inherit'})
execFileSync('mcpb',['pack','dist/server','dist/vodkagta.mcpb'],{stdio:'inherit'})
