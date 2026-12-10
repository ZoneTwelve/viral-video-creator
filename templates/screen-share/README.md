此套件屬於 `viral-video-creator` monorepo。

# Screen Share · HyperFrames

橫式（1920×1080）的「螢幕分享＋鏡頭圈」實況影片：整個畫面是一個瀏覽器視窗，裡面是**用 HTML 重建**的產品畫面（不放任何原始螢幕錄影的介面），角落一個圓形鏡頭圈放主講人，下方燒入字幕。旁白是一句一句的音檔，字幕和畫面動作都對齊強制對齊（forced aligner）給的逐字時間。

第一支是 `idea/22-slop-miami`：姵芸在 YouMind 技能市場找到「Slop Miami」，上傳自己的照片，三分鐘內變成 3D 角色和一個像 GTA 的遊戲，然後進去玩（被警車撞、開警車、被逮捕）。

## 為什麼要重建畫面

示範錄影常常是在內部測試環境、用個人帳號錄的：網址列、側欄的任務標題、帳號名稱與點數、作業系統選單列、錄影軟體自己的鏡頭圈，都不能出現在成片。這個模板的做法是：

- **介面全部重建**：網址列只寫 `youmind.com`，側欄與帳號是中性的內容，文字照錄影抄、版面照錄影量（頁面座標＝錄影座標減 (10, 78)）。
- **只有三種原始畫面可以用**，而且要裁在它自己的範圍內：遊戲畫布、生成的角色圖、3D 模型檢視器的內容。裁切與覆蓋寫在設定檔的 `media` 裡（例如遊戲 HUD 右下角那顆顯示 GitHub 網址的膠囊，用 `overlay` 蓋上一顆同樣樣式、只寫 `youmind.com` 的膠囊）。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 旁白（必備） | 每句一個音檔（`voice.audio`，`{id}` 會換成句子代號），加上同名的逐字時間 `*.words.json`（`pnpm align:subtitles` 產生）。句子文字放在 `voice.text`（JSON：代號 → 正確的字幕文字）。字幕用這裡的字，不用 TTS 輸入的同音字。 |
| 重建畫面（必備） | HTML 片段（`screens`），用 `assets/youmind.css` 的元件：側欄、技能卡、輸入框、對話列、問題卡、預覽面板、圖片燈箱。圖示寫成 `<i class="ic" data-i="名稱"></i>`（見 `scripts/icons.mjs`），圖片寫 `{{img:代號}}`，影片插槽寫 `{{clips:插槽名}}`，YouMind 標誌寫 `{{mark}}`。 |
| 原始片段（可選） | `media`：來源檔、起訖秒數、速度（數字或 `"fit"`＝剛好填滿用到它的時段）、`crop`、`overlay`（蓋在畫面上的 PNG 與位置）。錄影是變動影格率也沒關係，會轉成固定影格率（設定檔的 `fps`，預設 30；要 60 fps 的成片就寫 60，輸出時加 `--fps 60`）。 |
| 鏡頭圈照片（可選） | `bubble.images`：照片（或影片某一格）與裁切；`bubble.schedule`：哪一段時間放哪一張、用哪種移動。之後換成實拍照片，只要改這兩個欄位。 |
| 配樂（可選） | `audio.music.file`，`under` 是比旁白低幾 dB。 |

## 指令（在 monorepo 根目錄執行）

```bash
node templates/screen-share/scripts/build.mjs --config idea/22-slop-miami/config.json   # 準備素材、混音、寫出 index.html
node_modules/.bin/hyperframes preview templates/screen-share --port 3041               # 預覽
node_modules/.bin/hyperframes snapshot templates/screen-share --at 12,40,80 -o /tmp/ss  # 截圖
node templates/screen-share/scripts/render.mjs --output idea/22-slop-miami/版本演進/v1.mp4   # 加 --fps 60 輸出 60 fps（設定檔的 fps 也要是 60）
```

`render.mjs` 先用 HyperFrames 輸出畫面（UI 文字清楚起見用 PNG 取格），再把建置時混好的音軌換上去（AAC 192 kb/s），並加上 `+faststart`。不給 `--config` 時，`build.mjs` 讀 `template.json` 裡的 `config` 路徑。

建置會把準備好的東西放在 `assets/inputs/<id>/`（不進 git）：`clips/`（裁切、加速、蓋膠囊的片段）、`img/`（照片、角色圖、鏡頭圈照片）、`audio/`（混音）、`sfx/`（合成的點擊聲等）。檔名帶設定的雜湊，設定沒變就直接重用。另外在設定檔旁邊寫 `checks/build-report.json`：每句的起訖、字幕、片段的來源秒數與實際速度、鏡頭圈排程、音量。

