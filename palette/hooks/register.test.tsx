import { expect, test } from 'claude-code/testing'

import { FESTIVALS, festivalOn } from './festival'
import { buildTheme, fitText, normalizeHex, PRESETS, previewCard, SWATCHES } from './register'
import { sceneSource } from './scenes'

const PANE = {
  plugin: 'palette',
  component: 'Pane',
  requestId: 'palette',
  props: {
    title: '調色面板',
    isFocused: false,
    bodyColumns: 40,
    placement: 'dock',
    scroll: { offset: 0, bodyRows: 30 },
    view: {},
  },
} as const

/** 代替引擎回應主題、儲存與開面板，並記下呼叫了什麼 */
type On = Parameters<Extract<Parameters<typeof test>[1], (...args: never[]) => unknown>>[1]

function engine(on: On) {
  const calls: string[] = []
  const store: Record<string, unknown> = {}
  on('clock.now', () => ({ value: Date.UTC(2026, 5, 1) }) as never) // 六月：不是節日
  on('theme.set', () => (calls.push('theme.set'), { value: { isDrawn: true } }) as never)
  on('theme.clear', () => (calls.push('theme.clear'), { value: {} }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as unknown as { key: string; value: unknown }
    store[key] = value
    return { value: undefined } as never
  })
  on('store.get', (_, e) => ({ value: store[(e as unknown as { key: string }).key] }) as never)
  on('ui.open', () => (calls.push('ui.open'), { value: { isPlaced: true } }) as never)
  return { calls, store }
}

test('所有預設配色（含高級系列）都能通過 App 的對比檢查', () => {
  for (const [id, p] of Object.entries(PRESETS)) {
    const built = buildTheme(p, p.label)
    expect({ id, error: 'error' in built ? built.error : undefined }).toEqual({ id, error: undefined })
  }
})

test('對比不足的自訂顏色會被擋下，不會送出一套 App 不畫的主題', () => {
  const built = buildTheme({ bg: '#202020', text: '#262626', accent: '#2A2A2A' }, '太暗')
  expect('error' in built).toBe(true)
})

test('色碼格式', () => {
  expect(normalizeHex('#1e2a3a')).toBe('#1E2A3A')
  expect(normalizeHex('1e2a3a')).toBe('#1E2A3A')
  expect(normalizeHex(' #ABCDEF ')).toBe('#ABCDEF')
  expect(normalizeHex('#123')).toBeNull()
  expect(normalizeHex('紅色')).toBeNull()
})

test('面板有預設選單；色碼欄收在「輸入色碼」裡', async $ => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ key: 'in-bg' })).toBeUndefined()
  await ui.press({ key: 'toggle-hex' })
  expect(await ui.find({ key: 'preset' })).toBeDefined()
  for (const k of ['in-bg', 'in-text', 'in-accent', 'apply', 'reset']) {
    expect(await ui.find({ key: k })).toBeDefined()
  }
  await ui.unmount()
})

test('選預設配色就立刻套用並記住', async ($, on) => {
  const { calls, store } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'preset', value: 'forest' })
  expect(calls).toContain('theme.set')
  expect(store.settings).toMatchObject({ preset: 'forest', bg: '#121A14' })
  expect((await ui.find({ type: 'Text', text: /已套用「森林綠」/ }))).toBeDefined()
  await ui.unmount()
})

test('輸入錯誤色碼會提示；正確的會進入自訂，按套用才生效', async ($, on) => {
  const { calls } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  await ui.press({ key: 'toggle-hex' })
  await ui.input({ key: 'in-accent', text: 'orange' })
  expect(await ui.find({ type: 'Text', text: /不是色碼/ })).toBeDefined()
  expect(calls).not.toContain('theme.set')

  await ui.input({ key: 'in-accent', text: '#ff8800' })
  expect(await ui.find({ type: 'Text', text: /強調色設為 #FF8800/ })).toBeDefined()
  expect(calls).not.toContain('theme.set')

  await ui.press({ key: 'apply' })
  expect(calls).toContain('theme.set')
  expect(await ui.find({ type: 'Text', text: /已套用「自訂配色」/ })).toBeDefined()
  await ui.unmount()
})

test('還原 App 原色會清掉主題', async ($, on) => {
  const { calls } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.press({ key: 'reset' })
  expect(calls).toContain('theme.clear')
  expect(await ui.find({ type: 'Text', text: /已還原/ })).toBeDefined()
  await ui.unmount()
})

test('右鍵選單有「調整顏色」，按下去打開面板', async ($, on) => {
  const { calls } = engine(on)
  const ui = await $.ui.mount({ plugin: 'palette', component: 'ContextMenu', props: {}, surface: 'desktop' })
  expect(await ui.find({ type: 'Button', text: /調整顏色/ })).toBeDefined()
  await ui.press({ key: 'palette' })
  expect(calls).toContain('ui.open')
  await ui.unmount()
})

test('/palette 指令會打開面板', async ($, on) => {
  const { calls } = engine(on)
  const ran = await $.command.run({ command: 'palette', args: '' } as never)
  expect(calls).toContain('ui.open')
  expect(JSON.stringify(ran)).toContain('已打開調色面板')
})

test('指令註冊被拒絕時，仍會套回上次存的配色', async ($, on) => {
  const { calls, store } = engine(on)
  store.settings = { preset: 'berry', ...PRESETS.berry }
  on('command.register', () => {
    throw new Error('"/palette" refused')
  })
  on('session.start', (_, e) => ({ cwd: (e as { cwd: string }).cwd }) as never)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true } as never)
  expect(calls).toContain('theme.set')
})

test('任選背景色塊 × 強調色塊（文字自動配好）都能通過對比檢查', () => {
  const failed: string[] = []
  for (const bg of SWATCHES.bg) {
    for (const text of SWATCHES.text) {
      for (const accent of SWATCHES.accent) {
        const fitted = fitText(bg.hex, text.hex)
        const built = buildTheme({ bg: bg.hex, text: fitted, accent: accent.hex }, 'x')
        if ('error' in built) failed.push(`${bg.name}/${text.name}→${fitted}/${accent.name}`)
      }
    }
  }
  expect(failed).toEqual([])
})

test('點圓點馬上套用，選中的變成 ◉，「目前選擇」區塊跟著更新；換成淺色背景時文字自動變深', async ($, on) => {
  const { calls, store } = engine(on)
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })

  await ui.press({ key: 'sw-accent-#D4AF7A' })
  expect(calls).toContain('theme.set')
  expect({ name: !!(await ui.find({ type: 'Text', text: '香檳金' })), ring: (await ui.findAll({ type: 'Text', text: '◉' })).length }).toEqual({ name: true, ring: 1 })

  expect(await ui.find({ type: 'Text', text: ' 冰川藍' })).toBeDefined()
  expect(await ui.find({ key: 'chosen' })).toBeDefined()
  await ui.press({ key: 'sw-bg-#F4EFE6' })
  expect(store.settings).toMatchObject({ bg: '#F4EFE6', text: '#1C1B1A', accent: '#D4AF7A' })
  expect(await ui.find({ type: 'Text', text: '墨黑' })).toBeDefined()
  expect(await ui.findAll({ type: 'Text', text: '◉' })).toHaveLength(3)
  await ui.unmount()
})

