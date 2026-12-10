此套件屬於 `viral-video-creator` monorepo。

# Photo Cutout · HyperFrames

「紙片人」風格的直式短片：人物是真實感的照片，但沿著輪廓剪下來、帶一圈白色紙邊和影子，像紙偶一樣跳進畫面、歪頭、往螢幕靠、把畫面推走；產品畫面是真的螢幕錄影，貼在一張紙卡上，維持流暢播放。紙偶的動作是一格一格的（預設每秒 8 格），產品畫面是每秒 30 格，兩者的對比就是這個風格。1080×1920，風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

範例是 `idea/15-claude-cutout`（陳姵芸抱怨 YouMind，47 秒）：`template.json` 就是那支片的設定。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 人物片段（必備） | 人物對著鏡頭說話的影片（Seedance take、自拍都可以），含人聲。同一個人、同一套衣服最好。 |
| 產品畫面（建議） | 螢幕錄影或截圖，建議先裁成 1.125:1（例如 1080×960）。 |
| 腳本（必備） | 設定檔的 `scenes`：每一幕用哪支片段的哪一段、字幕、紙偶怎麼動、產品畫面與標記。 |
| 靜態姿勢（可選） | 需要「換姿勢」的地方用單張去背圖，例如結尾的表情。 |

素材放在 `assets/inputs/<inputs>/`（不納入 Git）：`puppet/`（紙偶片段）、`audio/`（人聲）、`screen/`（產品畫面）、`poses/`（靜態姿勢）、`timing/`（對時結果）、`narration/`（其他語言的旁白）。缺的檔案會顯示成佔位框，可以先看版面。

## 流程（在 monorepo 根目錄執行）

```sh
T=templates/photo-cutout; C=idea/15-claude-cutout/config.json; IN=$T/assets/inputs/15-claude-cutout

# 1. 把人物片段剪成紙偶：每秒 8 格，逐格去背、加白色紙邊，輸出透明 WebM（時間軸與原片相同）
node $T/scripts/cutout.mjs clip take.mp4 $IN/puppet/t1.webm            # --fps 8 --edge 9 --start --end 可調
node $T/scripts/cutout.mjs pose photo.png $IN/poses/look.png           # 單張姿勢；影片可加 --at 秒數
ffmpeg -i take.mp4 -vn -c:a aac $IN/audio/t1.m4a                       # 人聲就是原片的聲音

# 2. 寫設定檔，建置
node $T/scripts/build.mjs --config $C                                   # 產生 index.html，列出缺少的素材

# 3. 對時：把整支片的人聲接成一軌，用 repo 的 forced aligner 對每一句字幕
node $T/scripts/timing.mjs --config $C                                  # 寫入 timing/captions.srt 與 captions.words.json
node $T/scripts/build.mjs --config $C                                   # 重新建置，字幕改跟著第一個字出現

# 4. 檢查與輸出
(cd $T && node node_modules/hyperframes/bin/hyperframes.mjs lint . && node node_modules/hyperframes/bin/hyperframes.mjs render . --output ../../idea/<idea>/版本演進/v1.mp4)
```

- 去背用 macOS Vision 的主體擷取（`scripts/lift.swift`，macOS 14 以上），在本機執行、不用下載模型、不花錢。一支 8 秒的片段約 30 秒。其他系統請自行提供透明 PNG／WebM。
- `timing.mjs` 需要 `pnpm setup:aligner` 與 `pnpm download:aligner`。沒有跑對時，字幕會依字數平均分配在每一幕裡。
- 字幕數量改過之後要重跑 `timing.mjs`，否則建置會提示對時結果已過期並退回估算。
- 一次只建置一份設定：`index.html` 會被覆寫。

## 換旁白語言（只換聲音、不動畫面）

```sh
node $T/scripts/dub.mjs --config $C --lines idea/15-claude-cutout/tts/dub-en.json --output narration/en.wav
```

旁白的聲音來源請看角色自己的聲音說明（範例是 `characters/zh-tw-trainer-peiyun-c/voice/seedance/VOICE.md`：從 Seedance take 剪出的參考音、固定 seed、每一句要做的檢查），用 `pnpm tts --ref-audio … --ref-text …` 從那裡複製她的聲音。

`lines.json` 是 `[{ "from": "s02", "to": "s04", "file": "en/02.wav" }, …]`：每一句從 `from` 那一幕的開頭開始，不能超過 `to` 那一幕的結尾。超過時最多加速 8%（`--tempo` 可調），再長就會報錯，請把句子改短。加上 `--flow --limit s20` 則改成「順著說」：每一句從自己的位置或上一句說完的地方開始，可以蓋過原本的停頓，整軌只用同一個小幅加速（預設最多 5%），而且必須在 `--limit` 那一幕結束前說完。輸出會調到 −16 LUFS。之後在設定檔加上 `"narration": "narration/en.wav"`，建置時就用這一軌取代各幕的人聲；或是直接把這一軌和已輸出的影片合併（`ffmpeg -i video.mp4 -i en.wav -map 0:v -map 1:a -c:v copy …`）。這樣做字幕與嘴型仍然是原語言的。

## 設定欄位

