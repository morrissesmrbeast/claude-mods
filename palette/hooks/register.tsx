import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs } from 'claude-code'

import type { Colors, Draft, Look } from '../types'
import { FESTIVALS, festivalOn } from './festival'
import type { FestivalId } from './festival'
import { SCENE_LABELS, sceneSource } from './scenes'
import { makeColors } from './make-colors.js'

const PANE = 'palette'
const TITLE = '調色面板'
// /color 是內建指令，所以用 /palette
const COMMAND = 'palette'

/** 預設配色：都只用三個顏色描述，其餘由 makeColors 推算 */
export const PRESETS: Record<string, { label: string } & Colors> = {
  // 高級系列：低飽和的深底 + 金屬感或寶石感的強調色
  obsidian: { label: '✦ 曜石黑金', bg: '#0B0B0D', text: '#F2EFE9', accent: '#D4AF7A' },
  midnight: { label: '✦ 午夜藍銀', bg: '#0E1525', text: '#D9DEE6', accent: '#7CC4E8' },
  burgundy: { label: '✦ 勃艮第酒紅', bg: '#1E0F14', text: '#F2E8EA', accent: '#E07A8F' },
  emerald: { label: '✦ 墨綠鎏金', bg: '#0F1A16', text: '#E9EFE9', accent: '#D4AF7A' },
  graphite: { label: '✦ 石墨玫瑰金', bg: '#1A1B1E', text: '#ECE7E4', accent: '#E0A899' },
  champagne: { label: '✦ 香檳象牙', bg: '#F4EFE6', text: '#2A241D', accent: '#8A6A2F' },
  // 一般系列
  deepsea: { label: '深海藍', bg: '#0F1B2A', text: '#E3ECF5', accent: '#2EC4C4' },
  paper: { label: '暖紙米白', bg: '#EFE6D3', text: '#2A241D', accent: '#2F5D8C' },
  forest: { label: '森林綠', bg: '#121A14', text: '#E4EDE4', accent: '#7FB069' },
  berry: { label: '莓果紫', bg: '#1C1622', text: '#EEE6F3', accent: '#D58BE0' },
}

/** 可以直接點的色塊 */
export type Swatch = { name: string; hex: string }

export const SWATCHES: Record<'bg' | 'text' | 'accent', Swatch[]> = {
  bg: [
    { name: '曜石黑', hex: '#0B0B0D' },
    { name: '石墨', hex: '#1A1B1E' },
    { name: '午夜藍', hex: '#0E1525' },
    { name: '墨綠', hex: '#0F1A16' },
    { name: '勃艮第', hex: '#1E0F14' },
    { name: '深紫灰', hex: '#1C1622' },
    { name: '香檳象牙', hex: '#F4EFE6' },
    { name: '霧灰白', hex: '#EEF0F2' },
  ],
  text: [
    { name: '珍珠白', hex: '#F2EFE9' },
    { name: '月光銀', hex: '#D9DEE6' },
    { name: '暖霧灰', hex: '#E6E1D8' },
    { name: '墨黑', hex: '#1C1B1A' },
    { name: '深炭', hex: '#2A2D33' },
  ],
  accent: [
    { name: '香檳金', hex: '#D4AF7A' },
    { name: '玫瑰金', hex: '#E0A899' },
    { name: '冰川藍', hex: '#7CC4E8' },
    { name: '寶石藍', hex: '#4C7DF0' },
    { name: '祖母綠', hex: '#2BB389' },
    { name: '紫晶', hex: '#A78BFA' },
    { name: '珊瑚', hex: '#F08A6E' },
    { name: '胭脂紅', hex: '#E07A8F' },
  ],
}

/** 換背景時，若文字和背景同為深色或同為淺色，自動換成看得清楚的文字色 */
export function fitText(bg: string, text: string): string {
  const darkBg = luminance(bg) < 0.4
  const darkText = luminance(text) < 0.4
  if (darkBg !== darkText) return text
  return darkBg ? '#F2EFE9' : '#1C1B1A'
}

const START: Draft = { preset: 'none', ...PRESETS.deepsea! }
const draft = atom({ plugin: 'palette', key: 'draft' } as const, START)
const message = atom({ plugin: 'palette', key: 'message' } as const, '')
const LOOK_START: Look = { scene: 'none', festive: true, preview: '' }
const look = atom({ plugin: 'palette', key: 'look' } as const, LOOK_START)
const showHex = atom({ plugin: 'palette', key: 'showHex' } as const, false)

const FONT = `-apple-system, 'SF Pro Text', 'PingFang TC', 'Segoe UI', system-ui, sans-serif`

