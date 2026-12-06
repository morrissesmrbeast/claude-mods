/** 一組配色：背景、文字、強調色，皆為 #RRGGBB */
export type Colors = { bg: string; text: string; accent: string }

/** 目前選的預設（'custom' 為自訂、'none' 為 App 原色）與面板上的色碼 */
export type Draft = { preset: string } & Colors

/** 背景動畫與節日：scene 為背景編號；festive 開啟時節日期間自動換裝；preview 為預覽的節日（'' 不預覽） */
export type Look = { scene: string; festive: boolean; preview: string }

declare module 'claude-code' {
  interface PluginState {
    palette: { draft: Draft; message: string; showHex: boolean; look: Look }
  }
}