| 欄位 | 說明 |
| --- | --- |
| `language`、`inputs` | 頁面語言、素材子資料夾。 |
| `format` | `"portrait"`（預設，1080×1920）或 `"landscape"`（1920×1080）。橫式時紙偶仍貼著畫面左緣（去背圖的左邊就是照片的邊界，不能離開左緣），產品紙卡排在右邊、字幕紙條在紙卡下方；`puppet`、`screen`、`captionY` 的預設值改成橫式的（紙偶高 1180、紙卡 `x: 770, y: 34, width: 940`、字幕 `930`），紙片飛入飛出的距離也跟著畫面換算。名字卡、小紙片堆、放大的紙偶這些寫死座標的地方要在設定檔裡另外給橫式的位置，範例是 `idea/15-claude-cutout/config.v8b-16x9.json`。輸出時仍用 `hyperframes render`，畫面大小由頁面決定。不寫這一欄時產生的 `index.html` 與加入這個欄位之前逐位元相同。 |
| `label` | 右上角常駐標示，例如「人物為 AI 生成」；留空（`""`）不顯示。範例 `template.json` 依 repo 擁有者的要求關掉了這個標示（2026-12-04）；人物仍是 AI 生成的，發佈時請改用平台的「AI 生成內容」設定來標示。 |
| `takes` | `{ "t1": { "audio": "audio/t1.m4a", "puppet": "puppet/t1.webm" } }`：一支人物片段的聲音與紙偶。 |
| `puppet` | 紙偶的預設位置：`height`、`x`、`bottom`（負值讓下緣超出畫面）、`tilt`、`fps`（4–15，動作的格數）。 |
| `screen` | 產品紙卡的預設位置：`x`、`y`、`width`、`aspect`、`tilt`。 |
| `captionY`、`colors` | 字幕高度；`paper`、`ink`、`accent`、`card`、`mark`。 |
| `narration` | 整支片的旁白音軌（取代各幕人聲）。 |
| `end` | `seconds`、`name`、`url`、`line`；`null` 不要結尾卡。 |

### `scenes`

| 欄位 | 說明 |
| --- | --- |
| `id`、`seconds` | 編號、長度（0.3–20 秒）。 |
| `take`、`start` | 用哪支片段、從第幾秒開始：聲音與紙偶一起跳到那裡。 |
| `mute` | `true`：這一幕只要紙偶的畫面，不要那支片段的聲音（例如無聲的思考）。 |
| `audio`、`audioStart` | 這一幕改用另一個聲音檔，或讓聲音從不同於紙偶的秒數開始（例如剪掉一句話之後重新接好的聲音檔）。 |
| `pose`、`poseOpen` | 改用靜態姿勢；給了 `poseOpen`（張嘴版）而且跑過對時，就會在每個字的起點翻到張嘴、字與字之間閉嘴。 |
| `captions` | 字幕，`\|` 換下一句，`*字*` 畫螢光筆。 |
| `captionY`、`captionX` | 這一幕的字幕高度；`captionX` 是字幕框（寬 1000）的左緣，不寫就用該版面的預設位置。 |
| `puppet` | 覆寫位置，加上 `enter`（`pop` 從下面冒出、`left`、`right`、`drop`、`flip`）、`exit`（`sink`、`flick`、`fall`）、`moves`。`null` 這一幕沒有紙偶。 |
| `puppet.moves` | `hop`、`bob`（左右晃）、`shake`、`lean`（`r` 角度、`back` 幾秒後回來）、`lunge`（往右衝一下）、`punch`（放大）。可寫成 `{ "kind": "shake", "at": 1.3 }` 指定時間。 |
| `screen` | `media`、`start`、`enter`，以及 `gags`。 |
| `screen.gags` | `flash`（畫面閃白）、`shove`（整張紙卡被推飛）、`jolt`（抖一下）、`mark`（紅筆圈起來；`rect` 是 `[x, y, 寬, 高]`，以畫面比例 0–1 表示）。每個都可加 `at`。 |

### `props`（跨幕的紙片）

| `kind` | 欄位 |
| --- | --- |
| `card` | `text`、`x`、`y`、`tilt`、`from`、`to`、`enter`、`exit`；`note: true` 是黃色小標籤。 |
| `pile` | 一疊小紙片一張一張掉下來：`count`、`label`（`{n}` 會換成編號）、`x`、`y`、`width`、`height`、`every`（間隔秒數）。 |

### `sfx`（音效）

`[{ "file": "sfx/ting.wav", "at": "s22", "gain": 1 }, { "file": "sfx/sparkle.wav", "at": "end+0.15" }]`：`file` 在素材資料夾裡，`at` 與 props 的時間寫法相同，另外可以用 `end` 指結尾卡開始的時間；`gain` 是音量倍率（預設 1）。超過片尾的部分會淡出。範例的玻璃叮咚聲是用 `idea/15-claude-cutout/sfx/make_chimes.py` 合成的，沒有用任何下載的素材。

`from`／`to` 可以寫秒數，或「幕編號加位移」：`"s14+0.4"`、`"s15.end"`、`"s15.end-0.2"`。

## 指令一覽

```sh
node scripts/build.mjs [build | scenes] [--config file.json]   # scenes：以 JSON 列出每一幕的起訖時間
node scripts/cutout.mjs clip | pose …                           # 去背
node scripts/timing.mjs [--config file.json] [--language Chinese]
node scripts/dub.mjs --config … --lines … --output narration/<名稱>.wav
node --test scripts/build.test.mjs
```

根目錄的 `package.json` 尚未加入這個模板的 `pnpm build:photo-cutout` 等捷徑（建立時不能修改既有檔案），請先用上面的 `node` 指令。

中文字型使用系統的 PingFang（只在 macOS 上有）；英數為 Poppins（SIL Open Font License，見 `assets/fonts/Poppins-OFL.txt`）。
