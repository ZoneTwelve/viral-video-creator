此套件屬於 `viral-video-creator` monorepo。

# Notes Diff · HyperFrames

「筆記對照」：直式螢幕錄影風格的講解短片，把「人記想法，AI 記原話」拍成看得見的差異。整支片都在一個瀏覽器視窗裡：
- 白板開場，丟出一個觀點；
- 並排筆記：左邊是會前的潦草猜測，右邊是 AI 讀完逐字稿後的整理，對應的兩行用螢光筆連起來；
- 原話卡：一條需求，加上客戶的原話與時間戳；
- 對答案：每個猜測蓋上「猜對／猜錯／沒談到」；
- 白板列出幾點原因、三步做法、留言關鍵字收尾。

右下角的旁白泡泡取代參考影片的真人小視窗，說話時聲波跳動；字幕是燒進畫面的白字黑邊。不需要拍攝，只要文字（和你的真實產出）；旁白自動產生。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 會前筆記（必備） | 2–8 行，照你真的會寫的樣子（可以有錯字、問號）。 |
| 整理後的內容（必備） | 1–4 段、每段 1–4 條；請用 AI 實際產出的內容，不要自己編。 |
| 原話與判定（必備） | 一句客戶原話（附時間戳與出處），以及每個猜測的判定。 |
| 腳本（必備） | 每個場景一到數句旁白；`{大括號}` 內的字會變成黃色字幕重點。 |
| 錄影或截圖（可選） | `media` 場景可以放真實的產品錄影。 |
| 配樂（可選） | `music.file`。 |

內容是模擬訪談時，`mock` 的文字會出現在並排、原話與判定場景的右上角（預設 `Mock interview · fictional company`；設成 `""` 可關閉，只在內容是真實訪談時這樣做）。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:notes-diff      # 產生旁白、混音並輸出 index.html
pnpm preview:notes-diff    # 建置並開啟 http://localhost:3028
pnpm render:notes-diff     # 輸出 templates/notes-diff/renders/notes-diff.mp4
pnpm check:notes-diff      # lint + 瀏覽器版面檢查
```

用其他設定檔：`node templates/notes-diff/scripts/build.mjs --config <file>`。

## 場景類型（`scenes[].type`）

| 類型 | 畫面 | 欄位 |
| --- | --- | --- |
| `board` | 點狀白板、手寫字標題（`{}` 變紫色）、可選 1–5 點清單（每句旁白寫出一點）、可選副標 | `title`、`items`、`highlight`、`sub` |
| `split` | 左「會前筆記」手寫字逐行寫出；右「整理後」灰字淡入；`pairs` 依序把左右對應的兩行標上螢光筆、右邊轉成黑字 | `left.title`、`left.lines`、`right.title`、`right.sections[].heading/items`、`pairs[{left, right:[段, 條]}]` |
| `quote` | 需求大字、說話者與時間戳、引用卡逐字出現、出處 | `requirement`、`quote`、`who`、`time`、`source` |
| `verdict` | 最多 6 列「猜測｜印章｜說明」，印章依序蓋下，最後出現統計 | `title`、`rows[{guess, verdict: right/wrong/mixed/open, note}]`、`tally` |
| `steps` | 2–4 張步驟卡，每句旁白點亮一張 | `title`、`steps[{text, sub}]` |
| `app` | 用 HTML 重建的 YouMind 畫面，不用截圖，改文字只要改設定：`chat`（對話）、`split`（對話＋文件）、`doc`（全頁文件）。鏡頭、框線、游標指向元素名稱，頁面載入時才量位置，所以文字改了也會自動對準。`typing.send` 會打字、按送出、清空輸入框；`reveal` 裡的元素在送出後、該句旁白開始時才出現，鏡頭和框線會等它出現 | `view`、`board`、`sidebar`、`tab`、`time`、`chat{files, prompt, status, reply[{p/h/li/sub}]}`、`doc{title, lead, blocks[{h/p/q}]}`、`camera[{target, zoom, at}]`、`boxes[{target, at}]`、`cursor[{target, at, click, fx, fy}]`、`typing{target, text, at, send}`、`reveal[{target, at}]`、`popup{block, text}` |
| `shot` | 真實截圖填滿視窗，用動畫代替錄影：鏡頭依序推近各區域、框線、游標移動與點擊、在輸入框打字、遮住隱私區域。座標都是截圖的像素；`at` 是本場第幾句旁白開始時發生 | `src`、`camera[{rect, at}]`、`boxes[{rect, at}]`、`cursor[{to, at, click}]`、`typing{rect, text, at}`、`masks[{rect, color}]` |
| `media` | 瀏覽器裡放圖片或影片（真實錄影） | `src`、`fit` |
| `cta` | 「Comment」、關鍵字、說明、留言框打字送出 | `keyword`、`line` |

`app` 的元素名稱：`board`、`composer`、`send`、`side:k`、`chips`、`chip:k`、`prompt`、`status`、`reply`、`reply:k`、`title`、`lead`、`doc:k`、`popup`（`k` 從 0 起算）。文字裡的 `**粗體**`、`*斜體*` 照 Markdown 顯示；檔名、側欄和 Board 名稱太長時會像 YouMind 一樣以「…」截斷。

每個場景都可加 `url`（網址列文字），預設用最上層的 `url`。最上層另有 `lang`（`en`、`ja`、`zh-CN`…，日文會改用 Noto Sans JP 與日文斷行，簡體中文改用蘋方 PingFang SC）、`host`（泡泡下的名字）、`mock`、`labels`（介面文字，翻譯用）、`colors`。

## 旁白與字型

旁白格式、TTS 與快取規則和 Swap List 相同（日文、中文字幕逐字出現，但只在詞組之間換行）（`voice.engine: "tts"` 加 `voice.refAudio` 會複製同一個聲音；可用的角色在 repo 根目錄的 `roles/`）。字型用 HyperFrames 內建的 Inter、Noto Sans JP、JetBrains Mono，白板手寫字是 Excalidraw 的 Virgil（`assets/fonts/`，OFL 1.1，只有拉丁字母；日文白板改用 Noto Sans JP）。簡體中文用 macOS 內建的蘋方 PingFang SC（`local()`，lint 會提醒雲端渲染沒有這個字型，會退回 Noto Sans JP 的字形）。

範例內容是一次真實的 YouMind 產出：模擬的客戶訪談逐字稿和會前筆記放進 Board，請它寫附原話的需求摘要並對照猜測；畫面上的摘要、原話和判定都照它的回覆（`app` 場景的對話回覆是依那份摘要寫的示意文字，不是 YouMind 的原文）。
