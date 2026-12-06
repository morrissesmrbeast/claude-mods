import { expect, test } from 'claude-code/testing'
import { moodFor } from './register'

const PLAN = 'mcp__ccd_turn__update_plan' as const

const BAND = {
  plugin: 'task-progress',
  component: 'AbovePrompt',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 30,
    bodyColumns: 80,
    scroll: { offset: 0, bodyRows: 29 },
    view: {},
  },
} as const

const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

const plan = (items: Array<[string, 'pending' | 'in_progress' | 'completed']>) => ({
  tool: PLAN as typeof PLAN,
  items: items.map(([content, status]) => ({ content, status })),
})

test('沒有任務時不畫任何東西', async $ => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ text: /任務進度/ })).toBeUndefined()
  await ui.unmount()
})

test('update_plan 的清單在每個介面都畫成每任務一列', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(
    plan([
      ['剪輯開場動畫', 'completed'],
      ['修登入錯誤', 'in_progress'],
      ['整理研究資料', 'pending'],
    ]),
  )

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...BAND, surface })
    expect((await ui.find({ type: 'Text', text: /任務進度/ }))?.text).toContain('1 / 3')
    expect(await ui.find({ text: /剪輯開場動畫/ })).toBeDefined()
    expect(await ui.find({ text: /整理研究資料/ })).toBeDefined()
    expect(await ui.findAll({ type: 'Button', text: '×' })).toHaveLength(3)
    await ui.unmount()
  }
})

test('advance / done / start 會更新狀態，全部完成時顯示「全部完成」', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'in_progress'], ['B', 'pending'], ['C', 'pending']]))

  await $.tool.call({ tool: PLAN, advance: true })
  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect((await ui.find({ type: 'Text', text: /任務進度/ }))?.text).toContain('1 / 3')
  expect((await ui.find({ type: 'Text', text: '●' })) !== undefined).toBe(true)
  await ui.unmount()

  await $.tool.call({ tool: PLAN, done: [2, 3] })
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const head = await ui.find({ type: 'Text', text: /任務進度/ })
  expect(head?.text).toContain('3 / 3')
  expect(head?.text).toContain('全部完成')
  await ui.unmount()
})

test('wrap_up 收尾時整份清單都打勾', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'in_progress'], ['C', 'pending']]))
  await $.tool.call({ tool: 'mcp__ccd_turn__wrap_up', recap: '完成' })

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const head = await ui.find({ type: 'Text', text: /任務進度/ })
  expect(head?.text).toContain('3 / 3')
  expect(head?.text).toContain('全部完成')
  expect(await ui.find({ type: 'Text', text: '●' })).toBeUndefined()
  await ui.unmount()
})

test('工具失敗時不更新清單', async ($, on) => {
  on('tool.call', () => ({ deny: 'nope' }))
  await $.tool.call(plan([['A', 'pending']]))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ text: /任務進度/ })).toBeUndefined()
  await ui.unmount()
})

test('TodoWrite 也會顯示', async ($, on) => {
  on('tool.call', () => ({ result: { oldTodos: [], newTodos: [] } }))
  await $.tool.call({
    tool: 'TodoWrite',
    todos: [
      { content: '寫測試', status: 'completed', activeForm: '寫測試中' },
      { content: '跑測試', status: 'pending', activeForm: '跑測試中' },
    ],
  })

  const ui = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect((await ui.find({ type: 'Text', text: /任務進度/ }))?.text).toContain('1 / 2')
  await ui.unmount()
})

test('按 × 只拿掉那一列，按「隱藏」收起整個框，新清單會重新出現', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'pending']]))

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  await ui.press({ key: 'x-1' })
  expect(await ui.find({ type: 'Text', text: /^A( |$)/ })).toBeUndefined()
  expect(await ui.find({ type: 'Text', text: /^B( |$)/ })).toBeDefined()
  // 數字仍以整份清單計算
  expect((await ui.find({ type: 'Text', text: /任務進度/ }))?.text).toContain('1 / 2')

  await ui.press({ key: 'hide' })
  expect(await ui.find({ text: /任務進度/ })).toBeUndefined()
  await ui.unmount()

  await $.tool.call(plan([['C', 'in_progress']]))
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^C( |$)/ })).toBeDefined()
  await ui.unmount()
})

test('調查期間（hasSurvey）讓出位置', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'pending']]))

  const ui = await $.ui.mount({ ...BAND, props: { ...BAND.props, hasSurvey: true }, surface: 'desktop' })
  expect(await ui.find({ text: /任務進度/ })).toBeUndefined()
  await ui.unmount()
})

