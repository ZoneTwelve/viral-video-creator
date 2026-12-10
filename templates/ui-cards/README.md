此套件屬於 `viral-video-creator` monorepo。

# UI Cards

直式 9:16 的口播解說短片：奶油色黏土玩具風格（v3，見 [DESIGN.md](DESIGN.md)），一張張厚實圓潤的黏土卡片（清單、選單、表單、勾選步驟、收件匣、核准卡、螢幕、時間軸……）跟著旁白一句句演出，開頭和結尾是打字中的終端機句子（關鍵字壓在珊瑚色色塊上），卡片下方是 1–3 個字一組的大寫等寬字幕。

參考片是一支真人講解 Reel（上半部卡片、下半部講者），逐場拆解在 [BREAKDOWN.md](BREAKDOWN.md)。這個模板把真人拿掉、**位置留著**：講者原本在的地方是一個人物插槽，先顯示佔位畫面（剪影、PERSON 標籤、可見範圍、表演提示），之後放進生成或自己拍的人物片段（`person.video`）就會填上。其餘全部保留，範例內容就是參考片的原文和卡片文字。

```bash
node templates/ui-cards/scripts/build.mjs                    # 用 template.json 產生 index.html（TTS 旁白 + 強制對齊字幕）
node templates/ui-cards/scripts/build.mjs --config <file>    # 用其他設定檔
node templates/ui-cards/scripts/build.mjs slots              # 以 JSON 列出人物插槽要交付的內容（給生成流程）
pnpm --filter @viral-video-creator/ui-cards preview          # 預覽，port 3047
pnpm --filter @viral-video-creator/ui-cards render           # 輸出 renders/ui-cards.mp4（1080×1920，30 fps）
node --test templates/ui-cards/scripts/build.test.mjs
```

## 場景（範例的順序，可增刪、重排、重複）

| # | `kind` | 畫面 | 旁白怎麼對到畫面（`cues`） |
| --- | --- | --- | --- |
| 1 | `clones` | 4 張 App 清單卡疊進來，右邊亮「● Always on」；卡片縮到左欄，箭頭拉出右欄的開源版卡片，副標翻成「N days later」，再冒出「Free」。下方是打字終端機 | `clones`（右欄出現）、`later`、`free`；終端機每一格 `at` |
| 2 | `connect` | 原版／開源版等寬字名牌兩欄 → 名牌變成「Connect your AI」大卡，供應商一列列疊入，游標框往下走，選中一列（綠框），其他模糊淡出，展開說明，表單欄位逐字打入 | `card`、`pick` |
| 3 | `phones` | 兩支手機畫面並排（左原版、右開源版滑入，然後脈衝一下＝原片講者指向那裡） | `second` |
| 4 | `steps` | 最多 5 步的勾選清單：未到的步驟是淡淡的編號，輪到的步驟珊瑚色框和圈，完成變綠勾。右側小元件：`repo`（GitHub 卡，游標點 Code → Copied）、`icon`（綠圈圖示）、`pill`（游標點 → 綠色 Signed in）、`icons`（一排模型圖示，選中一個）、`app`（App 畫面小卡） | 每步的 `at` |
| 5 | `inbox` | 吉祥物＋「Connect your apps」＋連接膠囊（游標點 + → ✓ Connected）→ 收件匣清單 → 全部模糊後分成「Needs you」和「Can wait」 | `list`、`sort` |
| 6 | `approve` | 「Send email」核准卡：收件人、主旨、內文逐行打出，Refuse / Allow once，游標按 Allow once → Sent | `click` |
| 7 | `twins` | 4 個大 App 圖示 → 4 格空位一格格填入開源版（脈衝一下）→ 縮成上方一排小圖示，跳出登入卡，游標停在第一個按鈕 | `clones`、`signin`、`click` |
| 8 | `monitor` | 原版標籤＋一台螢幕，所有角色擠在同一個螢幕裡 → 螢幕縮到上方，開源版標籤、「Isolated」勾選列（游標勾選）、一排小螢幕各放一顆光球 | `to`、`check`、`orbs`、`back` |
| 9 | `swap` | 原版大圖示飛走、換成開源版吉祥物 → 瀏覽器卡「Reading the page…」轉圈 → 打勾、出現網頁（橘色標題列）和「Take control」按鈕，游標按下 | `to`、`browser`、`page`、`click` |
| 10 | `team` | 彩色光暈字標升起 → 品牌名＋2×2 角色格，每格依序出現工作狀態（轉圈 → 勾） | `team`、`status` |
| 11 | `terminal` | 人物全螢幕（`full`），終端機三行字疊在左上；沒有人物（`none`）時改成置中、上方一團紅色光暈 | 終端機每一格 `at` |
| 12 | `timeline` | 左欄日期＋原版圖示一列列出現，橫條往右長到開源版吉祥物＋「N days」，上方「2 weeks」括號，最後只留重點那列 | `bars`、`focus` |
| 13 | `clock` | 官方貼文卡 → 珊瑚色直線往下拉、數字從 00 數到 34（數完套上珊瑚色色塊）→ GitHub 倉庫卡 | `count`、`repo` |
| 14 | `cta` | 大字終端機 `> comment "OPEN"`（白底黑字色塊）→ 2×2 連結卡 → 「Setup guide」按鈕 | `links` |

