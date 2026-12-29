const messages = {
  en: "News could not be loaded. The data and charts are still available.",
  zh: "资讯暂时读取失败，数据和图表仍可查看。",
  "zh-Hant": "暫時無法讀取新聞，仍可查看資料與圖表。",
  ja: "ニュースを読み込めませんでした。データとグラフは引き続き確認できます。",
  ko: "뉴스를 불러오지 못했습니다. 데이터와 차트는 확인할 수 있습니다.",
  es: "No se pudieron cargar las noticias. Los datos y gráficos siguen disponibles.",
  fr: "Impossible de charger les actualités. Les données et graphiques restent disponibles.",
  pt: "Não foi possível carregar as notícias. Os dados e gráficos continuam disponíveis.",
  de: "Nachrichten konnten nicht geladen werden. Daten und Diagramme sind weiterhin verfügbar.",
  ru: "Не удалось загрузить новости. Данные и графики по-прежнему доступны.",
  id: "Berita tidak dapat dimuat. Data dan grafik tetap tersedia.",
  vi: "Không tải được tin tức. Bạn vẫn có thể xem dữ liệu và biểu đồ.",
};
export const newsNotice = (lang: string) => messages[lang] || messages.en;
