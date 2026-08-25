Status: implemented

# 製程工作站名稱多國語系化

Scope: `work/src/modules/prepare/components/PrepareMainTable.vue` 及其新增的 `work/src/modules/prepare/lib/` 輔助檔案（新的解析純函式 + 對應測試）、`work/src/modules/core/lib/monitoring.ts`（新增一個 breadcrumb 函式）。不涉及 `work/src/modules/prepare/components/PrepareShiftChangeZone.vue`（已是正確做法，僅作參考範例，不修改）、`work/src/modules/shared/lib/stationRegistry.ts` 的 `STATION_CORE_NAME_MAP`（`departmentStationMatch.ts` 仍需要它維持純中文，不能動）、`work/src/modules/queryDetail`（同樣有 `operation_name` 顯示但這次不處理）、後端 `laravel/`（`schedules.operation_name` 資料格式維持現狀，不要求 ERP 改資料）。

## Problem Statement

`PrepareMainTable.vue`（備料/進站頁「工單視圖」的分站列表、「站別視圖」的卡片站別欄位）目前顯示的站別名稱，不論使用者切換到哪個語系，永遠只顯示中文，因為 `stationName()` 是直接查 `STATION_CORE_NAME_MAP`（純中文常數表），完全沒有走 `useAppI18n()` 的 `t()`。同一個模組裡的 `PrepareShiftChangeZone.vue`（快速換班）已經正確做法：用 `STATION_LABEL_KEY` 對照 `t()`，5 個語系（zh-TW/en-US/vi-VN/id-ID/th-TH）都能正確切換。

更麻煩的是：`stationName()` 只涵蓋 `STATION_REGISTRY` 裡登記的 8 個站別代碼（A01/B01/C01/E01/D01/F01/H01/J01）。凡是站別代碼不在這 8 碼內的資料，會 fallback 直接顯示 ERP 回傳的原始 `operation_name` 字串——而這個原始字串本身常常已經是「中文名稱(外語翻譯)」這種混合格式（例如「調質熱處理(LÀM NGUỘI VÀ Ủ)」），不論使用者切成哪個語系，畫面上永遠同時看到兩種語言疊在一起，跟其他已完成 i18n 的欄位觀感完全不一致。

## Solution

`stationName()` 的判斷鏈路分兩段改：

1. **8 個 registry 站別**：比照 `PrepareShiftChangeZone.vue` 的做法，改用 `STATION_LABEL_KEY[code]` 取得 i18n key 後丟給 `t()`，取代目前直接查 `STATION_CORE_NAME_MAP`。5 個語系的翻譯內容已經存在於 `src/locales/*.json` 的 `prepare.station.*`，不需要新增翻譯字串。

2. **不在 registry 內、fallback 到 `item.operation_name` 的站別**：新增一個純函式（型別大致為 `(rawName: string | null, locale: SupportedLocale) => string`），依目前 locale 動態裁切 ERP 原始字串尾端的括號區塊：
   - locale 為 `zh-TW` 時，砍掉字串結尾的括號（含半形 `()` 與全形「（）」）與其內容，只保留括號前的主文字。
   - locale 為其他 4 個語系（en-US/vi-VN/id-ID/th-TH）時，取結尾括號內的內容顯示；不管括號內實際是什麼語言的文字，一律直接顯示（不驗證翻譯正確性，不嘗試判斷語言）。
   - 只認**字串尾端**最後一組括號（比照 `laravel/app/Http/Controllers/Api/OpticalSortingMachine/WorkConnectionController.php` 裡 `preg_replace('/\s*\([^)]*\)\s*$/u', ...)` 的既有 regex 精神），字串中間或巢狀括號不處理，原樣保留在輸出裡。
   - 沒有括號時，原樣顯示整串字串。
   - 括號內容為空（如「某站()」）時，當作沒有括號，原樣顯示整串字串（含空括號本身），並觸發下述觀測 breadcrumb。
   - 整串只剩括號、主文字為空（如「(LÀM NGUỘI VÀ Ủ)」）時，不管 locale 一律顯示括號內容（因為那是唯一有內容的部分）。
   - 上述殘缺情況不做更多防禦或特殊分支——這類情況預期基本不會發生，不值得為此增加程式碼複雜度。

