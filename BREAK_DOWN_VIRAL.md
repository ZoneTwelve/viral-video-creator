# 爆款影片逐幕拆解方法（Breakdown scene by scene）

拿到一支參考片（爆款、要復刻的片），先照這份方法拆成一份 `BREAKDOWN.md`，再交給 build agent 做。
拆解的目的是讓沒看過原片的人，光看這份文件就能做出一樣的片：每一幕長什麼樣、怎麼動、卡在哪個聲音上，全部有截圖和數字。

範例：`idea/45-glow-prompt-models/BREAKDOWN.md`（純動態設計，沒有人）、`idea/42-luka-one-folder-remake/BREAKDOWN.md`（真人口播加畫面）。

## 原則

1. **每一幕都要有截圖。** 沒有截圖的描述不算數。截圖一放上去，常常就看出文字寫錯的地方。
2. **切點逐格確認。** 4 fps 總表只能用來抓大概，切點、換字、換畫面的時間一律用 30 fps 逐格看過再寫。
3. **聲音和畫面分開量。** 重擊不一定是畫面變化的時間點（idea 45：簽名在 13.67 就換好了，13.90 的低音重擊落在不動的畫面上）。兩邊各自量，再對起來。
4. **能量的就量，不要用眼睛估。** 顏色、亮度、飽和度、字高、字寬、物件佔畫面的比例都給數字。復刻時才有標準可以對。
5. **交給 build agent 之前先做完以上四點。** 錯的時間一旦寫進 brief，後面每一版都會錯。

## 輸出位置和格式

```
idea/<編號>-<名稱>/
  BREAKDOWN.md          # 這份拆解
  breakdown/            # 每一幕一張截圖，檔名帶秒數：01-0.15s.jpg、02-0.45s.jpg …
```

`BREAKDOWN.md` 的段落：

1. **來源**：檔案路徑、長度、解析度、fps、聲音規格、有沒有人聲、作者（作者名和簽名不能照抄進復刻版）。
2. **量法**：這次用了哪些工具和參數，讓別人可以重做。
3. **整體風格**：底色、主色（附實測 RGB）、字體（字型、字重、字距）、光（大小、衰減、飽和度）、材質（顆粒、景深、動態模糊）、轉場方式、品牌元素（Logo 是哪一家的真檔案）。
4. **逐幕表**：一列一幕，欄位見下方。
5. **結構**：把逐幕歸成 3–5 段，一句話講每段在做什麼。
6. **復刻時要照抄的**：切點、重擊、節奏、鏡頭運動這類一改就不像的東西，條列出來。

逐幕表的欄位：

| # | 入–出 (s) | 截圖 | 畫面 | 動態 | 聲音 |
| --- | --- | --- | --- | --- | --- |
| 1 | 0.00–0.30 | `<img src="breakdown/01-0.15s.jpg" width="240">` | 畫面上有什麼、在哪裡、多大 | 怎麼動、從哪到哪、速度感 | 對到的起音時間（秒） |

有真人的片再加兩欄：**人物**（景別、手勢、視線、身體重心）和**台詞原文**（逐字，用 Whisper 的逐字時間戳）。分割畫面要寫版面代號（例如「分割大／分割小／整格內容」）和各區塊的座標。

## 步驟

以下指令在 repo 根目錄執行。`REF` 是參考片，`S` 是暫存資料夾，`OUT` 是 idea 資料夾。

```sh
REF="/path/to/reference.mp4"
OUT=idea/<編號>-<名稱>
S=$OUT/.work && mkdir -p $S $OUT/breakdown
```

### 1. 基本資料

```sh
ffprobe -v error -show_entries format=duration:stream=codec_type,width,height,r_frame_rate,sample_rate,channels \
  -of compact "$REF"
ffmpeg -hide_banner -i "$REF" -af volumedetect -f null - 2>&1 | grep -E "mean_volume|max_volume"
```

### 2. 找切點（兩種門檻）

```sh
# 硬切
ffmpeg -hide_banner -i "$REF" -vf "select='gt(scene,0.25)',showinfo" -f null - 2>&1 | grep -o "pts_time:[0-9.]*"
# 軟轉場（淡入淡出、光暈轉場）用低門檻
ffmpeg -hide_banner -i "$REF" -vf "select='gt(scene,0.08)',showinfo" -f null - 2>&1 | grep -o "pts_time:[0-9.]*"
```

