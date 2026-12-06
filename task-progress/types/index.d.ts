export type TaskStatus = 'pending' | 'in_progress' | 'completed'
export type Task = { id: string; title: string; status: TaskStatus }

declare module 'claude-code' {
  interface PluginState {
    'task-progress': {
      tasks: Task[]
      isHidden: boolean
      dismissed: string[]
      /** 小像素人：這一輪開始的時間、慶祝到幾點、出錯表情到幾點、定時重畫用的計數 */
      turnStart: number | null
      celebrateUntil: number
      oopsUntil: number
      tick: number
    }
  }
}
