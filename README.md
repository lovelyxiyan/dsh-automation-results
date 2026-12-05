# dsh-automation-results

Every run of DeepSeek Harness's native automation tasks in one page, newest first, with the short result that run produced.

## What it does

- Adds a left-sidebar entry **自动任务成果 / Automation results** between *New session* and the workspace list.
- Clicking it opens a main-area page with one row per saved delivery of a native automation task: task name, delivery time, and a one-line result.
- The result is the reply that run produced in its target session — for example `更新了：some-plugin 1.2 → 1.3`, `还是没片源，继续等。`, or `今天没有可更新的插件。`
- **详情** expands the full reply, the delivered instruction, the planned time and the target session id; **打开会话** jumps to the session that received the run.

## Where the data comes from

Read-only. The page reads DSH's existing `schedule` and `session` Remote namespaces through the browser client:

- `schedule.catalog` — task titles and status;
- `schedule.history` — saved deliveries (time, target session, delivered instruction);
- `session.wait` — up to 24 recent assistant replies per target session, used to find the reply that followed each delivery.

It writes nothing, creates no new data source, sends nothing off the machine, and does not wake or open a session. A run is matched to the last reply between its delivery time and the next delivery into the same session.

## Requirements

DSH with the built-in Schedule service (part of the standard profile). No extra dependencies.

## Install

- From the plugin market: search for **Automation results** once the entry is listed.
- Before that, install the GitHub source directly: ask the agent to install `github:<owner>/dsh-automation-results` with `plugin_manager`, or run `dsh plugin --profile <profile> add github:<owner>/dsh-automation-results`.

Restart DSH once after installing a new bundle; the client boot graph is composed at startup.

## Limitations

- Up to 20 saved deliveries per task and 24 replies per target session, so very old runs may show `没有找到这次运行的结果记录` (no result recorded). The delivered instruction remains available under **详情**.
- Only the text blocks of assistant messages are shown; tool steps and reasoning are skipped.
- Tasks that have never run do not appear: the page lists runs, not task definitions.

## 中文说明

把 DSH 原生自动化任务（内置 Schedule 服务）的每次运行集中成一页，按时间倒序，并直接给出这次运行在目标会话里得到的结果。入口在左侧栏「新建会话」下方、「工作区」上方；点「详情」看完整回复与当次投递的指令，点「打开会话」跳到接收这次运行的对话。

只读：不新增数据源、不读写任何任务状态、不联网。结果取自目标会话最近 24 条带文字的 assistant 回复，按投递时间归到各次运行；更早的运行可能显示「没有找到这次运行的结果记录」。

## Development

One browser bundle (`client.js`, hand-written, no build step) plus an empty Host half (`index.js`) so the bundle row loads. Edit `client.js`, then restart DSH to reload the client bundle.

## License

MIT
