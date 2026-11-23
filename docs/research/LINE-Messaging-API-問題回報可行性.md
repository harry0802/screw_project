# LINE Messaging API 推「問題回報」到主管群組：可行性調查

調查日期：2026-11-23（對應 issue #363）

情境：PDA 報工系統的「問題回報」（文字＋照片＋短影片）想透過 LINE Messaging API 推進主管的 LINE 群組。後端是公司內網的 Laravel，可以主動對外連 HTTPS。打算先用免費方案試辦，確認有用再買付費方案。

資料來源只採 LINE Developers 官方文件和 LINE Biz-Solutions 台灣官網。沒有官方明文、靠推論得出的地方，都標了 **推測**。

---

## 結論

- **「後端打 API，所以在內網沒關係」這個想法不成立。** 推送 API 只收 JSON，圖片和影片只能用網址帶過去，官方沒有上傳檔案到訊息的 API。所以圖片、影片（含預覽圖）一定要放在**外網連得到的 HTTPS 網址**，憑證要是一般 CA 簽發的。
- **想拿到群組 ID，一定要有對外的 webhook。** groupId 只會出現在 LINE 送來的 webhook 事件裡，webhook 網址也必須是公開 HTTPS，不能用自簽憑證。這個入口至少在「把 bot 拉進群組、記下 groupId」那段時間要開著。
- **計費算人頭，不算 API 呼叫次數。** 推送到群組時，群組裡有幾個人就算幾則。同一次推送裝 1 到 5 個訊息物件，都只算一次。用回覆（Reply）送是免費的，但要先有人在群組裡講話才拿得到回覆用的憑證，主動通報用不上。
- **台灣方案（2026/11/1 起）：** 輕用量 0 元，每月 200 則；中用量 1,000 元，每月 3,000 則，不能加購；高用量 1,400 元，每月 6,000 則，超量每則 0.2 元。以上都未稅。
- **20 人群組、每件回報打包成一次推送（文字＋圖＋影片）就算 20 則。** 免費方案每月約 **10 件**，中用量約 **150 件**，高用量含在月費內的約 **300 件**，超過後每件約 4 元。如果拆成 3 次推送，件數只剩 1/3。
- **免費額度用完不會扣錢，會直接發不出去。** API 回 429（You have reached your monthly limit.），試辦時程式要處理這個錯誤。
- **影片限制：** 只收 mp4，最大 200 MB，存放的主機要支援 HTTP Range 請求，另外要附一張 JPEG／PNG、1 MB 以內、長寬比和影片一致的預覽圖。官方沒寫影片長度上限。圖片限 JPEG／PNG，最大 10 MB。
- **網址要一直能連，不能只撐一下。** 官方指出收件人越多，存放媒體的主機被連的次數就越多，代表收件人打開時才去抓。官方也沒有保證 LINE 會幫忙保存多久。所以不要用幾分鐘就過期的簽章網址，要保留到大家不再需要看為止。

**建議：** 媒體放到外網的物件儲存，或放在 DMZ 的反向代理，只開放 `/line-media/{隨機 token}` 這一條路；webhook 也走同一個對外入口。試辦期每件回報打包成一次推送。

---

## 1. 台灣 LINE 官方帳號方案（2026/11/1 起）