## 設定（`config.json`）

| 欄位 | 說明 |
| --- | --- |
| `id` | 素材資料夾名稱（`assets/inputs/<id>/`） |
| `url` | 網址列文字，預設 `youmind.com` |
| `voice` | `text`、`audio`、`words`；`lead`（第一句前的空白秒數）、`gap`（預設句間停頓）；`gateDb`（判斷有聲的門檻，預設 −42 dB）、`padIn`／`padOut`（切音檔時前後留的秒數） |
| `lines[]` | 依序列出句子：`id`，可加 `gap`（這句之前停多久）、`text`（覆寫字幕）、`gainDb`（固定增益） |
| `captions` | `size`（字級）、`bottom`、`max`（最大寬度）、`mergeShort`（兩字以內的短句併到下一句，預設 2） |
| `audio` | `lufs`（目標響度，預設 −16）、`level`（每句往中位數拉近的比例，0＝不動）、`levelCap`、`sfxDb`、`music` |
| `css`、`screens`、`overlays` | 重建畫面的樣式與片段；`overlays.window` 跟著鏡頭縮放，`overlays.frame` 固定在畫面上 |
| `images` | `src`（圖或影片）、`at`（影片取第幾秒）、`crop`（寬、高、x、y）、`size`（縮成正方形邊長） |
| `media`、`clips` | 片段的來源與處理；`clips` 把片段放進某個插槽：`in`、`at`、`until`、`style` |
| `bubble` | `x`、`y`、`size`（直徑，預設 250）、`images`、`schedule[{ from, to, image, motion, amp, mood }]`；`motion`：`push`、`pull`、`drift-l`、`drift-r`、`rise`、`hold` |
| `puppet` | 可選的紙片人主講（見「用紙片人代替鏡頭圈」）：`dir`、`poses`、`mouths`、`headH`、`fps`、`sway`、`shadow`、`talkDb`、`mouthFit`、`mouthScale`、`mouthOverrides`、`files`、`spots`、`schedule[{ from, to, pose, x, y, anchor, headH, enter, exit, hop, sway, talk, mood }]` |
| `end` | 結尾卡：`at`、`until`（片尾）、`url`、`sub`、`sound` |
| `timeline[]` | 畫面動作，見下表 |

### 時間寫法

`12.5`（秒）、`"s05"`（第 5 句開始）、`"s05>"`（第 5 句結束）、`"s05:形象照"`（那句裡這個詞開始的時候）、`"s05:形象照>"`（這個詞結束）、`"s21:擋路#2"`（第二次出現）、`"end"`（片尾）；後面都可以加 `+0.2`、`-0.35`。詞是用字幕文字比對，所以寫正確的字（「還」不是「孩」）。

### 動作（`timeline[]`）

| 動作 | 寫法 |
| --- | --- |
| 換畫面 | `{ "at", "screen": "scr-chat" }`（`.scr` 之間交叉淡入） |
| 出現／消失 | `{ "at", "show": "#id" 或 [...], "fx": "fade｜pop｜up｜down｜left｜right｜zoom｜cut", "d" }`、`{ "at", "hide": ... }` |
| 任意補間 | `{ "at", "to": "#id", "v": { GSAP 屬性 }, "d", "e" }`、`{ "at", "from": "#id", "f": {...}, "v": {...} }`、`{ "at", "set": "#id", "v": {...} }` |
| 文字 | `{ "at", "text": "#id", "value" }`（換字）、`{ "at", "type": "#id", "value", "until" }`（打字）、`{ "at", "clock": "#id", "until", "a", "b", "fmt": "執行中 {t}" }`（計時器，可以用來快轉） |
| 鏡頭 | `{ "at", "cam": [cx, cy, 倍率], "d", "e" }`：視窗座標 (cx, cy) 放到畫面中央；放大時自動夾住，不會露出視窗外 |
| 游標 | `{ "at", "cur": [x, y], "d" }`（在 `at` 那一刻抵達）、`{ "at", "click": [x, y] }`（移過去、按下、漣漪、點擊聲）、`{ "at", "cursor": "show｜hide" }` |
| 效果 | `{ "at", "shake": 像素 }`、`{ "at", "flash": 不透明度 }`、`{ "at", "sfx": "click｜pop｜whoosh｜thud｜ding｜tick", "vol" }`、`{ "at", "bubble": [x, y] }`（把鏡頭圈移到別的角落） |

