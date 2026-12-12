import {build} from 'esbuild'
import {readFile,writeFile,mkdir,cp} from 'node:fs/promises'
const bundle=await build({entryPoints:['src/main.js'],bundle:true,write:false,minify:true,format:'iife',target:'es2020',legalComments:'none'})
await mkdir('dist',{recursive:true})
await cp('public','dist',{recursive:true})
let html=await readFile('index.html','utf8')
const css=await readFile('src/style.css','utf8')
html=html.replace('<link rel="stylesheet" href="src/style.css">',()=>'<style>'+css+'</style>').replace('<script type="module" src="src/main.js"></script>',()=>'<script>'+bundle.outputFiles[0].text+'</script>').replaceAll('public/','')
await writeFile('dist/index.html',html)
console.log('ROOT OVERRIDE • dist/index.html ready')
