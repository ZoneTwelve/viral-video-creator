# Paper Panels 紙片人分鏡模板

直式 1080×1920 的紙片人短片模板，一律是分割版面：產品面板在上（1080×860）、
字幕帶在中間（1080×200）、紙片人舞台在下（1080×860），最後一張結尾卡。
一句旁白一幕；嘴型與字幕切點由強制對齊（forced alignment）的逐字時間驅動，
沒有對齊檔時才退回音量包絡。人物姿勢是一組命名 pose（`neutral`、`annoyed`、
`rant`、`doubt`、`deflate`、`desk-down`、`desk-turn`、`desk-brow`），
從設定指定的單一資料夾載入，換一套圖不必動構圖。

預設 `template.json` 就是陳姵芸吐槽 YouMind 的 84.2 秒實例
（`idea/12-muse-roast` v3），pose、旁白、對齊檔、面板實錄都在
`assets/example/`。[版面拆解](BREAKDOWN.md)

## 建置、預覽和輸出

需要 Python 3（PIL、numpy）、FFmpeg 及 FFprobe。不需要瀏覽器。

```sh
cd templates/paper-panels
python3 scripts/render.py check                        # 只驗設定與素材
python3 scripts/render.py plan                         # 時序 → work/plan.json
python3 scripts/render.py stills --dir work/stills --phone   # 每幕一張＋手機尺寸
python3 scripts/render.py render --output renders/v3.mp4     # 成片（路徑須是新檔）
```

輸出是 H.264、yuv420p、AAC、`+faststart`，混音壓到約 −16 LUFS。
`plan` 會印出每幕嘴型來源（`a`＝對齊、`e`＝音量包絡、`s`＝無聲）；
`work/plan.json` 留著每幀嘴型與每句字幕時間，方便驗嘴型對不對得上對齊檔。

## 做下一支

1. **寫劇本並分句。** 一句旁白就是一幕（`scenes[]`），無聲空鏡給 `seconds`。
   每幕填 `say`（實際說的話，含標點）、`pose`、`panel`、字幕（`{黃}`、`[紅]`、
   `\n` 可排兩行）。字幕先不用寫時間，對齊回來再掛 `word`（見 4）。
2. **錄旁白（local TTS）。** 在 repo 根目錄用 `pnpm tts --jobs <jobs.json>`，
   沙盒內跑不起來就走 `tts-queue/` bridge：寫一個
   `[{ "text", "output", "ref_audio", "ref_text", "language" }]` 的任務檔，
   路徑都以任務檔所在目錄為準，`output` 須是 `.wav`，
   等同名 `.done` 出現（裡面是 exit code）。每個 batch 用新檔名。
   角色參考聲用她自己的 `voice/reference.wav`＋逐字稿（或她的 live take）。
   每句用 Whisper（`whisper-cli -m ggml-large-v3-turbo.bin -l zh -nt -ng`）
   逐句驗：唸錯、平掉、有雜音就改字或換拼法重錄（英文名可試
   `"Higgs field"` 這種拆寫），檔名加後綴，舊檔留著。
3. **丟給 aligner。** 每支新 wav 寫一個同名 `<name>.txt` 放進
   `align-queue/`（內容：字幕斷句，一行一句，不加標點），
   對齊器會把 `<name>.words.json`（每字 `text/start/end`）放到 `align/`。
   約一分鐘內會出現；超過五分鐘沒出現，該句就拿掉 `words`，
   用音量包絡 render，並在報告裡寫清楚。
4. **把時間掛回去。** `voice.words` 指到該句的 `.words.json`，
   字幕每句加 `"word": <該句第一個字在 words 裡的序號>`，
   render 會自動換算成秒。結尾那種「說完就不出字」的，
   給最後一句 `"until"`（說話結束＋0.3 秒左右）。
5. **擺 pose 與面板。** 每幕一個 `pose`；結尾凝視用
   `frames: [{at, pose, scale, x, y}]` 在幕內換格放大。
   面板三種：`tabs`（假瀏覽視窗＋分頁＋小標籤）、
   `media`（實錄圖或影片＋小標籤）、`plate`（名牌）。
   面板上只放實錄和小標籤，不要壓大字——v2 的大字在白底上糊成一片，
   本模板直接不支援面板大字。
