此套件屬於 `viral-video-creator` monorepo。

# POV Tabs

直式 9:16 的「POV」短片：上方一句 POV 文字，中間是用 HTML 重建的瀏覽器，下方是燒入字幕。片子固定三段：

1. 每個 AI 工具開一個分頁，游標在分頁間跳來跳去，分頁越開越多；
2. 分頁收成一個 YouMind 分頁，畫面換成 YouMind 首頁，點「Auto ▾」打開模型選單，逐一滑過推薦模型，最後打開「More models」；
3. 黑底結尾卡：YouMind 標誌（產品程式庫裡的原檔，`assets/brand/`）加一句話。

YouMind 的畫面（首頁、模型選單、More models 子選單）和 [every-job](../every-job/README.md) 是同一套重建，文字全部來自設定，不用截圖。

```bash
node templates/pov-tabs/scripts/build.mjs                          # 用 template.json（macOS 語音）產生 index.html
node templates/pov-tabs/scripts/build.mjs --config <file>          # 用其他設定檔
templates/pov-tabs/node_modules/.bin/hyperframes preview templates/pov-tabs --port 3030
node --test templates/pov-tabs/scripts/build.test.mjs
```

## 設定

| 欄位 | 說明 |
| --- | --- |
| `pov` | 上方的 POV 句子，`{}` 內變成強調色 |
| `scenes[0]`（`tabs`） | `say` 2–4 句；`tabs` 每個分頁的 `title`、`url`、`prompt`（那頁的對話）、`color`（分頁圖示底色，白字要看得清楚，對比至少 4.5:1）；`more` 只開分頁不點開的額外分頁標題；`placeholder` 輸入框提示字 |
| `scenes[1]`（`models`） | `say` 1–3 句；`url`、`tab`（收成一個分頁時的標題）、`ui`（YouMind 首頁文字）、`menu`（`models` 推薦模型的 `name`、`by`、`tag`、`credits`，`moreModels`，`autoNote`），欄位和 every-job 相同 |
| `scenes[2]`（`end`） | `text`（`{}` 內變成強調色），`say` 可留空 |
| 最上層 | `lang`、`voice`、`music`、`sfx`、`colors`（`accent`、`highlight`、`bg`、`frame`） |

## 旁白怎麼對到畫面

- 第一段：第 1 句在第一個分頁打字送出，之後每句點開下一個分頁；最後一句時，剩下的分頁一個個冒出來被點開，接著 `more` 的分頁繼續塞進分頁列，分頁越擠越窄（像 Chrome）。
- 第二段：第一句開始時整個 YouMind 視窗先停一下，再推近輸入框、點「Auto ▾」；推薦模型在最後一句結束前依序亮起，最後點「More models」打開子選單。
- 每句旁白一段字幕，逐字出現；字幕不會跨段。

## 旁白、音效與字型

旁白規則和其他模板相同（`voice.engine: "tts"` 加 `voice.refAudio` 複製同一個聲音，角色在 repo 根目錄的 `roles/`）。點擊用共用的 `click` 音效，新分頁是 `tick`，收分頁是 `whoosh`，結尾卡是 `ding`。字型是 HyperFrames 內建的 Inter（日文 Noto Sans JP）。
