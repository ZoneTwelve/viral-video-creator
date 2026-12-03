此套件屬於 `viral-video-creator` monorepo。

# Line Lesson · HyperFrames

「線條講解」：黑底、白色發光線條的知識講解短片，沒有人臉也不需要拍攝。先問觀眾一個可以猜的問題，揭曉答案，說出觀念的名字，再用曲線、彈跳球、步驟清單把道理畫出來，最後停在品牌與聯絡方式。旁白由文字自動產生，字幕、線條和音效都跟著旁白對時。風格拆解見 [BREAKDOWN.md](BREAKDOWN.md)。

## 需要的素材

| 素材 | 說明 |
| --- | --- |
| 場景清單（必備） | 2–14 個場景，從七種類型任意排列，最後一個一定是結尾卡。 |
| 旁白文字（必備） | 每個場景一到數句。`{大括號}` 內的字在字幕上反白。 |
| 結尾資訊（必備） | 品牌名稱、1–3 行聯絡方式（網址、信箱、帳號）。 |
| Logo（可選） | 放進 `assets/inputs/`，在結尾卡的 `logo` 指定；沒有就用品牌名稱當字標。 |
| 錄音 / 配樂（可選） | 每句旁白可指定 `audio` 錄音檔；`music.file` 放背景音樂。沒放的話用內建的低沉小調鋪底音樂（`music.bed: false` 可關掉，`music.volume` 調音量）。 |

把自己的檔案放進 `assets/inputs/`（不納入 Git），再修改 `template.json`。

## 指令（在 monorepo 根目錄執行）

```sh
pnpm build:line-lesson      # 產生旁白、混音並輸出 index.html
pnpm preview:line-lesson    # 建置並開啟 http://localhost:3033
pnpm render:line-lesson     # 輸出 templates/line-lesson/renders/line-lesson.mp4
pnpm check:line-lesson      # lint + 瀏覽器版面檢查
```

## 場景類型

`scenes` 是一個陣列，每一項的 `kind` 決定畫面。除了結尾卡，其他類型都可以重複、調換順序。

| `kind` | 畫面 | 設定 |
| --- | --- | --- |
| `question` | 中央一個圖示，第二句旁白開始時換成寬體大寫的問題 | `title`（1–3 行）、`glyph`（可省略） |
| `choice` | 上下兩個發光外框，各畫一個圖；最後一句旁白時打勾、另一個變模糊 | `options`（兩項：`label`、`visual`、`note`）、`answer`（0 或 1；省略就只比較、不揭曉） |
| `term` | 外框畫出來，觀念的名字在框內亮起 | `word`（1–3 行）、`sub` |
| `lanes` | 2–3 條跑道，每條一顆彈跳球同時往右跑並留下軌跡 | `lanes[].label`、`lanes[].hops`（每次彈跳的高度，0–1）、`lanes[].end`（`fade` 消失、`flag` 插旗） |
| `steps` | 2–5 個步驟由上往下逐一出現，用虛線串起來 | `title`、`items[]`（`glyph`、`label`、`note`） |
| `show` | 一個標題、一張大圖、一行註解 | `title`、`visual`、`note`、`frame`（`false` 拿掉外框） |
| `end` | Logo 或字標、一句標語、聯絡方式 | `brand`、`logo`、`tagline`、`contact` |

每個場景都可以加 `background`（`#RRGGBB`）換底色，範例的 `lanes` 用暗紅色。

### `visual`：外框裡可以畫什麼

| `type` | 內容 |
| --- | --- |
| `curve` | `values`：2–16 個 0–1 的數字，畫成一條由左到右的平滑曲線 |
| `bars` | `values`：2–10 個 0–1 的數字，長條依序長出來 |
| `glyph` | `glyph`：內建線條圖示 |
| `text` | `text`：最多 10 個字的大字（例如一個數字） |

內建圖示：`play`、`check`、`compass`、`chart`、`book`、`rocket`、`users`、`loop`、`sprout`、`flag`、`bulb`、`gear`、`megaphone`、`layers`、`target`、`star`、`code`、`coin`、`chat`、`clock`。

### 對時規則

- `question`：第一句旁白配圖示，第二句開始出現問題。
- `choice`：第一句畫上面的選項，第二句畫下面的，第三句（最後一句）講到一半時揭曉。
- `lanes`：所有球同時出發，在最後一句旁白結束時到終點。
- `steps`：最後 N 句各帶出一個步驟，前面多出來的句子是引言。
- 沒有旁白的場景會依內容給一段固定時間。

## 旁白與字幕

- 每一句可以是字串，或 `{ "text": "顯示的字幕", "speak": "實際念的內容", "audio": "assets/inputs/line.m4a" }`。中文字會逐字出現。
- 範例用 `"engine": "tts"`，也就是 Qwen3-TTS（`tools/tts`，需先 `pnpm setup:aligner`），聲音描述取自 `roles/en-gb-male-documentary`：沉穩、不趕的紀錄片旁白。要讓每一句都是同一個人，照 [roles/README.md](../../roles/README.md) 把角色的 `reference.wav` 複製到 `assets/inputs/voice/`，改用角色的 `voice` 區塊。
- 沒有裝模型時改 `"engine": "say"`，用 macOS 語音 `voice.speaker`（英文 `Daniel`、`Samantha`，繁中 `Meijia`）和 `voice.rate`。
- `voice.tempo`（0.8–1.3，預設 1）在混音時整體加快或放慢旁白，不必重新產生語音。
- 語音、音效與混音都快取在 `assets/voice/`（不納入 Git）；改了文字才會重新產生。

範例是為 Gingiris 寫的：「哪個團隊一年後還在成長？」兩條曲線和彈跳球是示意圖，不是實測數據；結尾的連結是 Gingiris 的官網。
