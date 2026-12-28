import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { detectUi, autoLocale, locales } from "../src/ui-locale.ts";
const cases = {
  en: "Compare the returns for NVDA and TSLA",
  zh: "请分析 BTC 的收益率和回撤",
  "zh-Hant": "幫我比較最近七天的模型用量與趨勢",
  ja: "過去7日間の利用状況を比較してください",
  ko: "최근 90일 주가와 변동성을 비교해 줘",
  es: "Compara el rendimiento y la volatilidad de BTC y ETH",
  fr: "Montre le classement des modèles par utilisation",
  de: "Zeige mir den Kurs der letzten 30 Tage",
  pt: "Mostre o ranking dos modelos nos últimos 7 dias",
  ru: "Сравни доходность за последние 90 дней",
  id: "Bandingkan harga saham selama 30 hari terakhir",
  vi: "So sánh giá cổ phiếu trong 30 ngày qua",
};
for (const [lang, text] of Object.entries(cases))
  test("UI auto " + lang, () => {
    assert.equal(detectUi(text), lang);
    assert.equal(
      autoLocale({ displayLang: lang, lang: "en", title: "translated" }),
      lang,
    );
  });
test("12 locales, same UI keys, table count preserved", () => {
  const dict = JSON.parse(fs.readFileSync("src/ui-labels.json", "utf8"));
  assert.deepEqual(Object.keys(locales).sort(), Object.keys(cases).sort());
  for (const lang of Object.keys(cases)) {
    const values =
      dict[lang] ||
      JSON.parse(fs.readFileSync("locale/" + lang + ".json", "utf8")).messages;
    for (const key of [
      "display",
      "follow",
      "authorize",
      "continueReport",
      "restoreBoard",
      "buyShare",
      "interval",
      "change",
      "model",
      "accountHint",
      "data",
      "closeTab",
      "volume",
      "ranksTab",
      "back",
    ])
      assert.ok(values[key]?.trim(), lang + " " + key);
    assert.ok(values.allRows.includes("{n}"));
  }
  assert.equal(detectUi("BTC/USDT · 1D"), "en");
  assert.equal(autoLocale({ title: "BTC 过去30天", uiLang: "zh" }), "zh");
  assert.equal(autoLocale({ title: "BTCのチャート", uiLang: "en" }), "ja");
});
