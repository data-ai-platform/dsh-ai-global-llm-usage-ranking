import {test} from 'node:test'
import assert from 'node:assert/strict'
import {mkdtemp,stat,writeFile,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {settings} from '../src/config.ts'
import {credential,invalid,saveGrant} from '../src/session.ts'
import {makeDomeryApi} from '../src/api.ts'
import {account} from '../src/account.ts'
import {evidence,newsBrief} from '../src/signals.ts'
async function fixture(t){
 const dir=await mkdtemp(join(tmpdir(),'dsh-renew-'))
 t.after(()=>rm(dir,{recursive:true,force:true}))
 return {...settings,tokenFile:join(dir,'token')}
}
test('one grant for three concurrent account flows',async t=>{
 const config=await fixture(t)
 const clients=[account(config),account(config),account(config)]
 t.after(()=>clients.forEach(c=>c.dispose()))
 const starts=await Promise.all(clients.map(c=>c.login('zh')))
 assert.equal(new Set(starts.map(s=>s.authorizeUrl)).size,1)
 assert.equal((await clients[1].status()).status,'pending')
})
test('renew only once, rotate credentials and handle concurrent rejections',async t=>{
 const c=await fixture(t)
 await saveGrant(c.tokenFile,{access_token:'old',refresh_token:'one',expires_in:1})
 assert.equal((await stat(c.tokenFile+'.session')).mode&0o777,0o600)
 let count=0
 const renew=async(url,init)=>{
  count++
  assert.equal(url,c.oauthTokenUrl)
  assert.equal(init.body.get('refresh_token'),count===1?'one':'two')
  return Response.json({access_token:'updated'+count,refresh_token:'two',expires_in:3600})
 }
 for(const [old,expected] of [['','updated1'],['updated1','updated2']]){
 const values=await Promise.all(Array.from({length:3},()=>credential(c,old,renew)))
 assert.deepEqual(values,[expected,expected,expected])
 }
 assert.equal(count,2)
 await assert.rejects(credential(c,'updated2',async()=>Response.json({},{status:503})),{kind:'network'})
 assert.equal(await invalid(c.tokenFile),false)
 await credential(c,'updated2',async()=>Response.json({error:'invalid_grant'},{status:400}))
 assert.equal(await invalid(c.tokenFile),true)
 await writeFile(c.tokenFile,'another')
 assert.equal(await credential(c),'another')
 assert.equal(await invalid(c.tokenFile),false)
})
test('retry only after an explicit auth rejection and never after a network or permission failure',async()=>{
 for(const code of [401,131202,403,500]){
 let attempts=0,renewals=0
 const api=makeDomeryApi({token:'first',apiUrl:'https://example.org',timeoutMs:500},async()=>Response.json({code:++attempts===1?code:0}),undefined,undefined,async()=>{renewals++;return 'second'})
 if(code===401||code===131202){await api.listMessages('a');assert.equal(attempts,2);assert.equal(renewals,1)}
 else{await assert.rejects(api.listMessages('b'));assert.equal(attempts,1);assert.equal(renewals,0)}
 }
})
test('rank original coverage above syndication and keep context alongside matched news',()=>{
 const dates=['2026-12-09','2026-12-10'],l={name:'AAPL',close:[100,95]}
 const items=['Apple shares fall after earnings','Apple shares fall after earnings!','Apple buyback details'].map((title,i)=>({title,host:['copy.org','reuters.com','apple.com'][i],url:'https://example.org/'+i,date:dates[1]}))
 const {sources}=evidence(dates,[{l}],items)
 assert.deepEqual(sources.map(x=>x.s.host),['reuters.com','apple.com'])
 const text=newsBrief({market:{dates,lines:[l]}},items)
 assert.ok(sources.every(x=>text.includes(x.s.title)))
 assert.ok(!text.includes('copy.org'))
})