**參考片 51.99–54.09 秒講者全螢幕的那一段**是第 11 場 `terminal`，人物版面 `full`：三行打字（`> what's happening in` / `open source` / `right now█`）疊在人物上方左上角，後面墊一層淡淡的暗色漸層讓字看得清楚。這一場和第 1 場一樣不出字幕，終端機本身就是字幕。

原片講者用手指向卡片的地方（13.6、約 32、47、57、63.8–64.4 秒）：被指的元件「脈衝」一下（放大 1.05 再回來），插槽上同時顯示表演提示（`↑ Point up at …`），給拍攝或生成人物時照做。

## 人物插槽

講者的位置依參考片逐場還原，每場一個 `person` 欄位：

| 版面 | 人物在哪裡（1080×1920） | 字幕頂端 | 卡片範圍 |
| --- | --- | --- | --- |
| `wide` | 全寬下半部 y 1020–1920，上緣淡入底色 | 946 | y 150–910 |
| `zoom` | 同 `wide`，人物放大 ×1.32（參考片第 4 場的推近） | 946 | y 150–910 |
| `inset` | 圓角小窗 x 60–1020、y 1420 往下（超出畫面底） | 1252 | y 150–1216 |
| `full` | 整個畫面（終端機疊在上面） | — | — |
| `none` | 不出現（參考片第 5、8 場） | 1485 | 原尺寸 |

- 寫法：`"person": "wide"`，或 `{ "layout": "wide", "changes": [{ "at": "1", "layout": "inset" }], "hints": [{ "at": "0:open", "text": "Point up at the phones" }] }`。`layout` 是切進這場時的版面（硬切）；`changes` 在場內的 cue 上以 0.8 秒滑到新版面（人物框、字幕和卡片一起移動）；`hints` 是表演提示，在 cue 上出現在插槽裡約 2.4 秒。cue 寫法和其他欄位一樣，用強制對齊的字時間。沒寫 `person` 的場景是 `none`。
- 有人物的場景，卡片整組縮放進人物上方的空間（`stageFit`），沒有人物時維持原尺寸。
- 範例的版面順序照參考片：wide → inset → zoom → none → wide → inset → wide → none → wide → inset → full → wide → inset → wide。

**最上層 `person` 欄位**

| 欄位 | 說明 |
| --- | --- |
| `video` | 人物片段，放在 `assets/inputs/`（不進 git）。**整支片一鏡到底一段**，直式 1080×1920、30 fps 最好（其他比例會以 cover 裁切）。空白時顯示佔位插槽。 |
| `faceFocus` | 片段裡臉（眼睛那一條線）的高度，佔畫面高的比例，預設 0.42。各版面以這條線對齊裁切。 |
| `character` | 人物規格名稱（例如 `characters/<名稱>`），顯示在插槽上、寫進 `slots` 輸出。 |

**怎麼填人物**

1. `node scripts/build.mjs slots` 輸出要交付的內容：檔名、總長、尺寸、`faceFocus`、每段版面的起訖秒數和可見範圍（`layouts`）、表演提示（`hints`）、逐句台詞和時間（`script`）。
2. 照這份清單生成或拍一段人物片段（含對嘴的人聲），存成 `assets/inputs/person.mp4`。
3. `template.json` 設 `"person": { "video": "assets/inputs/person.mp4" }`，重新 build。
   - 片段一路播到底，版面切換時只換裁切，畫格時間不跳。
   - **片段的聲音就是旁白**：build 用強制對齊器找出每一句在片段裡的位置，場景、字幕、cue 都跟著片段走（和 `voice.file` 同一條路），TTS 不再使用。音效和配樂照樣混進去。
   - 片段比最後一句短會報錯；片子最長到片段結束為止。
4. 沒有片段時，旁白仍是 TTS，插槽顯示佔位畫面。

## 設定（`template.json`）

| 欄位 | 說明 |
| --- | --- |
| `person` | 人物插槽：`video`、`faceFocus`、`character`（見上方「人物插槽」） |
| `voice` | 預設 `engine: "tts"`、`language: "english"`，用 `roles/en-us-male-narrator` 的聲音（`refAudio` 要先複製進來，見下方）。也可以 `engine: "say"` 用 macOS 語音（`speaker`、`rate`），或 `file` 放自己錄的整段旁白（見下方） |
| `music` | `file` 空白時用內建合成的電鋼琴墊樂（`bed: true`），`volume` 0–1；給檔案就用自己的配樂 |
| `sfx` | 打字聲、游標點擊、卡片彈出、確認音，全部 ffmpeg 合成，沒有授權問題 |
| `colors` | `ground` 奶油底色、`accent` 珊瑚色（終端機色塊、進行中步驟、時間軸、34 色塊、PERSON 和提示標籤）、`ok` 粉綠（Connected、Signed in、Free、勾） |
| `scenes[]` | 每場的 `kind`、`say`（旁白句子，一句一行，`{}` 包住的字在字幕和終端機裡壓珊瑚色色塊）、`captions`（`false` 這場不出字幕）、`person`（人物版面）、`cues`，以及各 kind 的內容欄位（看範例） |

