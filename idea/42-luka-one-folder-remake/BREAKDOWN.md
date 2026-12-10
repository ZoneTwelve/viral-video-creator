# 原片拆解：liamjohnston.ai「This one folder runs my whole business」

來源：`Video by liamjohnston.ai [DgqTDcnA60b].mp4`，67.7 s，720×1280，30 fps，英文，−14.1 LUFS。
切點的找法：ffmpeg 場景偵測（整格、上半內容區、下半主講人區分開跑），再逐格（30 fps）確認。台詞的時間軸用 Whisper large-v3-turbo 的逐字時間戳，字幕用 5 fps OCR 讀回。

版面代號：**分割大** = 上半內容、下半主講人整寬（頂邊約 y=626）；**分割小** = 上半內容、下半主講人縮成圓角卡片
（約 624 寬、頂邊約 y=940）；**整格內容** = 沒有主講人；**整格主講人** = 廣角，桌前筆電、紅色天花板都入鏡。
主講人一律是右手（畫面左）拿黑色手持麥克風、左手做手勢、白色椅子、深色直條木牆、紅色射燈、左側垂吊植物。
分割大和廣角的頭部大小幾乎一樣（約 190–206 px 高），所以分割版的主講人其實是同一個機位往下裁切的。

| # | 入–出 (s) | 版面 | 上方內容 | 主講人（景別、手勢、視線、身體） | 字幕 | 台詞原文 |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | 0.00–3.00 | 分割大 | 「Liam's OS」藍色資料夾圖示；2.3 硬切 Finder 視窗（75 items） | 胸上；開場左手食指朝上，1.0 張掌揮一下，2.0 雙手比劃；看鏡頭、微前傾 | 大字「> ONE FOLDER」＋反白「RUNS MY BUSINESS▌」（0.1 起，2.9 退格清掉） | This one folder runs my whole business. It |
| 2 | 3.00–8.00 | 分割小 | Finder 放大捲動 → 模糊轉場 → Figma「product-team-os · 31 skills」板，PM 游標陸續進來 | 小框；手勢小，7.4 左手指上；看鏡頭 | contains 75 / Claude skills / and Figma just / showed their / product managers / run on the / exact same / thing | contains 75 Claude skills and Figma just showed their product managers run on the exact same thing. |
| 3 | 8.00–10.27 | 分割大 | SKILL.md「Write a Reel script (V2 chapters)」→ Finder → SKILL.md「Sort the brand inbox」 | 胸上；捏指、手掌開合；看鏡頭 | mine writes / scripts and / sorts my / agency's / clients | Mine writes scripts and sorts my agency's clients. |
| 4 | 10.27–14.47 | 整格內容 | Figma「PM OS」板，滿版彩色 PM 游標 → 13.0 拉遠，標「Figma · 2,000 people」 | — | theirs keeps / about 70 product / managers in sync / at a 2,000 → 大字「> 70 IN SYNC」＋反白「2,000-PERSON COMPANY▌」 | Theirs keeps about 70 product managers in sync at a 2,000-person company. |
| 5 | 14.47–17.30 | 分割小 | Claude 桌面版「Good afternoon」 | 小框；15.5 左手食指朝上；看鏡頭 | meanwhile / you're paying / for AI that / your team barely / opens | Meanwhile, you're paying for AI that your team barely opens. |
| 6 | 17.30–20.87 | 分割大 | product-team-os 清單 → 模糊背景上放大「whats-up」技能＋PM 頭像 | 胸上；雙手比劃，18.5 指上，19.5 張掌 | and the guy / who built theirs / uses this one / skill in it / six times a / day | And the guy who built theirs uses this one skill in it six times a day. |
| 7 | 20.87–21.90 | 整格主講人 | —（紅色天花板、筆電背面） | 廣角；雙手攤開提問；看鏡頭 | so what does / it do?（字幕壓在人身上） | So what does it do? |
| 8 | 21.90–24.90 | 分割大 | CLAUDE.md「PM OS — You are the PM's chief of staff」→ Session start | 胸上；雙手解釋；24.8 主講人淡出 | it's simply just / a rules file / and a memory / file about your / team, plus 31 | It's simply just a rules file and a memory file about your team. Plus 31 |
| 9 | 24.90–28.07 | 整格內容 | 3D 卡片飛入 → 清單反白「upgrade-product-team-os」→ product-team-os 卡片 | — | skills, and it / updates itself / every time you / open it | skills and it updates itself every time you open it. |
| 10 | 28.07–30.27 | 分割大 | /whats-up SKILL.md → 推近「Chief-of-staff briefing … live signals from Slack」 | 胸上；29.5 起左手食指朝上；看鏡頭 | that 6 times / a day skill / just reads his / Slack | That six times a day skill just reads his Slack. |
| 11 | 30.27–32.00 | 分割小 | Slack 頻道列表「archived today」 | 小框；手指朝上 | he archives 10 / channels a day | He archives 10 channels a day. |
| 12 | 32.00–34.57 | 整格內容 | /whats-up 黃便條「YOU OWE」→ 加粉便條「STILL UNDECIDED」 | — | so it tells / him who he / owes and what's / still undecided | So it tells him who he owes and what's still undecided. |
| 13 | 34.57–35.83 | 分割大 | product-team-os 模糊推近 → 卡片 | 胸上；雙手攤開 | which is handy / for one person | Which is handy for one person. |
| 14 | 35.83–39.17 | 整格內容 | Figma PM OS 板逐漸填滿 PM 標籤 | — | but the real / trick is how / they got 70 / people running / the same folder | But the real trick is how they got 70 people running the same folder. |
| 15 | 39.17–43.83 | 分割大 | 板 → 每人一格的私人角落網格 → workspace：config.yaml / memory.yaml / private | 胸上；雙手比劃、數數 | first they put / the whole team / in one folder / and gave each / person a private / corner for their / own stuff | First, they put the whole team in one folder and gave each person a private corner for their own stuff. |
| 16 | 43.83–45.57 | 整格主講人 | 44.4 起上方疊 product-team-os 資料夾圖示 | 廣角；44.5 左手食指朝上指圖示；看鏡頭 | but the folder / wasn't the hard / part | But the folder wasn't the hard part. |
| 17 | 45.57–48.33 | 分割大 | product-team-os 技能清單，游標點選 | 胸上；雙手比劃 | picking the / skills was / because they / started with way / too many, about | Picking the skills was. Because they started with way too many. About |
| 18 | 48.33–49.93 | 分割小 | product-team-os「~1,000 skills」 | 小框；手勢小 | a thousand by / his count | a thousand by his count. |
| 19 | 49.93–53.27 | 整格內容 | 3D 透視的一千格技能網格，PM 游標散落 | — | so they handed / it to every / product manager / at an offsite / with one job | So they handed it to every product manager at an offsite with one job. |
| 20 | 53.27–53.97 | 整格主講人 | — | 廣角；左手食指在臉旁 | to roast it | To roast it. |
| 21 | 53.97–56.73 | 分割大 | 彩色網格 → 大半被刪光 → product-team-os 卡片 | 胸上；雙手攤開、掌心朝下一劃 | the weak ones / got cut, and / that's how they / landed on 31 | The weak ones got cut and that's how they landed on 31. |
| 22 | 56.73–58.60 | 分割小 | Claude「Good afternoon」 | 小框；雙手攤開 | you don't need / another ai app / for your team | So you don't need another AI app for your team. |
| 23 | 58.60–61.03 | 整格內容 | Liam's OS 資料夾放大，技能資料夾一個個掉進去 | — | you need one / folder with the / right skills in / it | You need one folder with the right skills in it. |
| 24 | 61.03–62.10 | 整格內容 | product-team-os 卡：CLAUDE.md / workspace/memory.yaml / skills | — | i built a / starter version | I built a starter version |
| 25 | 62.10–65.17 | 整格內容 | 「Team Folder」資料夾，CLAUDE.md、memory.md、skills 飛入 → catch-up、skills 資料夾 | — | with the same / setup plus the / catch-up skill / that tells you / what you owe | with the same setup. Plus the catch-up skill that tells you what you owe. |
| 26 | 65.17–67.71 | 分割大 | Team Folder 圖示 | 胸上；左手食指朝上 → 雙手攤開 | 大字「> COMMENT」＋反白「TEAM▌」→ 67.4「over to you」 | Just comment team and I'll shoot everything over to you. |

