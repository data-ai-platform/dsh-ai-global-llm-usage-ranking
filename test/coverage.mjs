import {test} from 'node:test'
import assert from 'node:assert/strict'
import {coverageGroups, topicIndex} from '../src/chronology.ts'
import {topicText} from '../src/event-labels.ts'
import {verified} from '../src/verification.ts'
import {evidence} from '../src/signals.ts'
test('group by underlying move while keeping references and dates',()=>{
 const entries=['Bitcoin falls','BTC crashes','Bitcoin falls','BTC liquidations'].map((title,i)=>({s:{title,url:String(i)},subject:'BTC',m:{date:i===2?'2024-03-02':'2024-03-01'}}))
 assert.deepEqual(coverageGroups(entries,false).map(a=>a.length),[2,1,1])
})
test('new release coverage keeps pricing and other versions separate',()=>{
 const entries=['Update','release','pricing','Update'].map((title,i)=>({s:{title,url:String(i)},subject:i===3?'v-20241111':'v-20241110'}))
 assert.deepEqual(coverageGroups(entries,true).map(a=>a.length),[2,1,1])
})
test('official quarterly results in window survive beyond the weekly background cutoff',()=>{
 const s={date:'2024-03-01',title:'Apple reports quarterly results',host:'apple.com',url:'https://apple.com/newsroom/results'}
 const v=verified(s,'<time datetime="2024-02-01" itemprop="datePublished"></time>')
 assert.equal(v.date,'2024-02-01')
 assert.equal(verified(s,'<time datetime="2024-02-01" itemprop="dateModified"></time>').checked,undefined)
 const result=evidence(['2024-02-01','2024-02-15'],[{l:{name:'AAPL',close:[5,6]}}],[v])
 assert.equal(result.sources[0].type,2)
 assert.equal(topicIndex(s.title),1)
})
test('localized event topics have a label for each state',()=>{
 for(const lang of ['zh','zh-Hant','en','ja','ko','ru','fr','es','pt','de','id','vi'])assert.equal(topicText(lang).filter(Boolean).length,8)
})
