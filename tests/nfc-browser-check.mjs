// Exercise the real NFC screen in a hidden browser with an isolated API fixture.
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const scratch = await mkdtemp(path.join(tmpdir(), 'nfc-browser-'))
await mkdir(path.join(scratch, 'output'))
await writeFile(path.join(scratch, 'index.html'), '<!doctype html><html><head><meta charset="utf-8"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif;background:#f8fafc;color:#0f172a}button,input,select{font:inherit}</style></head><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>')
await writeFile(path.join(scratch, 'main.js'), `
import { createApp } from 'vue'
import axios from 'axios'
import Screen from '${root.replaceAll('\\', '/')}/resources/js/views/nfc/Index.vue'
window.fixture = { posts: [] }
axios.defaults.adapter = async config => {
 let data
 if (config.method === 'post') {
   const body = JSON.parse(config.data); window.fixture.posts.push({url:config.url,body})
   data = config.url.endsWith('/reader') ? {token:'a'.repeat(64)} : {saved:true}
 } else data = {
  settings:{sms_enabled:0,cooldown_seconds:30,message_template:'{name} scanned at {time}.'},
  readers:[{id:'front-desk',name:'Front desk',enabled:1,last_seen_at:null}],
  cards:{data:[],last_page:1},
  scans:{data:[{id:'scan-1',uid:'00112233',reader_id:'front-desk',scanned_at:'2026-11-26 10:00:00',result:'unknown_card'}],last_page:1},
  users:config.params?.search ? [{id:1,name:'Juan',sms_enabled:0,contact_id:null,contacts:[{id:7,type:'mobile',value:'+639171234567'}]}] : []
 }
 return {data,status:200,statusText:'OK',headers:{},config}
}
createApp(Screen).mount('#app')
`)
await build({ configFile:false, root:scratch, logLevel:'error', base:'./', plugins:[vue()], resolve:{alias:{
  vue:path.join(root,'node_modules/vue/dist/vue.esm-bundler.js'), axios:path.join(root,'node_modules/axios/index.js'),
}}, build:{outDir:path.join(scratch,'output'),emptyOutDir:true} })
const script = path.join(scratch, 'check.cjs')
await writeFile(script, `
const {app,BrowserWindow}=require('electron')
const fs=require('node:fs')
app.disableHardwareAcceleration()
app.whenReady().then(async()=>{
 const win=new BrowserWindow({show:false,width:1200,height:1000,webPreferences:{offscreen:true,webSecurity:false,backgroundThrottling:false}})
 const run=code=>win.webContents.executeJavaScript(code,true)
 const check=async(code,message)=>{if(!await run(code))throw new Error(message)}
 const wait=async code=>{for(let i=0;i<80;i++){if(await run(code))return;await new Promise(r=>setTimeout(r,50))}throw new Error('Timed out: '+code)}
 try{
  await win.loadFile(${JSON.stringify(path.join(scratch,'output/index.html'))})
  await wait("document.querySelectorAll('tbody tr').length===1")
  await check("document.querySelectorAll('form')[0].querySelector('input[type=checkbox]').checked===false",'SMS default is not off')
  await run("[...document.querySelectorAll('button')].find(b=>b.textContent==='Enroll').click()")
  await check("document.querySelector('input[placeholder=\\"04AABBCC112233\\"]').value==='00112233'",'Unknown scan UID not captured')
  await run("const i=document.querySelector('input[placeholder=\\"Name or email\\"]'); i.value='Juan'; i.dispatchEvent(new Event('input',{bubbles:true})); i.form.requestSubmit()")
  await wait("document.querySelector('.user-results button')!==null")
  await run("document.querySelector('.user-results button').click()")
  await wait("document.querySelector('select option[value=\\"7\\"]')!==null")
  await run("const s=document.querySelector('select'); s.value='7'; s.dispatchEvent(new Event('change',{bubbles:true})); const c=document.querySelectorAll('form')[2].querySelectorAll('input[type=checkbox]')[1]; c.click(); s.form.requestSubmit()")
  await wait("window.fixture.posts.some(p=>p.url==='/api/nfc/card')")
  await check("window.fixture.posts[0].body.user_id===1 && window.fixture.posts[0].body.contact_id===7 && window.fixture.posts[0].body.sms_enabled===true",'Enrollment lost user/contact/preference')
  await run("const f=document.querySelectorAll('form')[0]; f.querySelector('input[type=checkbox]').click(); f.requestSubmit()")
  await wait("window.fixture.posts.some(p=>p.url==='/api/nfc/settings')")
  await check("window.fixture.posts.find(p=>p.url==='/api/nfc/settings').body.sms_enabled===true",'Settings did not save')
  await run("[...document.querySelectorAll('li button')][0].click()")
  await run("document.querySelectorAll('form')[3].requestSubmit()")
  await wait("document.querySelector('[aria-label=\\"New reader token\\"]')!==null")
  await check("document.querySelector('[aria-label=\\"New reader token\\"]').value==='a'.repeat(64)",'Reader token not shown')
  fs.writeFileSync(${JSON.stringify(path.join(scratch,'desktop.png'))},(await win.webContents.capturePage()).toPNG())
  win.setSize(420,900); await new Promise(r=>setTimeout(r,150))
  await check("document.documentElement.scrollWidth<=window.innerWidth",'Mobile screen overflows')
  fs.writeFileSync(${JSON.stringify(path.join(scratch,'mobile.png'))},(await win.webContents.capturePage()).toPNG())
  console.log('NFC browser checks passed: enrollment from scan, user search, contact selection, SMS settings, reader token, mobile layout.')
  console.log('Screenshots: '+${JSON.stringify(scratch)})
  app.exit(0)
 }catch(e){console.error(e.stack);app.exit(1)}
})
`)
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
const child = spawn(path.join(root,'vendor/nativephp/electron/resources/js/node_modules/electron/dist/electron.exe'), ['--no-sandbox','--disable-gpu',`--user-data-dir=${path.join(scratch,'profile')}`,script], {env,windowsHide:true,stdio:['ignore','pipe','pipe']})
child.stdout.on('data',data=>process.stdout.write(data))
child.stderr.on('data',data=>process.stderr.write(data))
const timeout=setTimeout(()=>{child.kill();process.exitCode=1},45000)
await new Promise((resolve,reject)=>{child.on('error',reject);child.on('exit',code=>{clearTimeout(timeout);process.exitCode=code??1;resolve()})})
