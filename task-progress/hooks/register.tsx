import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register } from 'claude-code'

import type { Task, TaskStatus } from '../types'
import { festivalOn } from './festival'
import { buddySource, CH, HATS, TRACK as BUDDY_W } from './sprite'
import type { Mood } from './sprite'

const tasks = atom({ plugin: 'task-progress', key: 'tasks' } as const, [] as Task[])
const isHidden = atom({ plugin: 'task-progress', key: 'isHidden' } as const, false)
const turnStart = atom({ plugin: 'task-progress', key: 'turnStart' } as const, null as number | null)
const celebrateUntil = atom({ plugin: 'task-progress', key: 'celebrateUntil' } as const, 0)
const oopsUntil = atom({ plugin: 'task-progress', key: 'oopsUntil' } as const, 0)
const tick = atom({ plugin: 'task-progress', key: 'tick' } as const, 0)

/** 連續工作多久會累、累壞；慶祝和出錯表情維持多久；一輪至少多久才慶祝 */
export const TIRED_MS = 3 * 60_000
export const EXHAUSTED_MS = 8 * 60_000
const DANCE_MS = 3_000
const OOPS_MS = 3_000
const DANCE_AFTER_MS = 15_000

/** 依現在的情況決定小像素人的狀態 */
export function moodFor(o: { now: number; isWorking: boolean; turnStart: number | null; celebrateUntil: number; oopsUntil: number }): Mood {
  if (o.now < o.celebrateUntil) return 'dance'
  if (!o.isWorking) return 'idle'
  if (o.now < o.oopsUntil) return 'oops'
  const worked = o.turnStart === null ? 0 : o.now - o.turnStart
  if (worked >= EXHAUSTED_MS) return 'exhausted'
  if (worked >= TIRED_MS) return 'tired'
  return 'run'
}

async function safeNow($: EngineInterface) {
  try {
    return await $.clock.now()
  } catch {
    return undefined
  }
}

/** 過一段時間後重畫一次，讓慶祝、出錯表情準時結束 */
function redrawLater($: EngineInterface, ms: number) {
  try {
    $.clock.after(ms, () => void update($, tick, n => n + 1))
  } catch {
    // 測試環境沒有時鐘就算了
  }
}

async function startle($: EngineInterface) {
  const now = await safeNow($)
  if (now === undefined) return
  await update($, oopsUntil, () => now + OOPS_MS)
  redrawLater($, OOPS_MS + 100)
}

const dismissed = atom({ plugin: 'task-progress', key: 'dismissed' } as const, [] as string[])

const ACCENT = '#F5A524'
const DONE = '#2FB67C'

// 圓角膠囊形進度條（Apple 風格）：兩端完全圓弧，底軌半透明灰，淺色與深色主題都看得清楚
const PILL_W = 600
const PILL_H = 6
const R = PILL_H / 2
const TRACK = `<rect width="${PILL_W}" height="${PILL_H}" rx="${R}" fill="rgb(127,127,127)" fill-opacity=".22"/>`

