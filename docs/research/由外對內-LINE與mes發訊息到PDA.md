# 由外對內：LINE／mes 發訊息到 PDA，技術上怎麼接

調查日期：2026-12-14（對應 issue #473，地圖 #465）

情境：辦公室的人在 LINE（群組裡 @智慧製造小助手，或一對一傳給小助手）或 mes 網頁打一段話，正在施工的師傅在 PDA（work 網頁，已是 PWA，走內網）上收到。

本文只回答「做不做得到、每條路的代價」，不決定要不要做，也不設計畫面。

標示方式：**事實**＝有來源（官方文件或本專案程式碼）；**推測**＝依事實推出來、沒有直接寫明；**不確定**＝要實測或問人才知道。

> 用詞：小助手已經有一個「mes 往 LINE 群組發訊息」的功能，方向跟本文相反。本文講的方向一律寫「發到 PDA」。

---

## 結論

做得到，三段都沒有卡死的技術障礙，但代價集中在兩個地方。第一，**LINE 端要改中繼站和輪詢程式**：中繼站現在只留群組文字、超過 60 秒就丟，一對一的訊息直接丟掉；而且群組翻譯會用掉同一則訊息唯一的 reply token，「已送出」要跟翻譯搶。第二，**PDA 端「螢幕關著也要響」只有 Web Push 做得到**，而 Web Push 要 PDA 能連到 Google 的推播服務（外網、Google Play 服務），這點現在不知道。只要求「螢幕亮著、畫面開著時幾秒內跳出來並響聲震動」，用現有架構加輪詢就做得到，幾乎不用新設備；要更即時可以加 Laravel Reverb（WebSocket），但要多養一支常駐程式和 nginx 設定。發話人對到員工目前沒有現成資料，要另外做綁定。分廠發做得到（螺絲廠／線材廠 PDA 本來就分得出來）；分區域、分機台、分個人要靠「這台 PDA 現在是誰在用、開著哪台機台」，只有在 PDA 停在那個人的報工畫面時才準。

---

## 1. LINE 端怎麼收

### 1-1 群組裡 @小助手，系統認得出來嗎？

- **事實**：群組訊息的 webhook 裡，文字訊息有 `mention.mentionees`。被點名的是收到 webhook 的這個機器人時，那一筆 `type` 是 `user`、`isSelf` 是 `true`。（LINE〈Receive messages〉）
- **事實**：中繼站已經把 `mentions`（含 `isSelf`、位置、userId）原樣轉給 Laravel（`laravel/cloudflare/field-issue-relay/src/index.js` 的 `toQueuedMessage`）。Laravel 的 `MentionMask` 也已經在用這些位置。
- **推測**：只有從 LINE 的 @ 選單點選小助手才會產生 mention 資料；手打「@小助手」不會。程式裡的註解也提到手打的提及分不出來。所以要嘛教大家用選單點，要嘛另外約定開頭關鍵字（例如「#PDA」）當備案。
- **推測**：群組裡任何人都能 @小助手。要擋「誰可以發到 PDA」，得靠下面 1-3 的發話人對應加白名單。

### 1-2 中繼站現在擋掉了什麼？要改哪裡？

- **事實**：中繼站只收「群組＋文字＋不是重送」的訊息（`isTranslatableEvent`），一對一聊天的訊息（`source.type` 是 `user`）不會進佇列。
- **事實**：佇列裡超過 60 秒的訊息會直接丟掉（`TRANSLATION_MAX_AGE_MS`），因為翻譯要趕 reply token 期限。`take()` 一次取出全部並刪掉。
- **事實**：Laravel 每 2 秒去中繼站拿一次（`app:translate-line-groups`，`POLL_INTERVAL_SECONDS = 2`），由 systemd 常駐。
- **推測（代價）**：要收「發到 PDA」的話，中繼站要：
  1. 一對一文字訊息也收；
  2. 這類訊息不能 60 秒就丟（Laravel 停機幾分鐘，訊息就不見了），要另一個佇列或另一種保存期限；
  3. Laravel 輪詢程式多一條分支：認出是「發到 PDA」→ 存進資料庫 → 送到 PDA → 回覆「已送出」。
  改動不大，沿用同一支 Worker、同一個 Durable Object 機制就好，不用新開對外入口。

