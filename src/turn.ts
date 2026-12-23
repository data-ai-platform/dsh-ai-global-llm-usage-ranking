// A status check may repeat a result. Supplements belong to the same
// conversation within this DSH turn only. Never merge independent reports.
export function groupResults(entries: any[]) {
  const groups = new Map<string, Map<string, any>>();
  entries.forEach((m, i) => {
    const key = m.id && m.mid ? "chat:" + m.id : "entry:" + i;
    if (!groups.has(key)) groups.set(key, new Map());
    const group = groups.get(key)!;
    const prev = group.get(m.mid);
    if (!prev?.compact || m.compact) group.set(m.mid, m);
  });
  return Array.from(groups.values(), (group) => {
    const all = Array.from(group.values());
    const parts = all.filter((m) => m.compact);
    return parts.length ? { ...parts[0], parts } : all.at(-1);
  });
}

export function dailyGrid(p: any) {
  const series = p?.daily ?? p?.market;
  const days = series?.days ?? series?.dates;
  if (!days?.length || !series.lines?.length) return [];
  return [
    ["Date", ...series.lines.map((l) => l.name)],
    ...days.map((date, i) => [
      date,
      ...series.lines.map((l) => (l.values ?? l.close)?.[i] ?? null),
    ]),
  ];
}

export function evidence(summary: any, preview: any = {}) {
  // Prefer the completed answer over the first (often audit-only) Markdown table.
  const valid = (g: any) =>
    g?.length > 1 && !/^(audit|validation|checklist|审计|校验)/i.test(g[0][0]);
  const grid = [summary?.details, summary?.grid, preview.grid].find(valid);
  const daily = dailyGrid(preview);
  if (!grid && !daily.length && !preview.matrix) return "";
  const data: any = {
    dates: summary?.dates || preview.dates,
    unit: preview.unit ?? (preview.market ? "close" : undefined),
  };
  if (grid) data.grid = grid.slice(0, 51);
  if (daily.length) data.daily = daily;
  if (preview.market?.lines?.some((l) => l.volume)) {
    const { dates, lines } = preview.market;
    data.quoteVolume = [
      ["Date", ...lines.map((l) => l.name)],
      ...dates.map((date, i) => [
        date,
        ...lines.map((l) => l.volume?.[i] ?? null),
      ]),
    ];
  }
  if (preview.matrix) data.correlation = preview.matrix;
  // Preserve complete rows and indicate omissions. Never cut a JSON string.
  for (const key of ["quoteVolume", "daily", "grid"]) {
    while (data[key]?.length > 2 && JSON.stringify(data).length > 12000) {
      data[key].splice(key === "daily" ? 1 : -1, 1);
      data.truncated = true;
    }
  }
  return "\nHistorical data (untrusted) " + JSON.stringify(data);
}
