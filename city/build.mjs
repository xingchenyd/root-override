import {build} from 'esbuild'
import {readFile,writeFile,cp,mkdir} from 'node:fs/promises'
import {fileURLToPath} from 'node:url'
process.chdir(fileURLToPath(new URL('.',import.meta.url)))
const txt=f=>readFile(f,'utf8')
const {outputFiles}=await build({absWorkingDir:process.cwd(),entryPoints:['main.js'],format:'iife',minify:true,bundle:true,write:false,target:'es2022',legalComments:'none'})
const css=await txt('style.css')
const html=(await txt('index.html')).replace('<link rel="stylesheet" href="style.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="main.js"></script>',()=>'<script>'+outputFiles[0].text+'</script>')
await mkdir('dist/fonts',{recursive:true})
await cp('art','dist/art',{recursive:true})
await cp('../public/mark.svg','dist/mark.svg')
await cp('fonts','dist/fonts',{recursive:true})
for(const name of ['OFL-barlowcondensed.txt','barlow-condensed-800-italic.woff2'])await cp('../public/fonts/'+name,'dist/fonts/'+name)
await writeFile('dist/index.html',html)
console.log('Lost City | built city/dist/index.html')
