# 照片線上標註：PDA 可行性與套件選擇

研究票：#471（地圖 #465）。只做研究、給建議，沒有動程式碼。
調查日期：2026-12-11。

標記說明：

- **【事實】**：有一手來源（官方文件、npm registry、GitHub API、套件原始碼、本 repo 程式碼）或我自己量出來的數字。
- **【推測】**：依事實推出來的判斷，還沒在現場 PDA 上實測。
- **【不確定】**：查不到、要現場確認。

---

## 結論摘要

**做得到。建議用方案 A：Konva + vue-konva，在回報視窗裡開一個全螢幕標註畫面，只做四個工具：畫筆、圈選（拖出橢圓）、文字、復原。**

1. **能不能跑**：canvas 不需要 https【事實】；PDA 是 Chrome 157【事實，ADR-0013 實測】，Konva 跑得動【推測】。關鍵是**編輯前先把照片縮到長邊 1920px 再當底圖**，記憶體從約 46 MiB 降到約 11 MiB【事實，計算見第 2 節】。
2. **怎麼接現有流程**：用 Konva 的 `toBlob({ mimeType: "image/jpeg", quality: 0.85, pixelRatio })` 直接匯出 1920px JPEG，換掉草稿裡那張照片，後面背景上傳不用動【事實：API 存在；接法是建議】。
3. **原圖**：只在記憶體留到視窗關掉，方便「重新標註」；**不上傳原圖**（會吃掉 5 張額度、檔案變兩倍）【建議】。
4. **戴手套**：畫筆、拖橢圓用手指可行；**打字是最弱的一環**，建議用「一鍵貼常用標籤＋編號貼紙 ①②③」為主、打字為輔【推測】。手套能不能觸控螢幕要現場試【不確定】。
5. **主要風險**：手套觸控、二次 JPEG 壓縮（可改成標註過的照片不再重縮）、套件多約 61 KB gzip（用到才載入）。

套件排名：

| 方案 | 建議度 | 一句話 |
|---|---|---|
| A. Konva + vue-konva | 首選 | MIT、官方 Vue 3 包裝、觸控內建、匯出可直接指定 JPEG 與解析度 |
| B. 自己用 canvas 寫 | 備案 | 零依賴；只要「畫上去、不能再移動」就夠簡單，要拖移／選取就等於重寫一個 Konva |
| C. marker.js 3 | 不建議 | 功能剛好對，但免費版必須顯示 marker.js 標誌連結，拿掉要 US$499 |
| D. Fabric.js | 不建議 | MIT、功能完整，但沒有官方 Vue 包裝，tree-shake 後仍約 86 KB gzip |
| E. filerobot-image-editor | 不建議 | 內含 React，約 343 KB gzip；npm `latest` 指向 beta 版 |

---

## 1. 候選套件比較

打包大小是我自己量的：在乾淨資料夾用 npm 裝最新版，用 esbuild（work 專案裡那份，0.27）打包、壓縮（minify），再 `gzip -9`。入口只 import 標註會用到的類別。數字是「大約」，不同打包器會差幾 KB。【事實：實測】

