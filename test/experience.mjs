import {test} from 'node:test'
import assert from 'node:assert/strict'
import {coverageGroups} from '../src/chronology.ts'
import {statsPage} from '../src/signals.ts'
test('filter quote pages and generic outlooks, retain reported events',()=>{
 for(const title of ['Apple Inc. (AAPL) Stock Price, Financials and Quotes','Bitcoin 2027 Outlook: ETF Outflows','Bitcoin (BTC) liquidations'])assert.equal(statsPage(title),true)
 for(const title of ['Apple shares fall after results','Bitcoin liquidations hit $1 billion as price falls'])assert.equal(statsPage(title),false)
})
test('group explainers across days without merging releases or pricing',()=>{
 const entry=(date,type,title='What changed?',subject='Flash 20261214')=>({s:{date,title,url:title+date},subject,type})
 assert.equal(coverageGroups([entry('12-15',1),entry('12-17',2),entry('12-14',0),entry('12-17',2,'Pricing explained'),entry('12-17',1,'What changed?','Flash 20261017')],true).length,4)
})
