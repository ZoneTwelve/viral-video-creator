此套件屬於 `viral-video-creator` monorepo。

# Pulse Reel · HyperFrames

直式（1080×1920）的品牌節奏短片，沒有旁白也沒有人物：
- 深、淺兩種純色底，純色字，只有一個強調色；
- 開頭一個大數字，接問候和兩段逐字打出的自我介紹；
- 三段「一拍一張」的快閃：名稱輪播、卡片輪播、方格倍增；
- 逐項累加的清單、成果牆加兩行結語，最後 Logo 收尾並用強調色轉場接回開頭。

範例共 11 段、31.2 秒，節奏照參考片。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

**範例是完整的模擬成片。** `assets/sample/` 附了音樂、10 張產品畫面和一段成果牆影片，所以 `pnpm preview:pulse-reel` 直接看到的就是有聲音、有素材的版本。

**自己的片只需要文字。** 卡片和成果牆沒有圖時會畫佔位卡；有截圖或影片時換上。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 文案 | 一個數字、一句問候、兩段各 2–4 行的介紹、一串名稱、一份 2–6 項的清單、兩行結語。 |
| 音樂（建議） | 放進 `assets/inputs/`，在 `music.file` 填路徑。沒有音樂時成片無聲。 |
| 卡片圖（可省略） | 3–16 張，約 3:2。 |
| 成果牆（可省略） | 一張圖或一段影片，顯示在上方 1080×1150。 |

## 使用方式

修改 [template.json](template.json)，再從 repo 根目錄執行：

```sh
pnpm build:pulse-reel
pnpm check:pulse-reel
pnpm preview:pulse-reel   # http://localhost:3037
pnpm render:pulse-reel    # renders/pulse-reel.mp4
```

另一份設定檔：`node templates/pulse-reel/scripts/build.mjs --config <檔案>`。加 `--format landscape` 把同一份設定檔做成橫式（見下方「橫式」）。

## 欄位

| 欄位 | 說明 |
| --- | --- |
| `language` | 頁面語言。`zh-TW`、`zh-HK`、`zh-Hant` 的中文用繁體字形（Noto Sans TC，HyperFrames 輸出時從 Google Fonts 取得），`ja` 用日文字形（Noto Sans JP，同樣從 Google Fonts 取得），其他語言照舊用 Noto Sans SC。 |
| `format` | `portrait`（預設，1080×1920）或 `landscape`（1920×1080）。 |
| `colors` | `dark`、`light`（兩種底，字用另一個）、`accent`。預設是 YouMind 介面的深底、淺底，加上參考片的藍色。 |
| `brand` | 品牌名稱（沒有 Logo 檔時顯示）。 |
| `logo` | `wordmark`、`mark`：SVG 檔，分別用在開頭與片尾、名稱輪播結尾的方塊。片尾的字標會一個字母一個字母完整出現，不會切到字（SVG 路徑必須用絕對座標，每個字母一條路徑）。預設是 `assets/brand/` 的 YouMind 官方檔；設成 `null` 改用文字。 |
| `music` | `file`、`volume`（0–2）、`beats`：音樂每個起音點的秒數（由小到大）。有填的話，場景切點會移到 0.15 秒內最近的起音點，場景內連續的切換（`roll`、`cards`、`list`、`count`、片尾字標）也會一個一個落在起音點上；起音點不夠時平均分配。 |
| `scenes` | 依序播放，每個都有 `kind`、`seconds`（0.25–20）和 `ground`（`dark` 預設、`light`）。 |

## 場景（`scenes[].kind`）

場景內的節拍按 `seconds` 平均分配。句尾的「。」或「.」會換成強調色小方塊。

| 種類 | 畫面 | 欄位 |
| --- | --- | --- |
| `stat` | 頂端品牌、超大數字、一行說明；結尾數字放大失焦，變成強調色方塊 | `value`、`label` |
| `hello` | 一個詞佔滿寬度，右上角強調色方塊 | `word` |
| `lines` | 2–4 行逐字打出 | `lines`、`at`（每行出現的秒數：有 `at` 就不逐字打，整行在那一刻彈出，三格畫面內停穩；等於場景開頭的一行直接出現） |
| `roll` | 左上角標題不動，中間的名稱一拍換一個，下方顯示編號；最後落下品牌方塊並縮成一點 | `header`（`label`、`title`）、`items`（字串，或 `name` 加 `icon`、`image` 或 `photo`）、`tile`、`at`、`slam`（`true` 時每個名稱在它那一拍放大砸進來，五格畫面內落定；寫數字（或每個名稱一個數字，1–4）是硬砸：從那個倍數帶動態模糊直線縮回，兩格畫面內落定）。`image` 是代替名稱的 Logo；`photo` 是放在名稱上方的圓角方圖（520×520，裁成正方形） |
| `cards` | 一排卡片滑過，接著單張卡片一拍換一張、逐張放大 | `header`、`cards`（標題字串，或 `image`）、`at`、`pop`（`true` 時不滑，每張卡片在自己那一拍原地彈出，三格畫面內停穩；`at` 每張一個） |
| `pair` | 小字加一個大詞 | `label`、`word` |
| `list` | 新的一項大字落下，前面幾項縮成上方的小清單 | `header`、`items`（2–6；字串，或 `name` 加 `icon`）、`at`。加 `"pairs": true` 改成每拍左右並排兩項（最多 12 項），上方一排小圖示累計到全部出現，下方顯示「04 / 11」 |
| `count` | 方格每拍加倍（先加列、再加欄），中間數字跟著跳；最後鋪滿並出現結果徽章 | `values`（3–9）、`unit`、`final`（`value`、`label`）、`at` |
| `wall` | 上方成果牆（圖、影片或文字卡），下方兩行逐字打出 | `media`、`mediaStart`、`cards`、`lines`、`at`（同 `lines`：整行彈出） |
| `sign` | Logo（或名稱）分段出現，接標語和網址；`wipe` 是結尾的強調色轉場 | `name`、`tagline`、`url`、`wipe`、`at`（字標每個字形出現的秒數，可兩個同時，最後再加標語彈出的秒數） |
| `clip` | 一段影片或一張圖填滿整個畫面，跟著場景硬切進出（例如開頭先放幾個實際畫面）。直式畫面要先裁成 9:16 | `media`、`mediaStart` |