| | Konva 10.14.0 + vue-konva 4.0.1 | Fabric.js 7.4.0 | marker.js 3（`@markerjs/markerjs3` 3.10.0） | marker.js 2（`markerjs2` 2.32.7） | filerobot-image-editor（vanilla） | 自己寫 canvas |
|---|---|---|---|---|---|---|
| 授權 | MIT（兩者）| MIT | Linkware：免費但必須顯示標誌連結；拿掉標誌 US$499（單一 app）／US$990（不限 app）| 同 v3 的 Linkware | MIT | 無 |
| 商用要錢嗎 | 不用 | 不用 | 不想顯示標誌就要 | 同左 | 不用 | 不用 |
| 打包（gzip） | 約 61 KB（全量 konva＋vue-konva）；只拿 Core＋Line/Text/Ellipse/Image/Transformer 約 45 KB | 約 86 KB（只 import 5 個類別，和全量 90 KB 差不多，tree-shake 效果小）| 約 22 KB | 約 28 KB | 約 343 KB（含 React 18、styled-components、Konva）| 0；想讓筆跡平滑可加 perfect-freehand 約 1 KB |
| 維護狀況 | konva 最後發版 2026-12-09，15.1k stars，4 個 open issue；vue-konva 最後發版 2026-09-04 | 最後發版 2026-05-18，repo 2026-12-08 仍有推送，31.6k stars，319 個 open issue | 最後發版 2026-03-21，57 stars，8 個 open issue（作者一人維護）| 最後發版 2025-09-28，已被 v3 取代 | npm `latest` 指向 `5.0.0-beta.159`（2026-06-02）；穩定版 4.8.1／5.0.0 停在 2024 年；89 個 open issue | 自己維護 |
| Vue 3 整合 | 官方 `vue-konva`（konvajs 組織發的），peer 要求 `vue ^3` | 沒有官方 Vue 包裝，要自己包 | `MarkerArea` 是 Web Component（`mjs-marker-area`），可以直接放進 Vue | 純 JS 物件 | 本體是 React，vanilla 版等於在 Vue 頁裡再跑一個 React | 原生 |
| 觸控／手指 | 內建；觸控事件預設會 `preventDefault` 避免畫的時候頁面捲動；官方有 Mobile Events 範例 | 內建 pointer 事件，有 `allowTouchScrolling` 選項 | 原始碼用 pointer 事件 | 有觸控 | README 寫「Touch, Mobile & Desktop Friendly」| 自己處理 pointer 事件、`touch-action: none` |
| 打字 | 有 `Text` 形狀；「在畫布上直接編輯文字」官方範例是疊一個 textarea | `IText` 可在畫布上直接編輯（內部用隱藏 textarea） | 有 `TextMarker` | 有 | 有 Text 工具 | 自己畫字 |
| 畫筆 | 用 `Line` 自己接（官方 Free Drawing 範例約 30 行）| 內建 `PencilBrush` | 有 `FreehandMarker` | 有 | 有 Pen | 自己寫 |
| 圈選 | `Ellipse`／`Circle` | `Ellipse` | 有 `EllipseFrameMarker` | 有 | 有 Ellipse | 自己寫 |
| 工具列 UI | 沒有，自己做（反而好，能照 44px 規範）| 沒有 | 沒有（官方說是 headless）| 有內建工具列 | 有完整編輯器 UI（裁切、濾鏡等，可只開 Annotate 分頁）| 自己做 |
| 匯出 JPEG | `toBlob({ mimeType, quality, pixelRatio })` | `toBlob({ format, quality, multiplier })` | `Renderer.rasterize()` 回傳 dataURL，可設 `imageType`、`imageQuality` | 有 | `defaultSavedImageQuality`，回傳 base64 | `canvas.toBlob()` |

另外查過 `tui-image-editor`：GitHub repo 已封存（archived），最後推送 2023-11，直接排除。【事實】

### 各方案的關鍵理由

- **A. Konva（首選）**
  - MIT、維護最積極、有官方 Vue 3 包裝，不用自己包生命週期。【事實】
  - 匯出可以用 `pixelRatio` 指定倍率：畫面上 328px 寬的畫布，匯出時乘上約 5.85 倍就是 1920px，筆畫粗細跟著等比放大，看起來跟螢幕上一樣。【事實：API 文件；比例是計算】
  - 標上去的東西之後能拖、能刪（手指點歪了可以修），這對戴手套很重要。【推測】
  - 可以只在打開標註畫面時才載入（Vite 動態 import），平常不增加首頁載入量。【推測：Vite 標準作法】
- **B. 自己寫 canvas（備案）**
  - 如果只要「畫上去、點復原撤掉最後一筆」，不要拖移、不要點選，自己寫大概一兩百行，零依賴。【推測】
  - 一旦要「點到某個圈圈把它移走」，就要自己做點擊判斷、重畫、拖曳，等於重寫 Konva 的一部分。【推測】
- **C. marker.js 3（不建議）**
  - 功能最貼題（畫筆、橢圓、文字、箭頭都有），也最小（約 22 KB）。【事實】
  - 但免費授權規定「執行時必須顯示回連 marker.js 網站的連結」。原始碼裡這個標誌是一個 `target="_blank"` 的連結，現場人員誤點會在 PDA 上跳去外部網站。要拿掉就要付 US$499 起。【事實：授權文字、原始碼、官網價目】
  - 作者一人維護、57 stars，長期風險比 Konva 高。【事實＋推測】
- **D. Fabric.js（不建議）**：功能完整，但打包比 Konva 大、沒有官方 Vue 包裝；對這次只要四個工具的需求，優勢用不到。【事實＋推測】
- **E. filerobot（不建議）**：約 343 KB gzip，等於在 Vue 頁裡塞一個 React；npm 的 `latest` 標籤指向 beta 版；內建 UI 是給桌機修圖用的，360px 寬加 44px 按鈕規範要大改。【事實＋推測】