test('桌面 App 用圓角膠囊形的 SVG 進度條，其他介面沿用內建 Progress', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'in_progress'], ['C', 'pending']]))

  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const all = await ui.findAll({ type: 'Svg' })
  // 三條進度條，加上框裡的小像素人
  expect(all).toHaveLength(4)
  expect(all.some(n => String(n.props.alt).includes('打瞌睡'))).toBe(true)
  const bars = all.filter(n => !String(n.props.alt).includes('像素'))
  expect(bars).toHaveLength(3)
  for (const b of bars) expect(String(b.props.source)).toContain('rx="3"')
  expect(String(bars[0]?.props.source)).toContain('#2FB67C') // 完成：滿格綠
  expect(String(bars[1]?.props.source)).toContain('class="run"') // 進行中：滑動光段
  expect(String(bars[2]?.props.source)).not.toContain('#F5A524') // 未開始：只有底軌
  await ui.unmount()

  const term = await $.ui.mount({ ...BAND, surface: 'terminal' })
  expect(await term.findAll({ type: 'Svg' })).toHaveLength(0)
  await term.unmount()
})

test('沒有任務時只剩小像素人，沒有框', async $ => {
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop', props: { ...BAND.props, isWorking: true } })
  const svgs = await ui.findAll({ type: 'Svg' })
  expect(svgs.map(n => String(n.props.alt))).toEqual(['橘色像素小角色正在跑來跑去'])
  expect(await ui.find({ type: 'Text', text: /任務進度/ })).toBeUndefined()
  await ui.unmount()
})
test('不小心 × 或隱藏，可以用按鈕復原', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  await $.tool.call(plan([['A', 'completed'], ['B', 'pending']]))
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })

  await ui.press({ key: 'x-1' })
  expect(await ui.find({ type: 'Button', text: '復原 1 項' })).toBeDefined()
  await ui.press({ key: 'restore' })
  expect(await ui.find({ type: 'Text', text: /^A( |$)/ })).toBeDefined()

  await ui.press({ key: 'hide' })
  expect(await ui.find({ text: /任務進度/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: '顯示任務 (2)' })).toBeDefined()
  await ui.press({ key: 'restore' })
  expect(await ui.find({ text: /任務進度/ })).toBeDefined()
  await ui.unmount()
})

test('送出新訊息時先收起上一輪的任務，新清單出現再打開', async ($, on) => {
  on('tool.call', () => ({ result: {} }))
  on('prompt.submit', (_, e) => e as never)
  await $.tool.call(plan([['A', 'completed']]))
  await $.prompt.submit({ text: '下一個問題' } as never)

  let ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ text: /任務進度/ })).toBeUndefined()
  expect(await ui.find({ type: 'Button', text: '顯示任務 (1)' })).toBeDefined()
  await ui.unmount()

  await $.tool.call(plan([['B', 'in_progress']]))
  ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(await ui.find({ type: 'Text', text: /^B( |$)/ })).toBeDefined()
  await ui.unmount()
})
test('聖誕節期間小像素人戴聖誕帽', async ($, on) => {
  on('clock.now', () => ({ value: Date.UTC(2026, 11, 20, 4) }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  const svg = await ui.find({ type: 'Svg' })
  expect(String(svg?.props.source)).toContain('#D7263D')
  await ui.unmount()
})

test('平常日子不戴帽子', async ($, on) => {
  on('clock.now', () => ({ value: Date.UTC(2026, 5, 1) }) as never)
  const ui = await $.ui.mount({ ...BAND, surface: 'desktop' })
  expect(String((await ui.find({ type: 'Svg' }))?.props.source)).not.toContain('#D7263D')
  await ui.unmount()
})
test('小像素人：工作越久越累，完成跳舞，出錯嚇一跳', () => {
  const base = { now: 1_000_000, isWorking: true, turnStart: 1_000_000, celebrateUntil: 0, oopsUntil: 0 }
  expect(moodFor(base)).toBe('run')
  expect(moodFor({ ...base, now: base.now + 3 * 60_000 })).toBe('tired')
  expect(moodFor({ ...base, now: base.now + 8 * 60_000 })).toBe('exhausted')
  expect(moodFor({ ...base, oopsUntil: base.now + 1 })).toBe('oops')
  expect(moodFor({ ...base, isWorking: false })).toBe('idle')
  expect(moodFor({ ...base, isWorking: false, celebrateUntil: base.now + 1 })).toBe('dance')
  expect(moodFor({ ...base, turnStart: null, now: base.now + 9 * 60_000 })).toBe('run')
})