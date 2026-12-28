import {test} from 'node:test'
import assert from 'node:assert/strict'
import {snapshots} from '../src/history'
test('replay excludes future and expired positions and keeps the newest report per run',()=>{
 const p={n:'12951',start:1,id:'12951:1',x:77,y:25,stamp:300001}
 const reports=[p,{...p,stamp:300000},{...p,stamp:300002}]
 assert.deepEqual(snapshots(reports,300001),[p])
 assert.deepEqual(snapshots(reports,299999),[])
 assert.deepEqual(snapshots(reports,600002),[])
})
