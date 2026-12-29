import { test } from "node:test";
import assert from "node:assert/strict";
import { strong, coverageText, trust } from "../src/relevance.ts";
import { coverageGroups } from "../src/chronology.ts";
test("a search index date, opinion and late recap cannot headline a price jump", () => {
  const x = { s: { checked: true }, type: 0, m: { date: "2026-12-01" } };
  assert.ok(strong(x));
  for (const y of [{ s: {} }, { type: 1 }, { type: 2 }, { m: null }])
    assert.ok(!strong({ ...x, ...y }));
  assert.ok(trust("www.reuters.com") > trust("example.org"));
  assert.equal(trust("notreuters.com"), 0);
  for (const lang of [
    "zh",
    "zh-Hant",
    "en",
    "ja",
    "ko",
    "es",
    "fr",
    "pt",
    "de",
    "ru",
    "id",
    "vi",
  ])
    assert.equal(coverageText(lang).length, 2);
});
test("a verified official release owns delayed press coverage but not pricing or routing", () => {
  const e = (title, type, official = false) => ({
    subject: "Flash-20261214",
    type,
    s: {
      title,
      official,
      url: title,
      date: type ? "2026-12-24" : "2026-12-14",
    },
  });
  const groups = coverageGroups(
    [
      e("Update", 0, true),
      e("Model released", 1),
      e("Flash routing", 1),
      e("New pricing", 1),
      e("Business recap", 2),
    ],
    true,
  );
  assert.deepEqual(
    groups.map((g) => g.length),
    [2, 1, 1, 1],
  );
});

import {stories} from '../src/context.ts'
test('exclude nonstandard article ports and group ships with the official changelog',()=>{
 const data=[{message_id:'m',content:[{toolName:'search_extra_knowledge',content:[{tabType:'search-result',params:[{url:'https://example.com:2087/abc',title:'Finance',publish_time:'2025-01-02'}]}]}]}]
 assert.equal(stories({data},'m').length,0)
 const group=coverageGroups([{s:{official:true,title:'Update'},subject:'Flash-20261214',type:0},{s:{title:'DeepSeek ships V4.1-Flash-1214'},subject:'Flash-20261214',type:1}],true)
 assert.equal(group.length,1)
})
