export function milestones(
  dates: string[],
  traces: any[],
  first: number,
  sources: any[],
) {
  const result: any[] = [];
  const present = traces.filter((o) =>
    o.l.values.slice(first).some(Number.isFinite),
  );
  const index = (o) => o.l.values.findIndex(Number.isFinite);
  const tracked = present.find((o) => index(o) > first) || present[0];
  if (!tracked) return [];
  const v = tracked.l.values;
  const add = (i, kind, series = tracked) => {
    if (i >= first && i < dates.length && Number.isFinite(series.l.values[i]))
      result.push({ i, date: dates[i], kind, ...series });
  };
  const firstSeen = index(tracked);
  if (firstSeen > 0) add(firstSeen, "first");
  const lead = v.findIndex(
    (n, i) =>
      i > 0 &&
      Number.isFinite(n) &&
      present.length > 1 &&
      present.every(
        (o) =>
          o === tracked ||
          (Number.isFinite(o.l.values[i]) && o.l.values[i] < n),
      ) &&
      present.some(
        (o) =>
          Number.isFinite(v[i - 1]) &&
          Number.isFinite(o.l.values[i - 1]) &&
          v[i - 1] <= o.l.values[i - 1],
      ),
  );
  add(lead, "lead");
  const top = Math.max(...v.slice(first).filter(Number.isFinite));
  add(v.indexOf(top, first), "peak");
  const review = sources
    .filter((x) => x.type === 1 && x.subject === tracked.l.name && x.s.checked)
    .sort((a, b) => a.s.date.localeCompare(b.s.date))[0];
  if (review) add(dates.indexOf(review.s.date), "review");
  return result.sort((a, b) => a.i - b.i);
}