6. **看完輸出再交付。** `stills --phone` 每幕看過（面板讀不讀得到、
   字幕有沒有被吃字、表情切對了沒），結尾多看說話／低頭／轉頭／挑眉四張；
   整段 Whisper 對一次稿；`ffmpeg -af ebur128` 看響度。
   範例混音目標 −16 LUFS。

```sh
python3 scripts/render.py stills --config next.json --dir renders/next-stills --phone
python3 scripts/render.py render --config next.json --output renders/next.mp4
```

## 畫一套新的 pose（puppet set）

pose 資料夾裡只有 `poses.json`＋八張 PNG（檔名隨你，manifest 指到就行）。
新設計（例如撕紙全身版）照以下規格畫，資料夾換掉、`template.json`
的 `puppetSet` 指過去就能用：

1. 八張同一隻偶、同一位置同一比例：先定一張 master（嘴閉），
   其餘七張只改表情／姿勢。純單色底、嘴一律閉著（嘴型是程式畫的）。
2. 去背要乾淨：白紙邊留著、深色底與白色底各看一次邊緣，
    key 完把八張疊起來看，漂移就重畫。
3. 量每張的嘴框（`mouth`）、膚色取樣區（`skin`）、雙眼中心（`eyes`），
   以圖片比例（0–1）寫進 `poses.json`；會眨眼的 pose 開 `"blink": true`。
   嘴框取大一點沒關係，程式會先鋪膚色再畫嘴。
4. `poses.json` 頂層給 `scale`（偶高佔舞台高的比例，本例 0.64
   讓偶高正好等於舞台高）、`centerX`、`bottom`（偶底中心預設位置）。
   個別幕的 `figure`／`frames` 可以再覆寫位置與倍率（結尾特寫就靠這個）。

## 設定欄位

路徑都相對於模板資料夾。幕內時間都從該幕開頭算，單位是秒。

| 欄位 | 用法 |
| --- | --- |
| `font`、`puppetSet` | 字型檔、本次用的 pose 資料夾。範例附 Noto Sans TC（[OFL](assets/fonts/NotoSansTC-OFL.txt)）。 |
| `theme` | `paper`、`desk`、`band`、`yellow`、`red`、`cream` 六碼色碼；`badge` 左上角 AI 標示文字，留空不顯示（見下）。 |
| `endCard` | `seconds`、`title`、`name`。 |
| `scenes[].say/voice` | 台詞、`voice.src` 音檔、`voice.words` 對齊檔（原 wav 時鐘，render 自動扣掉修剪）。無聲幕不填 `voice`，改填 `seconds`。 |
| `lead`、`tail` | 該幕旁白前後的留白（預設 0.25／0.4 秒）。幕長＝留白＋修剪後的實際音長。 |
| `pose`、`figure`、`frames` | 本幕姿勢；`figure` 可覆寫 `scale/x/y/tilt`（偶底中心座標）；`frames` 以 `at` 在幕內換格。 |
| `blinks` | 眨眼秒數清單；`true` 全幕自動、`"speech"`（預設）只在說話段自動、`false` 不眨。 |
| `card`、`props` | 紙膠帶小卡文字；`props` 目前有 `laptop`、`mug`，以 `from` 秒數滑進。 |
| `panel` | `tabs`（`tabs` 分頁名、`chip` 標題列小標籤）、`media`（`media` 圖或影片、`chip` 左上小標籤）、`plate`（`role`、`name`、選填 `media` 標誌）。 |
| `captions` | `[{text, word?, at?, until?}]`。`word` 指對齊檔裡該句第一個字的序號（建議）；或全部用 `at` 秒數；或都不寫，依字數均分。`until` 可提早收字。 |

## 嘴型跟著旁白怎麼動

有對齊檔時，每幀先看該時刻落在哪個字的 `[start, end)` 裡：
落在字外一定閉嘴（停頓、換氣、結尾凝視），落在字內再看音量包絡
決定半開或全開。沒有對齊檔時整句只看包絡（`plan` 會警告）。
`POSE_FPS = 12` 管姿勢、眨眼、抖動（停格感），嘴型是 30 fps 逐幀算的。

## AI 標示

`theme.badge` 有字就顯示在左上角。本範例是空的：
是 Wilson（repository 擁有者）明確要求拿掉 on-screen 的「人物為 AI 生成」。
發片時請改用平台自己的 AI 內容標示。用這個模板做下一支時，
預設應該把 `badge` 填回去（例如 `"人物為 AI 生成"`），
除非業主另外決定。