3. **觀測**：當這個函式偵測到「字串尾端有括號但抓不到內容」（即殘缺格式）時，呼叫 `core/lib/monitoring.ts` 新增的一個 breadcrumb 函式記錄一筆 Sentry breadcrumb（比照現有 `recordReworkOrphan`/`recordScan` 的風格：`category` + `message` + `level: "info"`，純觀測不擋顯示、不拋錯）。這是唯一需要新增的監控行為；一般情況（有主文字、有正常括號內容）不記錄任何東西，避免雜訊。

`STATION_CORE_NAME_MAP` 本身不修改、不移除——`departmentStationMatch.ts` 仍依賴它做 HR 部門中文名稱比對，那個用途必須維持純中文。

## User Stories

1. As a 現場操作員, I want 工單視圖分站列表的站別名稱跟著我切換的語系顯示, so that 我不用懂中文也能看懂目前工單走到哪一站
2. As a 現場操作員, I want 站別視圖（多工單並行同一站）卡片上的站別名稱也跟著語系切換, so that 兩種視圖的多語系體驗一致，不會一邊有翻譯一邊沒有
3. As a 非中文母語現場操作員, I want 不在 8 個常見站別代碼內的少見/未登記站別，也不要同時看到中文和另一種語言疊在一起, so that 畫面文字量不會因為看不懂的語言而變多、變亂
4. As a 中文母語現場操作員, I want 這些少見站別的名稱不要在中文後面多一截看不懂的外語括號, so that 畫面乾淨、跟其他站別的呈現方式一致
5. As a 開發者, I want 「依 locale 裁切 ERP 原始站別字串」的邏輯是一個獨立純函式, so that 我可以比照 `deriveCardAction.ts` 的模式直接寫單元測試覆蓋各種括號格式，不需要掛載元件
6. As a 維運人員, I want ERP 資料格式跑掉（結尾括號抓不到內容）時系統會留一筆 Sentry breadcrumb, so that 現場回報「某站別名稱顯示怪怪的」時，我能在 Sentry 上查到是哪一筆原始字串、哪個時間點觸發的
7. As a 開發者, I want `STATION_CORE_NAME_MAP` 在這次改動後完全不變, so that `departmentStationMatch.ts` 既有的 HR 部門比對邏輯不會被連帶影響或需要重新驗證
8. As a 開發者, I want 這次改動的範圍限定在 `PrepareMainTable.vue`, so that `PrepareShiftChangeZone.vue`（已經是正確參考範例）跟 `queryDetail` 模組（有類似但未列入本次範圍的顯示問題）不會被意外牽動

## Implementation Decisions

- `PrepareMainTable.vue` 的 `stationName(item: ProcessedItem): string` 改寫：
  - 若 `item.operation_number` 對得到 `STATION_LABEL_KEY`（即在 `STATION_REGISTRY` 8 碼內），回傳 `t(STATION_LABEL_KEY[code])`。
  - 否則呼叫新的純函式解析 `item.operation_name`，取不到時才 fallback 到 `item.operation_number`，最終保底空字串（維持現有 `?? ""` 的鏈路精神，只是中間那一段從直接回傳 raw 字串改成先過一層 locale-aware 解析）。
  - 需要在 `<script setup>` 內從 `useAppI18n()` 多解構出 `locale`（目前只解構了 `t`）。
- 新增純函式放在 `work/src/modules/prepare/lib/`（比照 `deriveCardAction.ts` 同層），簽名大致為 `parseLocalizedOperationName(rawName: string | null, locale: SupportedLocale): string`（實際命名由實作者決定，需清楚表達「從 ERP 原始站別字串依語系裁切」的意圖）。
  - Regex 只比對字串結尾一組括號（半形 `(...)` 或全形「（...）」），提取前段/內容段。
  - `rawName` 為 `null`/空字串時直接回傳空字串（維持既有 `?? ""` 鏈路行為，不用這個函式特別處理）。
- `core/lib/monitoring.ts` 新增一個 breadcrumb 函式（比照 `recordScan`/`recordReworkOrphan` 的參數與 `Sentry.addBreadcrumb` 呼叫風格），供上述純函式或呼叫端在偵測到括號殘缺格式時呼叫一次。
- 不修改 `STATION_CORE_NAME_MAP`、`stationRegistry.ts`、`departmentStationMatch.ts`。
- 不新增/修改任何 `src/locales/*.json` 翻譯字串（8 個 registry 站別的翻譯已存在且乾淨；fallback 案例本來就是直接引用 ERP 原始字串的片段，不是查表翻譯）。

