# claude-mods

兩個 Claude Code 的介面 mod（英文版：[claude-mods-en](https://github.com/morrissesmrbeast/claude-mods-en)）：

| mod | 內容 |
| --- | --- |
| `palette` | 自訂顏色。用 `/palette` 或右鍵選單打開調色面板，選預設配色或輸入色碼，即時套用主題；聖誕節和農曆新年會自動換裝 |
| `task-progress` | 輸入框上方的任務進度框，加上一隻小像素寵物：工作時陪你、完成時慶祝，滑鼠移過去會冒愛心 |

兩個可以分開裝，一起裝效果最好（進度框會跟著 palette 的配色）。

## 截圖

**palette：10 組預設配色**（也可以點色塊或輸入色碼自訂）

![palette 的 10 組預設配色](docs/presets.png)

**palette：動態背景**（聖誕節、農曆新年期間會自動換上）

![palette 的四種動態背景：極光、燈籠、星空、雪花](docs/backgrounds.png)

## 安裝

在 Claude Code 的輸入框輸入（兩行各裝一個）：

```
/plugin install palette --marketplace morrissesmrbeast/claude-mods
/plugin install task-progress --marketplace morrissesmrbeast/claude-mods
```

第一次會問要不要加入 marketplace，回答 `y`，再選安裝範圍。

從終端機安裝：

```
claude plugin install palette --marketplace morrissesmrbeast/claude-mods
claude plugin install task-progress --marketplace morrissesmrbeast/claude-mods
```

在桌面版 App（`/plugin` 不能用時）：點輸入框旁的 **+** → **Plugins** → **Add marketplace**，輸入 `morrissesmrbeast/claude-mods`，再按 **Add plugin** 選要裝的 mod。

## 授權

MIT，見 [LICENSE](LICENSE)。