圖示代號（`icon`，色塊加符號，不是官方 Logo）：`web`、`podcast`、`note`、`pdf`、`word`、`md`、`ppt`、`video`、`html`、`image`、`srt`、`card`、`wechat`、`youtube`、`tiktok`、`douyin`、`instagram`、`x`、`reddit`、`bilibili`、`xiaohongshu`、`threads`、`linkedin`。`language` 不是中文（`zh…`）時，`xiaohongshu` 顯示 `RED`、`wechat` 顯示 `We`，清單的句號也改用「.」（日文 `ja` 仍用「。」）。

## 橫式（`format: "landscape"`）

同一份設定檔做成 1920×1080：場景、秒數、每一次切換的時間都不變，只換版面（規則在 `scripts/landscape.css` 和 `build.mjs` 裡的 `wide`）。預設的直式輸出不受影響。

- 大字（`hello`、`lines`、`pair`）靠左、上下置中，字放大到橫幅的寬度；`stat` 置中。
- `roll`：圖示或方圖在左、名稱在右，並排置中；標題留在左上角，編號在左下角。
- `cards`：有 `header` 時標題在左、卡片在右（1120×729），開頭那排卡片只在右邊的視窗裡滑過；沒有 `header` 時卡片置中放大（1380×898，圖要夠大）。
- `list`：新的一項在左邊，前面幾項排在右邊一欄；`pairs` 的兩項各自是圖示在左、名稱在右。
- `count`：方格先加欄、再加列。
- `wall`：成果牆在右邊、整個畫面高（1014×1080，1080×1150 的素材整張看得到），兩行字在左邊。
- `clip`：填滿 1920×1080，素材要先做成 16:9。正方形或直式的畫面，先做成「整張置中、背景是同一張畫面放大模糊壓暗」的 16:9 檔（例子：`idea/24-slop-miami-pulse/prep-16x9.sh`）。
- `sign`：Logo 和標語置中；`"align": "left"` 改成靠左，右半邊空出來（例如事後疊 QR code）。

## 對拍

畫面要貼著音樂，有兩種做法：

- **`at`（最準）**：在 `roll`、`cards`、`list`、`count` 直接寫每一次切換的秒數（從片頭算起）。連續幾個 `clip` 就是一拍一個鏡頭，切點由各自的 `seconds` 決定。數量分別是：`roll` 每個名稱一個，有 `tile` 再加一個；`cards` 是單張輪播的張數（總數減去開頭滑過的 3 張；`pop` 時是全部張數）；`list` 每項一個（`pairs` 時每兩項一個）；`count` 每個數字一個，再加結果徽章一個。場景的切點用各場景的 `seconds` 決定。範例就是這樣做的：音樂的拍點格線是每 0.25085 秒一格、第一格在 0.155 秒，每次切換都放在格線後一格畫面（+0.03 秒）。注意這條格線是八分音符：奇數格才是拍子（四分音符），偶數格落在反拍上，而且整首曲子與實際起音點有 ±35 毫秒的漂移。範例每 0.25 秒換一次，所以看不出來；換得比較慢的片子要用量到的起音點（例如 `idea/24-slop-miami-pulse/beats.json`），不要用這條格線推算。
- **`music.beats`**：填音樂起音點的秒數，建置時自動把切點和切換移過去。比較省事，但起音點是聲音剛開始的瞬間，畫面會比聽到的拍點早兩三格；需要的話把每個數字加 0.07。

## 注意

- 範例的數字（3分52秒、11 种格式）來自 YouMind 賣點片。換成別的產品時請用自己的數字。
- `count` 的中間數字要自己給。範例是把 3:52 逐次折半，只是計時動畫。
- `assets/sample/music.m4a` 是參考片（Precept agency 的 Reel）的原曲，只供內部預覽對拍。對外發佈前要換成有授權的音樂。
- `assets/sample/` 的產品畫面和成果牆片段取自 YouMind 賣點片。
- 中文字體 Noto Sans SC 和 GSAP 在建置時從 `node_modules` 複製到 `assets/vendor/`，不進版控。
