此套件屬於 `viral-video-creator` monorepo。

# Switch Ad · HyperFrames

「我唔再用 X 喇」對比口播廣告：自拍人物開場講痛點，接著上下分割，一半是人、一半是 YouMind 螢幕錄影，最後回到人物一句收尾，接 YouMind 結尾卡。1080×1920，風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

**人物是留空的插槽。** 每個鏡頭先顯示佔位畫面（鏡頭編號、秒數、可見範圍、表演提示），等人物片段生成後放進對應檔名，重新建置就會填上。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 腳本（必備） | `template.json` 的 `shots`：每個鏡頭的台詞、秒數、版面。 |
| 人物片段（可後補） | 每個鏡頭一支直式 1080×1920 影片，含對嘴的人聲，放在 `assets/inputs/person/<鏡頭 id>.mp4`。 |
| 螢幕錄影（可後補） | 分割鏡頭用，放在 `assets/inputs/screen/<鏡頭 id>.mp4`（或圖片）。 |
| 旁白（可後補） | 每個鏡頭一句，放在 `assets/inputs/voice/<鏡頭 id>.wav`。有旁白時用它當這個鏡頭的聲音，人物片段靜音。 |
| 背景音樂（可選） | `music`。 |

`assets/inputs/` 不納入 Git。也可以在鏡頭上直接寫 `person`、`media` 或 `voice` 路徑，優先於檔名慣例。設定 `inputs`（例如 `ja-insurance-adviser`）後，三個資料夾改到 `assets/inputs/<inputs>/` 底下，讓不同語言的版本各用各的素材。

人物規格、角色圖與聲音在 repo 根目錄的 [characters](../../characters/README.md)；`examples/ja-insurance-adviser.json` 是日文版，用 `node scripts/build.mjs --config examples/ja-insurance-adviser.json` 建置。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:switch-ad      # 依 template.json 產生 index.html，並列出還空著的插槽
pnpm slots:switch-ad      # 以 JSON 列出每個人物鏡頭要交付的內容，給生成流程使用
pnpm preview:switch-ad    # 建置並開啟 http://localhost:3029
pnpm render:switch-ad     # 輸出 templates/switch-ad/renders/switch-ad.mp4
pnpm check:switch-ad      # lint + 瀏覽器版面檢查
```

## 鏡頭欄位

鏡頭依序首尾相接，總長是所有 `seconds` 加上結尾卡。

| 欄位 | 說明 |
| --- | --- |
| `id` | 鏡頭編號，也是插槽檔名；小寫英數與連字號。 |
| `seconds` | 鏡頭長度，0.5–15 秒。人物片段不能比它短。 |
| `layout` | `full`（全螢幕人物）或 `split`（人物與螢幕各一半）。 |
| `line` | 台詞兼字幕。`\|` 換下一句字幕，`*字*` 標成綠色。 |
| `direction` | 給人物生成的表演提示，顯示在佔位畫面上。 |
| `screen` | 這個鏡頭的螢幕錄影要拍什麼，顯示在螢幕佔位畫面上。 |
| `person`、`personStart` | 人物片段路徑與起點（秒）。 |
| `media`、`mediaStart` | 螢幕素材路徑與起點（秒）。 |
| `voice` | 這個鏡頭的旁白音檔；不能比 `seconds` 長。 |
| `captionY` | 字幕垂直位置（px）。預設全螢幕 1150，分割時壓在接縫上。 |
| `title` | `true`／`false` 強制顯示或隱藏標題框。預設只在第一個分割鏡頭之前的全螢幕鏡頭顯示。 |

## 其他欄位

| 欄位 | 說明 |
| --- | --- |
| `language` | 頁面語言，例如 `zh-HK`、`en`。 |
| `character` | 人物規格的名稱（`characters/<名稱>`），顯示在佔位畫面並寫進 `slots` 輸出。 |
| `inputs` | 這個版本的素材子資料夾；留空用 `assets/inputs/` 本身。 |
| `split`、`splitAt` | `person-top` 或 `person-bottom`；接縫位置（px，預設 960）。 |
| `faceFocus` | 人物片段裁切時臉部的垂直位置（%）。 |
| `title` | 頂部標題框，一或兩行；第二行綠色。`null` 不顯示。 |
| `endCard` | `seconds`、`name`、`url`、`button`；`null` 不要結尾卡。 |
| `colors` | `accent`、`stroke`、`pill`、`card`、`ink`。 |
| `music`、`musicVolume` | 背景音樂與音量。 |

字幕時間目前依字數平均分配在鏡頭內，沒有逐字對齊。

中文字型使用系統的 PingFang（只在 macOS 上有）；英數為 Poppins（SIL Open Font License，見 `assets/fonts/Poppins-OFL.txt`）。