---

## 2. PDA 跑不跑得動

### 2.1 非 https 能用嗎

**能。**【事實】

- MDN「只在安全連線（secure context）才能用的功能」清單裡**沒有** Canvas、`createImageBitmap`、`canvas.toBlob`。清單上有的是相機 API（`getUserMedia`）、Async Clipboard 等。
- 現有程式已經在 PDA 上用 canvas：`resizePhoto()` 就是用 `createImageBitmap` ＋ canvas ＋ `toBlob` 把照片縮到 1920px（`work/src/modules/fieldIssueReport/utils/mediaFile.ts`）。
- 拍照本身用 `<input type="file" capture>`，也不需要 https（ADR-0013 的退路就是它）。
- 所以標註功能**不受** ADR-0013 那種「非 https 就退回」的限制。

### 2.2 記憶體與卡頓

前提：

- 現有流程拍完照**不縮**，到背景上傳時才縮（`useFieldIssueMutations.ts` 第 43 行，註解寫「照片在這裡才縮」）。所以標註畫面拿到的是**相機原圖**。【事實】
- PDA 相機解析度我不知道。下面假設 1200 萬畫素（4000×3000）。【不確定，要查 PDA 規格】
- 解碼後的圖片在記憶體裡是每個像素 4 bytes（紅綠藍＋透明度）。【事實】
- 頁面寬 360px，扣掉邊距，畫布假設 328px 寬；裝置像素比（DPR）假設 2。【假設】

計算：

1. **直接拿原圖當底圖**（原圖要整張解碼進記憶體）：4000 × 3000 × 4 = 48,000,000 bytes ≈ 45.8 MiB。
2. **先縮到長邊 1920 再當底圖**（短邊等比：3000 × 1920 ÷ 4000 = 1440）：1920 × 1440 × 4 = 11,059,200 bytes ≈ 10.5 MiB。
3. **螢幕上的畫布**（高度等比：328 × 0.75 = 246；DPR 2 倍）：656 × 492 × 4 = 1,291,008 bytes ≈ 1.2 MiB。Konva 每個圖層是一張 canvas，另外有一張給點擊判斷用的隱藏 canvas；底圖層設 `listening(false)` 就不用那張。兩個圖層加一張判斷用 canvas，約 3 × 1.2 ≈ 3.7 MiB。
4. **匯出時的暫存畫布**（1920×1440）：同第 2 步 ≈ 10.5 MiB，匯出完就釋放。
5. **合計高峰**：先縮的話約 10.5 + 3.7 + 10.5 ≈ 25 MiB；不先縮約 45.8 + 3.7 + 10.5 ≈ 60 MiB。

判斷：

- **一定要先縮再編輯。**【建議】記憶體差一倍多；而且 MDN 的 canvas 效能建議明講「不要在 `drawImage` 裡縮放圖片」，每畫一筆都要把 4000px 原圖縮成 328px 重畫，最容易卡。【事實：MDN；套用到這裡是推測】
- 縮圖直接沿用現有的 `fitLongEdge()` ＋ `createImageBitmap`，Konva 的 `Image` 吃 `CanvasImageSource`，`ImageBitmap` 可以直接丟進去。【事實：Konva 型別定義】
- 同一時間只開一張照片的標註畫面，不要五張同時解碼。【建議】
- Chrome 157 跑 Konva 畫幾十條線、幾個圈，我判斷不會卡；但 PDA 的 CPU、RAM 我不知道。【推測＋不確定】如果真的卡，Konva 官方效能建議可以把 `Konva.pixelRatio` 設成 1（畫面稍糊、匯出不受影響，因為匯出另外指定倍率）。【事實：Konva 文件】

---

## 3. 輸出 JPEG 怎麼接現有流程

現有流程：拍照 → 草稿裡存原檔＋預覽網址（`URL.createObjectURL`）→ 送出 → 背景上傳時 `resizePhoto()` 縮成 1920px JPEG 0.85 → 上傳。【事實】

建議接法：