來源：[LINE 官方帳號 2026 價格方案調整公告](https://tw.linebiz.com/column/LINEOA-2026-Price-Plan/)（LINE Developers 的計價頁就是把台灣方案連到這個 LINE Biz 頁面：[Messaging API pricing](https://developers.line.biz/en/docs/messaging-api/pricing/)）

| 方案 | 月費（未稅） | 每月免費訊息 | 加購 |
|---|---|---|---|
| 輕用量 | 0 元 | 200 則 | 不可加購 |
| 中用量 | 1,000 元（原 800） | 3,000 則 | 不可加購，要多發得升級高用量 |
| 高用量 | 1,400 元（原 1,200） | 6,000 則 | 可加購，累進計價 |

高用量的加購價：當月加購第 1 到 50,000 則，每則 0.2 元；第 50,001 則起，每則 0.15 元。免費的 6,000 則用完之後才開始算加購。

- 公告原文：「新版價格方案預計自 2026 年 11 月 1 日起生效……輕用量方案月費與各方案免費訊息則數則維持不變。」
- 同一頁列出的「免付費」訊息類型有：加入好友的歡迎訊息、一對一聊天訊息、自動回應訊息、AI 自動回應訊息、Messaging API 的 Reply API。
- 注意：[FAQ「訊息費用的計價方式？」](https://tw.linebiz.com/faq/oa-price/message-price-list/)內文還寫中用量月費 800 元，但頁首已標註「價格方案將於 2026/11/1 起調整」。以公告頁為準。
- 公告也提到，管理後台在 2026/11/24 早上 8 點到 11/25 之間維修，這段期間無法「新購、升級或降級方案」。如果剛好這幾天要升級，要避開。

## 2. 群組推送算 1 則還是 N 則？群發（multicast）呢？回覆免費嗎？

來源：[Messaging API pricing](https://developers.line.biz/en/docs/messaging-api/pricing/)

- **算 N 則，N 是人數。** 官方原文：「The number of messages is counted by the number of people you send a message to. Suppose you send a push message with four message objects in a single request to a chatroom with five people. Here, the number of messages sent is five.」
  - 官方舉的例子是「5 人的聊天室」，推一次就算 5 則。套到群組也是看人數。
  - **推測**：N 用的是推送當下的群組成員數，而且不含官方帳號自己。成員數可以用 [Get number of users in a group chat](https://developers.line.biz/en/reference/messaging-api/#get-members-group-count) 查，這支 API 回傳的數字本來就不含官方帳號。
- **multicast 群發不能用在群組。** [Group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/) 原文：「You can't send multicast messages to multiple users in group chats and multi-person chats.」所以送到群組只能用 push，或用 reply。
- **會算進額度的：** push、multicast、broadcast、narrowcast。**不算的：** reply（回覆訊息）。
- **回覆免費，但幫不上主動通報。** 回覆要用 webhook 事件附的回覆憑證（reply token）。這個憑證只能用一次，而且要在收到事件後 1 分鐘內用掉（[Send reply message](https://developers.line.biz/en/reference/messaging-api/#send-reply-message)）。也就是說，要先有人在群組裡講話，bot 才能免費回。從 PDA 主動發起的通報拿不到憑證，只能走 push。
- **讀取中動畫（Loading animation）跟這個需求無關。** 它只能用在一對一聊天，不能指定群組（[Display a loading animation](https://developers.line.biz/en/docs/messaging-api/use-loading-indicator/)），而且也不是在送內容。
- **傳給封鎖帳號的人、或不存在的使用者，不計數。**

## 3. 試算：20 人群組，每件回報＝1 段文字＋1 張圖＋1 段影片

規則依據：「The number of message objects in a request doesn't affect the number of messages sent.」一次推送最多可以放 5 個訊息物件（[Send push message](https://developers.line.biz/en/reference/messaging-api/#send-push-message) 的 `messages` 寫「Max: 5」）。

| 送法 | 每件回報耗用 | 輕用量（200） | 中用量（3,000） | 高用量（6,000） |
|---|---|---|---|---|
| **A 款：打包成 1 次推送**（3 個物件） | 20 則 | **10 件／月** | **150 件／月** | 300 件／月，超過後每件 20 × 0.2 = **4 元** |
| B 款：拆成 3 次推送 | 60 則 | 3 件／月 | 50 件／月 | 100 件／月，超過後每件 12 元 |

- 一件回報如果有好幾張照片：文字＋最多 4 個媒體，一次推送裝得下，仍算 20 則。超過 5 個物件就得分兩次推送，變成 40 則。
- **推測**：「最便宜的付費方案」照字面是中用量（1,000 元，150 件）。但它不能加購，額度用完當月就發不出去。如果主管群組要靠這個抓即時異常，用高用量（1,400 元，300 件，超過也只是多付錢、照樣發得出去）比較不會在月底斷訊。
- 額度用完時 API 回 `429 Too Many Requests`，訊息是「You have reached your monthly limit.」，那則訊息不會送出（[Messaging API reference：status codes／error messages](https://developers.line.biz/en/reference/messaging-api/#status-codes)）。可以用 [Get number of messages sent this month](https://developers.line.biz/en/reference/messaging-api/#get-consumption) 和 [Get the target limit for sending messages this month](https://developers.line.biz/en/reference/messaging-api/#get-quota) 先查剩餘額度。

## 4. Bot 能加進現有群組嗎？groupId 怎麼拿？webhook 要對外嗎？

- **可以加進群組，但要先打開設定。** 到 LINE Developers Console，進該 channel 的 Messaging API 分頁，打開「**Allow bot to join group chats**」，這個設定預設是關的。另外，一個群組同時只能有一個官方帳號（[Group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/)）。
  - **推測**：如果主管群組裡已經有別的官方帳號，就得先把它移出群組，或另開一個群組。
- **groupId 從 webhook 事件拿：**
  - bot 被邀進群組時，LINE 會送一個 join 事件到 webhook（[Join event](https://developers.line.biz/en/reference/messaging-api/#join-event)：「For group chats: A join event is sent when a user invites your LINE Official Account.」），事件的 `source.groupId` 就是群組 ID。
  - 之後群組裡任何人講話，產生的 message 事件也會帶 `source.groupId`。
  - 推送時把 `to` 填 groupId 就好（[Group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/)）。
- **webhook 一定要對外公開：**
  - 官方原文：「The webhook URL must use HTTPS and have an SSL/TLS certificate issued by a certificate authority widely trusted by general web browsers. Self-signed certificates aren't permitted.」（[Build a bot](https://developers.line.biz/en/docs/messaging-api/building-bot/)）
  - LINE 平台送 webhook 的 IP 不公開，官方建議用簽章驗證，而不是用 IP 白名單擋（[LINE Developers FAQ](https://developers.line.biz/en/faq/)：「the IP address of the LINE Platform from which the webhook request is sent isn't disclosed」）。
  - **推測**：Console 和 API 都沒有「列出 bot 所在群組」的功能（Messaging API reference 的端點清單裡找不到），所以至少在拉 bot 進群組那一刻，webhook 必須在線。
  - **推測**：只為了拿一次 groupId，可以先臨時開一個對外 tunnel（例如 Cloudflare Tunnel），或放一個極小的外部接收程式，把 groupId 記下來之後再關掉。之後只用 push 的話，平常可以不開 webhook。代價是收不到「bot 被踢出群組」這類事件。

## 5. 圖片／影片的限制：一定要公開 HTTPS 網址嗎？能不能直接上傳檔案？

來源：[Messaging API reference：Image message／Video message](https://developers.line.biz/en/reference/messaging-api/#image-message)、[Message types](https://developers.line.biz/en/docs/messaging-api/message-types/)

| 項目 | 圖片 | 影片 |
|---|---|---|
| 原檔網址 `originalContentUrl` | HTTPS（TLS 1.2 以上），JPEG／PNG，最大 10 MB，網址最長 2000 字元 | HTTPS（TLS 1.2 以上），**mp4**，最大 **200 MB**，網址最長 2000 字元 |
| 預覽圖 `previewImageUrl` | 必填，HTTPS，JPEG／PNG，最大 1 MB | 必填，HTTPS，JPEG／PNG，最大 1 MB，**長寬比要跟影片一樣**，不然影片後面會露出預覽圖 |
| 其他 | 依裝置狀況，LINE 可能直接拿原圖當預覽 | 存放的主機要支援 **HTTP Range 請求**（[FAQ：Why can't I play a video that I sent as a message?](https://developers.line.biz/en/faq/)） |
| 長度上限 | — | 官方文件沒寫影片長度上限，只限檔案大小 |

**「後端用 API 送出，所以在內網沒關係」：不成立。**

- push API 的訊息物件只接受網址，沒有放檔案內容的欄位。翻遍 Messaging API reference 的所有 POST 端點，唯一能上傳圖片的是 [Upload rich menu image](https://developers.line.biz/en/reference/messaging-api/#upload-rich-menu-image)，那是圖文選單用的。另外 [Get content](https://developers.line.biz/en/reference/messaging-api/#get-content) 是反方向，用來下載使用者傳給 bot 的檔案。**沒有任何 API 能把媒體檔上傳後拿來推播。**
- 官方開發指引：「when using the Messaging API to send an Image message …, the server that stores the file must support HTTPS (TLS 1.2 or later) communication.」以及「Depending on the number of users the messages are sent to … a large volume of access may be generated to URLs, images, and other content in the messages.」（[Development guidelines for corporate customers](https://developers.line.biz/en/docs/partner-docs/development-guidelines/)）
- 所以後端只負責「通知 LINE 去哪裡拿」，真正去抓檔案的是 LINE 平台和收件人手機上的 LINE。**推測**：主管人在廠外、用 4G 開 LINE 時也要看得到，所以存放媒體的主機必須是外網連得到的公開 HTTPS，而且憑證要是公開 CA 簽發的。
- **推測**：如果只送文字加一個內網連結，主管就只能在公司 Wi-Fi 下點開。這可以當作「不開外網」時的退路，但體驗會打折。

## 6. 媒體網址要保持可連多久？LINE 是抓一次存起來，還是每次看都來抓？

- **官方沒有明文。** Messaging API reference 和 FAQ 都沒寫 LINE 會不會快取、要保留多久。
- **間接證據：** 官方指引說「收件人越多，存放內容的主機被連越多次」（同上 [Development guidelines](https://developers.line.biz/en/docs/partner-docs/development-guidelines/)），也建議用 CDN 或負載平衡分攤。這比較像各收件人打開時各自去抓，不像 LINE 抓一次就幫大家存好。
- **推測**：LINE 手機端會有本機快取，但沒有任何保證。
  - LINE 的一般使用說明提到，照片和影片在 LINE 伺服器上只是暫存，存多久不公開（[LINE 說明中心：照片／影片無法傳送或開啟](https://help.line.me/line/smartphone/pc?contentId=20000236)，這篇講的是一般聊天，不是 Messaging API）。
  - 反方向的 [Get content](https://developers.line.biz/en/reference/messaging-api/#get-content) 也寫「There is no guarantee for how long content is stored.」
- **實務建議：**
  - 媒體網址的保存期，至少要等於「主管可能回頭翻這則回報」的期間（建議跟報工系統內的回報資料一樣久）。
  - 不要用短效簽章網址，例如 15 分鐘就過期的 S3 presigned URL。改用不可猜的隨機路徑，再搭配長期有效的公開網址。
  - 影片主機要回應 Range 請求，前面最好加 CDN。

---

## 參考來源（全部為官方）

- LINE Developers：[Messaging API pricing](https://developers.line.biz/en/docs/messaging-api/pricing/)
- LINE Developers：[Group chats](https://developers.line.biz/en/docs/messaging-api/group-chats/)
- LINE Developers：[Receive messages (webhook)](https://developers.line.biz/en/docs/messaging-api/receiving-messages/)
- LINE Developers：[Build a bot（webhook URL 憑證要求）](https://developers.line.biz/en/docs/messaging-api/building-bot/)
- LINE Developers：[Message types](https://developers.line.biz/en/docs/messaging-api/message-types/)
- LINE Developers：[Messaging API reference](https://developers.line.biz/en/reference/messaging-api/)（Image／Video message、Send push／reply message、Join event、Get content、Upload rich menu image、status codes）
- LINE Developers：[Display a loading animation](https://developers.line.biz/en/docs/messaging-api/use-loading-indicator/)
- LINE Developers：[Development guidelines for corporate customers](https://developers.line.biz/en/docs/partner-docs/development-guidelines/)
- LINE Developers：[FAQ](https://developers.line.biz/en/faq/)
- LINE Biz-Solutions 台灣：[LINE 官方帳號 2026 價格方案調整公告](https://tw.linebiz.com/column/LINEOA-2026-Price-Plan/)
- LINE Biz-Solutions 台灣：[LINE 官方帳號產品頁](https://tw.linebiz.com/service/account-solutions/line-official-account/)
- LINE Biz-Solutions 台灣：[FAQ：收費訊息如何計算？](https://tw.linebiz.com/faq/oa-price/how-to-calculate-message-expense/)、[FAQ：訊息費用的計價方式？](https://tw.linebiz.com/faq/oa-price/message-price-list/)