## 換上實拍的鏡頭圈照片

1. 照片放進 idea 資料夾（例如 `idea/22-slop-miami/bubble/`）。
2. 在 `bubble.images` 加一筆（裁成正方形，臉在中間偏上）。
3. 把 `bubble.schedule` 那一段的 `image` 改成新的代號；`mood` 欄寫著那一段需要的表情。
4. 重新建置、輸出。

## 用紙片人代替鏡頭圈

設定檔不寫 `bubble` 就沒有鏡頭圈（時間軸裡的 `bubble` 動作會被略過）；加上 `puppet`，去背好的紙片人姿勢圖會站在畫面邊緣當主講人。沒有 `puppet` 的設定，輸出和以前逐位元相同。例子：`idea/22-slop-miami/config.puppet.json`（由 `tools/make_puppet_config.py` 從 `config.json` 產生）。

- `dir`：姿勢圖資料夾（透明 PNG，`<姿勢>.png`；有 `<姿勢>-talk.png` 的姿勢才會對嘴）。`poses`：姿勢資料 JSON（`mouth: [u, v, 寬, 高, 角度]`、`headFraction`，和 `templates/paper-stage` 用的同一份）。`mouths`：三個嘴型圖（小、開、圓）。
- `schedule[]`：`from`／`to`（時間寫法同上）、`pose`、`x`／`y`（畫面座標）、`anchor`（預設 `[0.5, 1]`：`x` 是圖的中線、`y` 是腳底；`y` 大於 1080 就是腳在畫面下緣之外，人從下緣探出來）、`headH`（頭高，各姿勢用它換算成同樣的身材；或直接給 `h`）。常用位置可以放在 `spots` 裡，用 `spot` 引用。
- 換姿勢時直接換圖，新的姿勢小跳一下（`enter: "hop"`，`hop` 調幅度）；`enter`／`exit` 也可以是 `rise`／`sink`（從下緣升起、沉下去）、`left`、`right`、`top`（從那一邊滑進滑出）、`cut`。每個姿勢另有很慢的左右微晃（`sway` 度數，0 關掉）和紙的陰影（`shadow`，CSS drop-shadow 的值，`false` 關掉）。
- 對嘴：每秒 `fps` 格（預設 12）判斷一次。那一刻落在某個字的對齊時間內、而且那一句的音量在該句峰值以下 `talkDb`（預設 28）dB 以內，才換成 `-talk` 圖加一個嘴型；其他時間是閉嘴的原圖。
- 嘴型圖的大小：預設（`mouthFit: "stretch"`，和 `templates/paper-stage` 一樣）三張嘴型圖都拉成姿勢資料裡那個嘴框的寬高；`mouthFit: "contain"` 則每張保持自己的長寬比、放進嘴框裡，再乘上 `mouthScale`（小、開、圓各一個倍數，預設 1）。嘴型圖本身比例差很多時（例如圓嘴是直的）用後者，否則圓嘴會被拉成一塊寬的深色。
- 只修這支影片、不動共用的姿勢資料與圖：`mouthOverrides.<姿勢>` 可以給 `mouth`（整組 `[u, v, 寬, 高, 角度]`，取代姿勢資料的）或 `talk: false`（這個姿勢不對嘴）；`files.<圖名>` 把某張圖（`<姿勢>`、`<姿勢>-talk`、嘴型圖名）換成這支影片自己的檔案（路徑相對於設定檔）。`-talk` 圖裡如果還留著嘴的筆畫，嘴型圖蓋不住，要先把它補平。
- 紙片人在畫面座標上（不跟鏡頭縮放），疊在結尾卡和閃白之上、字幕之下。`checks/build-report.json` 的 `puppet` 記著每段的位置、有沒有對嘴、嘴的中心在畫面上的座標（`mouth`），以及整支影片每格的嘴型（`mouth`）。
- 測試：`node --test templates/screen-share/scripts/puppet.test.mjs`。

## 注意

- 字型：介面用 macOS 內建的蘋方（PingFang TC）與系統字，只能在 Mac 上渲染（雲端渲染沒有這些字型）。
- `assets/vendor/gsap.min.js` 由建置從 workspace 的 gsap 複製過來（不進 git）。
- 片段的時段比片段短時，建置會用最後一格補滿；`build-report.json` 的 `clips[].source.used` 記著實際速度。
