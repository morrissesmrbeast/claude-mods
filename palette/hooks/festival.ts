// 節日主題：時間到了自動換配色和背景（task-progress 有一份相同的日期判斷給小像素人換裝）

import type { Colors } from '../types'
import type { SceneId } from './scenes'

export type FestivalId = 'christmas' | 'lunar'
export type Festival = { id: FestivalId; label: string; colors: Colors; scene: SceneId }

export const FESTIVALS: Record<FestivalId, Festival> = {
  christmas: {
    id: 'christmas',
    label: '🎄 聖誕節',
    colors: { bg: '#14201A', text: '#F2EFE9', accent: '#E06B6B' },
    scene: 'snow',
  },
  lunar: {
    id: 'lunar',
    label: '🧧 農曆新年',
    colors: { bg: '#1E0E0E', text: '#F5E9D6', accent: '#E8B931' },
    scene: 'lantern',
  },
}

/** 農曆正月初一（國曆） */
const LUNAR_NEW_YEAR = ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23']
const DAY = 86_400_000

/** 用台灣時間（UTC+8）的日期判斷今天是不是節日期間 */
export function festivalOn(now: number): Festival | undefined {
  const tw = new Date(now + 8 * 3600_000)
  const m = tw.getUTCMonth() + 1
  const d = tw.getUTCDate()
  if (m === 12 && d >= 15 && d <= 26) return FESTIVALS.christmas
  const today = Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), d)
  for (const s of LUNAR_NEW_YEAR) {
    const diff = (today - Date.parse(`${s}T00:00:00Z`)) / DAY
    if (diff >= -7 && diff <= 15) return FESTIVALS.lunar // 除夕前一週到元宵
  }
  return undefined
}
