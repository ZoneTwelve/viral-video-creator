此套件屬於 `viral-video-creator` monorepo。

# Every Job · HyperFrames

「每件事用哪個 AI」：直式快問快答短片，一問一答、一秒一拍。參考影片是真人坐著念「寫 email？→ ChatGPT」，答案用黃字加 App 圖示跳出來；這裡把真人換成用 HTML 重建的 YouMind 首頁與模型選單：
- 開場：整個 YouMind 視窗，標題「The best AI model for every job」，鏡頭推向輸入框，游標點開「Auto ▾」；
- 每一拍：先出白字問題，游標移到選單裡的那一列，念到模型名稱時該列亮起、清脆的點擊聲、黃字答案加供應商圖示，下方小標籤是選單上原本的說明與點數；
- 任務畫面（可選，`scene`）：問題出現時彈出一張卡片，模擬這件事原本的樣子（例如 Gmail 裡亂寫的回信草稿）；卡片滑走、游標點下模型後，卡片帶著「After · 模型名稱」回來，結果一行一行出現（改好的回信）。有任務畫面的那一拍不顯示小標籤；
- 「More models」：展開子選單，答案是「+N」；
- 「Auto mode」：打開開關，選單換成 Auto 的說明（必須是最後一拍）；
- 結尾：鏡頭拉回整個視窗，最後一句時視窗淡出、換成 YouMind 標誌，下方是收尾標語與「Save this」標籤。

畫面上的介面全部來自設定檔，不用截圖；YouMind 標誌是產品程式庫裡的原檔（`assets/brand/youmind-logo.svg`、`youmind-mark.svg`），當遮罩用，可換顏色；鏡頭、游標和捲動都指向元素，頁面載入時才量位置，改了文字也會自動對準。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 模型選單（必備） | `menu.models` 每一列的名稱、供應商、說明與點數，照產品畫面抄，不要自己編；`menu.moreModels` 是「More models」子選單。 |
| 問答（必備） | `beats`：每一拍一個問題，答案是選單裡的一個模型（`model`），或 `more: true`、`auto: true`。 |
| 開場與結尾（必備） | `hook`、`outro` 的畫面文字與旁白；`{大括號}` 內的字會變黃。 |
| 介面文字（可選） | `ui`：側欄、Board 名稱、卡片標題等；帳號與點數可遮掉（`credits: ""`）。 |
| 配樂（可選） | `music.file`，放在 `assets/inputs/`（不進 git）。 |

## 指令（在 monorepo 根目錄執行）

```bash
pnpm build:every-job      # 產生旁白、混音並輸出 index.html
pnpm preview:every-job    # 建置並開啟 http://localhost:3029
pnpm render:every-job     # 輸出 templates/every-job/renders/every-job.mp4
pnpm check:every-job      # lint + 瀏覽器版面檢查
```

用其他設定檔：`node templates/every-job/scripts/build.mjs --config <file>`。

## 設定（`template.json`）