/** 依狀態畫進度條：完成＝滿格綠、進行中＝橘色光段來回滑動、未開始＝只有底軌 */
export function pill(status: TaskStatus): string {
  const fill =
    status === 'completed'
      ? `<rect width="${PILL_W}" height="${PILL_H}" rx="${R}" fill="${DONE}"/>`
      : status === 'in_progress'
        ? `<rect class="run" width="${PILL_W * 0.35}" height="${PILL_H}" rx="${R}" fill="${ACCENT}"/>`
        : ''
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${PILL_W} ${PILL_H}" preserveAspectRatio="none" width="${PILL_W}" height="${PILL_H}"><style>
  .run { animation: slide 1.6s ease-in-out infinite alternate; }
  @keyframes slide { from { transform: translateX(0); } to { transform: translateX(${PILL_W * 0.65}px); } }
  @media (prefers-reduced-motion: reduce) { .run { animation: none; } }
</style>${TRACK}${fill}</svg>`
}

const PLAN_TOOL = 'mcp__ccd_turn__update_plan'
const WRAP_TOOL = 'mcp__ccd_turn__wrap_up'

type PlanItem = { content?: unknown; status?: unknown }
type PlanArgs = {
  items?: PlanItem[]
  advance?: boolean
  done?: number[]
  start?: number
}

const asStatus = (s: unknown): TaskStatus =>
  s === 'completed' || s === 'in_progress' ? s : 'pending'

/** 套用桌面版 update_plan 的參數（items 取代整份清單；advance / done / start 改狀態）。 */
const applyPlan = (list: Task[], a: PlanArgs): Task[] => {
  if (Array.isArray(a.items)) {
    return a.items.map((it, i) => ({
      id: String(i + 1),
      title: String(it.content ?? ''),
      status: asStatus(it.status),
    }))
  }

  const next = list.map(t => ({ ...t }))

  if (a.advance) {
    const cur = next.find(t => t.status === 'in_progress')
    if (cur) cur.status = 'completed'
    const pend = next.find(t => t.status === 'pending')
    if (pend) pend.status = 'in_progress'
  }

  for (const n of a.done ?? []) {
    const t = next[n - 1]
    if (t) t.status = 'completed'
  }

  const started = typeof a.start === 'number' ? next[a.start - 1] : undefined
  if (started) {
    for (const t of next) if (t.status === 'in_progress') t.status = 'pending'
    started.status = 'in_progress'
  }

  return next
}

/** 今天是不是節日；拿不到時間就當作不是 */
async function todayFestival($: EngineInterface) {
  try {
    return festivalOn(await $.clock.now())
  } catch {
    return undefined
  }
}

/** 把收起的框和按 × 拿掉的列都放回來 */
async function restore($: EngineInterface) {
  await update($, isHidden, () => false)
  await update($, dismissed, () => [])
}

/** 換上新清單，並在之前被隱藏時重新顯示。 */
async function show($: EngineInterface, list: Task[]) {
  await update($, tasks, () => list)
  await update($, isHidden, () => false)
  await update($, dismissed, () => [])
}

export const register: Register = on => {
  // 每 20 秒重畫一次：工作越久，小像素人會從跑步變成累、累壞
  on('session.start', async ($, e, next) => {
    const result = await next(e)
    try {
      $.clock.every(20_000, () => void update($, tick, n => n + 1))
    } catch {
      // 沒有時鐘就不定時重畫
    }
    return result
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId === undefined) {
      const now = await safeNow($)
      if (now !== undefined) await update($, turnStart, () => now)
    }
    return next(e)
  })

  // 一輪結束：做得夠久，或任務全部完成，就跳舞慶祝
  on('turn.complete', async ($, e, next) => {
    const result = await next(e)
    if (e.agentId !== undefined) return result
    const now = await safeNow($)
    const started = await read($, turnStart)
    await update($, turnStart, () => null)
    if (now === undefined) return result
    const list = await read($, tasks)
    const allDone = list.length > 0 && list.every(t => t.status === 'completed')
    if (allDone || (started !== null && now - started >= DANCE_AFTER_MS)) {
      await update($, celebrateUntil, () => now + DANCE_MS)
      redrawLater($, DANCE_MS + 100)
    }
    return result
  })

  // 使用者送出新訊息：先收起上一輪的任務，等這一輪的新清單出現時 show() 會再打開
  on('prompt.submit', async ($, e, next) => {
    if ((await read($, tasks)).length > 0) await update($, isHidden, () => true)
    return next(e)
  }).catch(($, e, next) => next(e))

  // 桌面版 Code 分頁的任務清單
  on('tool.call', async ($, e, next) => {
    const ran = await next(e)
    // 任何工具出錯：小像素人嚇一跳幾秒
    if (ran.isError === true) await startle($)
    if (e.tool !== PLAN_TOOL && e.tool !== WRAP_TOOL) return ran
    if (ran.deny !== undefined || ran.isError === true) return ran

    // 收尾時 App 會把整份清單打勾，這裡跟著全部標成完成，最後一步才不會卡在「未開始」
    if (e.tool === WRAP_TOOL) {
      await update($, tasks, list => list.map(t => ({ ...t, status: 'completed' as const })))
      return ran
    }

    const args = e as unknown as PlanArgs
    const list = applyPlan(await read($, tasks), args)
    if (Array.isArray(args.items)) await show($, list)
    else await update($, tasks, () => list)

    return ran
  }).catch(($, e, next) => next(e))

  // CLI 的 TodoWrite
  on('tool.call', { tool: 'TodoWrite' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    await show(
      $,
      e.todos.map((t, i) => ({ id: String(i + 1), title: t.content, status: t.status })),
    )

    return ran
  }).catch(($, e, next) => next(e))

  // CLI 的 TaskCreate / TaskUpdate
  on('tool.call', { tool: 'TaskCreate' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const id = ran.result?.task?.id
    if (id) {
      const list = await read($, tasks)
      const allDone = list.length > 0 && list.every(t => t.status === 'completed')
      const base = allDone ? [] : list
      await show($, [...base, { id, title: e.subject, status: 'pending' }])
    }

    return ran
  }).catch(($, e, next) => next(e))

  on('tool.call', { tool: 'TaskUpdate' }, async ($, e, next) => {
    const ran = await next(e)
    if (ran.deny !== undefined || ran.isError === true) return ran

    const status = e.status
    await update($, tasks, list =>
      status === 'deleted'
        ? list.filter(t => t.id !== e.taskId)
        : list.map(t =>
            t.id === e.taskId
              ? { ...t, title: e.subject ?? t.title, status: status ?? t.status }
              : t,
          ),
    )

    return ran
  }).catch(($, e, next) => next(e))

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey) return next(e)

    const els = $.ui.resolve(e)
    const { Box, Button, Progress, Text } = els
    // 桌面 App 用 SVG 畫圓角膠囊形進度條和小像素人；其他介面沿用內建的 Progress
    const Svg = e.surface === 'desktop' && 'Svg' in els ? els.Svg : undefined

    // 小像素人：工作中跑來跑去、閒置時打瞌睡；SVG 本身透明沒有底色
    // 節日期間小像素人戴帽子（聖誕帽／新年小紅帽）
    const fest = Svg ? await todayFestival($) : undefined
    const hat = fest ? HATS[fest] : ''
    await read($, tick) // 讀一下計數，定時重畫時才會更新狀態
    const now = await safeNow($)
    const mood = moodFor({
      now: now ?? 0,
      isWorking: e.props.isWorking,
      turnStart: await read($, turnStart),
      celebrateUntil: await read($, celebrateUntil),
      oopsUntil: await read($, oopsUntil),
    })
    const look = buddySource(mood, hat)
    const buddy = Svg ? (
      <Svg key={`buddy-${mood}`} source={look.source} alt={look.alt} width={BUDDY_W} height={CH} isInteractive />
    ) : null
    const list = await read($, tasks)
    const gone = await read($, dismissed)
    const shown = list.filter(t => !gone.includes(t.id))
    const hidden = await read($, isHidden)
    // 「顯示任務」：框被收起或有列被 × 拿掉時，一鍵放回來
    const restoreBtn = (
      <Button key="restore" plain dimColor onPress={() => restore($)}>
        {hidden ? `顯示任務 (${list.length})` : `復原 ${gone.filter(id => list.some(t => t.id === id)).length} 項`}
      </Button>
    )
    // 沒有任務（或框被收起）時，只留小像素人，不畫框；有清單可放回時旁邊附上按鈕
    if (shown.length === 0 || hidden) {
      const canRestore = list.length > 0
      if (!buddy && !canRestore) return next(e)
      return (
        <Box flexDirection="row" justifyContent="space-between" alignItems="flex-end">
          {buddy}
          {canRestore ? restoreBtn : null}
        </Box>
      )
    }
    const done = list.filter(t => t.status === 'completed').length
    const allDone = done === list.length

    const row = (t: Task) => {
      const isDone = t.status === 'completed'
      const isRunning = t.status === 'in_progress'
      const tint = isDone ? DONE : ACCENT
      const state = isDone ? '完成' : isRunning ? '進行中' : '未開始'

      const bar = Svg ? (
        // 同一行：左邊任務名稱與狀態，右邊進度條，各佔一半
        <Box flexDirection="row" alignItems="center" columnGap={2} flexGrow={1}>
          <Box flexDirection="row" columnGap={1} width="50%" flexShrink={1}>
            <Text size="footnote" wrap="truncate" dimColor={!isDone && !isRunning}>
              {t.title}
            </Text>
            <Text size="footnote" dimColor>
              {state}
            </Text>
          </Box>
          <Box flexGrow={1}>
            <Svg
              key={`bar-${t.id}-${t.status}`}
              source={pill(t.status)}
              alt={`${t.title}：${state}`}
              height={PILL_H}
            />
          </Box>
        </Box>
      ) : (
        <Box flexGrow={1}>
          <Progress
            label={t.title}
            value={isRunning ? undefined : isDone ? 1 : 0}
            max={1}
            valueText={state}
            color={tint}
          />
        </Box>
      )

      return (
        <Box key={`task-${t.id}`} flexDirection="row" alignItems="center" columnGap={2}>
          <Box width={2}>
            <Text size="footnote" color={isDone ? DONE : isRunning ? ACCENT : undefined} dimColor={!isDone && !isRunning}>
              {isDone ? '✓' : isRunning ? '●' : '○'}
            </Text>
          </Box>
          {bar}
          <Button
            key={`x-${t.id}`}
            label="×"
            plain
            onPress={() => update($, dismissed, ids => [...ids, t.id])}
          />
        </Box>
      )
    }

    // 小像素人在框外，直接站在框的上緣跑來跑去
    return (
      <Box flexDirection="column">
        {buddy}
        <Box
          key="box"
          flexDirection="column"
          borderStyle="round"
          borderColor={allDone ? DONE : ACCENT}
          paddingX={2}
          paddingY="sm"
          rowGap="xs"
        >
          <Box flexDirection="row" justifyContent="space-between" alignItems="center">
            <Text size="footnote" bold>
              任務進度 {done} / {list.length}
              {allDone ? '　全部完成' : ''}
            </Text>
            <Box flexDirection="row" columnGap={2}>
              {shown.length < list.length ? restoreBtn : null}
              <Button key="hide" label="隱藏" plain onPress={() => update($, isHidden, () => true)} />
            </Box>
          </Box>
          {shown.map(row)}
        </Box>
      </Box>
    )
  })
}
