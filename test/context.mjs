import {test} from 'node:test'
import assert from 'node:assert/strict'
import {stories,wantsNews,measure} from '../src/context.ts'
import {requestUsage} from '../src/usage.ts'
test('news routing and explicit opt-out',()=>{
 for(const q of ['为什么大涨','新闻','聯網','ニュース','이유','news','noticias','actualités','Nachrichten','notícias','новости','berita','tin tức'])assert.equal(wantsNews(q),true,q)
 for(const q of ['不要联网分析为什么','不用新闻','why? no web search','AAPL RSI','BTCUSDT MACD','token ranking'])assert.equal(wantsNews(q),false,q)
 const req=requestUsage('分析新闻')
 assert.equal(req.use_search,1)
 assert.doesNotMatch(req.content,/No web search/)
 assert.equal(requestUsage('行情对比').use_search,undefined)
})
test('links belong to exact turn, dates validated, tracking removed',()=>{
 const a={title:'Release',url:'https://example.com/r?utm_source=t',publish_time:'2026/02/14 09:00:00'}
 const tab={tabType:'search-result',params:[a,a,{...a,title:'bad',url:'javascript:void(0)'},{...a,title:'jwt',url:'https://example.com/?token=x'},{...a,title:'internal',url:'https://127.0.0.1/'},{...a,title:'other',url:'https://news.example.com/',publish_time:'2026-02-30'}]}
 const res={data:[{message_id:'mid',content:[{toolName:'search_extra_knowledge',content:[tab]}]}]}
 assert.deepEqual(stories(res,'older'),[])
 const items=stories(res,'mid')
 assert.equal(items.length,2);assert.equal(items[0].date,'2026-02-14');assert.equal(items[0].url,'https://example.com/r');assert.equal(items[1].date,'')
})
test('selection uses local peak and no interpolation',()=>{
 const s=measure([100,5,10,8],1,3);assert.equal(s.total,23);assert.ok(Math.abs(s.dd+.2)<1e-6);assert.ok(Math.abs(s.change-.6)<1e-6);assert.equal(measure([5,null,6],0,2),null)
})

import {words} from '../src/labels.ts'
test('all languages have separate report destinations and selection labels',()=>{
 for(const loc of ['zh','en','zh-Hant','ja','ko','fr','es','de','pt','ru','id','vi']){
 const labels=words(loc);assert.equal(Object.keys(labels).length,14);assert.ok(Object.values(labels).every(Boolean));assert.equal(new Set([labels.priceReport,labels.usageReport,labels.eventReport,labels.change]).size,4)
 }
 assert.equal(words('zh').eventReport,'查看完整事件与数据分析')
 assert.equal(measure([0,2,5],0,2).change,null)
 assert.equal(measure([0,2,5],0,2).total,7)
})