分割畫面的片，上半、下半（或各區塊）分開跑：在 `select` 前面加 `crop=iw:ih/2:0:0` 或 `crop=iw:ih/2:0:ih/2`。

### 3. 總表：先看全貌

```sh
# 4 fps 縮圖總表，每格 0.25 s
ffmpeg -v error -y -i "$REF" -vf "fps=4,scale=320:-1,tile=6x10" -frames:v 1 $S/sheet.jpg
```

看總表，把片子分成幾段，寫下每段的大概時間。**這一步的時間都只是大概**，下一步要逐格確認。

### 4. 逐格確認每個切點和換字

每個切點前後各抓 0.15–0.3 s，30 fps 逐格排成一條，每格標上實際秒數：

```sh
T0=1.95   # 從哪裡開始
ffmpeg -v error -y -ss $T0 -t 0.3 -i "$REF" \
  -vf "fps=30,scale=320:-1,drawtext=text='%{pts\:flt\:$T0}':x=6:y=6:fontsize=20:fontcolor=yellow:box=1:boxcolor=black,tile=9x1" \
  -frames:v 1 $S/cut-$T0.jpg
```

- `%{pts\:flt\:$T0}` 會顯示每一格在原片的秒數（`-ss` 放在 `-i` 前面時 pts 從 0 算起，所以要加回起點）。
- drawtext 的 `text=` 裡不能有沒跳脫的冒號，例如 `1:1`，會讓整串濾鏡解析失敗。
- 確認的是**第一個變化的影格**：例如白轉暗，寫第一個暗格的時間（idea 45 是 2.10，不是總表看起來的 2.00）。

### 5. 每一幕一張截圖

每一幕取一格代表畫面（通常是中間，動態最清楚的那一格），存進 `breakdown/`，檔名帶秒數：

```sh
i=1
for t in 0.15 0.45 1.4 2.12 2.9; do
  ffmpeg -v error -y -ss $t -i "$REF" -frames:v 1 -vf scale=480:-1 -q:v 3 \
    $OUT/breakdown/$(printf %02d $i)-${t}s.jpg
  i=$((i+1))
done
```

然後把全部截圖拼成一張檢查（`magick` 或 `ffmpeg -pattern_type glob -i 'breakdown/*.jpg' -vf tile=7x3`），**逐張對照表格裡的文字**：寫的和看到的不一樣，就回步驟 4 重新確認。

### 6. 聲音：起音和音量

純音樂、音效的片，用頻譜通量找起音，分三個頻段（全頻、低頻打擊、高頻打字聲和沙沙聲）：

```sh
ffmpeg -v error -y -i "$REF" -ac 1 -ar 22050 -f f32le $S/audio.f32
tools/sam2/.venv/bin/python -I $S/onsets.py $S/audio.f32   # 這個 venv 有 numpy
```

`onsets.py`：

```python
import sys, numpy as np
x = np.fromfile(sys.argv[1], dtype=np.float32); sr = 22050
n, h = 1024, 110                       # 5 ms hop
w = np.hanning(n); frames = 1 + (len(x) - n) // h
S = np.abs(np.array([np.fft.rfft(w * x[i*h:i*h+n]) for i in range(frames)]))
f = np.fft.rfftfreq(n, 1/sr); t = np.arange(frames) * h / sr
def flux(mask):
    L = np.log1p(100 * S[:, mask]); return np.r_[0, np.maximum(0, np.diff(L, axis=0)).sum(1)]
for name, m in [('full', f > 0), ('low<150', f < 150), ('high>4k', f > 4000)]:
    o = flux(m); o /= o.max()
    pk = [i for i in range(3, len(o)-3) if o[i] == o[i-3:i+4].max() and o[i] > 0.3]
    sel = []
    for i in pk:
        if not sel or t[i] - t[sel[-1]] > 0.08: sel.append(i)
    print(name, ' '.join(f'{t[i]:.2f}({o[i]:.2f})' for i in sel))
rms = [20*np.log10(np.sqrt(np.mean(x[int(a*sr):int((a+.25)*sr)]**2)) + 1e-9) for a in np.arange(0, len(x)/sr - .25, .25)]
print('rms/0.25s:', ' '.join(f'{v:.0f}' for v in rms))
```

- 一串等距的高頻起音，通常是打字聲：數一數，對到畫面上每個字母。
- 有固定拍子的音樂，再找節拍網格（週期和相位），換畫面卡在 tick 之後第一格（見 `templates/glow-up/BREAKDOWN.md` 的做法）。
- 靜音段落：`ffmpeg -i "$REF" -af silencedetect=n=-40dB:d=0.1 -f null -`。

