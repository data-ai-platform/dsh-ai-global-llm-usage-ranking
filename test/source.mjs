import {test} from 'node:test'
import assert from 'node:assert/strict'
import {options,companion} from '../src/source.ts'
test('companion is bound to the exact host and image without signed query',()=>{
 const origin='https://dola-singapore-1258344701.cos.ap-singapore.myqcloud.com'
 assert.equal(companion(origin+'/images/x.png?secret=1'),origin+'/echarts/chart_json/x.json')
 assert.equal(companion(origin+'.example.org/images/x.png'),undefined)
})
test('keep report data, order and units, drop code and fallback atomically',()=>{
 const plot={title:{text:'Daily'},xAxis:{type:'category',data:['a','b']},yAxis:{type:'value',name:'USD'},series:[{type:'line',data:[0,null]}],tooltip:{formatter:'eval'},graphic:{image:'http://invalid'}}
 const r=options({charts:[[plot,plot]],code:'evil'})
 assert.equal(r.length,2)
 assert.deepEqual(r[0].series[0].data,[0,null])
 assert.equal(r[0].yAxis.name,'USD')
 assert.doesNotMatch(JSON.stringify(r),/eval|evil|invalid/)
 assert.equal(options({charts:[[plot,{}]]}),undefined)
})
