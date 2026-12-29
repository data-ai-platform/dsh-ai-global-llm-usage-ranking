import {test} from 'node:test'
import assert from 'node:assert/strict'
import {incomplete,consistent,signals} from '../src/signals.ts'
import {terms} from '../src/terms.ts'
test('range length and continuity',()=>{
const p={market:{dates:['2026-12-04','2026-12-07']}}
assert.equal(incomplete(p,'最近60个交易日',false),true)
assert.equal(incomplete(p,'last 2 trading days',false),false)
assert.equal(incomplete(p,'最近2个完整日',true),true)
})
test('do not confuse genuine missing dates with rank truncation',()=>{
const p={daily:{days:['2026-12-01','2026-12-02']},ranking:[{model:'a',usage:50}]}
assert.equal(consistent(p,{name:'a',values:[null,50]}),true)
assert.equal(consistent(p,{name:'a',values:[null,20]}),false)
assert.equal(consistent(p,{name:'b',values:[null,50]}),false)
})
test('filter future unanchored recaps, forecasts, mismatched directions and tickers',()=>{
const events=signals(['2026-12-03','2026-12-04'],{name:'BTCUSDT',close:[100,80]},['BTC falls','BTC surges','Bitcoin forecast','ETH plunges','BTC drops in December','Bitcoin crash Dec 4'].map((title,i)=>({title,host:i+'.test',date:i>3?'2026-12-25':'2026-12-04'})),false,true)
assert.deepEqual(events[0].refs.map(s=>s.title),['BTC falls','Bitcoin crash Dec 4'])
})
test('version-specific coverage',()=>{
const events=signals(['2026-12-14','2026-12-15'],{name:'deepseek/deepseek-v4.1-flash-20261214',values:[null,100]},['DeepSeek V4.1 Flash 1214','DeepSeek V4.1 Flash 0910'].map((title,i)=>({title,host:i+'.test',date:'2026-12-15'})),true)
assert.equal(events[0].first,true)
assert.equal(events[0].refs.length,1)
})
test('localized controls',()=>{
for(const lang of ['zh','zh-Hant','en','ja','ko','de','fr','es','pt','id','ru','vi'])assert.equal(terms(lang).length,15)
})
test('later exact version release notes belong only to the first observation',()=>{
 const moves=signals(['2026-12-13','2026-12-14','2026-12-15'],{name:'deepseek/deepseek-v4.1-flash-20261214',values:[null,100,150]},[{title:'DeepSeek ships V4.1-Flash-1214',date:'2026-12-26',host:'source.test'}],true)
 assert.deepEqual(moves.map(m=>m.refs.length),[1,0])
})
import {build} from 'esbuild'
import React from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
test('render a real component with multiple series and disable mismatched trends',async()=>{
 const out=await build({entryPoints:['src/explorer.tsx'],jsx:'automatic',bundle:true,format:'cjs',platform:'node',external:['react','react/*'],write:false})
 const mod={exports:{}}
 const {createRequire}=await import('node:module')
 new Function('module','require',out.outputFiles[0].text)(mod,createRequire(import.meta.url))
 const t=Object.assign(k=>k,{lang:'zh'})
 const render=preview=>renderToStaticMarkup(React.createElement(mod.exports.Explorer,{preview,t,focus:()=>{},news:[]}))
 const dates=['2026-11-01','2026-11-02']
 const p={daily:{days:dates,lines:['a','b'].map(name=>({name,values:[1,2]}))},ranking:['a','b'].map(model=>({model,usage:3}))}
 assert.match(render(p),/组内占比/)
 p.ranking[0].usage=5
 assert.doesNotMatch(render(p),/组内占比/)
 assert.match(render(p),/数据不完整/)
 assert.match(render({market:{dates,lines:[{name:'AAA',close:[1,2]}]}}),/data-range/)
})