有人聲的片：台詞用 Whisper 的逐字時間戳（`pnpm align:subtitles`，跑在真的聲音上，不要用估的），畫面上的字幕用 5 fps OCR 讀回來對照。

### 7. 量風格：顏色、亮度、尺寸

**亮度和飽和度**（limited range，黑 = 16）：

```sh
for t in 3.0 6.0 9.5 13.3; do
  ffmpeg -v quiet -ss $t -i "$REF" -frames:v 1 -vf "scale=1920:1080,signalstats,metadata=print:file=-" -f null - \
    | grep -o "YLOW=[0-9]*\|YHIGH=[0-9]*\|YAVG=[0-9.]*\|SATAVG=[0-9.]*" | tr '\n' ' '; echo " @$t"
done
```

**固定位置的顏色**：每個關鍵時間點取 5×3 個 40 px 方塊的平均 RGB（角落、中間、光源中心都要有）：

```sh
t=3.0; x=0.05; y=0.08
ffmpeg -v quiet -ss $t -i "$REF" -frames:v 1 \
  -vf "scale=1920:1080,crop=40:40:iw*$x-20:ih*$y-20,scale=1:1:flags=area,format=rgb24" -f rawvideo - | od -An -tu1
```

這些數字寫進「整體風格」，復刻版要用同一批點對照。只看 YLOW 不夠：idea 45 第一輪暗部太灰（YLOW 32），修的時候又壓成純黑 (0,1,3)，但原片的角落其實是帶藍色調的 (18,26,37)。有 RGB 才看得出「該是什麼顏色」。

**尺寸**：字標的字高和寬度、主物件佔畫面的寬高比例、字和背景的對比（亮字對亮光時要量）。用 1:1 原尺寸裁切來看細節：

```sh
ffmpeg -v error -y -ss 2.9 -i "$REF" -frames:v 1 -vf "scale=1920:1080:flags=lanczos,crop=960:540:480:270" $S/zoom-2.9.png
```

1:1 裁切看得出縮圖看不出的東西：粒子是銳利亮點還是柔和散景、有沒有景深和泛光、背景有沒有點陣、字距鬆緊。

### 8. 品牌和人

- **Logo**：認出是哪一家，記下官方檔案的來源（官網、品牌資源頁，或 `@lobehub/icons-static-svg` 固定版本）。復刻時用真檔案，不要畫一個「很像的」。找不到官方檔就先問使用者。
- **作者簽名和名字**：例如原片打招呼的名字和片尾簽名都是作者本人的，復刻版要換掉。
- **真人**：景別、手勢、視線、身體重心逐幕寫，搭配截圖。

## 復刻後的驗收

拆解完、交給 build agent 做出第一版後，用同一套方法驗：

1. **並排對照**：復刻版和原片上下並排，同步播放（`ffmpeg … -filter_complex vstack`）。
2. **逐格對切點**：步驟 4 的指令跑在復刻版上，第一個變化的影格要對到原片。
3. **1:1 裁切對照**：同一個時間點、同一個裁切範圍，左右並排。
4. **數字對照**：步驟 7 的 signalstats 和 RGB 方塊，復刻版和原片放在同一張表。
5. **多個版本**：做成九宮格（`xstack`），只放各版本的最新一版，不要放舊版；格子不夠就留黑。

## 常見錯誤

| 錯誤 | 發生過的例子 | 怎麼避免 |
| --- | --- | --- |
| 從 4 fps 總表讀切點 | 白轉暗寫成 2.00，實際是 2.10 | 步驟 4 逐格確認 |
| 以為畫面卡在重擊上 | 換簽名寫成 13.90，實際是 13.67–13.77 疊化 | 聲音和畫面分開量 |
| 拆解沒有截圖 | 三個時間點寫錯，放上截圖才發現 | 步驟 5 |
| 只看亮度不看顏色 | 修灰變成純黑，又變髒 | 步驟 7 的 RGB 方塊 |
| 畫一個「很像」的 Logo | ChatGPT 畫成原子符號、Claude 畫成整齊星號 | 步驟 8 用真檔案 |
| 照抄作者名字 | 原片的「Hi Rey」「rey edit」是作者本人 | 步驟 8 |
| 驗收只看縮圖 | 粒子太碎、背景有點陣，縮圖看不出來 | 1:1 裁切對照 |
