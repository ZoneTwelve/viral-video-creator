此套件屬於 `viral-video-creator` monorepo。

# Selling Film · HyperFrames

橫式（1920×1080）的產品賣點片，沒有旁白也沒有人物：
- 黑底，銀色超粗大字一個節拍落一句；
- 每講一個賣點，下一個畫面就是產品在做這件事（白色視窗浮在紫色光暈上）；
- 三個漸層字當章節轉場；
- 最後用成品的縮圖嵌進標語收尾，接 Logo。

範例照參考片逐場重建，共 31 場、53 秒。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

**只需要文字。** 產品畫面、成果牆、平台與格式圖示、投影片都由 HTML 繪製；有截圖、螢幕錄影或自己的圖片時可以換上。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 文案 | 每個賣點一句話，拆成「幾個短詞＋一個重點詞」。 |
| 產品畫面的文字 | 檔案名稱、文件段落、問題與回答、選單項目等。也可以直接給截圖或螢幕錄影。 |
| 音樂（建議） | 放進 `assets/inputs/`，在 `music.file` 填路徑。沒有音樂時成片無聲。 |
| 圖片（可省略） | 成果牆的卡片、投影片。放進 `assets/inputs/`。 |

## 使用方式

修改 [template.json](template.json)，再從 repo 根目錄執行：

```sh
pnpm build:selling-film
pnpm check:selling-film
pnpm preview:selling-film   # http://localhost:3036
pnpm render:selling-film    # renders/selling-film.mp4
```

另一份設定檔：`node templates/selling-film/scripts/build.mjs --config <檔案>`。

## 欄位

| 欄位 | 說明 |
| --- | --- |
| `language` | 頁面語言。`ja…` 時，假名與漢字改用日文字體（系統的 Hiragino Sans，或已安裝的 Noto Sans JP），排在 Noto Sans SC 前面；機器上沒有這些字體時仍會落回 Noto Sans SC。 |
| `cjkFont` | 可省略。排在 Noto Sans SC 前面的中日文字體名稱，例如繁體中文片填 `Noto Sans TC`（HyperFrames 輸出時從 Google Fonts 取得），漢字就用繁體字形；不填時和以前完全一樣。 |
| `theme` | `flat`（預設）：深、淺兩種純色底，純色字，只有一個強調色，句尾有強調色的句點或小方塊。`chrome`：參考片原本的樣子，黑底、銀色漸層字、紫色光暈。 |
| `colors` | `flat` 用的三個顏色：`dark`、`light`（兩種底，字用另一個）、`accent`。 |
| `accent`、`glow` | 只有 `chrome` 用：漸層字的三個顏色（左到右）、產品畫面背後的光暈。 |
| `brand.url` | 結尾 Logo 下方的網址；留空不顯示。 |
| `music` | `file`、`volume`（0–2）。 |
| `slides` | 最多 8 張投影片，`slides` 場景和 `inline` 的 `{n}` 共用。每張是 `kicker`、`title`、`stat`、`rows`，或 `image`。 |
| `scenes` | 依序播放的場景，每個都有 `kind` 和 `seconds`（0.4–20）。 |

## 場景（`scenes[].kind`）

`flat` 主題下，每個場景可以加 `"ground": "light"` 改用淺色底（預設 `dark`）。範例的前六場是淺色底，產品畫面出現後轉成深色底。成果牆的 `tone` 在 `flat` 主題下會收斂成黑、白、灰、強調色。

場景內的動畫時間按 `seconds` 等比例伸縮。大字的字級依字數自動計算，不會超出畫面。