## Testing Decisions

- 新純函式（locale-aware 括號裁切）必須有獨立的 `*.test.ts`，比照 `deriveCardAction.test.ts`／`departmentStationMatch.test.ts` 的風格：只斷言輸入字串 + locale 組合對應的輸出結果（可觀察行為），不斷言內部實作細節。至少覆蓋：
  - 半形括號、全形括號，`locale = 'zh-TW'` 時砍括號
  - 半形括號、全形括號，`locale` 為其他 4 種語系時取括號內容
  - 沒有括號的純字串（各 locale 皆原樣輸出）
  - 空括號 `()`／「（）」的殘缺情況（原樣輸出，且應觸發一次 breadcrumb——可用 `vi.mock` 監控式斷言呼叫，但斷言重點仍是「有沒有記錄」這個外部可觀察行為，不深入斷言 Sentry SDK 呼叫細節）
  - 整串只剩括號（主文字為空）的殘缺情況
  - 字串中間有括號（不應被裁切，維持原樣）
- 這是本次唯一需要新增測試的模組；`stationName()` 本身作為 `PrepareMainTable.vue` 內的 private function 沒有既有元件層級測試（`components/` 目前無 `*.test.ts` 前例），不新增元件測試，維持現有測試邊界（純函式測，元件不測）的專案慣例。
- `monitoring.ts` 新函式沿用該檔案現有函式的慣例（目前 `monitoring.ts` 本身沒有獨立測試檔），不需要為它另外新增測試。

## Out of Scope

- `queryDetail` 模組（`grouping.ts` 等）雖然有類似的 `operation_name` 顯示問題，這次不處理。
- 擴充 `STATION_REGISTRY` 收錄更多站別代碼、讓 fallback 案例逐漸消失——這次維持現有 8 碼，fallback 解析函式是長期保底機制，不是過渡措施。
- 驗證/保證 ERP `operation_name` 括號內容的翻譯正確性——不管裡面實際是什麼語言、翻得對不對，前端只機械式擷取顯示。
- 中間括號、巢狀括號的解析。
- 用 Zod 做 `operation_name` 格式驗證（討論後改用現有 Sentry breadcrumb 機制，理由：這只是顯示文字、不影響業務流程正確性，異常情況預期極少，Zod + Result Pattern 對這個場景是過度工程）。

## Further Notes

- 背景討論（含 fallback 格式假設、括號規則邊界案例的取捨過程）源自本次 `/grilling` + `/domain-modeling` 對話；`/wayfinder` 評估後判定本次決策範圍夠小、沒有殘留 fog，不需要開 Wayfinder map，直接產出這份 spec。
- 截圖範例「調質熱處理(LÀM NGUỘI VÀ Ủ)」對應的站別代碼不在 8 個 registry 碼內，正是本次要修的 fallback 案例的實際觸發樣本。

## Comments

實作完成：

- `work/src/modules/prepare/lib/parseLocalizedOperationName.ts`：新純函式，依 locale 裁切 ERP `operation_name` 尾端括號（半形/全形），含 9 個測試案例的 `parseLocalizedOperationName.test.ts`（`npx vitest run` 全過）。
- `work/src/modules/core/lib/monitoring.ts`：新增 `recordMalformedStationName`（比照 `recordScan` 風格的 info breadcrumb）。
- `work/src/modules/prepare/components/PrepareMainTable.vue`：`stationName()` 改為先查 `isStationCode` + `STATION_LABEL_KEY` + `t()`（8 個 registry 站別跟語系走），否則呼叫 `parseLocalizedOperationName(item.operation_name, locale.value)` 再 fallback `operation_number`；`useAppI18n()` 多解構 `locale`。
- `STATION_CORE_NAME_MAP`／`departmentStationMatch.ts` 未變動。
- `vue-tsc --noEmit` 無新增錯誤（既有 `Sandbox.vue` 錯誤與本次改動無關）；`vitest run src/modules/prepare` 93 個測試全過。

## Follow-up：擴充涵蓋全部製程代碼（2026-08-18）

