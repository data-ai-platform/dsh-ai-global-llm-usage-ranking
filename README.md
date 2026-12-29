# Global LLM Usage Ranking

Rank models by tokens or requests and explore daily trends in DeepSeek Harness. Shares and changes appear when available. Figures describe the selected dataset and period only.

Try “Rank the top 10 models by tokens over the latest seven complete days. Show their shares and the top five daily trends. State the source coverage.”

Install the local .tgz in the plugin manager and restart DeepSeek Harness. Sign in via the account card. Questions go to a cloud service and may use credits. Avoid sending secrets. Open the full report for methodology and limitations.

Charts follow report order and use the supplied ECharts options or the corresponding report image.

Available data and interactive HTML reports appear in chat. Enlarge the preview to explore it. The final view uses the report for this message, with charts or a table as fallback. Open the full report to continue in the original conversation.

After signing in, reply **Signed in, please continue** in the same chat or click **Continue analysis** on the original card. Both use the same request. Confirming sign-in alone does not submit it. Pending requests stay in memory for 30 minutes. Resend the question after expiry or restart if it was never submitted. Submitted task IDs are saved locally so a refresh only checks the existing task.

Host compatibility: DSH `>=0.1.7-alpha.1`. Representative releases through `0.4.0-alpha.1` were tested; newer releases are not blocked by an artificial upper limit. The globe menu switches controls among 12 languages for this chat. Auto follows each question. Reports keep their original language.

## News and interval analysis

Questions about news, announcements or drivers may trigger a public web search by the cloud service. Say “no web search” to opt out. Markers use publication dates. They establish neither event timing nor causality. Source links open external sites.

Drag over the daily series or adjust the two sliders to select an interval. Change uses the first and last observations. Confirm a follow-up before sending it. Follow-ups can use account credits.

### Event dates and public sources

When news is requested the plugin may read up to seven public HTTPS articles on approved sites and the official DeepSeek update log for matching models. It sends no sign-in credentials or conversation text to those sites. Sites can see the network address of the DSH host. Publication dates, search dates, and observed changes are distinct. Hover or select a date to compare. Use “no web search” to opt out.

## Plugin updates

Open the plugin settings to check versions, read release notes or manage **Install when idle**. Automatic checks are enabled by default. Opening a report or returning to DSH reuses checks for 15 minutes. While DSH stays open the plugin also checks hourly. If an update is available, the plugin can fetch public release notes from its GitHub repository. This request contains no analysis or chat content.

Install when idle defaults to on for desktop npm packages managed by DSH Market. You can turn it off at any time. It uses DSH Market for eligible npm releases on desktop, waits for two minutes of inactivity away from the report and defers during analysis or authorization. Local packages stay on their existing source. Save your work and fully restart DSH to load the installed version.
