// 跟 palette/hooks/festival.ts 相同的日期判斷，給小像素人換裝用

const LUNAR_NEW_YEAR = ['2026-02-17', '2027-02-06', '2028-01-26', '2029-02-13', '2030-02-03', '2031-01-23']
const DAY = 86_400_000

/** 台灣時間（UTC+8）：聖誕 12/15–26、農曆新年除夕前一週到元宵 */
export function festivalOn(now: number): 'christmas' | 'lunar' | undefined {
  const tw = new Date(now + 8 * 3600_000)
  const m = tw.getUTCMonth() + 1
  const d = tw.getUTCDate()
  if (m === 12 && d >= 15 && d <= 26) return 'christmas'
  const today = Date.UTC(tw.getUTCFullYear(), tw.getUTCMonth(), d)
  for (const s of LUNAR_NEW_YEAR) {
    const diff = (today - Date.parse(`${s}T00:00:00Z`)) / DAY
    if (diff >= -7 && diff <= 15) return 'lunar'
  }
  return undefined
}