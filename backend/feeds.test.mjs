import { test } from 'node:test'
import assert from 'node:assert/strict'
import {resource,normalize} from './feeds.mjs'
import {createApi} from './api.mjs'
test('constrained routes, identity checks and geography',()=>{
 assert.equal(resource('/api/stations/../board'),undefined)
 assert.equal(resource('/api/trains/12/route'),undefined)
 const path=resource('/api/trains/22436/route')
 const data={trainNumber:'22436',geojson:{geometry:{type:'LineString',coordinates:[[77,28],[82,25]]}}}
 assert.equal(normalize(path,data).coordinates.length,2)
 assert.equal(normalize(path,{...data,trainNumber:'11111'}),undefined)
 data.geojson.geometry.coordinates[0]=[0,0]
 assert.equal(normalize(path,data),undefined)
})
test('station requests share cache and quota with disruption and live requests',async()=>{
 let count=0
 const api=createApi({RAILRADAR_KEY:'fixture',STATUS_LIMIT:'1'},async()=>{
 count++
 return Response.json({success:true,data:{station:{code:'NDLS'},trains:['Express','Passenger'].map(type=>({train:{type,number:'12625'},live:{delayMinutes:7}}))}})
 })
 const board=()=>api('/api/stations/NDLS/board').then(r=>r.json())
 const [r]=await Promise.all([board(),board()])
 assert.equal(r.trains.length,1)
 assert.equal(r.trains[0].delay,7)
 assert.equal((await board()).available,true)
 for(const path of ['/api/disruptions','/api/trains/12625/live'])assert.equal((await (await api(path)).json()).reason,'quota')
 assert.equal(count,1)
})
