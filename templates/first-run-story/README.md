# First Run Story · HyperFrames

19.2 秒、1080×1920 的直式短片。開頭用一個具體動作帶出主句，第一次試跑遇到問題，補上一個步驟，再試一次。片尾回到同一句話和同一個畫面。範例是「开源前，把键盘交给陌生人」，用兩聲回車帶動情節。

## 使用方式

修改 [template.json](template.json) 裡的文字和素材，再從 repo 根目錄建置。範例圖片、音軌和字型已隨模板附上。

```sh
pnpm build:first-run-story
pnpm check:first-run-story
pnpm render:first-run-story
pnpm preview:first-run-story
```

建置會從 `composition.html.in` 更新 `index.html`。影片輸出於 `templates/first-run-story/renders/first-run-story.mp4`，預覽使用 3032 埠。

| 欄位 | 用途 |
| --- | --- |
| `language`、`hook` | 字幕語言和片頭、片尾共用的主句。第一行由 `lead` 和綠色的 `emphasis` 組成，`secondLine` 另起一行。 |
| `command` | 兩次試跑以及文檔裡的啟動指令。 |
| `firstAttempt`、`retry` | 兩次動作、結果與一行結果說明。 |
| `fix` | 文檔名、區塊標題、補上的一步和原本的下一步。 |
| `closing` | 片尾的留言引導和署名。 |
| `assets` | 交接照、回車鍵特寫與成品音軌，使用相對於模板資料夾的路徑。自己的素材放在 `assets/inputs/`；`audio` 留空可輸出無聲版。 |

字幕請使用短句。新音軌可在 4.70 和 13.55 秒安排兩聲回車，對齊按鍵特寫。預設字型包含範例文字，其他字元使用渲染電腦的中文字型。

## 範例素材

- 桌面和鍵盤照片以 ImageGen 生成，命令輸出為示意。
- 配樂《Simplicity》由 Scott Buckley 創作。範例音軌截取、淡入淡出並混入音效。發布使用本音軌的影片時請附上作者、曲名和授權。 [曲目與作者](https://www.scottbuckley.com.au/library/simplicity/) · [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
- 回車鍵聲由 alpinemesh 錄製，紙聲由 BenjaminNelan 錄製，兩者均為 CC0。 [回車鍵聲](https://freesound.org/people/alpinemesh/sounds/627647/) · [紙聲](https://freesound.org/people/BenjaminNelan/sounds/353125/)
- Noto Sans SC 和 JetBrains Mono 的 SIL Open Font License 隨字型附上。 [Noto Sans SC](assets/fonts/NotoSansSC-OFL.txt) · [JetBrains Mono](assets/fonts/JetBrainsMono-OFL.txt)
