# Paper Stage 紙片人短片模板

直式 1080×1920 的 HyperFrames 模板。表情鏡頭用白底或手作紙背景，產品鏡頭由真實錄影鋪滿畫布，角色直接站在畫面裡。紙片、道具、嘴型按 10 fps 換格，錄影和成片用 30 fps。

預設 `template.json` 是陳姵芸吐槽 YouMind 的 58.4 秒範例。設定引用的姿勢、道具、繁中旁白和實錄裁切都附在 `assets/example/`。 [鏡頭節拍](BREAKDOWN.md) · [範例姿勢總覽](assets/example/design/pose-sheet.jpg)

這支範例依 Wilson 要求關閉片內 AI 文字徽章，設定是 `theme.label: ""`。發布時使用平台自己的 AI 內容標示設定。若另一支需要片內標示，可在 `theme.label` 填入要顯示的字樣。

## 建置、預覽和輸出

需要 Node.js 22 以上、FFmpeg 及 FFprobe。HyperFrames Studio 和瀏覽器渲染另需 Chrome。

```sh
cd templates/paper-stage
npm install --workspaces=false --no-package-lock
npm run build
npm run check
npm run preview
```

依終端顯示的網址開啟 HyperFrames Studio。建置會更新 `index.html`、`assets/build/` 和 `assets/vendor/`。

```sh
npm run render -- --output renders/peiyun.mp4
npm run render -- --stills-dir renders/stills
```

`npm run render` 用與 HTML 共用的 Canvas 繪圖程式，加 FFmpeg 合成真實錄影和混音，匯出 H.264、yuv420p、AAC 和 faststart。輸出路徑請用新檔名。要用 HyperFrames 的瀏覽器渲染可執行以下指令。

```sh
npm run build
npx hyperframes render . --fps 30 --quality high --output renders/peiyun-hyperframes.mp4
```

## v6 新錄影範例

`examples/v6-new-footage.json` 用同一段 Claude 工作助理的 YouMind 對話換掉八幕實錄。每個段落先限在應用程式窗內，再按當下要看的連結、選項或時間軸裁成 9:16。九段旁白的字幕和嘴型用新錄音的逐字時間，紙檔依序標 1–9。 [v6 範例設定](examples/v6-new-footage.json) · [來源剪點與裁切座標](../../idea/14-codex-paper/tools/v6-source-cuts.json)

```sh
npm run render -- --config examples/v6-new-footage.json --output renders/peiyun-v6.mp4
```

## 做下一支

1. **挑錄影和畫面證據。** 把實錄放進模板資料夾，複製 `template.json` 填鏡頭。用手機寬度核對裁切，讓戲裡正在指的按鈕、材料或結果留在畫面安全區。競品用純文字紙牌。
2. **鎖定角色。** 用 Codex 內建 ImageGen 選一張正稿。放大各部位，寫下頭、肩、手臂、褲長、鞋和紙邊的量法，記下髮絲、眼神、切口與配色。把這些特徵收成固定 STYLE BLOCK。每張以定稿當第一張編輯圖，再附人物設定表，逐張貼上同一段 STYLE BLOCK。陳姵芸的定稿和寫法見 [角色設計](assets/example/design/DESIGN.md)。
3. **讓全身表演。** 逐張指定動作，連重心、腳、雙手、頭的傾斜和目標一起寫。右指和左指各畫一張，依角色本人左右定位髮絲與髮圈。把候選和定稿並排，對齊眼鏡疊 50%，量髮頂到下巴與可見關節段，然後把圖縮到手機尺寸看剪影。房間、道具和缺口也沿用定稿的紙紋與撕口。結尾用同一張桌前底稿連畫幾個表情，對位保留桌面、手和筆電。
4. **去背、對嘴。** 單色底去背後保留薄白紙邊，在白底與深底看邊緣。一個姿勢保留閉嘴圖和同尺寸的補平嘴線圖。獨立生成小開、寬開與圓嘴，存為透明 PNG，用 `poses.<名稱>.mouth` 對到該姿勢嘴的位置。可先用一段有停頓的台詞試嘴型。
5. **錄音、切戲。** 延續既有角色時，從觀眾已經聽過的正式 take 擷取一段乾淨的角色聲音，把音檔與它的逐字稿填到本機 `pnpm tts --jobs 路徑` 的 `ref_audio` 和 `ref_text`。本例 15 句都用姵芸舊片的 [定稿 take 音訊](assets/example/voice-reference/peiyun-take.wav) 及 [逐字稿](assets/example/voice-reference/peiyun-take.txt) 複製。每句先用 Whisper 比對，再依新的逐字時間放字幕和動作。每段讓角色對一項東西做一個明確動作，例如弓步戳大綱、推開截圖、被紙檔壓扁。
6. **看完輸出再交付。** 抽整片每幕的畫格，另看結尾前後，確認字幕和產品證據都能讀。跑整段 Whisper 和 `ffmpeg -af ebur128`。範例的混音目標為 −16 LUFS。發布時使用平台自己的 AI 內容標示設定。

