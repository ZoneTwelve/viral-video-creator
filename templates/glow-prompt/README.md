此套件屬於 `viral-video-creator` monorepo。

# Glow Prompt · HyperFrames

橫式（1920×1080、30 fps、14.9 秒）的 AI 助理產品片，沒有旁白也沒有人物。整支是畫出來的，只需要文字：
- 開場：淺色點陣底，一道光條收成品牌標誌、一圈光環擴散，字標一個字母一下打出；
- 2.1 s 切到暗場，換成粒子大字（字標的第一個字母），之後散開；
- 4.0 s 切進介面：打招呼、提問、工具膠囊，逐字打出需求，鏡頭一路拉遠轉正；
- 輸入框變成上傳按鈕，拖一個檔案進去，收成一團光，接「Analyzing...」；
- 結果卡（文件或影片）淡入、傾斜、翻面；
- 光環和標誌回來，字標置中再打一次，疊化成片尾簽名，淡出到黑。

照 megi_reyfha326 的一支 AI 助理動態片復刻。逐幕拆解和截圖在 `idea/45-glow-prompt-models/BREAKDOWN.md`。

**範例就是 Neon 版。** `pnpm preview:glow-prompt`（port 3048）看到的是有聲音的完整成片。

**配樂暫用參考片的原音**（`assets/sample/music.m4a`），每個切點都對準它量出來的時間點。正式發佈前要換成有授權、結構相同的音樂。

## 品牌預設（`preset`）

| 預設 | 品牌 | 樣子 |
| --- | --- | --- |
| `neon` | Gemini Neon | 照參考片：藍色四角星、淺色點陣開場、深藍暗場、Inter |
| `opus` | Claude Opus | 米白開場、暖炭灰暗場、陶土橘光暈、橘色 ✻、Instrument Serif |
| `astra` | ChatGPT Astra | 黑白灰、銀白光暈、三圈結標誌、白底黑字按鈕 |
| `grok` | xAI Grok | 純黑白、圓圈加斜線標誌、JetBrains Mono、偏方的圓角 |
| `seedance` | ByteDance Seedance | 綠松石配深綠黑、種子加播放鍵標誌、Poppins；結果播影片 |
| `happywan` | Alibaba HappyWan | 紫到粉配梅子黑、圓角 W 標誌、Nunito；結果播影片 |

標誌都是手畫的 SVG，不是官方 Logo 檔。

## 欄位

寬度單位：一個中日文字算 1，一個拉丁字母算 0.5。

| 欄位 | 預設 | 說明 |
| --- | --- | --- |
| `preset` | `"neon"` | 上面六個之一，決定樣子和品牌用字。 |
| `language` | `"en"` | |
| `music` | `{file: "assets/sample/music.m4a", volume: 1}` | 配樂。 |
| `brand.name` | 依預設 | 字標，≤ 8 單位。打在 4 個節拍上，超過 4 個字母就兩兩成對。第一個字母是粒子大字；文案裡的 `{name}` 會換成它。 |
| `brand.signoff` | 依預設 | 片尾簽名，≤ 12 單位。 |
| `brand.model` | `"Fast"` | 輸入框裡的模型標籤，≤ 6 單位。 |
| `brand.mark` | 依預設 | `sparkle`／`burst`／`knot`／`slash`／`seed`／`wave`，或 `{box, paths}` 自訂 SVG。 |
| `brand.fonts`、`brand.weights`、`brand.particle` | 依預設 | 字體（`display`、`ui`）、字重（字標、打招呼、問句、簽名）、粒子字的字體和字重。 |
| `brand.look` | 依預設 | 覆蓋顏色：兩種底、光暈、強調色、介面表面、卡背、核心光、圓角。 |
| `greeting` | `"Hi Alex"` | 打招呼。 |
| `question` | `"Where should we start?"` | 問句。 |
| `placeholder` | `"Ask {name}"` | 輸入框提示字。 |
| `tools` | `"Tools"` | 輸入框下方的工具鈕。 |
| `chips` | 依預設 | 5 個工具膠囊，每個是文字或 `{label, icon}`。 |
| `prompt` | `"Help me organize this Document"` | 逐字打出的需求，≤ 30 單位，一個打字聲一個單位。 |
| `upload.label` | `"Upload Document"` | 按鈕文字。 |
| `upload.image` | 無 | 拖進按鈕的圖；沒有就畫文件圖示。 |
| `analyzing` | `"Analyzing"` | 等待膠囊文字（影片預設是「Generating」）。 |
| `result` | 參考片的 Q2 Marketing Campaign 文件 | `{kind: "doc", title, sections: [{heading, lines, bullets}]}`，或 `{kind: "video", video, start, rate}`。 |

## 時間點

切點都鎖在參考片量出來的聲音事件上，畫面在事件後第一個 ≥ 10 ms 的影格才變。主要的：0.10 光條、2.10 白轉暗、4.00 切進介面、5.54–6.95 打字、7.03 變按鈕、8.54 Analyzing、10.57 結果卡、11.59 翻面、12.03 光環、13.70–13.77 簽名疊化、14.5–14.8 淡出。完整的表在 `scripts/build.mjs`。

## 指令

```sh
pnpm build:glow-prompt      # 依 template.json 建置
pnpm preview:glow-prompt    # 預覽，port 3048
pnpm render:glow-prompt     # 算圖
pnpm check:glow-prompt      # 檢查
```
