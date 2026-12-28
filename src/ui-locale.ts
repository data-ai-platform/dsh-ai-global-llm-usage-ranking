export const locales = {
  en: "English",
  zh: "简体中文",
  "zh-Hant": "繁體中文",
  ja: "日本語",
  ko: "한국어",
  es: "Español",
  fr: "Français",
  de: "Deutsch",
  pt: "Português",
  ru: "Русский",
  id: "Bahasa Indonesia",
  vi: "Tiếng Việt",
} as const;
export type UiLocale = keyof typeof locales;
export function supported(value: unknown): value is UiLocale {
  return typeof value === "string" && Object.hasOwn(locales, value);
}
const words = {
  en: "the and please compare show last days stocks prices price for with usage ranking top return returns charts chart analysis analyze of in over what how risk drawdown volatility trading volume daily trend",
  es: "muestra muéstrame compara dame analiza de las los el la del en una precio últimos días acciones rendimiento volatilidad gráfico gráficos uso diario modelos volumen caída rentabilidad tendencia solicitudes datos por favor",
  fr: "affiche affichez montrez montre moi comparez comparer analysez le les la des du cours derniers jours actions rendement volatilité graphique graphiques utilisation modèles volume baisse tendance de et sur pour données classement quotidien",
  de: "zeige zeig mir vergleiche analysiere der die das den von und mit letzten tage tagen aktien rendite kurs kurse volatilität nutzung volumen entwicklung modelle anfragen bitte für im verlauf",
  pt: "mostre exiba me comparar compare analise analisar os as dos das nos da do no em uma preço últimos dias ações retorno retornos volatilidade gráfico gráficos uso diário modelos volume queda rentabilidade tendência dados classificação solicitações por favor",
  id: "tampilkan bandingkan analisis tolong saya dan dengan untuk hari terakhir saham harga imbal hasil volatilitas volume penggunaan tolong tunjukkan bandingkan peringkat harian tren grafik selama permintaan berapa lihat dari",
  vi: "hiển thị so sánh phân tích cho tôi giá cổ phiếu trong ngày gần nhất vừa qua lợi nhuận biến động khối lượng sử dụng mô hình bảng xếp hạng của và xu hướng biểu đồ yêu cầu",
};
const vocabulary = Object.entries(words).map(
  ([lang, v]) => [lang, new Set(v.split(" "))] as const,
);
export function detectUi(question: unknown): UiLocale {
  if (typeof question !== "string") return "en";
  const raw = question.normalize("NFKC").trim();
  const clean = raw.replace(
    /https?:\/\/\S+|`[^`]*`|"[^"]*"|“[^”]*”|「[^」]*」/gu,
    " ",
  );
  const text = /\p{L}/u.test(clean) ? clean : raw;
  if (/[\p{Script=Hiragana}\p{Script=Katakana}]/u.test(text)) return "ja";
  if (/\p{Script=Hangul}/u.test(text)) return "ko";
  if (/[а-яё]/iu.test(text) && !/[іїєґўћђ]/iu.test(text)) return "ru";
  const latin = (text.toLowerCase().match(/\p{Script=Latin}+/gu) || []).filter(
    (s) =>
      ![
        "btc",
        "eth",
        "tsla",
        "nvda",
        "usdt",
        "k",
        "macd",
        "ma",
        "rsi",
        "llm",
        "ai",
      ].includes(s),
  );
  const han = (text.match(/\p{Script=Han}/gu) || []).length;
  if (han && !(latin.length >= 4 && latin.length > han)) {
    return /[體臺灣請幫較對過趨勢圖與線價漲報週後個幣產資據點開關險壓撐盤買賣額數顯簡單間應佔變動區詢檢視種總樣裡從強預測給這麼轉換張幾兩時複劃還億萬歷彙隻類頭師爾達風訊貨長統現]/u.test(
      text,
    )
      ? "zh-Hant"
      : "zh";
  }
  if (/[¿¡ñ]/iu.test(text)) return "es";
  if (/[ăđơưạ-ỹ]/iu.test(text)) return "vi";
  if (/[ãõ]/iu.test(text)) return "pt";
  if (/[ßäöü]/iu.test(text)) return "de";
  let top = 0.34,
    result: UiLocale = "en";
  for (const [lang, dict] of vocabulary) {
    let score = 0;
    for (const token of latin)
      if (dict.has(token))
        score += 1 / vocabulary.filter(([, other]) => other.has(token)).length;
    if (score > top) {
      result = lang as UiLocale;
      top = score;
    }
  }
  return result;
}
export function autoLocale(meta: any): UiLocale {
  if (supported(meta?.displayLang)) return meta.displayLang;
  const guessed = detectUi(meta?.title);
  if (guessed !== "en" && guessed !== "zh") return guessed;
  return supported(meta?.uiLang)
    ? meta.uiLang
    : supported(meta?.lang)
      ? meta.lang
      : guessed;
}
