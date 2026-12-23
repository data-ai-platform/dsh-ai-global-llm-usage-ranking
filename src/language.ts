export function language(value: unknown): "zh" | "en" {
  return typeof value === "string" && /^zh(?:[-_]|$)/i.test(value.trim())
    ? "zh"
    : "en";
}
