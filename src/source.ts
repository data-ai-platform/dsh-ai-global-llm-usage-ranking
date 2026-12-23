// The report stores one companion JSON document per image. Never forward
// credentials, signed query parameters or the document's code and SQL fields.
const origin =
  "https://dola-singapore-1258344701.cos.ap-singapore.myqcloud.com";
export function companion(src: string) {
  try {
    const u = new URL(src);
    if (
      u.origin === origin &&
      !u.username &&
      !u.password &&
      /^\/images\/[\w.-]+\.png$/i.test(u.pathname)
    )
      return (
        origin +
        u.pathname
          .replace("/images/", "/echarts/chart_json/")
          .replace(/\.png$/i, ".json")
      );
  } catch {}
}
const numeric = (v: any) => typeof v === "number" && Number.isFinite(v);
const simple = (v: any) =>
  numeric(v) ||
  v === null ||
  (typeof v === "string" &&
    v.length <= 250 &&
    !/https?:|image:\/\/|javascript:|domm?ery/i.test(v));
function axis(a: any) {
  if (
    !["value", "time", "category"].includes(a?.type) ||
    a.inverse ||
    a.scale ||
    (a.axisLabel?.formatter && a.type !== "time")
  )
    return;
  if (
    a.type === "category" &&
    (!Array.isArray(a.data) || !a.data.every(simple))
  )
    return;
  if ([a.min, a.max].some((v) => v != null && !numeric(v))) return;
  return {
    type: a.type,
    data: a.type === "category" ? a.data : undefined,
    name: simple(a.name) ? a.name : "",
    min: a.min,
    max: a.max,
  };
}
function series(s: any) {
  if (
    !["line", "bar"].includes(s?.type) ||
    !Array.isArray(s.data) ||
    !s.data.length ||
    s.stack ||
    s.encode ||
    s.markArea ||
    s.markPoint ||
    s.xAxisIndex ||
    s.yAxisIndex ||
    s.areaStyle
  )
    return;
  const data = s.data.map((p) => {
    const v = p && typeof p === "object" && !Array.isArray(p) ? p.value : p;
    if (!(simple(v) || (Array.isArray(v) && v.length === 2 && v.every(simple))))
      throw Error();
    const label = p?.label?.formatter;
    return typeof label === "string" &&
      simple(label) &&
      /^[\d\s.,%+()−-]+$/.test(label)
      ? {
          value: v,
          label: {
            show: s.type === "bar" && s.data.length <= 10,
            formatter: label,
          },
        }
      : v;
  });
  let markLine;
  if (s.markLine) {
    const lines = s.markLine.data.map((l) => {
      if (!numeric(l.yAxis)) throw Error();
      return { yAxis: l.yAxis };
    });
    markLine = {
      data: lines,
      symbol: "none",
      label: { show: false },
      silent: true,
      lineStyle: { type: "dashed", opacity: 0.5 },
    };
  }
  return {
    itemStyle: /^#[0-9a-f]{6}$/i.test(s.itemStyle?.color)
      ? { color: s.itemStyle.color }
      : undefined,
    type: s.type,
    name: simple(s.name) ? s.name : "",
    data,
    markLine,
    smooth: s.smooth === true,
    step: ["start", "middle", "end"].includes(s.step) ? s.step : false,
    connectNulls: s.connectNulls === true,
  };
}
export function options(doc: any) {
  try {
    const rows = doc?.charts;
    if (!Array.isArray(rows) || !rows.every(Array.isArray)) return;
    const list = rows.flat();
    if (!list.length || list.length > 6) return;
    return list.map((o) => {
      const xAxis = axis(o.xAxis),
        yAxis = axis(o.yAxis);
      if (
        !xAxis ||
        !yAxis ||
        o.dataset ||
        o.visualMap ||
        o.polar ||
        o.dataZoom ||
        !Array.isArray(o.series) ||
        !o.series.length ||
        o.series.length > 40
      )
        throw Error();
      const lines = o.series.map(series);
      if (lines.some((s) => !s)) throw Error();
      return {
        title: { text: simple(o.title?.text) ? o.title.text : "" },
        xAxis,
        yAxis,
        series: lines,
      };
    });
  } catch {
    return;
  }
}
export async function loadChart(image, signal?: AbortSignal) {
  const url = companion(image.src);
  if (!url) return image;
  try {
    const timeout = AbortSignal.timeout(4000);
    const res = await fetch(url, {
      redirect: "error",
      credentials: "omit",
      signal: signal ? AbortSignal.any([timeout, signal]) : timeout,
    });
    if (!res.ok || !res.body) return image;
    const reader = res.body.getReader(),
      decoder = new TextDecoder();
    let text = "",
      size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.length;
      if (size > 1500000) {
        await reader.cancel();
        return image;
      }
      text += decoder.decode(value, { stream: true });
    }
    const plots = options(JSON.parse(text + decoder.decode()));
    if (plots) return { ...image, plots };
  } catch {}
  return image;
}
