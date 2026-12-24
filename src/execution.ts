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

// Only standalone user controls can authorize a held submission. A quoted
// example, a fresh substantive question, or a login notification is not consent.
export function chatControl(value: string): "resume" | "login" | undefined {
  const text = value
    .trim()
    .toLowerCase()
    .replace(/[’]/g, "'")
    .replace(/[，,。.!！;；、]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const cn = text.replace(/ /g, "");
  const signed =
    /^(?:(?:我)?(?:已经|已)?(?:登录|登陆)(?:成功|好了|完成|了)?|(?:i(?:'m| am|'ve| have)? )?(?:already )?(?:signed|logged) in(?: now)?|login (?:complete|successful))$/i;
  if (signed.test(cn) || signed.test(text)) return "login";
  if (
    /^(?:(?:我)?(?:已经|已)?(?:登录|登陆)(?:成功|好了|完成|了)?)?(?:请|麻烦)?(?:帮我)?(?:继续|恢复|接着)(?:(?:刚才|之前|原来|上次|刚刚|原先|前面)的?)?(?:分析|任务|分析任务)?(?:吧|一下)?$/.test(
      cn,
    )
  )
    return "resume";
  if (
    /^(?:(?:(?:i(?:'m| am|'ve| have)? )?(?:already )?(?:signed|logged) in(?: now)?|login (?:complete|successful)) )?(?:please )?(?:continue|resume|proceed|go ahead)(?: (?:with )?(?:(?:my|the|previous|original|last|that) )*(?:analysis|task))?(?: please)?$/.test(
      text,
    )
  )
    return "resume";
}

const analysisTools = new Map([
  ["us_stock_analyze", "us-stock-analysis"],
  ["crypto_analyze", "crypto-analysis"],
  ["llm_usage_analyze", "global-llm-usage-ranking"],
]);
// Recover a trusted result from the most recent analysis turn in THIS session.
// Never accept a ticket, cloud ID or rewritten question supplied by the model.
export function priorAnalysis(exec: any, ownTool: string) {
  const c = context(exec);
  if (!c || c.multiple || !c.prompt || exec.parent) return;
  let candidate: any,
    calls = 0,
    differentTopic = false;
  for (let i = c.turn - 1; i >= Math.max(0, c.turn - 2000); i--) {
    const e = c.session.eventAt(i);
    if (!e || e.type === "session/end-seed") return;
    if (e.type === "user/message" && e.data?.source?.kind === "user") {
      const parts = e.data.content;
      if (
        parts?.length !== 1 ||
        parts[0]?.type !== "text" ||
        !chatControl(parts[0].text)
      )
        differentTopic = true;
    }
    if (e.type === "tool/result" && e.sourceEventSeqs?.length === 1) {
      const origin = c.session.eventAt(e.sourceEventSeqs[0]);
      if (
        origin?.type !== "tool/call" ||
        origin.data.callId !== e.data?.message?.toolCallId ||
        !analysisTools.has(origin.data.name)
      )
        continue;
      if (e.data.meta?.reused === true) continue;
      calls++;
      if (
        origin.data.name === ownTool &&
        e.data.meta?.kind === analysisTools.get(ownTool)
      )
        candidate = e.data.meta;
    }
    if (e.type === "turn/start" && (calls || differentTopic))
      return calls === 1 ? candidate : undefined;
  }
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
