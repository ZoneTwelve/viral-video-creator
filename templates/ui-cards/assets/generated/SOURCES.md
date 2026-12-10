# 範例素材來源（v3 黏土版）

範例裡的圖示、吉祥物、角色和字標，全部是用 Codex ImageGen（`~/.local/bin/codex exec` 內建生圖，`scripts/clay.py`）為這個模板新畫的黏土玩具，不是從參考片裁下來的。v1/v2 用的參考片裁圖（`assets/sample/`）已經刪除。

- **沒有真的品牌標誌。** OpenAI、Anthropic、Google／Gemini、xAI、GitHub、Gmail／Google 日曆、Claude 這些位置用的是原創的黏土小物件，只用顏色和形狀暗示（例如四色小球、信封加日曆、分支小圓章），名稱用文字寫在卡片上。要用真的標誌，請換成自己有權使用的檔案（路徑寫在 `template.json`）。
- 範例內容的 App 名稱（Grok Bot、Muse、dots、Claude Duet 和 Open 系列）是參考片的示範內容；圖示是原創黏土造型，不是這些產品的真實圖示。
- 生成方式：同一張定稿圖（`raw/lock-1.png`，四個開源版角色）當風格參考，提示詞最後原文貼上 `DESIGN.md` 的 STYLE BLOCK。畫在純洋紅底 `#E60297` 上，用 `scripts/clay.py cut` 去背、切格、修邊。每一次呼叫的提示詞、秒數、張數和結束狀態都在 [GENERATION-LOG.md](GENERATION-LOG.md)。

| 檔案 | 是什麼 | 來自 |
| --- | --- | --- |
| `open-duet.png` | OpenDuet：天藍黏土機器人，深藍耳罩（也當收件匣和核准卡的吉祥物） | `raw/lock-1.png`（定稿） |
| `open-bot.png` | OpenBot：紫到天藍的大理石紋黏土球 | `raw/lock-1.png` |
| `open-muse.png` | OpenMuse：焦糖色黏土水豚（也當 swap 場景的大吉祥物） | `raw/lock-1.png` |
| `open-dots.png` | OpenDots：淡紫黏土小幽靈 | `raw/lock-1.png` |
| `grok-bot.png`、`muse.png`、`dots.png`、`claude-duet.png` | 四個原版 App 的原創黏土圖示 | `raw/apps-*.png` |
| `bot-1.png`–`bot-4.png` | OpenDots 團隊：紫星星圍巾、藍色耳機、綠芽梨形、橘色口袋 | `raw/team-*.png` |
| `openai.png`、`anthropic.png`、`gemini.png`、`xai.png`、`unbiased.png`、`cloud.png`、`github.png`、`gmail-calendar.png`、`claude-mark.png` | 供應商、登入、郵件、貼文頭像的原創黏土記號（`gemini.png` 也當 Google 登入鈕） | `raw/marks-*.png` |
| `shared-screen.png` | 擠在同一個螢幕裡的七個黏土小角色 | `raw/pile-*.png` |
| `dots-logo.png` | 「dots」黏土字 | `raw/wordmark-*.png` |

`raw/` 是 Codex 原圖、事件紀錄和總覽圖（`raw/contact-sheet.jpg`），不會被 `index.html` 用到。

## 範例旁白聲音

範例旁白用 `roles/en-us-male-tech-creator` 的複製聲，是從參考片講者（Instagram liamjohnston.ai）公開影片裡的聲音複製的**第三方聲音**，只是佔位、只能內部預覽。發佈任何用這個聲音做的影片之前，一定要取得講者本人同意，或換成自己的聲音。