1. 縮圖列每張照片多一顆「標註」按鈕（≥44px），點了開全螢幕標註畫面。
2. 標註畫面載入：`createImageBitmap(原檔)` → 用 `fitLongEdge` 縮到長邊 1920 → 當 Konva 底圖。
3. 按「完成」：`stage.toBlob({ mimeType: "image/jpeg", quality: 0.85, pixelRatio: 1920 ÷ 畫布寬 })`，參數直接用 `PHOTO_OUTPUT` 常數。
4. 產生的 JPEG 換掉草稿裡那張的 `file`，舊的預覽網址 `revokeObjectURL`、換新的。
5. 背景上傳不用改。

要注意的一點：

- `resizePhoto()` 目前**不管照片多大都會重新編碼一次**（`fitLongEdge` 回傳 `resized: false` 時，還是照樣畫進 canvas、再 `toBlob`）。標註過的照片已經是 1920px JPEG 0.85，再壓一次就是二次壓縮，紅線、文字邊緣會多一點雜訊。【事實：程式碼；畫質影響是推測】
- 建議實作時讓標註過的照片跳過 `resizePhoto()`（例如草稿項目記一個「已處理」旗標），或讓 `resizePhoto()` 遇到「已經是 JPEG 且長邊 ≤1920」就直接回傳原檔。【建議】

原圖要不要留：

- **在記憶體留到視窗關掉**：用來做「全部清掉、重新標註」。原檔本來就在草稿裡，只是多留一個參照，不多佔解碼記憶體。【建議】
- 也可以把標註內容（形狀清單）留著，讓人回去繼續改，而不是在已經壓過的 JPEG 上疊畫。【建議】
- **不上傳原圖**：後端限制 5 張照片，原圖＋標註圖會吃兩個額度、上傳量變兩倍；LINE、email 收到的人要看的是標註後那張。真的需要原圖留證，另開票討論（要改後端欄位）。【建議】

---

## 4. 戴手套用手指畫圈、打字

先講判斷關鍵：**手套能不能讓螢幕有反應**，這是硬體問題，網頁改不了。

1. **手套觸控**【不確定】：一般電容式觸控螢幕需要導電接觸，普通棉紗、厚手套多半沒反應；有些工業 PDA 設定裡有「手套模式」。要拿現場實際戴的手套、在實際 PDA 上試。現在報工 PDA 既然有在用 44px 規範操作，代表至少部分情境可以觸控，但「畫線」比「點按鈕」需要連續接觸，要另外試。
2. **畫筆**【推測：可行】：手指畫線很自然，筆畫設粗一點（螢幕上約 4～6px）。只認第一根手指，第二根手指或手掌碰到不畫，避免亂線。
3. **圈選**【推測：可行，用拖的比畫的穩】：戴手套徒手畫一個封閉圓圈不容易畫好；建議「圈選」工具做成按住拖一下就拉出橢圓，拉太小（例如對角線 <44px）就不算。
4. **選取已畫的東西**【推測】：細線很難用手指點中。Konva 的 `hitStrokeWidth` 可以把線的「可點範圍」放寬到比實際粗很多。【事實：API 存在】
5. **打字**【推測：最弱的一環】：Android 螢幕鍵盤的鍵遠小於 44px，戴手套打字很痛苦。建議：
   - 主力是**一鍵貼常用標籤**（例如「這裡」「裂痕」「漏油」，可參考現有 `QUICK_PHRASES` 的做法），點一下貼到畫面中央，再拖到位置。
   - 加**編號貼紙 ①②③**，一點就貼，文字說明寫在原本的說明欄（那裡已經有快速片語）。
   - 自由打字當備用：用一般大字輸入框打完，再變成畫面上的文字，不要在畫布上直接編輯。
6. **按鈕**【事實：專案規範】：工具列每顆按鈕 ≥44px（`work/.claude/rules/nuxt-ui.md` 的 HMI 規範）。360px 寬放 5 顆，每顆 72px，放得下。【計算】

---

## 5. 結論

- **做得到嗎**：做得到。技術上沒有卡關的地方：canvas 不需要 https、PDA 瀏覽器夠新、輸出能直接接上現有上傳流程。【事實＋推測】
- **建議套件**：Konva＋vue-konva（MIT、官方 Vue 3、觸控內建、匯出 JPEG 可指定解析度），用到才載入。只要「畫上去不移動」的極簡版，可以改自己寫 canvas。【建議】
- **功能範圍建議（第一版）**：畫筆、拖出橢圓、常用標籤／編號貼紙、自由打字（備用）、復原、全部清除、完成／取消。顏色只給紅色（最多加一個黃色）。不做裁切、濾鏡、箭頭。【建議】
- **限制與風險**：
  1. 手套觸控要現場實測。【不確定】
  2. PDA 相機解析度、RAM 未知，記憶體估算是用 1200 萬畫素假設算的。【不確定】
  3. 標註後照片會被再壓一次，要在實作時處理。【事實＋建議】
  4. 前端多約 61 KB gzip（Konva 全量＋vue-konva），用動態載入避免影響首頁。【事實：實測＋建議】
  5. 重新整理網頁後未送出的草稿本來就會遺失（`fieldIssueUpload.ts` 註解），標註內容也一樣。【事實】

