import {useState,useEffect} from "react"
import type {Position} from "./live"
export function useWeather(p?:Position){
 const [enabled,toggle]=useState(false)
 const [report,set]=useState<{key:string,code?:number,temp?:number}>()
 const key=p&&p.y.toFixed(1)+','+p.x.toFixed(1)
 useEffect(()=>{
 if(!enabled||!key)return
 const [lat,lng]=key.split(',')
 const controller=new AbortController()
 async function read(){
 try{
 const response=await fetch('https://api.open-meteo.com/v1/forecast?latitude='+lat+'&longitude='+lng+'&current=temperature_2m,weather_code',{signal:AbortSignal.any([controller.signal,AbortSignal.timeout(8000)])})
 const {current}=await response.json()
 if(!Number.isFinite(current?.temperature_2m)||!Number.isFinite(current?.weather_code))throw Error()
 if(!controller.signal.aborted)set({key:key!,temp:current.temperature_2m,code:current.weather_code})
 }catch{if(!controller.signal.aborted)set({key:key!})}
 }
 read()
 const id=setInterval(read,900000)
 return ()=>{clearInterval(id);controller.abort()}
 },[key,enabled])
 return {enabled,toggle,report:enabled&&key&&report?.key===key?report:undefined}
}
// Filtered noise for wheel rumble, amplitude modulated by rail-joint crossings.
export function useRailSound(speed?:number){
 const [audio,set]=useState<AudioContext>()
 useEffect(()=>{
 if(!audio)return
 const buffer=audio.createBuffer(1,audio.sampleRate*3,audio.sampleRate)
 const wave=buffer.getChannelData(0)
 for(let i=0;i<wave.length;i++)wave[i]=Math.random()*2-1
 const noise=audio.createBufferSource(),filter=audio.createBiquadFilter(),gain=audio.createGain()
 noise.buffer=buffer;noise.loop=true
 noise.connect(filter).connect(gain).connect(audio.destination)
 gain.gain.value=0;noise.start()
 const timer=setInterval(()=>{
 const v=(speed??0)/3.6, t=audio.currentTime
 filter.frequency.value=115+v*9
 const phase=(t*v)%13
 const pulse=phase<0.75||Math.abs(phase-2.5)<0.44
 gain.gain.setTargetAtTime(v&&!document.hidden?Math.min(.28,v*.009)*(pulse?1:.42):0,t,.025)
 },24)
 return ()=>{clearInterval(timer);noise.stop();gain.disconnect()}
 },[audio,speed])
 useEffect(()=>()=>{void audio?.close()},[audio])
 return {on:!!audio,toggle:()=>set(audio?undefined:new AudioContext())}
}
