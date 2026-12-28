import {useState,useEffect} from 'react'
import type {Position} from './live'
type Sample=Position&{stamp:number}
const storage='raildarshan.reports.v1'
export function snapshots(list:Sample[],at:number){
 const matches=new Map<string,Sample>()
 for(const s of list)if(at>=s.stamp&&at-s.stamp<300000&&s.stamp>(matches.get(s.id)?.stamp??0))matches.set(s.id,s)
 return [...matches.values()]
}
export function useHistory(p:Position|undefined,updatedAt:string|undefined){
 const [samples,set]=useState<Sample[]>(()=>{
 try{
 const data=JSON.parse(localStorage.getItem(storage)||'[]')
 return Array.isArray(data)?data.filter(v=>v&&Number.isFinite(v.x)&&Number.isFinite(v.y)&&Number.isFinite(v.stamp)&&v.stamp>Date.now()-86400000):[]
 }catch{return []}
 })
 useEffect(()=>{
 if(!p||!updatedAt)return
 const stamp=Date.parse(updatedAt)
 set(old=>old.some(v=>v.id===p.id&&v.stamp===stamp)?old:[...old.filter(v=>v.stamp>Date.now()-86400000),{...p,stamp}].slice(-4000))
 },[p?.id,updatedAt])
 useEffect(()=>{try{localStorage.setItem(storage,JSON.stringify(samples))}catch{}},[samples])
 return samples
}