**cue 的寫法**：`"2"` = 第 2 句（從 0 算）開始時；`"2:model"` = 第 2 句講到 model 這個字時；`"2:end"` = 第 2 句快結束時；數字 = 這一場開始後幾秒。字要真的出現在那一句裡，否則 build 會報錯。

**終端機**（`clones`、`terminal`、`cta` 的 `terminal`）：一格一格的畫面，後一格出現時清掉前一格。每格 `at`（cue）和 1–3 行 `lines`；一行是字串（小字），或 `{ "text": "...", "big": true }`（大字）。`{}` 內的字打在色塊裡。

**換內容**：圖示和插圖放進 `assets/`（模板資料夾內，路徑寫相對路徑），改 `template.json` 的文字和 `say`，再 build。場景長度跟著旁白走；旁白比動畫短時，場景會留到動畫演完。

## 旁白、字幕對齊

- **TTS（範例聲音）**：用 `roles/en-us-male-tech-creator` 的複製聲（從參考片講者的聲音做的），參考音要先複製到模板裡（`assets/inputs/` 不進 git）：
  ```bash
  mkdir -p templates/ui-cards/assets/inputs/voice
  cp roles/en-us-male-tech-creator/reference.wav templates/ui-cards/assets/inputs/voice/en-us-male-tech-creator.wav
  ```
  `voice` 設定照角色的 `voice` 區塊：`refAudio`、`refText`、`language: english`、`seed: 21`、`tempo: 1`、`gap: 0.15`。每次念得穩定，是靠固定的 `seed` 加同一段參考音。`tools/tts` 不能同時用 `refAudio` 和 `instruct`，所以角色裡的 `instruct`（聲音描述）沒有放進 `voice`，留給沒有參考音時改用 VoiceDesign 的備案。第一次 build 會用 `tools/tts` 一次生成全部句子（約 2 分鐘），之後重用 `assets/voice/`。
- **⚠ 範例聲音是第三方的複製聲**：它是從別人公開影片裡的聲音複製的，只能內部預覽。發佈任何用這個聲音做的影片之前，一定要取得講者本人同意，或換成自己的聲音（自己的角色、`voice.file` 錄音，或 `person.video` 的人聲）。
- **字幕時間來自強制對齊**：build 把所有句子的音檔接起來，用 `tools/forced-aligner`（`pnpm setup:aligner`、`pnpm download:aligner`）對出每個字的起點，存成 `assets/voice/align-<hash>.words.json`（和 `.srt`），之後重用。字幕每組的換字時間、`"2:model"` 這種 cue、場景切點（下一場第一個字開始的瞬間）都用對齊出來的時間，並直接寫進 `index.html`。
- **自己錄音**：`voice.file` 指向一段完整旁白（照 `say` 的順序念完全部句子），build 用對齊器找出每一句在錄音裡的位置，場景和字幕都跟著錄音走。這時 `voice` 只需要 `file` 和 `volume`（`language` 可選）。
- 範例不直接用參考片的原聲音軌（裡面混了配樂和音效），而是用複製聲重念逐字稿；配樂和音效都是自己合成的。

## 素材

- `assets/generated/`：所有圖示、吉祥物、角色和「dots」字標都是用 Codex ImageGen 新畫的黏土玩具（`python3 scripts/clay.py gen <job>` 生成、`cut <job>` 去背切格），提示詞、秒數和張數記在 [assets/generated/GENERATION-LOG.md](assets/generated/GENERATION-LOG.md)，來源說明見 [assets/generated/SOURCES.md](assets/generated/SOURCES.md)。
- **沒有真的品牌標誌**：OpenAI、Anthropic、Google、xAI、GitHub、Gmail、Claude 的位置都是原創黏土小物件，只用顏色和形狀暗示，名稱寫在文字上。要用真的標誌請自己換檔（改 `template.json` 的路徑）。
- 圖示是透明背景的黏土物件，CSS 會幫每個圖示墊一塊粉彩黏土方塊（`.ico`），換成自己的圖也一樣好看。
- 參考片的裁圖（v1/v2 的 `assets/sample/`）已經全部刪除。
- `assets/fonts/`：Nunito（介面字）、Recursive（終端機與字幕，用 Mono Casual 設定）、Instrument Serif（貼文卡裡的產品字標），都是 OFL，授權檔在同一個資料夾。
- 顏色、字型、卡片做法和 STYLE BLOCK 在 [DESIGN.md](DESIGN.md)。`colors` 的 `ground`、`accent`、`ok` 可以在 `template.json` 改。
- 畫面元素都是普通的 `<span>`（圖用 `background-image`），HyperFrames 的時間軸每場只有一列。