```sh
npm run build -- --config next.json
npm run render -- --config next.json --stills-dir renders/next-stills
npm run render -- --config next.json --output renders/next.mp4
```

## 設定欄位

路徑都相對於模板資料夾。畫布原點在左上。每個鏡頭內的 `at` 從該鏡頭開頭算，單位是秒。

| 欄位 | 用法 |
| --- | --- |
| `format` | 選填。不寫（或 `"portrait"`）就是直式 1080×1920，建置結果和以前逐位元相同。`"landscape"` 是橫式 1920×1080：字幕預設在底部中央（`captionX` 960、`captionY` 966，最寬 1240），片尾卡置中，翻紙掃過整個寬度。橫式的 `product` 鏡頭可以鋪滿畫布（`media.crop` 要 16:9），也可以填 `media.window: [x, y, 寬, 高]`（偶數像素）把錄影放進紙面上的一個紙框視窗，`crop` 的比例要和視窗相同；人物、道具和字幕照樣畫在上面。人物與道具的 `x/y` 要自己按 1920×1080 排。尺寸規則在 `scripts/stage.cjs` 的 `formats`，測試 `node --test scripts/stage.test.mjs`。 |
| `fps` | 選填，本機 MP4 輸出的幀率，`30`（預設）或 `60`。錄影依這個幀率取格；紙片、嘴型、字幕仍按每秒 10 格換格。60 fps 時請用 60 fps 的錄影片段。 |
| `art`、`font` | 圖檔名稱對到相對路徑。範例附 Noto Sans TC 與 [OFL 授權](assets/fonts/NotoSansTC-OFL.txt)。 |
| `poses`、`mouthCels` | 每個姿勢用 `art` 指閉嘴圖，`talk` 指同尺寸的補平嘴線圖，`blink` 可指定閉眼圖。嘴部動作按小開、寬開、圓嘴列圖檔名稱。也可為單一姿勢填 `mouthFrames`，依同一順序列三張對齊的完整畫格。 |
| `mouthFit`、`mouthScale` | 選填。不寫時三張嘴型圖都被拉進姿勢的嘴框（原本的畫法）。`"mouthFit": "contain"` 讓每張嘴型保持自己的比例放進嘴框；`"mouthScale": [小開, 寬開, 圓嘴]` 是相對於那個大小的倍率（姵芸紙片人用 `[1.05, 1.25, 0.95]`）。算式是 `scripts/stage.cjs` 的 `mouthSize`，測試 `node --test scripts/stage.test.mjs`。 |
| `poses.*.mouth`、`headFraction` | 嘴型為 `[中心X, 中心Y, 寬, 高, 角度]`，前四項用 PNG 尺寸比例，最後一項是度。填 `headFraction` 時，用髮頂到下巴的長度除以整張透明圖高。 |
| `shots[].mode`、`background` | `plain` 用一張背景圖或 `theme.paper` 的紙色。 `product` 用 `media` 鋪滿畫布。 |
| `media` | 真實影片 `src`、起點 `at` 和選填的 `crop: [x, y, 寬, 高]`。裁切用來源像素，比例 9:16。省略裁切就置中填滿。 |
| `say`、`voice`、`seconds` | 台詞和 `voice.src` 音檔。可填 `voice.delay`、`gain`、裁切 `in/out` 或對齊檔 `words`。有台詞且省略 `seconds` 時，依修剪後的旁白與 `tail` 算鏡長。無聲鏡頭填 `seconds`。 |
| `figure`、`figure.frames` | 指定姿勢 `pose`、底部中心 `x/y` 和圖高 `h`。同時有 `headH` 和姿勢的 `headFraction` 時，以頭高控制換姿勢後的比例。 `frames` 以 `at` 換姿勢，可指定新 `x/y/h/headH`。可選 `anchor: [水平比例, 垂直比例]` 和 `blinks` 秒數清單。 |
| `motion` | 以 `[{ "at": 0, "x": -30 }, { "at": 0.5, "x": 0 }]` 寫相對於錨點的位移，也可填 `rotation`、`scale`、`opacity`。 |
| `props`、`fallingFiles` | 紙件指定圖、中心 `x/y`、寬 `w`、出現時段 `from/until`、動線和 `behind` 前後順序。文字牌填 `text`。掉落檔案可填多張 `art` 的名稱，以及 `count`、`x/y/w`、`from` 與落下間隔 `gap`。`numbered: true` 編上 1 至 `count`，`drop` 可縮短落下距離以讓開錄影中的文字。 `spread`（預設 1）把紙堆的間距和編號字級一起放大或縮小，放大紙張 `w` 時用。 |
| `captions` | 例如 `[{ "at": 0.1, "text": "短句 *螢光筆重點*" }]`。換行符可排兩行， `captionX/captionY` 調字幕中心，`captionSize` 調最大字級，`until` 可提早收字。 |
| `theme.label`、`labelAt` | 選填的片內 AI 生成文字與各鏡位置。`theme.label` 用空字串時關閉全片徽章；填入字樣後顯示。範例採關閉。 |
| `pageTurn`、`sound` | 翻紙時間與紙擦 `flick`、短拍 `tap`、撞擊 `thump`。聲音以 `at`、`kind`、選填 `gain` 排點。 |
| `sfx` | 選填的外部音效清單。每項以 `file` 指向音檔，`time` 用全片秒數，`gain` 是線性音量倍率，預設 1。 |
| `masteredAudio` | 選填的定稿混音。給一個 `file` 與 `slices`。每段用 `from/to` 指原混音範圍，用 `time` 指全片放置位置。範圍按放置先後排列。`headroomDb` 可指定為編碼預留的衰減量，預設 0 dB。`replacements` 可填 `{id, gain, peakDb}`，只在該鏡頭用目前的旁白和紙件音效重混。 `peakDb` 選填，只壓該鏡的峰值。 |
| `endCard` | `seconds`、`name`、`url`、`logo` 和 `background`。片尾可用 `sfx` 排點。 |