| 種類 | 畫面 | 欄位 |
| --- | --- | --- |
| `icon` | App 圖示立體方塊緩慢轉動 | 無 |
| `word` | 一個詞佔滿畫面；多個詞時一拍換一個 | `words`（1–6）、`size`（`medium`、`big`、`huge`）、`style`（`chrome`、`accent`） |
| `build` | 短詞逐段累加，最後縮成小字，重點詞在下方落下。只有一段時是「一行＋下方結論」 | `parts`（1–4）、`big`、`style` |
| `stack` | 幾行字依序落下並留在畫面上；`size: "small"` 是靠左的小字清單 | `lines`（1–5）、`size`、`align` |
| `screen` | 產品視窗，見下表 | `screen` |
| `wall` | 傾斜的成果牆斜向滑過 | `cards`（4–42）：`tag`、`title`、`tone`，或 `tag`、`image` |
| `orbit` | 中央方塊（Logo＋標籤），平台圖示環繞 | `label`（16 字以內，較長時自動縮小）、`platforms`（3–12） |
| `schedule` | 任務卡＋週次軸，每跳一週落下一筆執行紀錄 | `task`（`title`、`meta`、`source`）、`weeks`（4–12）、`runs` |
| `formats` | 大字＋格式圖示逐一彈出＋一行數量 | `word`、`formats`（2–6）、`count` |
| `slides` | 投影片排成一圈轉進來，停在第一張 | 使用頂層 `slides`（至少 3 張） |
| `stat` | 灰色小標＋大數字 | `label`、`value`、`style` |
| `inline` | 大字裡嵌投影片縮圖，`{2}` 代表第 2 張 | `lines`（1–3） |
| `end` | Logo＋網址 | 無 |

卡片色調（`tone`）：`night`、`cream`、`green`、`paper`、`yellow`、`violet`、`rose`、`ink`。

平台代號：`youtube`、`tiktok`、`douyin`、`instagram`、`x`、`reddit`、`bilibili`、`xiaohongshu`、`threads`、`linkedin`、`wechat`、`gmail`。`language` 不是中文（`zh…`）時，`xiaohongshu` 顯示 `RED`、`wechat` 顯示 `We`。

格式代號：`pdf`、`md`、`word`、`ppt`、`video`、`html`、`srt`、`image`、`sheet`。

全大寫的英文行（例如 `YOUTUBE · PDF`）會自動改用瘦高字體。

## 產品視窗（`screen.type`）

| 類型 | 畫面 | 欄位 |
| --- | --- | --- |
| `board` | 左側檔案列表，右側紫色底上的文件 | `board`、`tabs`、`label`、`files`（1–9）、`title`、`blocks` |
| `chat` | 帶來源標籤的問題、逐字出現的回答、引用卡 | `sources`（0–3）、`question`、`answer`、`cite`（`file`、`title`、`note`） |
| `doc` | `mode: "write"`：段落逐段寫出。`mode: "edit"`：帶 `to` 的段落被選取編號 → 批註列 → 換成新文字 → 全部接受 | `title`、`blocks`、`mode`、`note`、`accept` |
| `menu` | 游標點 ＋ → 最後一項展開連接器 → 打開第一個開關 | `items`（2–5）、`connectors`（1–6） |
| `prompt` | 輸入框逐字打出一句話 | `text`（34 字以內）、`mode` |
| `result` | 幾行說明、檔案卡片、建議的下一步 | `lines`（1–3）、`files`（`name`、`kind`）、`next`（0–2） |
| `media` | 截圖或螢幕錄影放進視窗（影片沒有傾斜進場）；`full: true` 時滿版鋪滿整個畫面，沒有視窗邊框 | `file`、`full` |

文件段落（`blocks`）每項可以是：
- 字串：一段文字，`**粗體**`；
- `{ "h": "小標" }`；
- `{ "li": "條列" }`；
- `{ "text": "原文", "to": "改後" }` 或 `{ "li": "原文", "to": "改後" }`：只在 `edit` 模式有作用。改後的文字長度請和原文接近。

## 注意

- 平台和格式圖示是色塊加符號，不是官方 Logo。
- 範例的數字（49%、20%、11 種格式、3分52秒）來自參考片。換成自己的產品時請用自己的數字，沒有就拿掉該場景。
- 參考片的音樂沒有附在模板裡。
- 中文字體 Noto Sans SC 和 GSAP 在建置時從 `node_modules` 複製到 `assets/vendor/`，不進版控。
