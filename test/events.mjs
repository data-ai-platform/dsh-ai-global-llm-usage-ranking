import {test} from 'node:test'
import assert from 'node:assert/strict'
import {datesIn,theme,sourceKind} from '../src/chronology.ts'
import {official,verified,allowed} from '../src/verification.ts'
import {evidence} from '../src/signals.ts'
import {milestones} from '../src/milestones.ts'
import {eventsText} from '../src/event-labels.ts'
test('separate reported event, published, modified and search dates',()=>{
const article={title:'Bitcoin falls below $45,000',host:'example.org',url:'https://example.org/a',date:'2024-12-28',mentioned:datesIn('Friday, Dec. 4, 2024')}
const s=verified(article,'<meta property="article:published_time" content="2024-12-05T01:05:00-05:00"><script>{"dateModified":"2024-12-24"}</script>')
assert.deepEqual([s.date,s.modified,s.indexed,s.mentioned[0]],['2024-12-05','2024-12-24','2024-12-28','2024-12-04'])
const {sources}=evidence(['2024-12-02','2024-12-03','2024-12-04'],[{l:{name:'BTCUSDT',close:[6,5,4]}}],[s],false,true)
assert.equal(sources[0].m.date,'2024-12-04')
assert.equal(sources[0].type,0)
assert.equal(verified(article,'<script>{"dateModified":"2024-12-24"}</script>').checked,undefined)
assert.deepEqual(datesIn('2024年12月14日 14 December 2024 2024-02-31'),['2024-12-14'])
})
test('public page requests reject credentials, custom ports, redirects via query and unapproved origins',()=>{
 for(const u of ['https://localhost/a','https://fake.apple.com/xx','https://apple.com:400/path','https://reuters.com/x?token=123','https://user@apple.com/abc','https://reuters.com/redirect/test','http://apple.com/abc'])assert.equal(allowed(u),false)
 assert.equal(allowed('https://www.apple.com/newsroom/2024/test'),true)
})
test('release log must match exact version, and does not supply the observation date',()=>{
 const rows=official('Date: 2024-12-14 DeepSeek-V4.1-Flash-1214 Update Date: 2024-10-17 DeepSeek-V4.1-Flash-1017 Update',[{name:'deepseek/deepseek-v4.1-flash-20241214'}])
 assert.equal(rows.length,1);assert.equal(rows[0].date,'2024-12-14');assert.equal(sourceKind(rows[0]),'official')
})
test('track new version, first crossover, peak and review, without imputing missing values',()=>{
 const dates=['01','02','03','04','05'].map(s=>'2024-01-'+s)
 const series=[[8,7,5,4,3],[null,1,6,9,8]].map((values,k)=>({l:{name:'m'+k,values}}))
 const m=milestones(dates,series,0,[{s:{date:dates[4],checked:true},subject:'m1',type:1}])
 assert.deepEqual(m.map(x=>x.kind),['first','lead','peak','review'])
 assert.equal(milestones(dates,series,2,[]).some(x=>x.kind==='first'),false)
})
test('group translated headlines and label speculation',()=>{
 assert.equal(theme('Bitcoin Five Worst Trading Days'),theme('比特幣跌幅前五名'))
 assert.equal(sourceKind({title:'Bitcoin could fall'}),'opinion')
 for(const lang of ['en','zh','zh-Hant','ko','ja','de','fr','es','pt','ru','id','vi'])assert.equal(eventsText(lang).length,16)
})

import {eventKey} from '../src/chronology.ts'
test('merge syndicated facts across languages without collapsing versions or price thresholds',()=>{
 for(const [a,b,c] of [
 ["Bitcoin falls below $45,000","比特币跌破45000美元","Bitcoin falls below $53,000"],
 ["DeepSeek V4.1-Flash-1214 open weights","DeepSeek V4.1 Flash 1214 开源","DeepSeek V4.1 Flash 1017 开源"],
 ["Apple Q4 results","苹果第四季财报","Apple Q3 earnings"]]){
 assert.ok(eventKey(a))
 assert.equal(eventKey(a),eventKey(b))
 assert.notEqual(eventKey(a),eventKey(c))
 }
})