| 欄位 | 說明 |
| --- | --- |
| `lang` | `en`、`ja`、`zh-CN`、`zh-TW`…（日文用 Noto Sans JP，簡體中文用蘋方 PingFang SC，繁體中文用蘋方 PingFang TC） |
| `url` | 網址列文字 |
| `ui` | `board`、`credits`、`headline`、`placeholder`、`modes[2]`、`model`（輸入框上的按鈕字）、`categories`、`browse`、`nav[6]`、`favorites`、`recents`、`invite`、`inviteSub`、`account`、`plan`、`cards[{title, kind, art, label, icon}]`（`art`：doodle、serif、story、video、motion、report、chart、vlog；`kind` 翻成其他語言時用 `icon`：image、slides、write 指定圖示） |
| `menu` | `title`、`auto`、`autoNote`、`section`、`more`、`models[{name, by, tag, credits}]`、`moreModels[{name, by, badge}]`；`by` 是 anthropic、openai、google、deepseek；`credits` 可省略（選單和小標籤就只顯示 `tag`，例如不想讓觀眾看到「16x credits」） |
| `hook` / `outro` | `text`（畫面）、`say`（旁白 1–3 句；`outro.say` 可以是空的，結尾就只出字，停一下後 logo 落在拍點上）；`outro.cta` 是結尾的黃色標籤；`hook.open: true` 時第一格就是打開的模型選單（不從整個視窗推進去），念開場時清單從頭捲到底，讓所有模型名稱都出現一次 |
| `beats[]` | `ask`、`model` / `more` / `auto` 三選一；可加 `answer`（預設是模型名稱）、`sub`（預設是選單上的說明與點數）、`askSpeak`、`answerSpeak`、`scene`（只限 `model` 那一拍，見下表） |
| `sceneLabels` | 任務畫面上的標籤，預設 `{ "before": "Before", "after": "After" }`；After 後面會接模型名稱 |
| `breaths` | `true` 時，每個問題、開場和結尾的句子前，在停頓裡加一聲短促的吸氣（合成的），聽起來像一個人講很快、換氣；`speakAsks: false` 時改加在每個答案前 |
| `speakAnswers` | 預設 `true`；`false` 時答案（模型名稱）只出字幕、點擊聲和畫面，不念，停 0.9 秒；搭配 `speakAsks` 可以只念問題、只念答案，或兩個都念 |
| `sinister` | `true` 時，說模型名稱的句子（開場和答案）降三個半音、保留原本的音色，加一點低頻和短短的暗色回音：同一個聲音，變得低沉、陰險。處理過的片段快取在原片段旁邊，影片依它的長度計時（需要 ffmpeg 的 librubberband） |
| `speakAsks` | 預設 `true`；`false` 時問題只出字幕不念（依字數停 1.0–1.6 秒，配一聲 whoosh），旁白只念答案（模型名稱），適合低沉、宣判式的聲音 |
| `style` | `clean`（預設）或 `hype`：每個答案鏡頭往前一頂、畫面閃白並震一下，問題和答案用「砸」進來的動畫 |
| `music` | `file`、`volume` 同其他模板；加 `bpm`（和第一拍的秒數 `offset`）時，打開選單和每個答案都會等到下一拍才出現 |
| `music.phonk` | `{ bpm, key, seed }`：不用音樂檔，依這支片的時間軸現場合成一首原創 drift phonk（808 牛鈴、破音 808、半拍 trap 鼓）：開場悶住的前奏加上升音效，打開選單的那一拍 drop；之後每 4 小節換一段（原本的 riff → 高八度的回應 riff、雙倍速小鼓和滑音 808 → 一小節 breakdown 後再 drop，加上長音副旋律），每個答案出現時一聲輕 crash，logo 出現的那一拍最後一擊；第一拍在 0 秒，所以畫面和音樂在同一個拍點上。產生器是 repo 根目錄的 `scripts/phonk.mjs`，沒有取樣、不用授權 |
| `voice`、`sfx`、`colors` | 同其他模板 |

### 任務畫面（`beats[].scene`）

`kind` 決定畫面，`app` 是卡片左上角的名稱（例如 Gmail）；其他欄位是畫面上的字，before 是原本的樣子，after 是結果。

| `kind` | 欄位 | 畫面 |
| --- | --- | --- |
| `email` | `from`、`subject`、`incoming`、`before`（草稿）、`after[]`（回信，最多 4 行） | 收到的信、紅色波浪底線的草稿 → 改好的回信和送出鍵 |
| `slides` | `before[]`（筆記）、`title`、`stat`（大數字）、`note` | 黃色便條上的筆記 → 深色投影片、大數字、長條圖和縮圖 |
| `doc` | `before[]`（便利貼，最多 5 張）、`title`、`sections[]` | 散落的便利貼 → 有標題和段落的文件 |
| `article` | `before[]`（訪談引言，最多 3 則）、`title`、`quote` | 逐字稿對話框 → 文章標題、內文和引言 |
| `motion` | `before`（需求）、`title` | 虛線框的需求 → 會動的動畫畫面（太陽升起、方塊飛入、播放進度條） |
| `bug` | `before[]`（錯誤訊息，第一行紅色，`✗` 開頭也是紅色）、`after[]`（`+`／`-` 開頭的修改）、`result` | 終端機錯誤 → 修改的差異和綠色的測試通過 |
| `script` | `before[]`（筆記）、`title`、`after[]`（分鏡） | 筆記 → 編號分鏡表 |
| `page` | `before`（檔名）、`brand`、`title`、`cta` | 虛線線框圖 → 做好的網頁首屏 |
| `brief` | `before[]`（文章標題，最多 5 篇）、`title`、`after[]`（重點） | 一疊文章 → 打勾的重點摘要 |

模型名稱念法：`GPT-6.2` 會念成「GPT 6.2」、`V4.1` 念成「V 4.1」，避免把連字號念成減號；要改念法用 `answerSpeak`。

## 旁白、音效與字型

旁白格式、TTS 與快取規則和 Swap List 相同（`voice.engine: "tts"` 加 `voice.refAudio` 會複製同一個聲音；角色在 repo 根目錄的 `roles/`）。點選模型時是合成的清脆點擊聲（`click`），所有模板共用。字型用 HyperFrames 內建的 Inter、JetBrains Mono、Playfair Display、EB Garamond、Archivo Black；簡體中文用 macOS 內建的蘋方（`local()`，雲端渲染沒有這個字型）。

範例（`template.json`）用 macOS 的 Samantha 念 4 拍，選單資料是 YouMind 產品畫面上的真實內容（2026-12-02）；側欄的 Board 與最近項目是示意名稱。
