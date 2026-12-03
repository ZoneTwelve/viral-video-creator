此套件屬於 `viral-video-creator` monorepo。

# Structure Behind · HyperFrames

「XX 背後的結構」：直式知識圖解短片，全片只有圖形與文字，沒有人物、沒有影片素材。結構如下：
- 開場標題：「The structure behind every great {subject}」，主題字壓在色塊上；
- 每個階段一張卡片：編號、時間點標籤、圖示、階段名稱、一句說明、可選的例子；
- 結尾卡：品牌名稱（可加 Logo）、一句話、聯絡方式。

畫面下方是一條剪輯軟體風格的時間軸：每個階段一個方塊，寬度依該階段的秒數比例；播放頭走到哪個方塊，哪個方塊就亮起，結尾時整條亮起。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

主題可以換成產品、開源專案、新創、公司等任何「有階段」的東西，只要改 `subject` 與 `stages`。範例是為 Gingiris 寫的「開源專案」版本，階段內容取自客戶自己的方法論，不含任何統計數字。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 主題（必備） | `subject`，例如 `open-source repo`、`start-up`、`company`。 |
| 階段（必備） | 3–8 個，每個有名稱與一句說明；可加時間點、例子、圖示。 |
| 結尾（必備） | `end.brand` 與 1–3 行聯絡方式；`end.logo`、`end.line` 可選。 |
| 配樂（可選） | `music.file`；留空就沒有配樂，只有階段切換的提示音。`sfx: false` 連提示音也關掉。 |
| 主色（可選） | `colors.accent`：亮起的方塊、圖示底色、標題色塊。 |

把自己的檔案（Logo、配樂）放進 `assets/inputs/`（不納入 Git），再修改 `template.json`。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:structure-behind      # 合成音軌並輸出 index.html
pnpm preview:structure-behind    # 建置並開啟 http://localhost:3034
pnpm render:structure-behind     # 輸出 templates/structure-behind/renders/structure-behind.mp4
pnpm check:structure-behind      # lint + 瀏覽器版面檢查
```

## 設定（`template.json`）

| 欄位 | 說明 |
| --- | --- |
| `subject` | 主題，最多 28 字元。 |
| `hook.title` | 開場標題，必須包含一次 `{subject}`。 |
| `hook.note` | 標題下方的小標籤（可選）；`%n` 會換成階段數。 |
| `hook.seconds` | 開場秒數，預設 3。 |
| `stages[]` | 階段清單，依序播放，見下表。 |
| `end.brand` | 品牌名稱，最多 20 字元，單行顯示。 |
| `end.logo` | Logo 圖片路徑（可選）。 |
| `end.line` | 品牌名稱下方的一句話（可選）。 |
| `end.contact` | 1–3 行聯絡方式（連結、帳號、信箱），各最多 48 字元。 |
| `end.seconds` | 結尾秒數，預設 4。 |

| `stages[]` 欄位 | 說明 |
| --- | --- |
| `name`（必備） | 卡片上的階段名稱，最多 20 字元，建議一到兩個字。 |
| `line`（必備） | 一句說明，最多 90 字元。 |
| `label` | 時間軸方塊上的字，預設同 `name`。名稱較長時給一個短的。 |
| `when` | 右上角的時間點標籤，例如 `Before launch`。 |
| `example` | 卡片底部的例子，最多 44 字元，單行。沒有例子時，卡片下半部會放大顯示階段編號。 |
| `icon` | 內建圖示；不填就顯示階段數字。 |
| `tone` | `light`（預設）或 `dark`（黑底卡片，用來強調某一個階段）。 |
| `seconds` | 該階段秒數（2–10）。不填就依文字長度估算（3–6 秒）。 |

內建圖示：`target`、`coin`、`doc`、`rocket`、`chart`、`people`、`star`、`megaphone`、`code`、`globe`、`layers`、`flag`、`spark`、`heart`、`clock`、`check`。

## 時間軸

- 方塊寬度 = 該階段秒數佔全部階段的比例，所以調整 `seconds` 也會改變方塊寬度。
- 方塊夠寬時標籤橫排；只要有一個標籤在 26 px 以上放不下，整條改成直排（建置訊息會寫出是哪一種與字級）。階段多的時候請用短的 `label`。
- 某個階段的方塊窄於 56 px 時建置會報錯，請加長它的秒數或縮短最長的階段。
- 播放頭旁的黑色標籤顯示「第幾個 / 共幾個」。

## 音訊

`music.file` 留空時沒有配樂。提示音由程式合成，不需授權：
- `tick`：每個階段開始時的短音；
- `hit`：結尾卡的低頻撞擊。

音軌快取在 `assets/audio/`（不納入 Git），內容改變才會重新產生。自己的配樂會循環到片長，並在結尾淡出。

## 內容守則

階段內容要能被來源支持：寫方法（「上線前先把 README 寫完」），不要寫沒有根據的數字或客戶名稱。聯絡方式只放對方實際提供的連結。