test('預設選單列出高級系列', async $ => {
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  const options = ((await ui.find({ key: 'preset' }))?.props.options ?? []) as Array<{ label: string }>
  expect(options.map(o => o.label)).toContain('✦ 曜石黑金')
  await ui.unmount()
})
test('預覽卡用的是目前的三個顏色', () => {
  const c = { bg: '#0B0B0D', text: '#F2EFE9', accent: '#D4AF7A' }
  const svg = previewCard(c)
  for (const hex of [c.bg, c.text, c.accent]) expect(svg).toContain(hex)
  expect(svg).toContain('rx="16"')
})
test('節日日期：聖誕 12/15–26、農曆新年除夕前一週到元宵（台灣時間）', () => {
  const tw = (y: number, m: number, d: number) => Date.UTC(y, m - 1, d) - 8 * 3600_000 + 3600_000
  expect(festivalOn(tw(2026, 12, 6))).toBeUndefined()
  expect(festivalOn(tw(2026, 12, 15))?.id).toBe('christmas')
  expect(festivalOn(tw(2026, 12, 27))).toBeUndefined()
  expect(festivalOn(tw(2027, 2, 1))?.id).toBe('lunar')
  expect(festivalOn(tw(2027, 2, 21))?.id).toBe('lunar')
  expect(festivalOn(tw(2027, 2, 23))).toBeUndefined()
})

test('節日配色都通過對比檢查', () => {
  for (const f of Object.values(FESTIVALS)) expect('error' in buildTheme(f.colors, f.label)).toBe(false)
})

test('背景動畫：每個畫面都是純向量、不超過長度上限', () => {
  for (const id of ['stars', 'aurora', 'snow', 'lantern']) {
    const svg = sceneSource(id) ?? ''
    expect(svg.startsWith('<svg')).toBe(true)
    expect(svg).not.toMatch(/<image|href|CDATA/)
    expect(svg.length).toBeLessThan(40_000)
  }
  expect(sceneSource('none')).toBeUndefined()
})

test('選背景動畫會連同配色一起套用；預覽節日會換成節日配色和背景', async ($, on) => {
  const sets: Array<Record<string, unknown>> = []
  const store: Record<string, unknown> = {}
  on('clock.now', () => ({ value: Date.UTC(2026, 5, 1) }) as never)
  on('theme.set', (_, e) => (sets.push(e as Record<string, unknown>), { value: { isDrawn: true } }) as never)
  on('store.set', (_, e) => {
    const { key, value } = e as unknown as { key: string; value: unknown }
    store[key] = value
    return { value: undefined } as never
  })
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  await ui.select({ key: 'scene', value: 'stars' })
  expect(sets.at(-1)).toMatchObject({ backdrop: { scene: 'stars' } })
  expect(store.look).toMatchObject({ scene: 'stars' })

  await ui.select({ key: 'preview', value: 'christmas' })
  expect(sets.at(-1)).toMatchObject({ backdrop: { scene: 'snow' } })
  expect(sets.at(-1)?.colors).toBeDefined()
  expect(store.look).toMatchObject({ preview: '' }) // 預覽不存
  await ui.unmount()
})

test('背景畫面由 Backdrop 畫出來', async $ => {
  const ui = await $.ui.mount({ plugin: 'palette', component: 'Backdrop', props: { scene: 'aurora' }, surface: 'desktop' } as never)
  const svg = await ui.find({ type: 'Svg' })
  expect(String(svg?.props.source)).toContain('drift')
  await ui.unmount()
})