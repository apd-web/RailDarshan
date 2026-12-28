import {spawn} from 'node:child_process'
const services=new Set()
let closing=false
function stop(code){
 if(closing)return
 closing=true
 for(const child of services)child.kill('SIGTERM')
 process.exitCode=code
}
for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>stop(0))
function launch(folder,args){
 const child=spawn(process.execPath,args,{cwd:new URL('./'+folder+'/',import.meta.url),stdio:'inherit'})
 services.add(child)
 child.on('exit',code=>{services.delete(child);if(code)stop(code)})
}
launch('backend',['server.mjs'])
const existing=await fetch('http://127.0.0.1:5173/',{signal:AbortSignal.timeout(1200)}).then(r=>r.text()).catch(()=>'')
if(existing.includes('RailDarshan'))console.log('RailDarshan frontend already running at http://127.0.0.1:5173')
else if(!closing)launch('frontend',['node_modules/vite/bin/vite.js','--host','127.0.0.1','--strictPort'])
