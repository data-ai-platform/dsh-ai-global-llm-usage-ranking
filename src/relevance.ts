const copy = {
  zh: "暂无可核实的同期报道|背景与复盘",
  "zh-Hant": "暫無可核實的同期報導|背景與回顧",
  en: "No verified coverage near this event|Background and recaps",
  ja: "同時期の確認済み報道はありません|背景と振り返り",
  ko: "같은 시기의 확인된 보도가 없습니다|배경 및 회고",
  es: "Sin cobertura verificada de esas fechas|Contexto y análisis posteriores",
  fr: "Aucune couverture vérifiée à cette date|Contexte et rétrospectives",
  de: "Keine bestätigten zeitnahen Berichte|Hintergrund und Rückblick",
  pt: "Sem notícias verificadas nesse período|Contexto e retrospectivas",
  ru: "Нет подтверждённых публикаций за этот период|Контекст и обзоры",
  id: "Belum ada berita terverifikasi di sekitar tanggal ini|Latar dan ulasan",
  vi: "Chưa có tin đã xác minh gần ngày này|Bối cảnh và tổng kết",
};
export const coverageText = (lang: string) =>
  (copy[lang] || copy.en).split("|");
export const strong = (x: any) => x.type === 0 && !!x.m && !!x.s.checked;
export function trust(host: string) {
  if (
    /(^|\.)(sec\.gov|reuters\.com|apnews\.com|apple\.com|investor\.nvidia\.com|binance\.com|coinbase\.com|deepseek\.com|anthropic\.com|openai\.com|openrouter\.ai|nasdaq\.com|nyse\.com|coindesk\.com|bloomberg\.com|wsj\.com|ft\.com|cboe\.com|cmegroup\.com|theblock\.co)$|^(ir|investor|investors)\./i.test(
      host,
    )
  )
    return 2;
  return /(^|\.)(hollowpointtrading\.com|signalpress\.com|whitmantrading\.com|stockanalysis\.com|marketbeat\.com|tipranks\.com)$/i.test(
    host,
  )
    ? -1
    : 0;
}