### 1-3 跟群組翻譯搶 reply token

- **事實**：reply token 只能用一次，要在收到 webhook 後 1 分鐘內用。（LINE Messaging API reference，Send reply message）
- **事實**：群組有開翻譯時，現在的程式會把 @ 開頭那段拿掉、把剩下的話翻譯，並用 reply 回覆（`GroupTranslationPoller`、`MentionMask`）。
- **推測（代價）**：@小助手 的這則訊息如果照舊被翻譯，reply token 就被翻譯用掉，「已送出」回不了。要嘛「發到 PDA」的訊息不翻譯，要嘛把「已送出」和譯文併成同一則回覆。這是要先定的規則，不是技術障礙。

### 1-4 一對一傳給小助手：要先加好友嗎？

- **事實**：一對一聊天的訊息會送 message 事件到 webhook，可以回覆。（LINE〈Receive messages〉）
- **事實**：用 push 發給「沒加好友」或「加了又封鎖」的人會失敗。（LINE Messaging API reference，status codes）
- **事實**：業者不能限制使用者傳訊給官方帳號、也擋不掉這些 webhook。（LINE〈Development guidelines for corporate customers〉）
- **不確定**：沒加好友能不能直接開一對一聊天室傳訊、這時 reply 能不能送到。官方文件沒寫清楚。**推測**：實務上大家會先加好友才找得到聊天室，當成「要先加好友」來規劃比較保險。
- **推測**：一對一要能收，官方帳號後台的回應設定要讓 webhook 處理訊息（跟現在群組翻譯同一個 channel，應該已經開了 webhook）。

### 1-5 發話人怎麼對到公司的人？

- **事實**：webhook 只在使用者同意提供個人資料時才帶 userId；群組裡只有 iOS、Android 版 LINE 的人會帶。（LINE〈Get user IDs〉、Messaging API reference）
- **事實**：同一個人在不同 provider 底下 userId 不一樣。（LINE〈Get user IDs〉）
- **事實**：本專案目前沒有「LINE userId → 員工」的對照。只有群組翻譯記下的「這群最近講過話的人」（`group_translation_speakers`：LINE userId、LINE 顯示名稱、最後講話時間）。
- 可行做法（都是**推測**，代價由小到大）：
  - **A 款：只認 LINE 名稱**。不對員工，PDA 上顯示「LINE 名稱＋從哪個群組發」。最省事，但改名就認不出、擋不了冒用。
  - **B 款：mes 維護頁手動綁定**。從「最近講過話的人」清單挑一個 LINE 帳號，對到一位員工，順便勾「可以發到 PDA」。資訊室動手，不用寫新的 LINE 流程。
  - **C 款：一對一自助綁定**。使用者傳「綁定 工號」，系統發一組驗證碼到 mes 或 AD email，確認後綁定。人多時省人工，但多一套流程。
  - **D 款：LINE Login**。最正規，但要另開 LINE Login channel、做登入頁，這個需求用不到這麼重。
- **對不到人時**（推測）：沒 userId、或沒綁定的人發，可以直接用 reply 回「你還沒綁定，請找資訊室」，不送到 PDA。reply 不吃額度。

### 1-6 發出後用 reply 回「已送出」？

- **事實**：reply 不算每月推播額度；push 依「收到的人數」算則數。（LINE〈Messaging API pricing〉，舊研究 `research/line-messaging-api` 分支已整理）
- **事實**：Laravel 每 2 秒拿一次訊息，現在翻譯就是在 50 秒內回覆。
- **推測**：「收到 → 存檔 → 回已送出」只要幾秒，1 分鐘內一定回得到。但「已送出」只代表系統收下，不代表 PDA 已經有人看到。要回報「幾台已看到」只能晚點用 push（在群組裡依人數計則），或請發話人到 mes 看。
- **推測**：在群組裡的「已送出」所有人都看得到，等於順便告訴大家發了什麼；介意的話建議一對一發。

### 1-7 這段的延遲

- **不確定**：LINE 送 webhook 到中繼站要多久，官方沒保證。**推測**：一般是秒級。
- **事實**：Laravel 端最多再等 2 秒。之後的延遲看第 2 節 PDA 怎麼收。