/** 蘋果風預覽卡：圓角卡片、標題、次要文字、強調色膠囊按鈕 */
export function previewCard(c: Colors): string {
  const ink = fitText(c.accent, c.accent)
  const edge = fitText(c.bg, c.bg)
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 96" width="320" height="96">
  <rect x="0.5" y="0.5" width="319" height="95" rx="16" fill="${c.bg}" stroke="${edge}" stroke-opacity=".12"/>
  <text x="20" y="38" font-family="${FONT}" font-size="17" font-weight="600" fill="${c.text}">預覽</text>
  <text x="20" y="62" font-family="${FONT}" font-size="13" fill="${c.text}" fill-opacity=".6">這是一般文字的樣子</text>
  <rect x="216" y="32" width="84" height="32" rx="16" fill="${c.accent}"/>
  <text x="258" y="53" text-anchor="middle" font-family="${FONT}" font-size="13" font-weight="600" fill="${ink}">按鈕</text>
</svg>`
}

// ---- 顏色小工具 ----------------------------------------------------------

/** 接受 #abc123 或 abc123，回傳大寫 #ABC123；不合法回傳 null */
export function normalizeHex(input: string): string | null {
  const m = /^#?([0-9a-f]{6})$/i.exec(input.trim())
  return m ? `#${m[1]!.toUpperCase()}` : null
}

const rgb = (hex: string) => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
const toHex = (c: number[]) =>
  `#${c.map(v => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`
/** a 往 b 混合 t（0–1） */
const mix = (a: string, b: string, t: number) => {
  const x = rgb(a)
  const y = rgb(b)
  return toHex(x.map((v, i) => v + (y[i]! - v) * t))
}
const luminance = (hex: string) => {
  const [r, g, b] = rgb(hex).map(v => {
    const s = v / 255
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4
  })
  return 0.2126 * r! + 0.7152 * g! + 0.0722 * b!
}

/**
 * 從三個顏色做出整套主題。背景暗就做深色主題、亮就做淺色主題。
 * 回傳 theme，或回傳一句說明為什麼 App 不會畫它。
 */
export function buildTheme(c: Colors, label: string) {
  const isDark = luminance(c.bg) < 0.4
  const anchors = isDark
    ? {
        'surface-0': c.bg,
        'surface-1': mix(c.bg, '#FFFFFF', 0.04),
        'surface-2': mix(c.bg, '#FFFFFF', 0.07),
        'surface-3': mix(c.bg, '#FFFFFF', 0.1),
        'text-primary': c.text,
        'text-secondary': mix(c.text, c.bg, 0.22),
        'text-muted': mix(c.text, c.bg, 0.38),
      }
    : {
        'surface-0': c.bg,
        'surface-1': mix(c.bg, '#FFFFFF', 0.35),
        'surface-2': mix(c.bg, '#FFFFFF', 0.6),
        'surface-3': mix(c.bg, '#FFFFFF', 0.6),
        'text-primary': c.text,
        'text-secondary': mix(c.text, c.bg, 0.25),
        'text-muted': mix(c.text, c.bg, 0.4),
      }
  const mode = isDark ? 'dark' : 'light'
  try {
    const { theme, problems } = makeColors({
      label,
      only: mode,
      roles: { accent: c.accent },
      [mode]: { gray: { anchors } },
    })
    const blocker = problems.find(line => line.startsWith("Desktop won't paint"))
    return blocker ? { error: '這組顏色對比不足，App 不會套用。試試讓文字和背景差多一點。' } : { theme }
  } catch (err) {
    return { error: `這組顏色無法使用：${String(err instanceof Error ? err.message : err)}` }
  }
}

// ---- 套用與儲存 ----------------------------------------------------------

/** 現在該用哪個節日：預覽優先，其次是開啟自動時的日期 */
async function activeFestival($: EngineInterface, lk: Look) {
  if (lk.preview in FESTIVALS) return FESTIVALS[lk.preview as FestivalId]
  if (!lk.festive) return undefined
  try {
    return festivalOn(await $.clock.now())
  } catch {
    return undefined // 拿不到時間就當作不是節日
  }
}

