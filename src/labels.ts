// Controls are local. Never translate source titles or the original report.
const copy = {
  en: "Select range|Published|News|No matching sources|Analyze selection|Added to draft|Explore price history|Explore model rankings|Review events and data|Change|Max drawdown|Reset|Compare|Show all",
  zh: "框选区间|报道日期|相关资讯|暂无匹配来源|分析选中区间|已填入草稿|深入查看行情与走势|探索完整模型榜单|查看完整事件与数据分析|区间变化|最大回撤|重置|对比|全部",
  "zh-Hant":
    "框選區間|報導日期|相關資訊|暫無符合的來源|分析所選區間|已填入草稿|深入查看行情與走勢|探索完整模型榜單|查看完整事件與資料分析|區間變化|最大回撤|重設|比較|全部",
  ja: "期間を選択|掲載日|関連ニュース|該当する情報源なし|選択期間を分析|下書きに追加しました|価格推移の詳細|モデルランキングの詳細|ニュースとデータの詳細|変化率|最大ドローダウン|リセット|比較|すべて",
  ko: "구간 선택|보도일|관련 뉴스|일치하는 출처 없음|선택 구간 분석|초안에 추가됨|가격 추이 보기|전체 모델 순위 보기|뉴스 및 데이터 분석 보기|변화율|최대 낙폭|초기화|비교|전체",
  es: "Seleccionar periodo|Publicado|Noticias|Sin fuentes coincidentes|Analizar periodo|Añadido al borrador|Explorar precios|Ver clasificación completa|Ver noticias y datos|Variación|Caída máxima|Restablecer|Comparar|Ver todo",
  fr: "Choisir une période|Publication|Actualités|Aucune source correspondante|Analyser la période|Ajouté au brouillon|Explorer les cours|Classement complet|Voir les actualités et données|Variation|Baisse maximale|Réinitialiser|Comparer|Tout voir",
  de: "Zeitraum wählen|Veröffentlicht|Nachrichten|Keine passenden Quellen|Auswahl analysieren|Zum Entwurf hinzugefügt|Kursverlauf ansehen|Modellrangliste ansehen|Nachrichten und Daten ansehen|Änderung|Maximaler Rückgang|Zurücksetzen|Vergleichen|Alle",
  pt: "Selecionar período|Publicação|Notícias|Sem fontes correspondentes|Analisar período|Adicionado ao rascunho|Explorar preços|Ver ranking completo|Ver notícias e dados|Variação|Queda máxima|Redefinir|Comparar|Tudo",
  ru: "Выбрать период|Публикация|Новости|Нет подходящих источников|Анализ периода|Добавлено в черновик|История цен|Рейтинг моделей|Новости и данные|Изменение|Макс. просадка|Сбросить|Сравнить|Все",
  id: "Pilih periode|Terbit|Berita|Tidak ada sumber yang cocok|Analisis periode|Ditambahkan ke draf|Lihat riwayat harga|Lihat peringkat model|Lihat berita dan data|Perubahan|Penurunan maksimum|Atur ulang|Bandingkan|Semua",
  vi: "Chọn khoảng|Ngày đăng|Tin tức|Không có nguồn phù hợp|Phân tích khoảng đã chọn|Đã thêm vào bản nháp|Xem lịch sử giá|Xem xếp hạng mô hình|Xem tin tức và dữ liệu|Thay đổi|Sụt giảm tối đa|Đặt lại|So sánh|Tất cả",
};
export function words(lang: string) {
  const [
    range,
    published,
    related,
    empty,
    ask,
    added,
    priceReport,
    usageReport,
    eventReport,
    change,
    drawdown,
    reset,
    compare,
    all,
  ] = (copy[lang] || copy.en).split("|");
  return {
    range,
    published,
    related,
    empty,
    ask,
    added,
    priceReport,
    usageReport,
    eventReport,
    change,
    drawdown,
    reset,
    compare,
    all,
  };
}