---

## 2. PDA 端怎麼即時收

### 2-1 前提：PDA 的網路與 https

- **事實**：正式環境 work 走 https，憑證是公司內部根憑證簽的；ADR-0013 的實測 PDA 信任這張根憑證，能用網頁錄影（Android 10、Chrome 157）。（`work/docs/adr/0013-field-issue-video-web-recording-720p.md`）
- **事實**：Service Worker、Push API、Notifications API、Screen Wake Lock 只能在安全連線（https）用；SSE（EventSource）、WebSocket、Vibration 不在這份限制清單上。（MDN〈Features restricted to secure contexts〉）
- **推測**：沒信任內部根憑證的 PDA，Service Worker 跟 Web Push 都不能用（PWA 本身也裝不起來）。這些 PDA 只能用輪詢或 WebSocket。
- **事實**：頁面是 https 時，WebSocket 要走 `wss://`（**推測**：混合內容會被擋；Reverb 文件也建議由 nginx 處理 TLS 再轉給 Reverb）。
- **不確定**：PDA 連的廠內 Wi-Fi 能不能上外網、能不能連到 Google 推播服務。要問資訊室或拿一台實測。

### 2-2 四種做法

**做法一：定時輪詢（現有架構就能做）**

- **事實**：work 已經大量用 TanStack Query 的 `refetchInterval`（例如機台佔用每 30 秒）。TanStack 預設在分頁到背景時**不**輪詢（`refetchIntervalInBackground` 預設關），回到前景時會重抓。（TanStack Query 文件、`work/src/modules/working/composables/useMachineContext.ts`）
- **推測**：延遲＝輪詢間隔。每 10～15 秒一次，最慢 15 秒。60 台 PDA 每 15 秒一次，約每秒 4 個小請求，對現有 Laravel 負擔很小。
- **事實**：Chrome 對隱藏頁面的計時器每秒最多跑一次；隱藏超過 5 分鐘再降到每分鐘一次。（Chrome〈Heavy throttling of chained JS timers〉）頁面被凍結時計時器和網路回呼都不跑。（Chrome〈Page Lifecycle API〉）
- 代價：不用新設備、不用新常駐程式；只要一支「給我新訊息」的 API 加一張訊息表。

**做法二：SSE（伺服器一直開著連線往下推）**

- **事實**：不用 https 也能用；沒走 HTTP/2 時，同一個瀏覽器對同一個網域最多 6 條 SSE 連線。（MDN〈EventSource〉）
- **推測（代價）**：正式機是 nginx＋php-fpm。每條 SSE 連線會一直佔住一個 php-fpm 程序，60 台 PDA 就是 60 個程序被長期佔走，會排擠報工、看板的正常請求。而且 PHP 端還是要自己一直查資料庫，等於把輪詢搬到伺服器上。對這個架構不划算。

**做法三：WebSocket（Laravel Reverb）**

- **事實**：Reverb 是 Laravel 官方的 WebSocket 伺服器，用 `php artisan install:broadcasting` 安裝；用 `php artisan reverb:start` 跑成常駐程式（預設 `0.0.0.0:8080`），文件建議交給 Supervisor 這類程式顧著；程式碼改了要 `reverb:restart`；前面用 nginx 反向代理 `/app`、`/apps`，TLS 由 nginx 處理。單台 1,000 條連線以下用預設的 `stream_select` 就夠。（Laravel 12〈Reverb〉）
- **事實**：本專案現在沒有裝 broadcasting、Reverb、Echo；`.env.example` 的 `BROADCAST_CONNECTION=log`；佇列預設 `database`。（`laravel/composer.json`、`laravel/.env.example`、`laravel/config/queue.php`）
- **推測**：延遲約 1 秒內。PDA 數量（幾十台）離上限很遠。
- **推測（代價）**：
  - 正式機多一支 systemd 常駐程式（比照群組翻譯的 `line-group-translation.service`），每次部署都要重啟。
  - nginx 加一段 WebSocket 反向代理。
  - Laravel 加 broadcasting 設定與套件；work 加 Laravel Echo（pusher-js）。
  - 背景時照樣會斷：Chrome 建議頁面隱藏或凍結時關掉 WebSocket（〈Page Lifecycle API〉），所以螢幕關著一樣收不到，要靠重連後補抓。

