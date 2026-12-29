const dict = {
  zh: "每日用量|累计用量|组内占比|首次记录|同期线索|事后复盘|仅数据异动|数据不完整或与榜单不符，请核对完整报告|平台份额|数据覆盖|收盘价|日成交额|主动买入占比|模型用量观察|来源日期由搜索返回，时间关联不代表因果",
  "zh-Hant":
    "每日用量|累計用量|組內佔比|首次記錄|同期線索|事後回顧|僅數據異動|資料不完整或與榜單不符，請核對完整報告|平台佔比|資料覆蓋|收盤價|日成交額|主動買入佔比|模型用量觀察|來源日期取自搜尋，時間關聯不代表因果",
  en: "Daily|Cumulative|Group share|First seen|Nearby coverage|Later review|Data only|Incomplete or conflicting data. Check the report.|Platform share|Coverage|Close|Turnover|Taker buy %|Model usage|Search dates are estimates. Timing does not prove causation.",
  ja: "日別|累計|グループ比率|初記録|同時期の報道|事後分析|データのみ|データ不足または不一致。レポートを確認してください|全体シェア|対象日数|終値|売買代金|買い比率|モデル使用量|検索日付は参考です。因果関係は未確認です",
  ko: "일별|누적|그룹 비율|첫 기록|동시기 보도|사후 분석|데이터만|불완전하거나 불일치하는 데이터입니다. 보고서를 확인하세요|플랫폼 점유율|기간|종가|거래대금|매수 비율|모델 사용량|검색 날짜이며 인과관계는 확인되지 않았습니다",
  fr: "Par jour|Cumul|Part du groupe|Première observation|Presse proche|Rétrospective|Données seules|Données incomplètes ou incohérentes. Vérifiez le rapport.|Part globale|Couverture|Clôture|Montant|Achats actifs %|Usage des modèles|Dates de recherche indicatives. Causalité non établie.",
  es: "Diario|Acumulado|Cuota del grupo|Primer registro|Noticias cercanas|Revisión posterior|Solo datos|Datos incompletos o incoherentes. Consulta el informe.|Cuota global|Cobertura|Cierre|Importe|Compras activas %|Uso de modelos|Fechas de búsqueda orientativas. Causalidad no demostrada.",
  de: "Täglich|Kumuliert|Gruppenanteil|Erster Eintrag|Zeitnahe Berichte|Rückblick|Nur Daten|Unvollständige oder abweichende Daten. Bericht prüfen.|Gesamtanteil|Abdeckung|Schlusskurs|Umsatz|Kaufanteil|Modellnutzung|Suchdaten sind Näherungen. Keine belegte Kausalität.",
  pt: "Diário|Acumulado|Fatia do grupo|Primeiro registro|Notícias próximas|Retrospectiva|Só dados|Dados incompletos ou inconsistentes. Confira o relatório.|Fatia global|Cobertura|Fechamento|Valor|Compras ativas %|Uso de modelos|Datas indicativas da busca. Causalidade não comprovada.",
  ru: "За день|Сумма|Доля в группе|Первая запись|События рядом|Обзор|Только данные|Данные неполны или расходятся. Проверьте отчёт.|Общая доля|Охват|Закрытие|Оборот|Доля покупок|Использование моделей|Даты поиска приблизительны. Причинность не подтверждена.",
  id: "Harian|Kumulatif|Porsi grup|Catatan awal|Berita terkait waktu|Tinjauan|Data saja|Data tidak lengkap atau berbeda. Periksa laporan.|Pangsa platform|Cakupan|Penutupan|Nilai|Beli aktif %|Penggunaan model|Tanggal pencarian bersifat perkiraan. Sebab belum terbukti.",
  vi: "Theo ngày|Tích lũy|Tỷ lệ nhóm|Ghi nhận đầu|Tin cùng kỳ|Nhìn lại|Chỉ dữ liệu|Dữ liệu thiếu hoặc không khớp. Kiểm tra báo cáo.|Thị phần|Phạm vi|Đóng cửa|Giá trị|Tỷ lệ mua|Mức dùng mô hình|Ngày tìm kiếm chỉ tham khảo. Chưa xác định nguyên nhân.",
};
export const terms = (lang: string) => (dict[lang] || dict.en).split("|");

const authText = {
  zh: "点击继续后提交原问题，可能消耗账号额度。",
  "zh-Hant": "點選繼續後送出原問題，可能消耗帳號額度。",
  en: "Continue to submit the original question. Account credits may be used.",
  ja: "続行すると元の質問が送信され、利用枠を消費する場合があります。",
  ko: "계속하면 원래 질문이 전송되며 크레딧이 사용될 수 있습니다.",
  fr: "Continuer envoie la question initiale et peut utiliser des crédits.",
  es: "Continuar envía la pregunta original y puede consumir créditos.",
  de: "Fortfahren sendet die ursprüngliche Frage und kann Guthaben verbrauchen.",
  pt: "Continuar envia a pergunta original e pode consumir créditos.",
  ru: "Продолжение отправит исходный вопрос и может расходовать лимит.",
  id: "Lanjutkan untuk mengirim pertanyaan awal. Kredit dapat terpakai.",
  vi: "Tiếp tục sẽ gửi câu hỏi gốc và có thể dùng hạn mức.",
};
export const approvalHint = (lang: string) => authText[lang] || authText.en;
const contextText = {
  zh: "近期背景 · 未证实与异动相关",
  "zh-Hant": "近期背景 · 未證實與異動相關",
  en: "Recent context · link to move unverified",
  ja: "最近の動向・関連未確認",
  ko: "최근 소식 · 연관성 미확인",
  fr: "Contexte récent · lien non établi",
  es: "Contexto reciente · sin vínculo confirmado",
  de: "Aktuelles · Zusammenhang unbestätigt",
  pt: "Contexto recente · relação não confirmada",
  ru: "Контекст · связь не подтверждена",
  id: "Konteks terkini · kaitan belum terbukti",
  vi: "Bối cảnh gần đây · chưa xác minh liên hệ",
};
export const contextLabel = (lang: string) =>
  contextText[lang] || contextText.en;
