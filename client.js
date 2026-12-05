/**
 * Browser half of the automation-results bundle.
 *
 * A left-sidebar entry (between New session and the workspace list) opens one
 * main-area page that lists every saved run of the Host's automation
 * (`schedule`) tasks, newest first. Each row names the task and its run time,
 * and shows the short result that run produced in its target Session; details
 * add the full reply, the delivered instruction, the planned time, and a link
 * to the Session that received the run.
 *
 * The page adds no Host data source and no mutation: it reads the existing
 * `schedule` Remote namespace (task catalog + saved delivery history) and the
 * `session` Remote namespace (bounded assistant output of each target Session)
 * through the browser Client, and re-reads them on `schedule/changed` and
 * `connection/reset`. Nothing is written.
 */
window.__ModuleLoader__.load({
  id: 'dsh-automation-results',
  factory(require) {
    var module = { exports: {} }
    var exports = module.exports
    Object.defineProperty(exports, Symbol.toStringTag, { value: 'Module' })

    const React = require('react')
    const h = React.createElement

    /** Id shared by the sidebar entry and the main panel it opens. */
    const PANEL_ID = 'auto-task-results'
    /** Locale namespace owned by this plugin. */
    const NS = 'autoResults'
    /** Saved deliveries read per task; the globally newest runs still come first. */
    const HISTORY_LIMIT = 20
    /** Assistant replies read per target Session when resolving each run's result. */
    const ANSWER_LIMIT = 24
    /** Sampling deadline for one target Session; a running Session reports what it has when it expires. */
    const ANSWER_WAIT_MS = 2000

    const zh = {
      panel: '自动任务成果',
      title: '自动任务成果',
      subtitle: '按运行时间倒序列出本机自动化任务的每次运行，并附上这次运行的结果摘要。',
      refresh: '刷新',
      refreshing: '正在刷新…',
      loading: '正在读取自动任务记录…',
      error: '读取自动任务记录失败。',
      retry: '重试',
      emptyTitle: '还没有自动任务成果',
      emptyBody: '自动化任务运行后，每次运行会按时间倒序出现在这里。',
      runsUnit: '条运行记录',
      listLabel: '运行记录',
      statusDelivered: '已投递',
      statusDeliveredHint: '宿主已在目标会话确认收到本次投递',
      taskPaused: '来源任务已暂停',
      taskEnded: '来源任务已结束',
      scheduledAt: '计划时间',
      contentMissing: '该记录没有保存投递内容。',
      expand: '详情',
      collapse: '收起',
      openSession: '打开会话',
      sessionArchived: '会话已归档',
      sessionUnavailable: '会话不可用',
      sessionIdLabel: '目标会话',
      summaryPending: '正在读取运行结果…',
      noResult: '没有找到这次运行的结果记录',
      contentLabel: '投递内容',
      timeLocale: 'zh-CN',
    }

    const en = {
      panel: 'Automation results',
      title: 'Automation results',
      subtitle: 'Every automation run on this Host, newest first, with the result it produced.',
      refresh: 'Refresh',
      refreshing: 'Refreshing…',
      loading: 'Reading automation records…',
      error: 'Could not read automation records.',
      retry: 'Retry',
      emptyTitle: 'No automation results yet',
      emptyBody: 'After an automation task runs, each run appears here, newest first.',
      runsUnit: 'runs',
      listLabel: 'Run records',
      statusDelivered: 'Delivered',
      statusDeliveredHint: 'The Host confirmed delivery to the target session.',
      taskPaused: 'Source task paused',
      taskEnded: 'Source task ended',
      scheduledAt: 'Scheduled for',
      contentMissing: 'This record saved no delivered content.',
      expand: 'Details',
      collapse: 'Collapse',
      openSession: 'Open session',
      sessionArchived: 'Session archived',
      sessionUnavailable: 'Session unavailable',
      sessionIdLabel: 'Target session',
      summaryPending: 'Reading the run result…',
      noResult: 'No result recorded for this run',
      contentLabel: 'Delivered instruction',
      timeLocale: 'en-US',
    }

    /** Page styles; every color comes from the theme's alias tokens. */
    const STYLES = `
.dsh-aot-page {
  display: flex;
  width: 100%;
  height: 100%;
  min-width: 0;
  min-height: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-primary);
  background: var(--dsw-alias-bg-base);
  font-size: 14px;
  line-height: 1.6;
}
.dsh-aot-page,
.dsh-aot-page * { box-sizing: border-box; }
.dsh-aot-scroll {
  flex: 1;
  min-height: 0;
  overflow: auto;
  scrollbar-gutter: stable;
}
.dsh-aot-content {
  max-width: 960px;
  margin: 0 auto;
  padding: 28px clamp(24px, 4vw, 48px) 48px;
}
/* macOS window chrome: keep the heading clear of the traffic lights. */
[data-platform='darwin'] .dsh-aot-content {
  padding-top: calc(28px + var(--dsh-frame-top-clearance, 0px));
}
.dsh-aot-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
}
.dsh-aot-headline {
  display: flex;
  flex-wrap: wrap;
  align-items: baseline;
  gap: 12px;
  min-width: 0;
}
.dsh-aot-headline h1 {
  margin: 0;
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-size: 20px;
  line-height: 28px;
  font-weight: 500;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-aot-count {
  color: var(--dsw-alias-label-tertiary);
  font-size: 13px;
  line-height: 21px;
  white-space: nowrap;
}
.dsh-aot-subtitle {
  margin: 8px 0 24px;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 21px;
}
.dsh-aot-button {
  flex: none;
  height: 32px;
  padding: 0 14px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 16px;
  background: transparent;
  color: var(--dsw-alias-label-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  cursor: pointer;
}
.dsh-aot-button:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover); }
.dsh-aot-button:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; }
.dsh-aot-button:focus-visible,
.dsh-aot-link:focus-visible {
  outline: var(--dsw-focus-ring-width, 2px) solid var(--dsw-focus-ring-color, currentColor);
  outline-offset: 2px;
}
.dsh-aot-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  padding: 64px 20px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 14px;
  text-align: center;
}
.dsh-aot-state h2 {
  margin: 0;
  color: var(--dsw-alias-label-primary);
  font-size: 15px;
  line-height: 24px;
  font-weight: 500;
}
.dsh-aot-state p {
  margin: 0;
  max-width: 420px;
  overflow-wrap: anywhere;
}
.dsh-aot-notice {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  margin: 0 0 12px;
  padding: 10px 14px;
  border: 0.5px solid var(--dsw-alias-state-warn-primary);
  border-radius: 12px;
  color: var(--dsw-alias-state-warn-label);
  font-size: 13px;
  line-height: 21px;
}
.dsh-aot-list {
  display: flex;
  flex-direction: column;
  gap: 2px;
  margin: 0;
  padding: 0;
  list-style: none;
}
.dsh-aot-run {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 8px;
  border-radius: 12px;
}
.dsh-aot-run-head {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px 10px;
  min-width: 0;
}
.dsh-aot-run-title {
  min-width: 0;
  max-width: 100%;
  overflow: hidden;
  font-weight: 500;
  font-size: 14px;
  line-height: 23px;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.dsh-aot-status {
  flex: none;
  padding: 0 8px;
  border-radius: 10px;
  background: var(--dsw-alias-bg-layer-2);
  color: var(--dsw-alias-state-success-primary);
  font-size: 12px;
  line-height: 20px;
  white-space: nowrap;
}
.dsh-aot-status[data-tone='muted'] { color: var(--dsw-alias-label-tertiary); }
.dsh-aot-run-time {
  margin-left: auto;
  flex: none;
  color: var(--dsw-alias-label-tertiary);
  font-size: 13px;
  line-height: 21px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
.dsh-aot-summary {
  display: -webkit-box;
  margin: 0;
  overflow: hidden;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 21px;
  white-space: normal;
  overflow-wrap: anywhere;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 1;
}
.dsh-aot-summary[data-expanded='true'] {
  display: block;
  white-space: pre-wrap;
  -webkit-line-clamp: unset;
}
.dsh-aot-summary[data-empty='true'] { color: var(--dsw-alias-label-tertiary); font-style: italic; }
.dsh-aot-actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 14px;
  margin-top: 4px;
}
.dsh-aot-link {
  padding: 0;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: var(--dsw-alias-brand-primary);
  font: inherit;
  font-size: 13px;
  line-height: 20px;
  text-align: left;
  cursor: pointer;
}
.dsh-aot-link:hover:not(:disabled) { text-decoration: underline; }
.dsh-aot-link:disabled { color: var(--dsw-alias-label-tertiary); cursor: default; text-decoration: none; }
.dsh-aot-detail {
  display: grid;
  gap: 8px;
  margin-top: 8px;
  padding: 12px 14px;
  border: 0.5px solid var(--dsw-alias-border-l2);
  border-radius: 12px;
  background: var(--dsw-alias-bg-layer-1);
}
.dsh-aot-detail-block { display: grid; gap: 4px; }
.dsh-aot-detail-label {
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
}
.dsh-aot-detail-text {
  margin: 0;
  max-height: 40vh;
  overflow: auto;
  color: var(--dsw-alias-label-secondary);
  font-size: 13px;
  line-height: 21px;
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.dsh-aot-meta {
  display: flex;
  flex-wrap: wrap;
  gap: 2px 8px;
  color: var(--dsw-alias-label-tertiary);
  font-size: 12px;
  line-height: 18px;
  overflow-wrap: anywhere;
}
.dsh-aot-meta-value { color: var(--dsw-alias-label-secondary); }
`

    /**
     * Format one canonical UTC stamp in the reader's local time.
     * @param value - RFC 3339 stamp from the delivery record.
     * @param locale - BCP 47 tag the page's locale resolved to.
     * @returns display text; the raw value when it cannot be parsed.
     */
    function formatTimestamp(value, locale) {
      if (typeof value !== 'string' || value.trim() === '') return ''
      const time = Date.parse(value)
      if (Number.isNaN(time)) return value
      try {
        return new Intl.DateTimeFormat(locale === '' ? undefined : locale, {
          year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit',
        }).format(time)
      } catch (error) {
        return new Date(time).toLocaleString()
      }
    }

    /**
     * Read the visible text of one committed assistant message.
     * @param data - `assistant/message` event data from the Session wire log.
     * @returns joined text blocks; empty when the step produced no visible text.
     */
    function assistantText(data) {
      if (data === null || typeof data !== 'object') return ''
      const message = data.message
      if (message === null || typeof message !== 'object' || !Array.isArray(message.content)) return ''
      const parts = []
      for (const block of message.content) {
        if (block === null || typeof block !== 'object' || block.type !== 'text') continue
        if (typeof block.text !== 'string' || block.text === '') continue
        parts.push(block.text)
      }
      return parts.join('\n').trim()
    }

    /** A line that announces what follows instead of stating a result. */
    const HEADING_LINE = /[：:]$/
    /** A line naming a plugin or package update, written as an arrow between versions. */
    const UPDATE_ARROW = /→|->/
    /** A line that already states the update in words. */
    const UPDATE_WORD = /更新|升级|安装|装了/

    /**
     * Strip the Markdown that makes one reply line read like formatting rather than text.
     * @param line - one trimmed reply line.
     * @returns the line without heading, quote, list or emphasis markers.
     */
    function stripMarkers(line) {
      return line
        .replace(/^#{1,6}\s+/, '')
        .replace(/^>\s+/, '')
        .replace(/^(?:[-*+]|\d+[.)])\s+/, '')
        .replace(/\*\*/g, '')
        .trim()
    }

    /**
     * Drop bold markers so a reply reads as plain text in this page.
     * @param text - assistant reply text, possibly with Markdown emphasis.
     * @returns the same text without bold markers.
     */
    function plainText(text) {
      return text.replace(/\*\*/g, '')
    }

    /**
     * Reduce one reply to the single line that states its result: skip the
     * announcing line ("更新结果：" and the like), then prefer the version
     * arrow that names what was updated.
     * @param text - complete assistant reply text.
     * @returns the short line shown while collapsed.
     */
    function summarize(text) {
      const lines = text.split(/\r?\n/).map(line => line.trim()).filter(line => line !== '')
      if (lines.length === 0) return ''
      const cleaned = []
      for (const line of lines) {
        const next = stripMarkers(line)
        if (next !== '') cleaned.push(next)
      }
      if (cleaned.length === 0) return lines[0]
      let index = 0
      while (index < cleaned.length && HEADING_LINE.test(cleaned[index])) index += 1
      const body = cleaned.slice(index)
      if (body.length === 0) return cleaned[0]
      const update = body.find(line => UPDATE_ARROW.test(line))
      if (update !== undefined) return UPDATE_WORD.test(update) ? update : '更新了：' + update
      return body[0] ?? cleaned[0]
    }

    /** One saved run with the result resolved from its target Session. */
    function RunRow(props) {
      const { run, t, locale, availability, onOpenSession, pending } = props
      const [expanded, setExpanded] = React.useState(false)
      const hasResult = typeof run.result === 'string' && run.result !== ''
      const hasContent = typeof run.content === 'string' && run.content !== ''
      const resultText = hasResult ? plainText(run.result) : ''
      const summary = hasResult
        ? (expanded ? resultText : summarize(run.result))
        : pending ? t('summaryPending') : t('noResult')
      const sessionLabel = run.sessionId === undefined ? undefined : availability(run.sessionId)
      const openLabel = sessionLabel === 'archived'
        ? t('sessionArchived')
        : sessionLabel === 'available' ? t('openSession') : t('sessionUnavailable')

      return h('li', { className: 'dsh-aot-run' },
        h('div', { className: 'dsh-aot-run-head' },
          h('span', { className: 'dsh-aot-run-title', title: run.taskTitle }, run.taskTitle),
          h('span', { className: 'dsh-aot-status', title: t('statusDeliveredHint') }, t('statusDelivered')),
          run.taskStatus === 'paused'
            ? h('span', { className: 'dsh-aot-status', 'data-tone': 'muted' }, t('taskPaused'))
            : run.taskStatus === 'ended'
              ? h('span', { className: 'dsh-aot-status', 'data-tone': 'muted' }, t('taskEnded'))
              : null,
          h('time', {
            className: 'dsh-aot-run-time',
            dateTime: run.deliveredAt,
            title: run.deliveredAt,
          }, formatTimestamp(run.deliveredAt, locale)),
        ),
        h('p', {
          className: 'dsh-aot-summary',
          'data-expanded': expanded ? 'true' : undefined,
          'data-empty': hasResult ? undefined : 'true',
        }, summary),
        h('div', { className: 'dsh-aot-actions' },
          h('button', {
            type: 'button',
            className: 'dsh-aot-link',
            'aria-expanded': expanded,
            onClick: () => { setExpanded(value => !value) },
          }, expanded ? t('collapse') : t('expand')),
          run.sessionId === undefined
            ? null
            : h('button', {
              type: 'button',
              className: 'dsh-aot-link',
              disabled: sessionLabel !== 'available',
              title: sessionLabel === 'archived' ? t('sessionArchived') : undefined,
              onClick: () => { onOpenSession(run.sessionId) },
            }, openLabel),
        ),
        expanded
          ? h('div', { className: 'dsh-aot-detail' },
            h('div', { className: 'dsh-aot-detail-block' },
              h('span', { className: 'dsh-aot-detail-label' }, t('contentLabel')),
              h('p', { className: 'dsh-aot-detail-text' }, hasContent ? run.content : t('contentMissing')),
            ),
            h('div', { className: 'dsh-aot-meta' },
              h('span', null, t('scheduledAt')),
              h('span', { className: 'dsh-aot-meta-value' }, formatTimestamp(run.scheduledAt, locale)),
            ),
            run.sessionId === undefined
              ? null
              : h('div', { className: 'dsh-aot-meta' },
                h('span', null, t('sessionIdLabel')),
                h('span', { className: 'dsh-aot-meta-value' }, run.sessionId),
              ),
          )
          : null,
      )
    }

    /** The page: heading, load states, and the run list. */
    function ResultsPage(props) {
      const { t, useRuns, refresh, availability, onOpenSession } = props
      const snapshot = useRuns(value => value)
      const runs = Array.isArray(snapshot.runs) ? snapshot.runs : []
      const locale = t('timeLocale')
      const busy = snapshot.busy === true
      const status = snapshot.status
      const onRefresh = () => { void refresh() }

      return h('section', { className: 'dsh-aot-page', 'aria-label': t('title') },
        h('style', null, STYLES),
        h('div', { className: 'dsh-aot-scroll' },
          h('div', { className: 'dsh-aot-content' },
            h('div', { className: 'dsh-aot-head' },
              h('div', { className: 'dsh-aot-headline' },
                h('h1', null, t('title')),
                runs.length > 0
                  ? h('span', { className: 'dsh-aot-count' }, runs.length + ' ' + t('runsUnit'))
                  : null,
              ),
              h('button', {
                type: 'button',
                className: 'dsh-aot-button',
                disabled: busy,
                'aria-busy': busy ? 'true' : undefined,
                onClick: onRefresh,
              }, busy ? t('refreshing') : t('refresh')),
            ),
            h('p', { className: 'dsh-aot-subtitle' }, t('subtitle')),

            // A failed re-read keeps the rows already on screen and states the failure above them.
            status === 'error' && runs.length > 0
              ? h('div', { className: 'dsh-aot-notice', role: 'alert' },
                h('span', null, t('error')),
                h('button', { type: 'button', className: 'dsh-aot-link', onClick: onRefresh }, t('retry')),
              )
              : null,

            runs.length === 0
              ? (status === 'error'
                ? h('div', { className: 'dsh-aot-state', role: 'alert' },
                  h('h2', null, t('error')),
                  h('button', { type: 'button', className: 'dsh-aot-button', onClick: onRefresh }, t('retry')),
                )
                : status === 'ready'
                  ? h('div', { className: 'dsh-aot-state', role: 'status' },
                    h('h2', null, t('emptyTitle')),
                    h('p', null, t('emptyBody')),
                  )
                  : h('div', { className: 'dsh-aot-state', role: 'status' }, h('p', null, t('loading'))))
              : h('ul', { className: 'dsh-aot-list', 'aria-label': t('listLabel'), 'aria-busy': busy ? 'true' : undefined },
                runs.map(run => h(RunRow, {
                  key: run.key,
                  run,
                  t,
                  locale,
                  availability,
                  onOpenSession,
                  pending: busy,
                })),
              ),
          ),
        ),
      )
    }

    /** Sidebar row glyph; the sidebar owns the button, label, and selected state. */
    function PanelIcon(props) {
      const size = typeof props.size === 'number' ? props.size : 18
      return h('svg', {
        viewBox: '0 0 16 16',
        width: size,
        height: size,
        fill: 'none',
        stroke: 'currentColor',
        strokeWidth: 1.2,
        strokeLinecap: 'round',
        strokeLinejoin: 'round',
        'aria-hidden': 'true',
        focusable: 'false',
        style: { display: 'block' },
      },
      h('path', { d: 'M4 2.4h5.9L13 5.5v8.1H4z' }),
      h('path', { d: 'M9.9 2.4v3.1H13' }),
      h('path', { d: 'M6.2 8h3.9' }),
      h('path', { d: 'M6.2 10.4h2.4' }),
      )
    }

    /**
     * Read the assistant replies of one target Session, oldest first.
     * @param ctx - browser plugin context (Remote service).
     * @param sessionId - Session that received the run delivery.
     * @returns replies with their event time; empty when the read fails or the Session has none.
     */
    async function readAnswers(ctx, sessionId) {
      let result
      try {
        result = await ctx.remote.session.wait({
          sessionId,
          timeoutMs: ANSWER_WAIT_MS,
          maxMessages: ANSWER_LIMIT,
        })
      } catch (error) {
        return []
      }
      if (result === null || typeof result !== 'object' || result.ok !== true) return []
      const value = result.value
      const output = value !== null && typeof value === 'object' ? value.output : undefined
      const records = output !== null && typeof output === 'object' && Array.isArray(output.records)
        ? output.records
        : []
      const answers = []
      for (const record of records) {
        if (record === null || typeof record !== 'object') continue
        const event = record.event
        if (event === null || typeof event !== 'object' || event.type !== 'assistant/message') continue
        const text = assistantText(event.data)
        if (text === '') continue
        answers.push({ time: typeof event.time === 'number' ? event.time : 0, text })
      }
      answers.sort((left, right) => left.time - right.time)
      return answers
    }

    /**
     * Attribute each saved reply to the run it answered.
     * @param runs - saved runs, newest first.
     * @param answers - replies by target Session, oldest first.
     * @returns runs carrying the reply that followed their delivery.
     */
    function attachResults(runs, answers) {
      const bySession = new Map()
      for (const run of runs) {
        if (typeof run.sessionId !== 'string' || run.sessionId === '') continue
        const bucket = bySession.get(run.sessionId)
        if (bucket === undefined) bySession.set(run.sessionId, [run])
        else bucket.push(run)
      }
      const resolved = new Map()
      for (const [sessionId, bucket] of bySession) {
        const replies = answers.get(sessionId) ?? []
        if (replies.length === 0) continue
        const ordered = bucket.slice().sort((left, right) => {
          const later = Date.parse(left.deliveredAt)
          const earlier = Date.parse(right.deliveredAt)
          return (Number.isNaN(later) ? 0 : later) - (Number.isNaN(earlier) ? 0 : earlier)
        })
        for (let index = 0; index < ordered.length; index += 1) {
          const start = Date.parse(ordered[index].deliveredAt)
          if (Number.isNaN(start)) continue
          const next = ordered[index + 1]
          const stopping = next === undefined ? Number.POSITIVE_INFINITY : Date.parse(next.deliveredAt)
          const end = Number.isNaN(stopping) ? Number.POSITIVE_INFINITY : stopping
          let reply
          for (const answer of replies) {
            if (answer.time < start) continue
            if (answer.time >= end) break
            reply = answer.text
          }
          if (reply !== undefined) resolved.set(ordered[index].key, reply)
        }
      }
      return runs.map(run => resolved.has(run.key) ? { ...run, result: resolved.get(run.key) } : run)
    }

    /**
     * Saved run source: reads the catalog and each task's saved deliveries on
     * demand, then resolves the reply each delivery produced, and re-reads on
     * Host changes while the page is mounted.
     * @param ctx - browser plugin context (Remote and event services).
     */
    function createRunsSource(ctx) {
      const listeners = new Set()
      let snapshot = { status: 'loading', runs: [], busy: true }
      let disposers = []
      let generation = 0

      const publish = (next) => {
        snapshot = next
        for (const listener of Array.from(listeners)) {
          try { listener() } catch (error) { console.error(error) }
        }
      }

      const readReplies = async (runs) => {
        const sessionIds = []
        const seen = new Set()
        for (const run of runs) {
          if (typeof run.sessionId !== 'string' || run.sessionId === '' || seen.has(run.sessionId)) continue
          seen.add(run.sessionId)
          sessionIds.push(run.sessionId)
        }
        const pairs = await Promise.all(sessionIds.map(async (sessionId) => {
          const replies = await readAnswers(ctx, sessionId)
          return [sessionId, replies]
        }))
        return new Map(pairs)
      }

      const read = async (current) => {
        let catalog
        try {
          catalog = await ctx.remote.schedule.catalog()
        } catch (error) {
          if (current === generation) publish({ status: 'error', runs: snapshot.runs, busy: false })
          return
        }
        if (current !== generation) return
        if (catalog === null || typeof catalog !== 'object' || catalog.ok !== true || !Array.isArray(catalog.value)) {
          publish({ status: 'error', runs: snapshot.runs, busy: false })
          return
        }
        const tasks = catalog.value
        const histories = await Promise.all(tasks.map(async (task) => {
          try {
            const result = await ctx.remote.schedule.history({ id: task.id, limit: HISTORY_LIMIT })
            return { task, result }
          } catch (error) {
            return { task, result: null }
          }
        }))
        if (current !== generation) return
        const byMessage = new Map()
        for (const entry of histories) {
          const result = entry.result
          if (result === null || result.ok !== true || result.value === null || typeof result.value !== 'object') continue
          const records = result.value.records
          if (!Array.isArray(records)) continue
          for (const record of records) {
            if (record === null || typeof record !== 'object') continue
            const key = typeof record.messageId === 'string'
              ? record.messageId
              : String(entry.task.id) + ':' + String(record.deliveredAt)
            if (byMessage.has(key)) continue
            byMessage.set(key, {
              key,
              taskId: entry.task.id,
              taskTitle: typeof entry.task.title === 'string' && entry.task.title !== ''
                ? entry.task.title
                : String(entry.task.id),
              taskStatus: entry.task.status,
              deliveredAt: record.deliveredAt,
              scheduledAt: record.scheduledAt,
              content: typeof record.prompt === 'string' ? record.prompt : undefined,
              sessionId: typeof record.targetSessionId === 'string' ? record.targetSessionId : undefined,
            })
          }
        }
        const runs = Array.from(byMessage.values()).sort((left, right) => {
          const later = Date.parse(right.deliveredAt)
          const earlier = Date.parse(left.deliveredAt)
          return (Number.isNaN(later) ? 0 : later) - (Number.isNaN(earlier) ? 0 : earlier)
        })
        // Publish the runs before their results so titles, times and counts are visible
        // while the target Sessions are read.
        publish({ status: 'ready', runs, busy: true })
        const answers = await readReplies(runs)
        if (current !== generation) return
        publish({ status: 'ready', runs: attachResults(runs, answers), busy: false })
      }

      const refresh = () => {
        generation += 1
        const current = generation
        publish({
          status: snapshot.runs.length > 0 && snapshot.status === 'ready' ? 'ready' : 'loading',
          runs: snapshot.runs,
          busy: true,
        })
        return read(current)
      }

      const invalidate = () => { void refresh() }

      const subscribe = (listener) => {
        listeners.add(listener)
        if (listeners.size === 1) {
          try {
            disposers = [
              ctx.remote.$on('schedule/changed', invalidate),
              ctx.on('connection/reset', invalidate),
            ]
          } catch (error) {
            console.error(error)
            disposers = []
          }
          void refresh()
        }
        return () => {
          listeners.delete(listener)
          if (listeners.size > 0) return
          for (const dispose of disposers) {
            try { dispose() } catch (error) { console.error(error) }
          }
          disposers = []
          generation += 1
        }
      }

      return {
        hooks: { runs: { getSnapshot: () => snapshot, subscribe } },
        refresh,
        dispose: () => {
          generation += 1
          listeners.clear()
          for (const dispose of disposers) {
            try { dispose() } catch (error) { console.error(error) }
          }
          disposers = []
        },
      }
    }

    /** Required browser services. */
    const inject = [
      'slots',
      'layout',
      'locale',
      'remote',
      'remote.schedule',
      'remote.session',
      'remoteAccess',
      'uiWorkspace',
      'sessions',
      'workspaces',
    ]

    /**
     * Contribute the sidebar entry and its main-area page while this Peer may
     * read the Host's automation catalog.
     * @param ctx - browser plugin context.
     */
    function apply(ctx) {
      ctx.effect(() => ctx.locale.register(NS, 'zh', zh), 'auto-results: zh dictionary')
      ctx.effect(() => ctx.locale.register(NS, 'en', en), 'auto-results: en dictionary')
      const t = ctx.locale.bind(NS)

      // Delivery links follow the live Session and Workspace feeds rather than
      // guaranteeing an open: an archived or dropped Session is not navigated to.
      const availability = (sessionId) => {
        try {
          const sessions = ctx.sessions.list.getSnapshot()
          const workspaces = ctx.workspaces.list.getSnapshot()
          if (workspaces.state === 'error') return 'unavailable'
          if (sessions.phase === 'pending' || workspaces.phase === 'pending') return 'loading'
          if (Array.isArray(workspaces.archivedSessionIds) && workspaces.archivedSessionIds.indexOf(sessionId) !== -1) return 'archived'
          if (Array.isArray(sessions.ids) && sessions.ids.indexOf(sessionId) === -1) return 'unavailable'
          return 'available'
        } catch (error) {
          console.error(error)
          return 'loading'
        }
      }

      const onOpenSession = (sessionId) => {
        if (typeof sessionId !== 'string' || sessionId === '') return
        if (availability(sessionId) !== 'available') return
        try {
          ctx.uiWorkspace.openSession(sessionId)
        } catch (error) {
          console.error(error)
        }
      }

      // Leaving the panel is only this plugin's business while this plugin owns it.
      const leaveOwnPanel = () => {
        try {
          if (ctx.layout.panelInfo.getSnapshot().activePanelId === PANEL_ID) ctx.layout.selectPanel(null)
        } catch (error) {
          console.error(error)
        }
      }

      ctx.remoteAccess.whenAccess('schedule/catalog', function* () {
        const source = createRunsSource(ctx)
        yield () => { source.dispose() }
        yield ctx.slots.inject('main', () => ctx.slots.register({
          name: 'main',
          key: PANEL_ID,
          locale: NS,
          inject: () => ({
            hooks: { runs: source.hooks.runs },
            refresh: source.refresh,
            availability,
            onOpenSession,
          }),
        }, ResultsPage))
        yield ctx.slots.inject('sidebar.panellist', () => ctx.slots.register({
          name: 'sidebar.panellist',
          id: PANEL_ID,
          order: 20,
          locale: NS,
          label: () => t('panel'),
        }, PanelIcon))
        yield () => { leaveOwnPanel() }
      })
    }

    exports.inject = inject
    exports.apply = apply
    return module.exports
  },
})
