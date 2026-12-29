import {test} from 'node:test'
import assert from 'node:assert/strict'
import {verified,allowed} from '../src/verification.ts'
import {newsBrief,evidence} from '../src/signals.ts'
import {coverageGroups} from '../src/chronology.ts'
import {flowText} from '../src/event-labels.ts'
const s={host:'usnewspulse.com',title:'Bitcoin crashes below 53000',date:'2024-12-25',url:'https://usnewspulse.com/print/8919/bitcoin-crashes',mentioned:['2024-12-03']}
const market={dates:['2024-12-02','2024-12-03'],lines:[{name:'BTCUSDT',close:[59000,52000]}]}
test('publisher date overrides print date, search date and modification',()=>{
const item=verified(s,'Print Date: Dec 28, 2024 || Published Date: Dec 10, 2024 Bitcoin Crashes')
assert.equal(item.date,'2024-12-10')
assert.equal(item.indexed,s.date)
const text=newsBrief({market},[item],true)
assert.match(text,/"publication":"2024-12-10"/)
assert.doesNotMatch(text,/2024-12-25/)
})
test('unverified sources supply no search timestamps to the assistant',()=>{
 const text=newsBrief({market},[s],true)
 assert.match(text,/"publication":null/)
 assert.doesNotMatch(text,/2024-12-25/)
})
test('statistics pages are not issuer news',()=>{
const result=evidence(market.dates,[{l:{name:'AAPL',close:[50,51]}}],[{...s,date:'2024-12-03',title:'AAPL stock returns, drawdowns and dividends'}])
assert.equal(result.sources.length,0)
})
test('release, recap and later background stay separate',()=>{
const items=[0,0,1,2].map((type,i)=>({subject:'Flash-20241214',s:{title:'Flash update',date:i<2?'2024-12-14':'2024-12-24',url:String(i)},type}))
assert.deepEqual(coverageGroups(items,true).map(x=>x.length),[2,1,1])
})
test('new hosts still require clean HTTPS and localized controls exist',()=>{
for(const host of ['finobird.com','cryptonite.ae','tlt.ng','coinalertnews.com']){
 assert.ok(allowed('https://'+host+'/article'))
 assert.ok(!allowed('https://'+host+'/article?token=test'))
}
for(const lang of ['zh','zh-Hant','en','ja','ko','fr','de','es','pt','ru','vi','id'])assert.equal(flowText(lang).length,6)
})
import {collect} from '../src/verification.ts'
test('accept only the identical publisher URL with a trailing slash, never follow a changed origin or path',async(t)=>{
const seen=[]
t.mock.method(globalThis,'fetch',async(url,opts)=>{
 seen.push(url)
 assert.equal(opts.credentials,'omit')
 assert.equal(opts.redirect,'manual')
 if(url.endsWith('/'))return new Response('<meta property="article:published_time" content="2024-12-10">',{headers:{'content-type':'text/html'}})
 const location=url.endsWith('one')?url+'/':url.endsWith('two')?'https://www.reuters.com/article':'/article/other'
 return new Response(null,{status:301,headers:{location}})
})
const params=['one','two','three'].map(x=>({title:'Apple earnings '+x,url:'https://www.apple.com/newsroom/'+x,publish_time:'2024-12-25'}))
const data=[{message_id:'m',content:[{toolName:'search_extra_knowledge',content:[{tabType:'search-result',params}]}]}]
const result=await collect({data},'m',{})
assert.equal(seen.length,4)
assert.deepEqual(result.filter(s=>s.checked).map(s=>s.date),['2024-12-10'])
})
