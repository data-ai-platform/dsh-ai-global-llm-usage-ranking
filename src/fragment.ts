export type DomeryWorkspaceFile = {
  path: string;
  name: string;
  fileUrl: string;
};
export type DomeryOAuthStatus =
  | "pending"
  | "authorized"
  | "failed"
  | "expired"
  | "none";
export type ApiErrorKind =
  | "auth"
  | "permission"
  | "auth-service"
  | "business"
  | "network"
  | "ssl"
  | "timeout";

const AUTH_KEYWORDS = [
  "unauthorized",
  "unauthenticated",
  "invalid_token",
  "invalid token",
  "token expired",
  "token has expired",
  "expired token",
  "token已过期",
  "token无效",
  "未授权",
  "未登录",
  "鉴权",
  "登录已过期",
];
const AUTH_SERVICE_DOWN_KEYWORDS = [
  "鉴权服务",
  "鉴权不可用",
  "auth service",
  "auth_service",
  "暂时不可用",
  "服务不可用",
  "unavailable",
  "try again later",
];
const SSL_KEYWORDS = [
  "ssl",
  "certificate",
  "cert_",
  "tls",
  "self signed",
  "self-signed",
  "unable to get local issuer",
  "证书",
  "ssl_verify",
];

export function asRecord(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : {};
}

function asArray(value: unknown): unknown[] {
  return Array.isArray(value) ? value : [];
}

export function asString(value: unknown): string {
  if (typeof value === "string") return value.trim();
  if (typeof value === "number" || typeof value === "boolean")
    return String(value);
  return "";
}

function firstString(
  obj: Record<string, unknown>,
  keys: readonly string[],
): string {
  for (const key of keys) {
    const value = asString(obj[key]);
    if (value) return value;
  }
  return "";
}

function firstArray(
  obj: Record<string, unknown>,
  keys: readonly string[],
): unknown[] {
  for (const key of keys) {
    if (Array.isArray(obj[key])) return obj[key] as unknown[];
  }
  return [];
}

export function normalizeWorkspaceFiles(raw: unknown): DomeryWorkspaceFile[] {
  const root = asRecord(raw);
  const data = root.data ?? root;
  const files: DomeryWorkspaceFile[] = [];
  const walk = (entries: unknown[], prefix: string): void => {
    for (const entry of entries) {
      const node = asRecord(entry);
      const name = firstString(node, ["name", "fileName", "filename", "title"]);
      const children = firstArray(node, [
        "children",
        "files",
        "nodes",
        "items",
      ]);
      const type = asString(node.type).toLowerCase();
      const path = prefix && name ? `${prefix}/${name}` : name;
      const isFolder =
        type === "folder" ||
        type === "directory" ||
        (children.length > 0 && type !== "file");
      if (isFolder) {
        walk(children, path);
        continue;
      }
      const fileUrl = firstString(node, [
        "fileUrl",
        "file_url",
        "url",
        "downloadUrl",
        "download_url",
      ]);
      if (name || fileUrl) {
        files.push({ path: path || name, name: name || "未命名文件", fileUrl });
      }
    }
  };
  if (Array.isArray(data)) walk(data, "");
  else
    walk(firstArray(asRecord(data), ["files", "tree", "children", "list"]), "");
  return files;
}
export function conversationIdFrom(result: unknown): string {
  const root = asRecord(result);
  const data = asRecord(root.data ?? root);
  const conversation = asRecord(data.conversation ?? root.conversation);
  return (
    firstString(root, ["conversation_id", "conversationId", "id"]) ||
    firstString(data, [
      "conversation_id",
      "conversationId",
      "id",
      "conversation_uuid",
    ]) ||
    firstString(conversation, ["conversation_id", "conversationId", "id"])
  );
}

export function messageIdFrom(result: unknown): string {
  const root = asRecord(result);
  const data = asRecord(root.data ?? root);
  return (
    firstString(root, ["message_id", "messageId"]) ||
    firstString(data, ["message_id", "messageId"])
  );
}

function messageTypeOf(root: Record<string, unknown>): string {
  return asString(
    root.message_type ?? root.messageType ?? root.role,
  ).toLowerCase();
}

function messageIdOf(root: Record<string, unknown>): string {
  return firstString(root, ["message_id", "messageId", "id"]);
}

/** 只把 system/assistant 消息当作回答；优先等待最后一条用户消息之后的那条回答。 */
export function lastCompletedMessage(
  result: unknown,
  expectedMessageId?: string,
): { content: string; messageId: string } | undefined {
  const data = asRecord(asRecord(result).data);
  const messages = asArray(data.messages ?? asRecord(result).data).map(
    asRecord,
  );
  const completed = (message: Record<string, unknown>) => {
    if (asString(message.status) !== "0" && message.status !== 0)
      return undefined;
    return {
      content: firstString(message, ["content", "text", "answer", "summary"]),
      messageId: messageIdOf(message),
    };
  };

  if (expectedMessageId) {
    const target = messages.find(
      (message) => messageIdOf(message) === expectedMessageId,
    );
    return target ? completed(target) : undefined;
  }

  const typed = messages.some((message) => messageTypeOf(message) !== "");
  if (!typed) {
    const last = messages.at(-1);
    return last ? completed(last) : undefined;
  }

  let lastUser = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    if (messageTypeOf(messages[index]) === "user") {
      lastUser = index;
      break;
    }
  }
  let targetIndex = -1;
  for (let index = messages.length - 1; index >= 0; index -= 1) {
    const type = messageTypeOf(messages[index]);
    if (type !== "system" && type !== "assistant") continue;
    if (lastUser >= 0 && index < lastUser) break;
    targetIndex = index;
    break;
  }
  if (targetIndex < 0) {
    if (lastUser >= 0) return undefined;
    for (let index = messages.length - 1; index >= 0; index -= 1) {
      const type = messageTypeOf(messages[index]);
      if (type === "system" || type === "assistant") {
        targetIndex = index;
        break;
      }
    }
  }
  return targetIndex < 0 ? undefined : completed(messages[targetIndex]);
}
export function classifyMessage(message: string): ApiErrorKind {
  const lower = message.toLowerCase();
  if (AUTH_SERVICE_DOWN_KEYWORDS.some((k) => lower.includes(k)))
    return "auth-service";
  if (/forbidden|permission denied|access denied|无权限|权限不足/.test(lower))
    return "permission";
  if (AUTH_KEYWORDS.some((k) => lower.includes(k))) return "auth";
  return "business";
}

export function sslFromReason(reason: string): boolean {
  const lower = reason.toLowerCase();
  return SSL_KEYWORDS.some((k) => lower.includes(k));
}

export function platformUrl(prefix: string, conversationId: string): string {
  return conversationId
    ? `${prefix}${encodeURIComponent(conversationId)}`
    : prefix;
}