實際查詢 `webapp.schedules` 撈出的 distinct `operation_number`/`operation_name`，發現 40 個代碼裡只有 8 個在 `STATION_REGISTRY` 登記，其餘 32 個原本都靠上面那支 regex fallback 硬猜；而資料顯示 regex 的「結尾括號＝翻譯」假設不成立——`MRDF 直抽(順時向)`、`PL02 表面處理(除氫)` 等括號內其實是中文限定詞，`R4` 甚至同代碼出現兩筆衝突資料（`整直(NẮN THẲNG)` 越南文版 vs `整直(包裝)` 中文版）。

決策（與使用者確認）：
- 32 個新代碼另開一張純顯示用表 `prepare/lib/operationLabelKey.ts`（`OPERATION_LABEL_KEY`），不合併進 `STATION_REGISTRY`——`machineFilter`/`hasUnitWeight`/`coreName` 服務換班/報工/HR 比對，這些新代碼目前都只在 `PrepareMainTable` 唯讀顯示，不該補假資料。
- i18n key 沿用既有 `prepare.station.*` 命名空間，不另開 `prepare.operation.*`。
- 中文限定詞（順時向、除氫、加蠟、包裝、打頭+輾牙）保留在中文 master 名稱裡，不拆開；`R4` 採中文版本「整直(包裝)」為準。
- 原本的 regex fallback（`parseLocalizedOperationName`）保留，當作日後又冒出全新代碼的最後保底，不刪除。
- 4 語系翻譯走既有 `npm run export:locales` → CSV → 人工翻譯 → `npm run gen:locales` 流程；18 個代碼裡有 ERP 原生越南文可沿用的（扣掉 7 個已登記重複的），先幫忙填進 `vi-VN.json` 當草稿（11 碼：2/3/H02/PL01/Q01/Q02/S01/U01/W01/WC/X），en-US/id-ID/th-TH 一律留空，不自行機器翻譯。

實作：
- `src/locales/zh-TW.json`：`prepare.station` 新增 32 個 key。
- `src/locales/vi-VN.json`：`prepare.station` 新增 11 個已知翻譯草稿。
- `work/src/modules/prepare/lib/operationLabelKey.ts`：新檔，`OPERATION_LABEL_KEY` 對照表。
- `PrepareMainTable.vue` 的 `stationName()`：判斷鏈路改成 `STATION_LABEL_KEY`（8 碼）→ `OPERATION_LABEL_KEY`（32 碼）→ `parseLocalizedOperationName` fallback → `operation_number`。
- `npm run export:locales` 已重新產出 `locales_export.csv`，`en-US`/`id-ID`/`th-TH` 欄位空白待翻譯人員填寫，`vi-VN` 已有 18 碼草稿（8 碼既有 + 11 碼本次新增）。
- `vue-tsc --noEmit`、`vitest run src/modules/prepare`（93 個測試）皆過。

待辦（交給你們）：`locales_export.csv` 交給翻譯人員填完 en-US/id-ID/th-TH（含新的 32 碼），填完跑 `npm run gen:locales` 匯入。

## Follow-up 2：五語系全補齊（2026-08-18）

使用者反饋現場截圖同一個列表裡中文/越南文混雜（有翻譯的代碼跟沒翻譯的代碼並排出現），推翻上一輪「不用自己翻譯就好」的決定，要求 32 個新代碼的 en-US/vi-VN/id-ID/th-TH 全部一次補齊，不留白等翻譯人員。

- `en-US.json`／`id-ID.json`／`th-TH.json`：`prepare.station` 補上全部 32 個新代碼。
- `vi-VN.json`：補上剩餘 21 個（前一輪已用 ERP 原生越南文草稿的 11 碼不動）。
- 五個語系檔案 JSON 語法驗證通過；`vue-tsc --noEmit`、`vitest run src/modules/prepare`（93 個測試）皆過；重新 `npm run export:locales` 確認 `locales_export.csv` 的 `prepare.station.*` 全數 40 列、五語系欄位無空白。

注意：這批翻譯是我依工業製程術語直接產出，不是母語人士校對過的正式翻譯，尤其泰文風險較高，建議上線前找母語人士抽查校正，特別是 `H03`（白鐵熱處理）、`R4`（整直(包裝)）這類語意本身在中文都有點模糊的代碼。
