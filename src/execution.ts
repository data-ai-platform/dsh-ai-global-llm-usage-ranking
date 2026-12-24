// DSH scopes tool calls to a session and turn. Never key reuse by question
// alone: identical questions in different turns must be allowed to run again.
function context(exec: any) {
  const session = exec.agent?.session;
  if (!session?.eventAt || !Number.isSafeInteger(session.seq)) return;
  let prompt = "",
    multiple = false;
  for (let i = session.seq - 1; i >= 0 && i >= session.seq - 2000; i--) {
    const e = session.eventAt(i);
    if (!e || e.type === "turn/end") return;
    if (e.type === "user/message" && e.data?.source?.kind === "user") {
      const parts = e.data.content;
      if (prompt || parts?.length !== 1 || parts[0]?.type !== "text")
        multiple = true;
      else prompt = parts[0].text.trim();
    }
    if (e.type === "turn/start") return { session, turn: i, prompt, multiple };
  }
}

export function userTurnText(exec: any, fallback: string) {
  const c = context(exec);
  return c && !c.multiple && c.prompt ? c.prompt : fallback;
}

export function singleDashboard(exec: any, question: string) {
  if (typeof exec.concludeTurn !== "function" || exec.parent) return false;
  const c = context(exec);
  if (!c || c.multiple || c.prompt !== question.trim()) return false;
  return (
    /(?:dashboard|看板|仪表盘)[。.!！?？\s]*$/i.test(question) &&
    !/另做|另写|多个|另外|同时|分别|还要|再帮|并且|导出|下载|发送|保存到|写入|以及其他|\n|\b(?:also|then|separate|export|download|save|email|send|multiple)\b|\b(?:csv|pdf|xlsx|pptx)\b/i.test(
      question,
    )
  );
}

export function turnGuard() {
  const recent = new WeakMap<
    object,
    { turn: number; question: string; task: Promise<any> }
  >();
  return async function run(
    exec: any,
    question: string,
    previous: string | undefined,
    submit: () => Promise<any>,
  ) {
    const c = context(exec);
    if (!c) return submit();
    const old = recent.get(c.session);
    if (old?.turn === c.turn) {
      const result = await old.task;
      exec.signal.throwIfAborted();
      if (
        old.question === question.trim() ||
        (previous && result.payload.id === previous)
      ) {
        // The original tool owns the UI. A repeated call must not mount another report.
        return {
          text:
            "Already processed this turn. Do not request or build another report. " +
            result.text,
          payload: { reused: true },
        };
      }
    }
    const task = Promise.resolve().then(submit);
    recent.set(c.session, { turn: c.turn, question: question.trim(), task });
    return task;
  };
}