**做法四：Web Push（經瀏覽器的推播服務）**

- **事實**：Push API 讓網頁在背景、甚至沒開著時也收得到訊息，收到時瀏覽器會叫醒 Service Worker。（MDN〈Push API〉）
- **事實**：推播服務由瀏覽器決定，開發者不能選。Chrome 只接受「一定會顯示通知」的訂閱（`userVisibleOnly: true`），實際上也要 VAPID 金鑰。（web.dev〈Subscribing a user〉）
- **事實**：推播服務會把訊息保留到 TTL 到期；裝置連不上時，TTL 內連上再送，過期就丟。（web.dev〈The Web Push Protocol〉）
- **事實**：Firebase 推播（FCM）要裝置能連外，防火牆要開 TCP 5228、5229、5230、443；NAT 的閒置逾時建議至少 30 分鐘。（Firebase〈Configure your network for FCM〉）
- **推測**：Android 版 Chrome 的推播走 Google 的 FCM，需要 PDA 有 Google Play 服務。工業 PDA 有些沒有，要查機型。
- **推測**：Laravel 要能對外連到推播服務網址（現在已經能對外打 LINE API，應該沒問題），另外要裝 PHP 的 Web Push 套件、產生 VAPID 金鑰、存每台 PDA 的訂閱資料。
- **推測**：每台 PDA 要允許一次通知權限（設定時做一次）。
- **推測**：延遲通常幾秒；Android 省電模式下一般優先度的推播可能被延後，送出時要標高優先度（`Urgency: high`）。

### 2-3 螢幕關著、停在報工頁、能不能響聲震動？

| 情況 | 輪詢／WebSocket | Web Push |
|---|---|---|
| 螢幕亮著、work 開在前景（不管哪一頁） | 收得到。**推測**：接收程式放在整個 App 最外層，不綁在某一頁，報工頁也收得到 | 收得到（通知列＋可同時在畫面上跳窗） |
| 螢幕關著、或切到別的 App | 收不到。**事實**：隱藏頁面計時器被限速、凍結後完全不跑 | 收得到，以系統通知顯示 |
| 打開螢幕回到 work | **推測**：TanStack 回到前景會重抓，幾秒內補出來 | 通知已在通知列 |
| 響聲 | **事實**：自動播放聲音要「這次開頁後使用者點過畫面」（sticky activation）。**推測**：PDA 一直有人在點，通常成立；剛重開、還沒人碰過時不會響 | **事實**：`showNotification` 可設 `vibrate`、`silent`；**推測**：鈴聲跟震動實際照 Android 系統的通知設定 |
| 震動 | **事實**：`navigator.vibrate()` 也要 sticky activation，且不是每個瀏覽器都支援（MDN） | 同上 |
| 一直留在畫面上 | 自己做跳窗即可 | **事實**：`requireInteraction: true` 讓通知不自動消失（MDN） |

- **推測**：只想解決「螢幕關著」的另一條路，是用 Screen Wake Lock 讓螢幕不關（要 https，**事實**）。代價是耗電，現場 PDA 的電池撐不撐得住不確定。

### 2-4 比較表

| | 做法一：輪詢 | 做法二：SSE | 做法三：WebSocket（Reverb） | 做法四：Web Push |
|---|---|---|---|---|
| 延遲（前景） | 等於輪詢間隔，例如 ≤15 秒 | 約 1 秒（推測） | 約 1 秒（推測） | 通常幾秒（推測） |
| 螢幕關著／切走 | 收不到，亮螢幕後補 | 收不到 | 收不到，重連後補 | **收得到** |
| 響聲／震動 | 前景可，要使用者點過畫面 | 同左 | 同左 | 照系統通知設定 |
| 要 https | 不用 | 不用 | 不用（但頁面是 https 就要 wss） | **要**，且 PDA 要信任內部根憑證 |
| 要外網 | 不用 | 不用 | 不用 | **要**：PDA 連 FCM（5228–5230、443），推測還要 Google Play 服務 |
| 後端新東西 | 一張訊息表＋一支 API | 同左，但每條連線佔一個 php-fpm | Reverb 常駐程式、nginx 代理、broadcasting 套件、前端 Echo | Web Push 套件、VAPID 金鑰、訂閱資料表、Service Worker 推播處理 |
| 主要風險 | 最慢等一個間隔 | 擠爆 php-fpm（推測） | 多一支要顧的常駐程式 | 廠內網路／PDA 機型不一定能用 |

