import {test} from 'node:test'
import assert from 'node:assert/strict'
import {confirmations} from '../src/gate.ts'
import {newsBrief} from '../src/signals.ts'
test('independent approvals, single-use and cancellation',async()=>{
 const gate=confirmations(),cancel=new AbortController(),keys=[]
 let calls=0
 const hold=()=>gate.wait(cancel.signal,key=>keys.push(key)).then(()=>calls++)
 const a=hold(),b=hold()
 assert.equal(gate.confirm('bad'),false)
 assert.equal(calls,0)
 assert.equal(gate.confirm(keys[0]),true)
 assert.equal(gate.confirm(keys[0]),false)
 await a
 assert.equal(calls,1)
 cancel.abort()
 await assert.rejects(b,{name:'AbortError'})
 assert.equal(gate.confirm(keys[1]),false)
 assert.equal(calls,1)
})
test('the assistant receives only matching news with dates, attribution and timing',()=>{
 const p={market:{dates:['2026-12-09','2026-12-10'],lines:[{name:'AAPL',close:[100,95]}]}}
 const text=newsBrief(p,[{title:'Apple shares fall',date:'2026-12-10',host:'reuters.com',url:'https://reuters.com/r'},{title:'Tesla shares fall',date:'2026-12-10',host:'other.com',url:'https://other.com/r'}])
 assert.match(text,/Apple shares fall/);assert.match(text,/2026-12-10/);assert.doesNotMatch(text,/Tesla/)
})
import {assemble} from '../src/usage-data.ts'
test('verify a common platform total rather than using the top cohort',()=>{
 const preview=(a,b,share)=>assemble([[{model:'a',tokens:40,platform_total:a,share_pct:share},{model:'b',tokens:10,platform_total:b}]])
 assert.equal(preview(100,100,40).ranking[0].share,40)
 for(const p of [preview(50,50,80),preview(100,100,80),preview(100,101,40),preview(undefined,undefined,80)]){
 assert.equal(p.ranking[0].share,null);assert.equal(p.grid[1][3],'')
 }
})
test('distinguishes preceding close from the event and context from contemporaneous sources',()=>{
 const p={market:{dates:['2026-12-02','2026-12-03','2026-12-04'],lines:[{name:'BTCUSDT',close:[58934.83,52853.16,45500]}]}}
 const text=newsBrief(p,[{title:'Bitcoin sell-off',host:'example.com',date:'2026-12-04',url:'https://example.com/a'}],true)
 assert.match(text,/"previousClose":58934.83,"date":"2026-12-03","close":52853.16/)
 assert.match(text,/context only/)
})
