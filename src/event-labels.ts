const copy = {
  zh: "异动|报道|检索日期|官方|市场观点|首次领先|用量峰值|版本记录|更新|点击定位 · 左右键切换|日用量|首次出现与发布需分别核实|事件日|当日领先|其他来源|时间相邻不能证明因果",
  "zh-Hant":
    "異動|報導|檢索日期|官方|市場觀點|首次領先|用量峰值|版本紀錄|更新|點擊定位 · 左右鍵切換|日用量|首次出現與發布需分別核實|事件日|當日領先|其他來源|時間相鄰不能證明因果",
  en: "Moves|Reports|Search date|Official|Opinion|First lead|Peak usage|Version history|Updated|Click to pin · Use arrow keys|Daily usage|First seen and release are separate|Event date|Daily leader|Other sources|Timing alone does not establish causality",
  ja: "変動|報道|検索日|公式|見解|初の首位|利用ピーク|バージョン履歴|更新|クリックで固定 · 矢印で移動|日別利用量|初観測と公開は別です|イベント日|当日首位|他の情報源|時期だけで因果関係は判断できません",
  ko: "변동|보도|검색일|공식|의견|첫 선두|최대 사용량|버전 기록|수정|클릭하여 고정 · 화살표로 이동|일별 사용량|첫 관측과 출시는 다릅니다|이벤트 날짜|일일 선두|다른 출처|시점만으로 인과관계를 알 수 없습니다",
  es: "Cambios|Noticias|Fecha de búsqueda|Oficial|Opinión|Primer liderato|Uso máximo|Historial de versiones|Actualización|Clic para fijar · Flechas para mover|Uso diario|Primera observación y lanzamiento son distintos|Fecha del evento|Líder diario|Otras fuentes|La coincidencia temporal no implica causalidad",
  fr: "Variations|Presse|Date de recherche|Officiel|Avis|Première place|Pic d’usage|Historique des versions|Modifié|Clic pour fixer · Flèches pour naviguer|Usage quotidien|Première observation et sortie sont distinctes|Événement|En tête du jour|Autres sources|La proximité temporelle ne prouve pas la causalité",
  de: "Kurs|Berichte|Suchdatum|Offiziell|Meinung|Erste Führung|Spitzenwert|Versionsverlauf|Aktualisiert|Klick fixiert · Pfeile navigieren|Tagesnutzung|Erste Sichtung und Veröffentlichung sind getrennt|Ereignistag|Tagesspitze|Weitere Quellen|Zeitliche Nähe beweist keine Ursache",
  pt: "Variações|Notícias|Data da busca|Oficial|Opinião|Primeira liderança|Pico de uso|Histórico de versões|Atualizado|Clique para fixar · Navegue com setas|Uso diário|Primeiro registro e lançamento são distintos|Data do evento|Líder diário|Outras fontes|Proximidade temporal não comprova causalidade",
  ru: "Динамика|Новости|Дата поиска|Официально|Мнение|Первое лидерство|Пик|История версий|Обновлено|Нажмите для выбора · Стрелки для перехода|За день|Первое наблюдение и выпуск различаются|Дата события|Лидер дня|Другие источники|Совпадение дат не доказывает причинность",
  id: "Gerakan|Berita|Tanggal pencarian|Resmi|Opini|Pertama unggul|Puncak|Riwayat versi|Diperbarui|Klik untuk memilih · Navigasi dengan panah|Harian|Pertama terlihat dan tanggal rilis berbeda|Tanggal acara|Pemimpin harian|Sumber lain|Kedekatan waktu tidak membuktikan sebab",
  vi: "Biến động|Tin tức|Ngày tìm|Chính thức|Ý kiến|Lần đầu dẫn đầu|Đỉnh|Lịch sử phiên bản|Cập nhật|Nhấp để ghim · Dùng phím mũi tên|Theo ngày|Ghi nhận đầu tiên khác với phát hành|Ngày sự kiện|Dẫn đầu ngày|Nguồn khác|Thời điểm gần nhau không chứng minh nguyên nhân",
};
export const eventsText = (lang: string) => (copy[lang] || copy.en).split("|");

const topics = {
  zh: "暂无可标注的报道日期|财报|清算|下跌|上涨|版本更新|同一事件|未核实发布日期",
  "zh-Hant":
    "暫無可標註的報導日期|財報|清算|下跌|上漲|版本更新|同一事件|未核實發布日期",
  en: "No report dates to plot|Earnings|Liquidations|Drop|Rise|Version update|Same event|Publication date unverified",
  ja: "表示可能な報道日なし|決算|清算|下落|上昇|バージョン更新|同じ出来事|公開日未確認",
  ko: "표시할 보도일 없음|실적|청산|하락|상승|버전 업데이트|같은 사건|게시일 미확인",
  fr: "Aucune date à tracer|Résultats|Liquidations|Baisse|Hausse|Mise à jour|Même événement|Date non vérifiée",
  es: "Sin fechas para marcar|Resultados|Liquidaciones|Caída|Subida|Nueva versión|Mismo evento|Fecha sin verificar",
  de: "Keine Daten zum Markieren|Ergebnisse|Liquidationen|Rückgang|Anstieg|Versionsupdate|Gleiches Ereignis|Datum ungeprüft",
  pt: "Sem datas para marcar|Resultados|Liquidações|Queda|Alta|Nova versão|Mesmo evento|Data não verificada",
  ru: "Нет дат для отметки|Отчёт|Ликвидации|Спад|Рост|Обновление|То же событие|Дата не проверена",
  id: "Tidak ada tanggal untuk ditandai|Laba|Likuidasi|Turun|Naik|Pembaruan|Peristiwa sama|Tanggal belum diverifikasi",
  vi: "Không có ngày để đánh dấu|Lợi nhuận|Thanh lý|Giảm|Tăng|Bản cập nhật|Cùng sự kiện|Ngày chưa xác minh",
};
export const topicText = (lang: string) =>
  (topics[lang] || topics.en).split("|");

const flow = {
  zh: "分析这一天|已提交|数据就绪|核对资讯|整理报告|分析进行中",
  "zh-Hant": "分析這一天|已提交|資料就緒|核對資訊|整理報告|分析進行中",
  en: "Analyze this day|Submitted|Data ready|Check sources|Report|Analyzing",
  ja: "この日を分析|送信済み|データ取得済み|出典確認|レポート|分析中",
  ko: "이날 분석|제출됨|데이터 준비됨|출처 확인|보고서|분석 중",
  es: "Analizar el día|Enviado|Datos listos|Verificar fuentes|Informe|Analizando",
  fr: "Analyser ce jour|Envoyé|Données prêtes|Vérifier les sources|Rapport|Analyse en cours",
  de: "Tag analysieren|Gesendet|Daten bereit|Quellen prüfen|Bericht|Analyse läuft",
  pt: "Analisar este dia|Enviado|Dados prontos|Verificar fontes|Relatório|Analisando",
  ru: "Анализ дня|Отправлено|Данные готовы|Проверка источников|Отчёт|Анализ",
  id: "Analisis hari ini|Terkirim|Data siap|Periksa sumber|Laporan|Menganalisis",
  vi: "Phân tích ngày này|Đã gửi|Có dữ liệu|Kiểm tra nguồn|Báo cáo|Đang phân tích",
};
export const flowText = (lang: string) => (flow[lang] || flow.en).split("|");