- **推測**：四種不互斥。常見組合是「前景用輪詢或 WebSocket＋背景用 Web Push」，Web Push 不能用的 PDA 退回只有前景。

---

## 3. mes 端

- **推測**：發送頁就是一個表單（內容、發給誰），打一支新的 Laravel API 存進同一張訊息表，之後的送法跟 LINE 進來的一樣。沒有技術障礙。
- **事實**：mes 已經有登入，發話人直接就是登入的人，不用像 LINE 那樣做對應。
- 要注意（**事實**，專案規範）：新 API 要同步更新 OpenAPI，前端型別從文件產生（`.claude/rules/openapi-contract.md`）。

---

## 4. 分給誰

**先講前提（事實）**：PDA 沒有「裝置身分」。系統不知道這是第幾台 PDA，只知道畫面上現在是誰、開著什麼。

| 分法 | 做不做得到 | 怎麼分、代價 |
|---|---|---|
| **分廠** | 做得到 | **事實**：只有線材廠的 PDA 會記廠別（`localStorage` 的 `field-issue-device-plant`，獨立回報頁第一次用時選）；螺絲廠的 PDA 不記，只要開的是報工頁就一律算螺絲廠（`STANDALONE_PLANTS` 只有線材廠、`WORK_PAGE_PLANT` 是螺絲廠）。**推測**：PDA 收訊息時帶上「記的廠別，沒有就是螺絲廠」即可分。缺點：清掉瀏覽器資料就要重選；辦公室電腦開報工頁也會被當成螺絲廠 PDA |
| **分區域** | 有條件 | **事實**：機台有區域（`ta_eci001`），區域以 mes 機台歸類頁為準（#452）。**推測**：PDA 開著某人的報工頁時，知道他現在做哪幾台機台，就能推出區域；但準備頁、獨立回報頁不知道。另一條路是比照廠別，讓每台 PDA 第一次設定「我在哪一區」，代價是多一個設定、PDA 被拿到別區就不準 |
| **分機台** | 有條件 | **推測**：同上，只有 PDA 停在有那台機台的報工畫面時才知道。後端則知道「現在誰在哪台機台上工」（有進站沒出站的報工） |
| **分個人** | 有條件 | **推測**：後端可以查「這個人現在有沒有在上工、在哪台」；PDA 端只有在那個人的報工畫面開著時才對得上。他沒在任何 PDA 上時，只能先存成未讀，等他刷工牌進站再跳出來 |
| **全部 PDA** | 做得到 | 最簡單 |

- **推測**：用 Web Push 時，每台 PDA 的訂閱是跟著裝置走的，可以在訂閱時記下廠別（或區域）標籤，伺服器照標籤挑要推的 PDA；分個人、分機台還是要靠「畫面上是誰」，推播很難做得準。

---

## 5. 代價總表（粗估，全部是推測）

| 項目 | 最小可行（LINE＋mes → 前景輪詢、分廠） | 加碼 |
|---|---|---|
| 中繼站 | 收一對一、另開不會 60 秒就丟的佇列 | — |
| Laravel | 訊息表、mes 發送 API、PDA 取訊息 API、輪詢程式多一條分支、LINE 帳號綁定 | Reverb 常駐程式；或 Web Push 套件＋訂閱表 |
| work | App 最外層的收訊息跳窗＋聲音／震動 | Echo；或 Service Worker 推播處理＋通知權限設定流程 |
| mes | 發送表單；LINE 帳號綁定（B 款）維護頁 | 已讀狀況頁 |
| 正式機 | 無新常駐程式 | Reverb 要多一支 systemd＋nginx 設定；Web Push 要廠內網路放行 FCM |
| LINE 額度 | 不吃（收訊息、reply 都免費） | 要在群組回報「幾台已看到」才會吃 push 額度 |

