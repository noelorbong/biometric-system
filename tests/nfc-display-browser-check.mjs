// Render the actual display against fake APIs and EventSource; never contacts a reader/modem.
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const scratch = await mkdtemp(path.join(tmpdir(), 'nfc-display-'))
await mkdir(path.join(scratch, 'output'))
await writeFile(path.join(scratch, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;padding:20px;font-family:Arial,sans-serif;background:#eaf1f5}button,select{font:inherit}h1,h2,p{margin:0}</style></head><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>')
await writeFile(path.join(scratch, 'main.js'), `
import {createApp} from 'vue'
import axios from 'axios'
import Display from '${root.replaceAll('\\', '/')}/resources/js/views/nfc/Display.vue'
const fixture=window.fixture={sources:[],events:[],requests:[]}
const scan=(id,name,reader='front-desk')=>({id,reader_id:reader,reader_name:reader==='front-desk'?'Front desk':'Side entrance',scanned_at:'2026-11-26T09:12:00Z',result:'accepted',user:{name,photo_urls:[]},sms_status:'pending'})
fixture.events.push({id:1,kind:'scan',scan:scan('one','Alex Rivera')})
window.EventSource=class{
 constructor(url){this.url=url;this.listeners={};this.closed=false;fixture.sources.push(this);queueMicrotask(()=>this.emit('ready',{cursor:1}))}
 addEventListener(name,fn){this.listeners[name]=fn}
 emit(name,data){this.listeners[name]?.({data:JSON.stringify(data)})}
 close(){this.closed=true}
}
fixture.push=(id,kind,item)=>{const event={id,kind,scan:item};fixture.events.push(event);fixture.sources.at(-1)?.emit('change',event)}
fixture.scan=scan
axios.defaults.adapter=async config=>{
 fixture.requests.push(config.params||{})
 const params=config.params||{}
 const events=fixture.events.filter(e=>(!params.reader_id||e.scan.reader_id===params.reader_id)&&(params.after===undefined||e.id>params.after))
 return {data:{cursor:fixture.events.at(-1).id,events,transport:'sse',has_more:false,readers:[{id:'front-desk',name:'Front desk',enabled:true},{id:'side',name:'Side entrance',enabled:true}]},status:200,statusText:'OK',headers:{},config}
}
Element.prototype.requestFullscreen=async function(){Object.defineProperty(document,'fullscreenElement',{configurable:true,value:this});document.dispatchEvent(new Event('fullscreenchange'))}
document.exitFullscreen=async()=>{Object.defineProperty(document,'fullscreenElement',{configurable:true,value:null});document.dispatchEvent(new Event('fullscreenchange'))}
const app=createApp(Display)
app.component('router-link',{props:['to'],template:'<a :href="to"><slot /></a>'})
app.mount('#app')
`)
await build({configFile:false,root:scratch,base:'./',logLevel:'error',plugins:[vue()],resolve:{alias:{'@':path.join(root,'resources/js'),vue:path.join(root,'node_modules/vue/dist/vue.esm-bundler.js'),axios:path.join(root,'node_modules/axios/index.js')}},build:{outDir:path.join(scratch,'output'),emptyOutDir:true}})
const script = path.join(scratch, 'check.cjs')
await writeFile(script, `
const {app,BrowserWindow}=require('electron');const fs=require('node:fs');app.disableHardwareAcceleration()
app.whenReady().then(async()=>{
const win=new BrowserWindow({show:false,width:1350,height:1000,webPreferences:{offscreen:true,webSecurity:false,backgroundThrottling:false}})
const run=code=>win.webContents.executeJavaScript(code,true)
const wait=async code=>{for(let n=0;n<100;n++){if(await run(code))return;await new Promise(r=>setTimeout(r,50))}throw Error('Timed out: '+code)}
const check=async(code,message)=>{if(!await run(code))throw Error(message)}
try{
 await win.loadFile(${JSON.stringify(path.join(scratch,'output/index.html'))})
 await wait("document.querySelector('.person-name')?.textContent==='Alex Rivera'")
 await check("document.querySelector('.connection').textContent.includes('SSE')",'SSE connection indicator missing')
 await run("fixture.push(2,'scan',fixture.scan('two','Jamie Santos'))")
 await wait("document.querySelector('.person-name').textContent==='Jamie Santos'")
 await run("fixture.push(3,'sms',{...fixture.scan('one','Alex Rivera'),sms_status:'submitted'})")
 await check("document.querySelector('.person-name').textContent==='Jamie Santos'",'Older SMS replaced current person')
 await run("fixture.push(4,'sms',{...fixture.scan('two','Jamie Santos'),sms_status:'submitted'})")
 await wait("document.querySelector('.sms-indicator strong').textContent==='Submitted'")
 await run("document.querySelector('.toolbar-controls button').click()")
 await wait("document.querySelector('.toolbar-controls button').textContent==='Exit fullscreen'")
 await run("document.querySelector('.toolbar-controls button').click()")
 await new Promise(r=>setTimeout(r,150))
 fs.writeFileSync(${JSON.stringify(path.join(scratch,'desktop.png'))},(await win.webContents.capturePage()).toPNG())
 await run("fixture.sources.at(-1).onerror()")
 await wait("document.querySelector('.connection').textContent.includes('Polling')")
 await run("fixture.events.push({id:5,kind:'scan',scan:fixture.scan('three','Morgan Lee','side')});const s=document.querySelector('select');s.value='side';s.dispatchEvent(new Event('change',{bubbles:true}))")
 await wait("document.querySelector('.person-name').textContent==='Morgan Lee'")
 await check("document.querySelectorAll('.recent-scans li').length===1",'Reader filtering did not isolate scan history')
 await check("fixture.sources.at(-1).url.includes('reader_id=side')",'Stream reader filter missing')
 win.setSize(420,900);await new Promise(r=>setTimeout(r,150))
 await check("document.documentElement.scrollWidth<=window.innerWidth",'Mobile display overflows')
 fs.writeFileSync(${JSON.stringify(path.join(scratch,'mobile.png'))},(await win.webContents.capturePage()).toPNG())
 console.log('Live display browser checks passed: scan updates, SMS status, current-person ordering, fullscreen, polling fallback, reader filtering, mobile layout.')
 console.log('Screenshots: '+${JSON.stringify(scratch)})
 app.exit(0)
}catch(e){console.error(e.stack);app.exit(1)}
})
`)
const env = { ...process.env }; delete env.ELECTRON_RUN_AS_NODE
const child = spawn(path.join(root,'vendor/nativephp/electron/resources/js/node_modules/electron/dist/electron.exe'),['--no-sandbox','--disable-gpu',`--user-data-dir=${path.join(scratch,'profile')}`,script],{env,windowsHide:true,stdio:['ignore','pipe','pipe']})
child.stdout.on('data',data=>process.stdout.write(data));child.stderr.on('data',data=>process.stderr.write(data))
const timeout=setTimeout(()=>{child.kill();process.exitCode=1},45000)
await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>{clearTimeout(timeout);process.exitCode=code??1;resolve()})})
