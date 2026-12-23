import { homedir } from "node:os";
import { join } from "node:path";
export const base = "https://domery.ai";
export const settings = {
  tokenFile: join(homedir(), ".dsh/dsh-ai-mola-video/production/token"),
  oauthRedirectUri: "",
  oauthAuthorizeUrl: base + "/connect/authorize",
  oauthTokenUrl: base + "/external/abi_shakespeare/oauth/token",
  oauthClientId: "deepseek-harness",
  oauthScope: "skills",
  requestTimeoutMs: 30000,
};
export type DomeryConfig = typeof settings;
