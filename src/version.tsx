import { createPluginUpdates } from "@data-ai-platform/dsh-plugin-sdk/client";
import { name, version } from "../package.json";
import history from "../release-notes.json";
import { useDisplay } from "./display.tsx";
import icon from "../assets/usage-ranking.png";
export const {
  Version,
  Preferences,
  useAnalysisView,
  startUpdates,
  registerHome,
} = createPluginUpdates({
  name,
  version,
  history,
  useDisplay,
  icon,
  label: "Global LLM Usage Ranking",
});