## 重點

- **開場鉤子**：第 0.1 秒就是大字「> ONE FOLDER / RUNS MY BUSINESS」，配上資料夾圖示、主講人舉手指。2.3 秒硬切到裡面的 75 個技能，5 秒內再搬出權威對照：「Figma 的 PM 也跑一樣的東西」。
- **段落**：① 鉤子＋我的 vs Figma 的（0–10.3）→ ② 落差：70 個 PM、兩千人公司 vs 你買了沒人用的 AI（10.3–17.3）→ ③ 懸念：一個技能一天用六次，「So what does it do?」（17.3–21.9）→ ④ 資料夾是什麼：rules＋memory＋31 skills，會自己更新（21.9–28.1）→ ⑤ /whats-up 技能：讀 Slack、列出欠誰／未決（28.1–35.8）→ ⑥ 真正的招：一個資料夾＋私人角落；難的是挑技能，從一千個 roast 到 31 個（35.8–56.7）→ ⑦ 結論：不用再買 app，要的是一個資料夾（56.7–61.0）→ ⑧ CTA：入門版＋catch-up 技能，留言 team（61.0–67.7）。
- **節奏**：26 個鏡頭，平均 2.6 s（0.7–5.0 s）。版面：分割大 10、分割小 5、整格內容 8、整格主講人 3。主講人在畫面上 44.5 s，純內容 23.2 s。內容區自己每 1–2 s 換一次（模糊甩動或推近轉場），所以實際體感更快。版面之間一律硬切，只有 #8→#9 淡出。說話約 165 wpm，句間幾乎不停頓。
- **字幕**：等寬字（像 JetBrains Mono，半粗），白字，前面一個灰色「>」，句尾白色方塊游標「▌」，停久會閃。整段一次出現，不逐字打。每段 2–3 個字（≤ 16 字元），跟著說話換。全小寫，專有名詞照原樣（Claude、Figma、AI、Slack），數字寫成阿拉伯數字（75、70、2,000、6、10、31）。位置跟版面走：分割大在 y≈540（內容和主講人之間），分割小在 y≈840，整格內容／整格主講人在 y≈1020。沒有反白、沒有關鍵字變色。
- **大字標題**（3 次：0.1–2.9、13.0–14.5、65.4–67.3）：粗體等寬字大寫，約 56 px。第一行白字、前面灰「>」，一個字一個字往上彈出；第二行黑字白底反白，白底由左往右刷出來，尾端有方塊游標。結束時退格清掉。
- **聲音**：只有人聲，沒有可辨識的音樂和轉場音效。句間只剩約 −31 dB、120 Hz 以下的低頻底噪（房間聲）。整體 −14.1 LUFS，true peak −0.3 dB。
- **結尾 CTA**：「Just comment team and I'll shoot everything over to you.」，大字「> COMMENT / TEAM」配 Team Folder 圖示，主講人回到分割大、手指朝上。最後 0.3 s 補一段小字「over to you」。
- **台詞和字幕對不上的地方**：Whisper 在 11.3 s 和 51.0 s 都很確定聽到「project manager(s)」（p≈1.0），但他自己的字幕兩處都寫「product」，5.6 s 那句也說「product」。重製一律用「product」，讓聲音和字幕一致。「reads his Slack」（Whisper 聽成 as，p=0.69）和「I built a starter version」照字幕和單句重聽的結果。