---

## 6. 還需要人去問或實測的事（不確定）

1. 廠內 Wi-Fi 上的 PDA 能不能連外、能不能連 FCM（5228–5230、443）。
2. 現場 PDA 機型有沒有 Google Play 服務。
3. 每台 PDA 都信任公司內部根憑證了嗎（ADR-0013 只測了 1～2 台）。
4. 沒加好友時一對一聊天能不能傳訊、能不能收到 reply。
5. 正式機 nginx 有沒有開 HTTP/2（影響 SSE 連線數，若不走 SSE 可忽略）。

---

## 來源

LINE（官方）
- [Receive messages (webhook)](https://developers.line.biz/en/docs/messaging-api/receiving-messages/)：被 @ 時 `isSelf`、一對一 message 事件、follow／unfollow
- [Messaging API reference](https://developers.line.biz/en/reference/messaging-api/)：reply token 一次性、1 分鐘內；mentionee 欄位；群組 userId 只在 message 事件且只有 iOS／Android；push／取得資料對非好友失敗
- [Get user IDs](https://developers.line.biz/en/docs/messaging-api/getting-user-ids/)：沒同意就沒有 userId；不同 provider userId 不同
- [Group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/)：一個群組同時只能有一個官方帳號
- [Messaging API pricing](https://developers.line.biz/en/docs/messaging-api/pricing/)：reply 不計額度、push 依人數計
- [Development guidelines for corporate customers](https://developers.line.biz/en/docs/partner-docs/development-guidelines/)
- 本 repo 舊研究：`research/line-messaging-api` 分支 `docs/research/LINE-Messaging-API-問題回報可行性.md`

網頁平台
- MDN：[Features restricted to secure contexts](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts)
- MDN：[Push API](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)
- MDN：[ServiceWorkerRegistration.showNotification()](https://developer.mozilla.org/en-US/docs/Web/API/ServiceWorkerRegistration/showNotification)
- MDN：[Vibration API](https://developer.mozilla.org/en-US/docs/Web/API/Vibration_API)
- MDN：[User activation](https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/User_activation)
- MDN：[EventSource](https://developer.mozilla.org/en-US/docs/Web/API/EventSource)
- Chrome：[Page Lifecycle API](https://developer.chrome.com/docs/web-platform/page-lifecycle-api)
- Chrome：[Heavy throttling of chained JS timers (Chrome 88)](https://developer.chrome.com/blog/timer-throttling-in-chrome-88)
- web.dev：[Subscribing a user](https://web.dev/articles/push-notifications-subscribing-a-user)
- web.dev：[The Web Push Protocol](https://web.dev/articles/push-notifications-web-push-protocol)
- Firebase：[Configure your network for FCM](https://firebase.google.com/docs/cloud-messaging/network-configuration)
- TanStack Query：[useQuery reference](https://tanstack.com/query/latest/docs/framework/react/reference/useQuery)

Laravel
- [Laravel 12：Reverb](https://laravel.com/docs/12.x/reverb)

本專案程式碼與文件
- `laravel/cloudflare/field-issue-relay/src/index.js`（中繼站：webhook、待翻譯佇列）
- `laravel/app/Services/GroupTranslation/GroupTranslationPoller.php`、`MentionMask.php`、`GroupTranslationSpeakers.php`
- `laravel/app/Console/Commands`（`app:translate-line-groups`，每 2 秒）、`laravel/docs/deploy/line-group-translation.service`
- `laravel/composer.json`、`laravel/.env.example`、`laravel/config/queue.php`
- `mes/docs/adr/0028-group-translation-on-prem-llm-via-polling.md`、`mes/CONTEXT.md`（群組翻譯、翻譯服務）
- `work/CONTEXT.md`（問題回報、廠、跨廠人員）、`work/docs/adr/0013-…`、`work/docs/adr/0014-…`
- `work/src/modules/fieldIssueReport/lib/constants.ts`、`utils/devicePlant.ts`、`composables/useDevicePlant.ts`
- `work/src/modules/working/composables/useMachineContext.ts`、`work/vite.config.js`（VitePWA）
