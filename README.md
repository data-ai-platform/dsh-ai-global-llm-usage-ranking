# Global LLM Usage Ranking

Rank models by tokens or requests and explore daily trends in DeepSeek Harness. Shares and changes appear when available. Figures describe the selected dataset and period only.

Try “Rank the top 10 models by tokens over the latest seven complete days. Show their shares and the top five daily trends. State the source coverage.”

Install the local .tgz in the plugin manager and restart DeepSeek Harness. Sign in via the account card. Questions go to a cloud service and may use credits. Avoid sending secrets. Open the full report for methodology and limitations.

Charts follow report order and use the supplied ECharts options or the corresponding report image.

Available data and interactive HTML reports appear in chat. Enlarge the preview to explore it. The final view uses the report for this message, with charts or a table as fallback. Open the full report to continue in the original conversation.

After signing in, reply **Signed in, please continue** in the same chat or click **Continue analysis** on the original card. Both use the same request. Confirming sign-in alone does not submit it. Pending requests stay in memory for 30 minutes. Resend the question after expiry or restart if it was never submitted. Submitted task IDs are saved locally so a refresh only checks the existing task.

Host compatibility: DSH `>=0.1.7-alpha.1`. Representative releases through `0.4.0-alpha.1` were tested; newer releases are not blocked by an artificial upper limit. Analysis cards and reports follow the question language (Chinese or English); explicitly requesting the other language takes precedence. Settings follow the UI language.