/** 套用一組設定（配色＋背景動畫＋節日）；成功就存起來，下次開啟自動用上 */
async function apply($: EngineInterface, d: Draft) {
  const lk = await read($, look)
  const fest = await activeFestival($, lk)
  const scene = fest ? fest.scene : lk.scene
  await $.store.set('settings', d)
  await $.store.set('look', { ...lk, preview: '' }) // 預覽不存，下次開 App 回到平常

  if (!fest && d.preset === 'none' && scene === 'none') {
    await $.theme.clear()
    await update($, message, () => '已還原成 App 原本的顏色')
    return
  }
  const label = fest ? fest.label : (PRESETS[d.preset]?.label ?? '自訂配色')
  const args: ThemeSetArgs = {}
  if (fest || d.preset !== 'none') {
    const built = buildTheme(fest ? fest.colors : d, label)
    if ('error' in built) {
      await update($, message, () => built.error ?? '')
      return
    }
    args.colors = built.theme
  }
  if (scene !== 'none') args.backdrop = { scene, glass: { blur: 14, opacity: 0.5 } }
  const set = await $.theme.set(args)
  const what = [d.preset !== 'none' || fest ? `「${label}」` : '', scene !== 'none' ? `背景「${SCENE_LABELS[scene as keyof typeof SCENE_LABELS]}」` : '']
    .filter(Boolean)
    .join('＋')
  await update($, message, () => (set.isDrawn ? `已套用${what}` : `已存下${what}，但這裡不會顯示主題：${set.reason}`))
}
async function openPane($: EngineInterface) {
  await $.ui.open({ id: PANE, title: TITLE })
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const started = await next(e)
    // 指令註冊失敗（例如撞名）不該擋住後面套回配色
    try {
      await $.command.register({ name: COMMAND, description: '打開調色面板，調整介面顏色' })
    } catch (err) {
      $.ui.toast(`調色面板：/${COMMAND} 指令沒有註冊成功，請改用右鍵選單打開`)
    }

    // 套回上次存的設定（配色、背景動畫、節日自動）
    const savedLook = (await $.store.get('look')) as Look | undefined
    if (savedLook && typeof savedLook === 'object' && 'scene' in savedLook) await update($, look, () => ({ ...savedLook, preview: '' }))
    const saved = (await $.store.get('settings')) as Draft | undefined
    if (saved && typeof saved === 'object' && 'preset' in saved) await update($, draft, () => saved)
    const lk = await read($, look)
    const d0 = await read($, draft)
    if (d0.preset !== 'none' || lk.scene !== 'none' || (await activeFestival($, lk))) await apply($, d0)
    return started
  })

  on('command.run', { command: COMMAND }, async $ => {
    await openPane($)
    return { text: '已打開調色面板。' }
  })

  // 動態背景：主題裡的 backdrop.scene 由這裡畫出來
  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    const source = sceneSource(String(e.props.scene ?? ''))
    if (!source) return next(e)
    const { Svg } = $.ui.resolve(e)
    return <Svg source={source} alt="調色面板的動態背景" isInteractive />
  })

  // 桌面 App 的右鍵選單多一列「調整顏色」
  on('ui.render', { component: 'ContextMenu' }, ($, e) => {
    const { Button } = $.ui.resolve(e)
    return (
      <Button key="palette" onPress={() => openPane($)}>
        調整顏色
      </Button>
    )
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const els = $.ui.resolve(e)
    const { Box, Button, Input, Select, Text } = els
    const Svg = e.surface === 'desktop' && 'Svg' in els ? els.Svg : undefined
    const d = await read($, draft)
    const note = await read($, message)

    const pick = async (value: string) => {
      const p = PRESETS[value]
      const next: Draft = p ? { preset: value, bg: p.bg, text: p.text, accent: p.accent } : { ...d, preset: value }
      await update($, draft, () => next)
      if (value !== 'custom') await apply($, next)
    }

    const field = (key: keyof Colors, label: string) => (
      <Input
        key={`in-${key}`}
        label={label}
        placeholder="#RRGGBB"
        value={d[key]}
        submitLabel="設定"
        onSubmit={async value => {
          const hex = normalizeHex(value)
          if (!hex) {
            await update($, message, () => `「${value}」不是色碼，請輸入像 #1E2A3A 這樣的 6 位色碼`)
            return
          }
          await update($, draft, cur => ({ ...cur, preset: 'custom', [key]: hex }))
          await update($, message, () => `${label}設為 ${hex}，按「套用自訂」生效`)
        }}
      />
    )

    // 點色塊：馬上套用。換背景時順便確保文字看得清楚
    const choose = async (key: keyof Colors, hex: string) => {
      const next: Draft = { ...d, preset: 'custom', [key]: hex }
      if (key === 'bg') next.text = fitText(hex, next.text)
      await update($, draft, () => next)
      await apply($, next)
    }

    const nameOf = (key: keyof Colors) => SWATCHES[key].find(s => s.hex === d[key].toUpperCase())?.name ?? d[key]

    // 圓點色盤：每個圓點旁寫名稱，選中的變成 ◉ 並加粗
    const swatches = (key: keyof Colors, title: string) => (
      <Box key={`group-${key}`} flexDirection="column">
        <Text size="footnote" weight="semibold" dimColor>
          {title}
        </Text>
        <Box flexDirection="row" flexWrap="wrap" columnGap={2}>
          {SWATCHES[key].map(s => {
            const isOn = s.hex === d[key].toUpperCase()
            return (
              <Button key={`sw-${key}-${s.hex}`} label={s.name} plain onPress={() => choose(key, s.hex)}>
                <Text size="heading" color={s.hex}>
                  {isOn ? '◉' : '●'}
                </Text>
                <Text size="footnote" weight={isOn ? 'semibold' : 'regular'} dimColor={!isOn}>
                  {` ${s.name}`}
                </Text>
              </Button>
            )
          })}
        </Box>
      </Box>
    )

    // 已選的三個顏色獨立成一塊
    const chosenRow = (key: keyof Colors, title: string) => (
      <Box key={`now-${key}`} flexDirection="row" columnGap={1}>
        <Text size="footnote" dimColor>
          {title}
        </Text>
        <Text color={d[key]}>●</Text>
        <Text size="footnote" weight="semibold">
          {nameOf(key)}
        </Text>
      </Box>
    )

    const advanced = await read($, showHex)
    const lk = await read($, look)
    const fest = await activeFestival($, lk)

    return (
      <Box flexDirection="column" rowGap={1}>
        <Box key="chosen" flexDirection="column" borderStyle="round" paddingX={2} paddingY="sm" rowGap="xs">
          <Text size="footnote" weight="semibold" dimColor>
            {fest
              ? `目前：${fest.label}${lk.preview ? '（預覽中）' : '（節日期間自動套用）'}`
              : d.preset === 'none'
                ? '目前：App 原本的顏色'
                : '目前選擇'}
          </Text>
          {Svg && (fest || d.preset !== 'none') ? (
            <Svg key="preview" source={previewCard(fest ? fest.colors : d)} alt="目前配色預覽" height={96} />
          ) : null}
          {fest ? (
            <Text size="caption" dimColor>
              下面是你平常的配色，節日結束（或取消預覽）後會換回來
            </Text>
          ) : null}
          <Box flexDirection="row" flexWrap="wrap" columnGap={3}>
            {chosenRow('bg', '背景')}
            {chosenRow('text', '文字')}
            {chosenRow('accent', '強調色')}
          </Box>
        </Box>
        <Select
          key="preset"
          label="配色"
          value={d.preset}
          options={[
            { value: 'none', label: 'App 原本的顏色' },
            ...Object.entries(PRESETS).map(([value, p]) => ({ value, label: p.label })),
            { value: 'custom', label: '自訂' },
          ]}
          onSelect={pick}
        />
        {swatches('bg', '背景')}
        {swatches('text', '文字')}
        {swatches('accent', '強調色')}
        <Box key="look" flexDirection="column" rowGap="xs">
          <Text size="footnote" weight="semibold" dimColor>
            背景動畫與節日
          </Text>
          <Select
            key="scene"
            label="背景動畫"
            value={lk.scene}
            options={Object.entries(SCENE_LABELS).map(([value, label]) => ({ value, label }))}
            onSelect={async value => {
              await update($, look, cur => ({ ...cur, scene: value }))
              await apply($, await read($, draft))
            }}
          />
          <Button
            key="festive"
            plain
            onPress={async () => {
              await update($, look, cur => ({ ...cur, festive: !cur.festive }))
              await apply($, await read($, draft))
            }}
          >
            <Text>節日自動換裝：{lk.festive ? '開' : '關'}</Text>
            <Text size="footnote" dimColor>
              {'　聖誕節（12/15–26）、農曆新年（除夕前一週到元宵）'}
            </Text>
          </Button>
          <Select
            key="preview"
            label="預覽節日"
            value={lk.preview}
            options={[
              { value: '', label: '不預覽' },
              ...Object.values(FESTIVALS).map(f => ({ value: f.id, label: f.label })),
            ]}
            onSelect={async value => {
              await update($, look, cur => ({ ...cur, preview: value }))
              await apply($, await read($, draft))
            }}
          />
        </Box>
        <Button key="toggle-hex" plain dimColor onPress={() => update($, showHex, v => !v)}>
          {advanced ? '收起色碼 ⌃' : '輸入色碼 ⌄'}
        </Button>
        {advanced ? (
          <Box key="hex" flexDirection="column" rowGap={1}>
            {field('bg', '背景')}
            {field('text', '文字')}
            {field('accent', '強調色')}
            <Button
              key="apply"
              variant="primary"
              onPress={async () => {
                const next = { ...d, preset: 'custom' }
                await update($, draft, () => next)
                await apply($, next)
              }}
            >
              套用色碼
            </Button>
          </Box>
        ) : null}
        <Button
          key="reset"
          plain
          dimColor
          onPress={async () => {
            const next = { ...d, preset: 'none' }
            await update($, draft, () => next)
            await apply($, next)
          }}
        >
          還原 App 原色
        </Button>
        {note !== '' && (
          <Text size="footnote" dimColor>
            {note}
          </Text>
        )}
      </Box>
    )
  })
}