下一步（建議）：拿一台現場 PDA、現場手套，做一個可拖拉的小原型（Konva 畫筆＋橢圓＋貼標籤），先確認手套畫線順不順、1920px 底圖會不會卡，再開實作票。

---

## 來源

本 repo：

- `work/CONTEXT.md`「問題回報」詞條
- `work/src/modules/fieldIssueReport/lib/constants.ts`（`FIELD_ISSUE_LIMIT`、`PHOTO_OUTPUT`、`QUICK_PHRASES`）
- `work/src/modules/fieldIssueReport/utils/mediaFile.ts`（`resizePhoto`）、`utils/draft.ts`（`fitLongEdge`）
- `work/src/modules/fieldIssueReport/composables/useFieldIssueMutations.ts`（背景上傳時才縮圖）
- `work/src/modules/fieldIssueReport/stores/fieldIssueUpload.ts`
- `work/src/modules/fieldIssueReport/components/CaptureStep.vue`
- `work/docs/adr/0013-field-issue-video-web-recording-720p.md`（PDA：Android 10、Chrome 157）
- `work/.claude/rules/nuxt-ui.md`（HMI 44px）

套件（一手來源）：

- Konva：npm https://www.npmjs.com/package/konva ・GitHub https://github.com/konvajs/konva ・授權 https://github.com/konvajs/konva/blob/master/LICENSE
- vue-konva：https://www.npmjs.com/package/vue-konva ・https://github.com/konvajs/vue-konva ・Vue 文件 https://konvajs.org/docs/vue/index.html
- Konva 文件：效能建議 https://konvajs.org/docs/performance/All_Performance_Tips.html ・高解析匯出 https://konvajs.org/docs/data_and_serialization/High-Quality-Export.html ・徒手畫範例 https://konvajs.org/docs/sandbox/Free_Drawing.html ・可編輯文字範例 https://konvajs.org/docs/sandbox/Editable_Text.html ・行動裝置事件 https://konvajs.org/docs/events/Mobile_Events.html
- Konva 原始碼：`lib/Node.d.ts`（`toBlob` 的 `mimeType`／`quality`／`pixelRatio`）、`lib/shapes/Image.d.ts`（`CanvasImageSource`）、`lib/Shape.d.ts`（`hitStrokeWidth`）、`lib/Stage.js`（觸控預設 `preventDefault`），版本 10.14.0
- Fabric.js：https://www.npmjs.com/package/fabric ・https://github.com/fabricjs/fabric.js ・文件 https://fabricjs.com/docs/ ・原始碼 `dist/src/canvas/StaticCanvas.d.ts`（`toBlob`、`multiplier`）
- marker.js 3：https://www.npmjs.com/package/@markerjs/markerjs3 ・https://github.com/ailon/markerjs3 ・授權 https://github.com/ailon/markerjs3/blob/main/LICENSE ・價目 https://markerjs.com/ ・文件 https://markerjs.com/docs-v3/
- marker.js 2：https://www.npmjs.com/package/markerjs2 ・https://github.com/ailon/markerjs2
- filerobot-image-editor：https://www.npmjs.com/package/filerobot-image-editor ・https://github.com/scaleflex/filerobot-image-editor
- tui-image-editor（已封存）：https://github.com/nhn/tui.image-editor
- perfect-freehand：https://www.npmjs.com/package/perfect-freehand

瀏覽器平台：

- MDN 只限安全連線的功能清單 https://developer.mozilla.org/en-US/docs/Web/Security/Defenses/Secure_Contexts/features_restricted_to_secure_contexts
- MDN canvas 效能建議 https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API/Tutorial/Optimizing_canvas
- MDN canvas 尺寸上限 https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/canvas

維護狀況數字（stars、open issue、最後推送）取自 GitHub API；版本與發版日取自 npm registry，皆為 2026-12-11 查詢結果。
