此套件屬於 `viral-video-creator` monorepo。

# Every Job · HyperFrames

「每件事用哪個 AI」：直式快問快答短片，一問一答、一秒一拍。參考影片是真人坐著念「寫 email？→ ChatGPT」，答案用黃字加 App 圖示跳出來；這裡把真人換成用 HTML 重建的 YouMind 首頁與模型選單：
- 開場：整個 YouMind 視窗，標題「The best AI model for every job」，鏡頭推向輸入框，游標點開「Auto ▾」；
- 每一拍：先出白字問題，游標移到選單裡的那一列，念到模型名稱時該列亮起、清脆的點擊聲、黃字答案加供應商圖示，下方小標籤是選單上原本的說明與點數；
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
| `lang` | `en`、`ja`、`zh-CN`…（日文用 Noto Sans JP，簡體中文用蘋方 PingFang SC） |
| `url` | 網址列文字 |
| `ui` | `board`、`credits`、`headline`、`placeholder`、`modes[2]`、`model`（輸入框上的按鈕字）、`categories`、`browse`、`nav[6]`、`favorites`、`recents`、`invite`、`inviteSub`、`account`、`plan`、`cards[{title, kind, art, label}]`（`art`：doodle、serif、story、video、motion、report、chart、vlog） |
| `menu` | `title`、`auto`、`autoNote`、`section`、`more`、`models[{name, by, tag, credits}]`、`moreModels[{name, by, badge}]`；`by` 是 anthropic、openai、google、deepseek |
| `hook` / `outro` | `text`（畫面）、`say`（旁白 1–3 句）；`outro.cta` 是結尾的黃色標籤 |
| `beats[]` | `ask`、`model` / `more` / `auto` 三選一；可加 `answer`（預設是模型名稱）、`sub`（預設是選單上的說明與點數）、`askSpeak`、`answerSpeak` |
| `style` | `clean`（預設）或 `hype`：每個答案鏡頭往前一頂、畫面閃白並震一下，問題和答案用「砸」進來的動畫 |
| `music` | `file`、`volume` 同其他模板；加 `bpm`（和第一拍的秒數 `offset`）時，打開選單和每個答案都會等到下一拍才出現 |
| `music.phonk` | `{ bpm, key, seed }`：不用音樂檔，依這支片的時間軸現場合成一首原創 drift phonk（808 牛鈴、破音 808、半拍 trap 鼓）：開場悶住的前奏加上升音效，打開選單的那一拍 drop，logo 出現的那一拍最後一擊；第一拍在 0 秒，所以畫面和音樂在同一個拍點上。產生器是 repo 根目錄的 `scripts/phonk.mjs`，沒有取樣、不用授權 |
| `voice`、`sfx`、`colors` | 同其他模板 |

模型名稱念法：`GPT-6.2` 會念成「GPT 6.2」、`V4.1` 念成「V 4.1」，避免把連字號念成減號；要改念法用 `answerSpeak`。

## 旁白、音效與字型

旁白格式、TTS 與快取規則和 Swap List 相同（`voice.engine: "tts"` 加 `voice.refAudio` 會複製同一個聲音；角色在 repo 根目錄的 `roles/`）。點選模型時是合成的清脆點擊聲（`click`），所有模板共用。字型用 HyperFrames 內建的 Inter、JetBrains Mono、Playfair Display、EB Garamond、Archivo Black；簡體中文用 macOS 內建的蘋方（`local()`，雲端渲染沒有這個字型）。

範例（`template.json`）用 macOS 的 Samantha 念 4 拍，選單資料是 YouMind 產品畫面上的真實內容（2026-12-02）；側欄的 Board 與最近項目是示意名稱。
