此套件屬於 `viral-video-creator` monorepo。

# Stream Clip · HyperFrames

直播切抜風格的直式短片：上方是「每句話一張圖」的說明面板，中間是深藍字幕帶，下方是對著 webcam 連續吐槽的直播主，右上角紅色日期標。面板可以是引言卡、插畫、大字、Q 版分身、名牌、模型選單；另有兩種版面：播放「證據」的 `clip` 與唸文件的 `page`。結尾是霓虹 FOLLOW ME。1080×1920，風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

**直播主是留空的插槽。** 人物是 [characters](../../characters/README.md) 裡的虛構角色，每個 take 是一支 Seedance 生成的片段。還沒生成時顯示佔位畫面，可以先看版面與節奏。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 腳本（必備） | `template.json` 的 `takes`（每支人物片段說的話）與 `scenes`（每一幕的面板與字幕）。 |
| 人物片段（可後補） | 每個 take 一支 4:3 橫式影片，含對嘴人聲，放在 `assets/inputs/person/<take id>.mp4`。 |
| Q 版分身（可後補） | `mascot` 面板用，放在 `assets/inputs/mascot/<pose>.png`（去背透明，例如 `shrug`、`angry`、`hips`）。 |
| 面板圖片或影片（可選） | `quote`、`art`、`plate` 的 `media`。 |

`assets/inputs/` 不納入 Git。設定 `inputs` 後，資料夾改到 `assets/inputs/<inputs>/` 底下，讓不同版本各用各的素材。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:stream-clip      # 依 template.json 產生 index.html，並列出還空著的插槽
pnpm slots:stream-clip      # 以 JSON 列出每個 take 要交付的內容
pnpm preview:stream-clip    # 建置並開啟 http://localhost:3031
pnpm render:stream-clip     # 輸出 templates/stream-clip/renders/stream-clip.mp4
pnpm check:stream-clip      # lint + 瀏覽器版面檢查

N=ja-tech-streamer-luka
pnpm character sheet $N --call                                  # 角色圖：turnaround → expressions → portrait → mascot
pnpm character shots $N --template stream-clip                  # 印出每個 take 的 Seedance prompt
pnpm character shots $N --template stream-clip --only a-tabs --call   # 透過 YouMind CLI 生成並存進插槽
```

`--call` 需要有效的 `YOUMIND_API_KEY`。

## 欄位

| 欄位 | 說明 |
| --- | --- |
| `language`、`character`、`inputs` | 頁面語言、角色名稱（`characters/<名稱>`）、素材子資料夾。 |
| `style` | `clip`（預設，日本切抜風：深藍字幕帶、描邊字幕）或 `clean`（美國手機口播風：淺色字幕帶、深色 Inter 字幕、重點用螢光筆底線）。 |
| `punch` | 同一個 take 的 `split` 場景隔一個放大一次，讓跳剪看起來像換鏡位。`clean` 預設開，`clip` 預設關。 |
| `badge` | 右上角紅色標，16 字以內；留空不顯示。 |
| `faceFocus` | 人物片段裁切時臉部的垂直位置（%）。 |
| `menu` | `menu` 面板的資料：`title`、`auto`、`autoNote`、`section`、`more`、`models`（`name`、`by`、`tag`、`credits`）、`moreModels`。 |
| `colors` | `yellow`、`red`、`band`、`cream`。 |
| `end` | `seconds`、`title`、`name`（留空顯示 YouMind 標誌）；`null` 不要結尾。 |

### `takes`

| 欄位 | 說明 |
| --- | --- |
| `id` | take 編號，也是插槽檔名。 |
| `say` | 這支片段說的整段話（口語寫法，數字寫成讀音）。 |
| `direction` | 表演提示，寫進 Seedance prompt，也顯示在佔位畫面。 |
| `file`、`start` | 片段路徑（優先於插槽）與起點秒數。 |

take 的長度是它所有 scene 的 `seconds` 總和；同一個 take 的 scene 必須相鄰。結尾若是 `clip` 版面或 `silent: true` 的 scene，prompt 會要求她說完後安靜看螢幕。

### `scenes`

| 欄位 | 說明 |
| --- | --- |
| `id`、`take`、`seconds` | 編號、所屬 take、長度（0.5–15 秒）。 |
| `cut` | 這一幕開始前，從 take 裡跳過幾秒（跳剪，用來剪掉句子之間的停頓）。 |
| `layout` | `split`（預設）、`clip`（面板放大、人物裁成窄條、沒有字幕帶）、`page`（文件佔滿、人物縮到右下角）。 |
| `captions` | 字幕，一句一項。`{字}` 黃色、`[字]` 紅色、換行變兩行。可寫成 `{ "text", "at" }` 指定出現時間（從 scene 開頭算的秒數）；不寫就依字數平均分配。 |
| `panel.kind` | 見下表；`panel.chip` 是左上角小標。 |

| `kind` | 欄位 |
| --- | --- |
| `quote` | `lines`（兩行，第二行奶油色）、`media`（頭像，不給就畫剪影）、`credit` |
| `art` | `tabs`（分頁名稱；`pop: true` 逐一彈出）或 `media`；可加 `small`、`big`、`bigAt`、`dark` 疊大字 |
| `mascot` | `pose`、`bg`（`cream`）、`quote`，也可加 `small`、`big`、`bigAt` |
| `plate` | `role`、`name`、`media`（不給就顯示 YouMind 標誌） |
| `menu` | `scroll: true` 捲過整份選單；`steps: [列號…]` 游標逐列點亮並在畫面上打出紅字（`clip` 版面用）；`auto: true` 打開 Auto mode |
| `page` | `source`、`heading`、`text`（`==字==` 會被螢光筆劃過）、`markAt`、`markEnd` |

## 生成後對時

字幕時間先依字數估算。人物片段生成後，用 `whisper-cli` 和 ffmpeg `silencedetect` 取得每句的時間，把各 scene 的 `seconds`、`cut` 與字幕的 `at` 改成實際值再重新建置。take 沒有另外的旁白檔時，聲音直接取自人物片段。

日文字型為 HyperFrames 內建的 Noto Sans JP。
