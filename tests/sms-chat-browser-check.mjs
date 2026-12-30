// Runs the real Vue screen in a hidden Electron window against an in-memory SMS API.
// No application database, credentials, or modem is used.
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawn } from 'node:child_process'
import { build } from 'vite'
import vue from '@vitejs/plugin-vue'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const scratch = await mkdtemp(path.join(tmpdir(), 'sms-chat-browser-'))
const slash = value => value.replaceAll('\\', '/')
const source = slash(root)
await mkdir(path.join(scratch, 'output'))
await writeFile(path.join(scratch, 'index.html'), `<!doctype html><html><head><meta charset="utf-8"><style>
* { box-sizing: border-box } body { margin: 0; padding: 24px; font-family: Arial,sans-serif; background:#f7f8fa }
button,input,textarea,select { font:inherit } button { cursor:pointer; border:0; background:none; color:inherit } .fill-current {fill:currentColor}
h1,h2,h3,p { margin:0 } .dark body { background:#11121c }
</style></head><body><div id="app"></div><script type="module" src="/main.js"></script></body></html>`)
await writeFile(path.join(scratch, 'main.js'), `
import { createApp } from 'vue'
import { createPinia, setActivePinia } from 'pinia'
import axios from 'axios'
import Messages from '${source}/resources/js/views/messages/Index.vue'
import { useAuthStore } from '${source}/resources/js/store/AuthStore.js'
const pinia = createPinia(); setActivePinia(pinia)
useAuthStore().user = { id: 'sms-browser-fixture', role: 1 }
const fixture = window.smsFixture = { posts: [], failNext: true, incoming: [
 {id:'in1', sequence:1, sender:'+639171234567', message:'Are we ready for tomorrow?', modem_id:'primary', received_at:'2026-11-26T09:00:00Z'},
 {id:'in2', sequence:2, sender:'+639181234567', message:'Thanks for the update!', modem_id:'secondary', received_at:'2026-11-26T08:00:00Z'},
 {id:'in3', sequence:3, sender:'+639171234567', message:'See you at 10. Thank you!', modem_id:'primary', received_at:'2026-11-26T09:30:00Z'},
 {id:'bad', sequence:4, sender:null, message:null, decode_error:'Unsupported PDU', raw_pdu:'0040', modem_id:'primary', received_at:'2026-11-25T09:00:00Z'},
], outgoing: [
 {id:'out1', to:'+639171234567', message:'Yes, everything is ready. See you tomorrow!', target:'auto', sender:'primary', status:'submitted', created_at:'2026-11-26T09:15:00Z'},
 {id:'out2', to:'+639191234567', message:'Good morning! A quick update for you.', target:'auto', sender:'secondary', status:'submitted', created_at:'2026-11-25T09:00:00Z'},
] }
axios.defaults.adapter = async config => {
 let data
 if(config.method === 'post') {
   const body = JSON.parse(config.data); fixture.posts.push(body)
   if(fixture.failNext) { fixture.failNext=false; throw new Error('Simulated timeout') }
   data = {id:'new-'+fixture.posts.length, ...body, status:'queued', target:body.modem_id, created_at:new Date().toISOString()}
   fixture.outgoing.unshift(data)
 } else if(config.url === '/api/sms/incoming') data = {messages:fixture.incoming.filter(row => row.sequence > (config.params?.after || 0)), next_after:4}
 else if(config.url === '/api/sms/messages') data = fixture.outgoing
 else if(config.url === '/api/sms/modems') data = [{id:'primary',name:'Main SIM',enabled:true,health:{worker_alive:true}},{id:'secondary',name:'Office SIM',enabled:true,health:{worker_alive:true}}]
 else throw new Error('Unexpected fixture request: '+config.url)
 return {data,status:200,statusText:'OK',headers:{},config}
}
createApp(Messages).use(pinia).mount('#app')
`)
await build({
  configFile: false, root: scratch, logLevel: 'error', plugins: [vue()],
  resolve: { alias: {
    '@': path.join(root, 'resources/js'),
    vue: path.join(root, 'node_modules/vue/dist/vue.esm-bundler.js'),
    pinia: path.join(root, 'node_modules/pinia/dist/pinia.mjs'),
    axios: path.join(root, 'node_modules/axios/index.js'),
  } },
  base: './', build: { outDir: path.join(scratch, 'output'), emptyOutDir: true },
})
const electronScript = path.join(scratch, 'check.cjs')
await writeFile(electronScript, `
const { app, BrowserWindow } = require('electron')
const fs = require('node:fs')
app.disableHardwareAcceleration()
app.whenReady().then(async () => {
 const win = new BrowserWindow({show:false,width:1180,height:820,webPreferences:{offscreen:true,webSecurity:false,backgroundThrottling:false}})
 const errors=[]; win.webContents.on('console-message', (_event, level, message) => { if(level===3) errors.push(message) })
 const run = code => win.webContents.executeJavaScript(code, true)
 const wait = async code => { for(let i=0;i<80;i++) { if(await run(code)) return; await new Promise(r=>setTimeout(r,50)) } throw new Error('Timed out: '+code) }
 const check = async (code,message) => { if(!await run(code)) throw new Error(message) }
 try {
  await win.loadFile(${JSON.stringify(path.join(scratch, 'output/index.html'))})
  await wait("document.querySelectorAll('.conversation-item').length === 4")
  await check("document.querySelector('.welcome-state') !== null", 'Missing welcome screen')
  await run("document.querySelector('.conversation-item').click()")
  await wait("document.querySelectorAll('.message-row').length === 3")
  await check("document.querySelectorAll('.message-row.outgoing').length === 1", 'Both directions not combined')
  await check("document.querySelector('.conversation-item.selected .unread-dot') === null", 'Selected conversation not marked read')
  await check("document.querySelector('#sms-modem').value === 'primary'", 'Reply did not select receiving modem')
  await run("document.querySelector('#sms-text').value='My saved draft'; document.querySelector('#sms-text').dispatchEvent(new Event('input',{bubbles:true})); document.querySelectorAll('.conversation-item')[1].click()")
  await run("document.querySelectorAll('.conversation-item')[0].click()")
  await check("document.querySelector('#sms-text').value === 'My saved draft'", 'Switching conversations lost the draft')
  await run("document.querySelector('#sms-text').value=''; document.querySelector('#sms-text').dispatchEvent(new Event('input',{bubbles:true}))")
  await run("document.querySelector('[aria-label=\\"Search chats\\"]').value='ready'; document.querySelector('[aria-label=\\"Search chats\\"]').dispatchEvent(new Event('input',{bubbles:true}))")
  await wait("document.querySelectorAll('.conversation-item').length === 1")
  await run("document.querySelector('[aria-label=\\"Search chats\\"]').value=''; document.querySelector('[aria-label=\\"Search chats\\"]').dispatchEvent(new Event('input',{bubbles:true}))")
  await wait("document.querySelectorAll('.conversation-item').length === 4")
  fs.writeFileSync(${JSON.stringify(path.join(scratch, 'desktop.png'))}, (await win.webContents.capturePage()).toPNG())
  await run("document.querySelector('#sms-text').value='Browser fixture only'; document.querySelector('#sms-text').dispatchEvent(new Event('input',{bubbles:true}))")
  await run("document.querySelector('#sms-text').dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}))")
  await wait("document.querySelector('.pending-notice') !== null && !document.querySelector('.send-spinner')")
  await check("document.querySelector('#sms-text').disabled && window.smsFixture.posts.length === 1", 'Uncertain send did not freeze saved payload')
  await run("document.querySelector('#sms-compose').requestSubmit()")
  await wait("window.smsFixture.posts.length === 2 && document.querySelector('.pending-notice') === null")
  await check("window.smsFixture.posts[0].idempotency_key === window.smsFixture.posts[1].idempotency_key", 'Retry generated a second request key')
  await check("document.querySelector('#sms-text').value === ''", 'Accepted message did not clear composer')
  await wait("document.querySelector('.send-spinner') === null && !document.querySelector('.conversation-item').disabled")
  await run("document.documentElement.classList.add('dark')")
  await check("getComputedStyle(document.querySelector('.messaging-app')).getPropertyValue('--surface').trim() === '#101828'", 'Dark theme missing')
  fs.writeFileSync(${JSON.stringify(path.join(scratch, 'dark.png'))}, (await win.webContents.capturePage()).toPNG())
  win.setSize(420,820)
  await new Promise(r=>setTimeout(r,150))
  await check("getComputedStyle(document.querySelector('.chat-sidebar')).display === 'none'", 'Mobile conversation did not hide chat list')
  await check("document.documentElement.scrollWidth <= window.innerWidth", 'Mobile layout overflows horizontally')
  fs.writeFileSync(${JSON.stringify(path.join(scratch, 'mobile.png'))}, (await win.webContents.capturePage()).toPNG())
  await run("document.querySelector('[aria-label=\\"Back to chats\\"]').click()")
  await check("getComputedStyle(document.querySelector('.chat-sidebar')).display !== 'none'", 'Mobile back navigation failed')
  await run("document.querySelector('[aria-label=\\"New message\\"]').click()")
  await wait("document.querySelector('#sms-to') !== null")
  await check("document.querySelector('#sms-to').getAttribute('form') === 'sms-compose'", 'Recipient not included in native form validation')
  await run("document.querySelector('#sms-to').value='0917'; document.querySelector('#sms-to').dispatchEvent(new Event('input',{bubbles:true})); document.querySelector('#sms-text').value='Invalid number'; document.querySelector('#sms-text').dispatchEvent(new Event('input',{bubbles:true}))")
  await run("document.querySelector('#sms-compose').requestSubmit()")
  await check("window.smsFixture.posts.length === 2", 'Invalid recipient bypassed form validation')
  if(errors.length) throw new Error(errors.join('; '))
  console.log('SMS chat browser checks passed: grouping, search, read markers, modem selection, timeout/retry, dark theme, mobile navigation, compose.')
  console.log('Screenshots: '+${JSON.stringify(scratch)})
  app.exit(0)
 } catch(error) { console.error(error.stack); app.exit(1) }
})
`)
const env = { ...process.env }
delete env.ELECTRON_RUN_AS_NODE
const electron = path.join(root, 'vendor/nativephp/electron/resources/js/node_modules/electron/dist/electron.exe')
const child = spawn(electron, ['--no-sandbox', '--disable-gpu', `--user-data-dir=${path.join(scratch, 'profile')}`, electronScript], { env, windowsHide: true, stdio: ['ignore', 'pipe', 'pipe'] })
child.stdout.on('data', data => process.stdout.write(data))
child.stderr.on('data', data => process.stderr.write(data))
const timeout = setTimeout(() => { child.kill(); process.exitCode = 1 }, 45000)
await new Promise((resolve, reject) => {
  child.on('error', reject)
  child.on('exit', code => { clearTimeout(timeout); process.exitCode = code ?? 1; resolve() })
})
