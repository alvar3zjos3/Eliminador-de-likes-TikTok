export function summarize(entries, days, now = Date.now()) {
  const from = days ? now - days * 86400000 : 0;
  const sessions = entries.filter((row) => row.time >= from && row.time <= now);
  const byDay = new Map();
  let removed = 0,
    unconfirmed = 0;
  for (const { time, done, uncertain } of sessions) {
    const date = new Date(time).toISOString().slice(0, 10);
    byDay.set(date, (byDay.get(date) ?? 0) + done);
    removed += done;
    unconfirmed += uncertain;
  }
  const daily = Array.from(byDay, ([date, count]) => ({ date, count })).sort(
    (a, b) => b.date.localeCompare(a.date),
  );
  return {
    days,
    removed,
    unconfirmed,
    daily,
    sessions: sessions.map(({ time, size, done, uncertain, kind }) => ({
      kind: ["reposts", "bookmarks"].includes(kind) ? kind : "likes",
      started: new Date(time).toISOString(),
      size,
      done,
      uncertain,
    })),
  };
}
export function activityReport(summary, type) {
  if (type === "json") return JSON.stringify(summary, null, 2);
  return [
    "started_utc,category,selected,removed,unconfirmed",
    ...summary.sessions.map(({ started, kind, size, done, uncertain }) =>
      [started, kind, Number(size), Number(done), Number(uncertain)].join(","),
    ),
  ].join("\r\n");
}