## 放玻璃音或其他外部音效

把 WAV 放在模板內，使用全片時間對準畫面。下例的玻璃音從第 48.5 秒的挑眉畫格開始，第二聲從第 51.4 秒的片尾卡開始。

```json
{
  "sfx": [
    { "file": "assets/example/sfx/ting.wav", "time": 48.5, "gain": 0.75 },
    { "file": "assets/example/sfx/sparkle.wav", "time": 51.4, "gain": 0.70 }
  ]
}
```

模板以旁白混好的音量加入外部音效。要沿用既有成片的音量，透過 `masteredAudio.slices` 取已校好的混音片段，`voice.words` 繼續提供嘴型所需的時間。這條路徑以原混音取樣值排位置，可在編碼前用 `headroomDb` 留小幅衰減。音效加進來後沒有自動增益。請從輸出的 MP4 量響度及真峰值。 [標準音 v5](examples/v5-think-then-haola.json) · [柔和音 v5b](examples/v5b-think-then-haola-soft-chime.json)

## 嘴型跟著旁白怎麼動

建置先把 WAV 轉成 48 kHz 單聲道，過 90 Hz 高通並修掉頭尾空白。有對齊檔時，將 `voice.words` 指向與原 WAV 時鐘相同的 JSON。每筆有 `text`、`start`、`end`，例如 `[{"text":"欸","start":0.12,"end":0.29}]`。建置核對文字後補回裁切偏移，每 0.1 秒判斷在音節內或停頓，再挑嘴型。要放字幕時，用字幕第一字的 `start - in + delay` 填 `captions[].at`。待對齊檔未回的句子可用實際音長初排字幕，用旁白的 78 ms 均方根音量（RMS）和該句的音量尺度決定嘴型。停頓用閉嘴圖。

查看 `assets/build/plan.json` 的 `mouth` 和 `spoken.mouthTiming` 可核對兩種取樣方式。結尾等無聲鏡頭直接跟 `figure.frames` 換表情格。
