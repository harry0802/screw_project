Status: ready-for-agent

# 補完站別 D01（割邊）／F01（夾翅）

Scope: `work/src/modules/shared`（站別 registry）、`work/src/modules/prepare`、`work/src/modules/working`、`work/src/locales`、`work/CONTEXT.md`。不涉及 `mes/`（後台維護頁）、`work/src/modules/selfCheck`、`work/src/modules/queryDetail` 的區域看板（Area Board）。

## Problem Statement

系統裡目前有兩個處於「半殘」狀態的站別：D01（割邊）與 F01（夾翅）。`working` 模組的 `UNIT_WEIGHT_TYPES`、`OPERATION_BLOCK_TYPES` 與 `useWorkingForm.ts` 的 switch case 裡已經硬編碼了 `"D01"`、`"F01"` 字串（`types.ts` 甚至有註解明講「D01、F01 未收錄於 shared station registry」），但這兩站完全不在站別 registry（`prepare` 模組沿用 J01 那次改動合併出的 `STATION_REGISTRY`）裡：站別下拉選單找不到、機台篩選查不到、五語系顯示文字沒有翻譯。現場操作員無法在系統上正常對 D01、F01 這兩站報工。

## Solution

把 D01、F01 補進站別 registry，變成跟既有站別（A01/B01/C01/E01/H01/J01）同等完整、可以在下拉選單選到、可以查到機台、可以報工的正式站別。機台範圍比照生管確認過的實體對應關係：D01（割邊，在「割尾」實體位置製作）沿用 E01（割尾）的機台篩選；F01（夾翅，在「夾尾」實體位置製作）沿用 B01（夾尾）的機台篩選。兩站皆保留單位重欄位（`hasUnitWeight: true`），跟現有硬編碼行為一致，不是像 J01 那樣的例外站。

這次不擴充 registry 的欄位結構（不新增 `OPERATION_BLOCK_TYPES` 之類的第 5 個欄位），也不動 `mes/`（後台維護頁）——`mes/WorkStatus.vue` 目前有 F01 case 卻沒有 D01 case，這個不一致這次先不修，留到未來一份專門處理 `mes/` 站別整併的 spec（屆時會一併把 J01 的 mes 端也補齊）。

## User Stories

1. As a 現場報工操作員, I want 在站別下拉選單看到「割邊」「夾翅」這兩個站別, so that 我可以在 D01/F01 開始報工時正確選到這一站
2. As a 現場報工操作員, I want D01/F01 站的報工流程（開站、關站、報工資料寫入）跟其他既有站別一致, so that 我不用重新學一套新的操作方式
3. As a 現場報工操作員, I want 在 D01/F01 站的報工畫面上看得到單位重欄位, so that 我可以照現場實際作業方式填寫單位重（這兩站跟 J01 不同，本來就需要單位重）
4. As a 現場報工操作員, I want 選到 D01 站別時，機台清單顯示的是跟 E01（割尾）一樣的機台範圍, so that 我能找到正確可用的機台
5. As a 現場報工操作員, I want 選到 F01 站別時，機台清單顯示的是跟 B01（夾尾）一樣的機台範圍, so that 我能找到正確可用的機台
6. As a 現場報工操作員, I want 我慣用的語言（中/英/越/印尼/泰）裡都看得到「割邊」「夾翅」這兩個站名的翻譯, so that 不同國籍的現場人員都能看懂自己選的站
7. As a 使用「快速換班」功能的操作員, I want 掃描 D01/F01 站人員的 QR code 時，如果他的 HR 部門名稱正規化後對應到「割邊」或「夾翅」，能被既有的自動帶入邏輯正確判斷為對應站別, so that 換班站別自動帶入功能對這兩站一樣有效，不需要另外寫邏輯
8. As a 系統維護者, I want D01、F01 的機台篩選字串、i18n key、單位重規則都收在同一份站別 registry 裡, so that 不需要再像現在這樣，D01/F01 的資訊分散在 `working` 模組好幾處硬編碼陣列裡，還漏了 `prepare` 模組一份
9. As a 系統維護者, I want `work/CONTEXT.md` 補上 D01、F01 的定義（機台範圍分別沿用割尾 E01、夾尾 B01，這是修復既有硬編碼半殘狀態、不是全新拆分站別）, so that 之後的人不會誤以為這兩站是全新機台或誤植機台篩選字串
10. As a QA/測試撰寫者, I want registry 的資料正確性測試涵蓋 D01、F01 這兩筆新資料, so that 之後改動站別資料時能立刻發現遺漏或打錯字

## Implementation Decisions

- **沿用既有站別 registry（J01 那次改動建立的 `STATION_REGISTRY`），不新增欄位 schema**。新增兩筆資料：
  - `D01`：正規化核心字「割邊」、i18n key `prepare.station.D01`、機台篩選字串沿用 `E01`（割尾）的值、`hasUnitWeight: true`
  - `F01`：正規化核心字「夾翅」、i18n key `prepare.station.F01`、機台篩選字串沿用 `B01`（夾尾）的值、`hasUnitWeight: true`
  - 機台篩選對應關係（D01↔E01、F01↔B01）已由生管確認為實體事實，非推測。
- **消費端自動受益，不需要額外改動邏輯**：`prepare` 模組的 `MACHINE_FILTER_MAP`、`STATION_CODES`、`STATION_LABEL_KEY`、`STATION_CORE_NAME_MAP`，以及 `working` 模組的 `getMachineFilter`、`UNIT_WEIGHT_TYPES`，全部都已經是從 registry 衍生（J01 那次改動的結果），D01/F01 加入 registry 後這些衍生值會自動包含新資料，不需要再改衍生邏輯本身。`StationCode` 型別需新增 `"D01"`、`"F01"`。
- **`working/lib/types.ts` 既有硬編碼清理**：目前 `UNIT_WEIGHT_TYPES` 陣列裡手動 append 了 `"D01"`、`"F01"`（因為當時它們不在 registry 裡，只能手動補），以及對應的排除註解。D01/F01 進 registry 後，這段手動 append 與註解需要移除，改成完全由 registry 衍生（跟其他站別一致）。`useWorkingForm.ts` 裡 `switch (operation_number)` 對 D01/F01 的既有 case（`case "D01"`、`case "F01"`）維持不動，這兩個 case 本來就是正確邏輯，只是資料來源從「知道字串存在」變成「registry 確認存在」，行為不變。
- **`OPERATION_BLOCK_TYPES` 不動**：這是 `working/lib/types.ts` 裡獨立的另一個硬編碼陣列（`["A01", "B01", "F01"]`，控制報工結束時起訖數量落差提示區塊是否顯示），跟這次要補完的「站別是否存在／機台範圍／單位重」是不同性質的規則，這次不擴充 registry 去涵蓋它，維持現狀。
- **不合併的部分**：`mes/src/views/maintain/WorkStatus.vue` 這次不動。已知現狀 `mes/WorkStatus.vue` 對 F01 有對應 case、但 D01 沒有——這個不一致這次不修，留給未來一份專門處理 `mes/` 站別整併的 spec（會一併補齊 J01 與 D01/F01 在 mes 端的邏輯）。
- **不需要改動的模組**：`query-detail` 模組與 Laravel `QueryDetailController`（通用讀取欄位，無站別特殊分支，不需修改）；「快速換班」自動帶入邏輯（已查 registry 而非寫死站別，D01/F01 加入後自動生效）；區域看板 `AREA_STATUS_CATEGORY_LABEL`（這次不新增分類，D01/F01 的區域看板歸屬未在本次查證範圍內，若現場需要另開票）。
- **五語系翻譯**：`prepare.station.D01`、`prepare.station.F01` 需寫入全部 5 個 locale 檔（`zh-TW`/`en-US`/`vi-VN`/`id-ID`/`th-TH`）：
  - zh-TW：D01「割邊」、F01「夾翅」
  - vi-VN：D01「XẺ BÊN」、F01「DẬP CÁNH」（使用者提供的既有越南文站名）
  - en-US：D01「Edge Trimming」、F01「Fin Clamping」
  - id-ID：D01「Pemotongan Tepi」、F01「Penjepitan Sirip」
  - th-TH：D01「ตัดขอบ」、F01「หนีบครีบ」
- **`work/CONTEXT.md`**：新增 D01、F01 詞條，記錄「這兩站是修復既有硬編碼半殘狀態（`working` 模組早已用到這兩個站別代碼，但未收錄進站別 registry），不是像 J01 那樣的全新拆分站別；D01（割邊）機台範圍沿用 E01（割尾），F01（夾翅）機台範圍沿用 B01（夾尾），兩者皆保留單位重欄位」，避免之後跟 J01 的情境搞混。

## Testing Decisions

- 好的測試只驗證「對外可觀察的行為」（衍生出的資料內容、回傳值），不驗證內部實作細節，依專案 `Vitest-testing-principle.md`。
- **Seam（主要，唯一）：站別 registry 本身**，延續 J01 那次建立的測試檔案（`work/src/modules/shared/lib/stationRegistry.test.ts` 或同等位置）。需新增／擴充的案例：
  - registry 裡存在 `D01` 這一筆，且 `machineFilter` 等於 `E01` 的值、`hasUnitWeight` 為 `true`
  - registry 裡存在 `F01` 這一筆，且 `machineFilter` 等於 `B01` 的值、`hasUnitWeight` 為 `true`
  - 既有站別（`A01`/`B01`/`C01`/`E01`/`H01`/`J01`）的資料在這次改動後維持不變
  - 從 registry 衍生出的 `MACHINE_FILTER_MAP`、`STATION_CODES`、`UNIT_WEIGHT_TYPES`、`STATION_LABEL_KEY`、`STATION_CORE_NAME_MAP` 內容包含 D01、F01 且與衍生前一致
  - `UNIT_WEIGHT_TYPES` 衍生結果包含 `D01` 與 `F01`（跟 J01 相反，這裡是「應該出現」而非「應該排除」）
- **不另外新增的測試**：消費端（`useWorkingQuery.ts`、`useWorkingForm.ts`、`usePrepareEntry.ts`）不另外寫新測試，理由與 J01 spec 相同——這些消費端只是呼叫 registry 衍生出的既有匯出值，測到 registry 資料正確就足以保證消費端行為正確。

## Out of Scope

- `mes/`（後台維護頁 `WorkStatus.vue`）：包含已知的 D01 case 缺漏，這次都不修，留給未來的 mes 站別整併 spec（會一併涵蓋 J01）。
- `working/lib/types.ts` 的 `OPERATION_BLOCK_TYPES`：這次不併入 registry，維持獨立硬編碼陣列。
- 區域看板（`AREA_STATUS_CATEGORY_LABEL`）：這次不新增「割邊」「夾翅」分類，D01/F01 的區域看板歸屬未查證。
- ERP 端（Tiptop `ECB_FILE`/`ECA_FILE`/`ECI_FILE`）的 routing 或機台主檔異動：這次改動範圍完全限於這個 repo 的應用程式碼。

## Further Notes

- 關鍵背景事實：
  - D01（割邊）與 F01（夾翅）目前已經以硬編碼字串形式存在於 `working` 模組（`UNIT_WEIGHT_TYPES`、`OPERATION_BLOCK_TYPES`、`useWorkingForm.ts` 的 switch case），且 `types.ts` 有註解明講這兩站「未收錄於 shared station registry」——這代表系統過去曾經（或有人半途）開始支援這兩站，但沒做完，目前處於半殘狀態。這跟 J01「完全從零開始」的情境不同，這次是修復，不是新增。
  - `laravel/app/Http/Controllers/Api/Tiptop/ReferenceMeasurementController.php` 裡有一份光篩機（欣錦）製程分類單字代號對照表，確認「割邊」對應代號 `D`、「夾翅」對應代號 `F`，但這是 `ta_qcd007` 製程篩選用途、查詢 `eci_file`/`tc_qcg_file`/`qcd_file` 檢驗規格用的欄位，跟本次 registry 引用的 `ecb_file.ecb06`/`ecb08`（routing 工序代碼）是不同的 ERP 資料表/欄位，不能直接當成 routing 資料的證據。
  - D01↔E01（割尾）、F01↔B01（夾尾）的機台對應關係，是生管確認過的實體事實，不是從中文字面（「割邊」像「割尾」、「夾翅」像「夾尾」）推測出來的巧合。
  - en-US/id-ID/th-TH 三語系的翻譯文字是本次擬定的草稿（比照既有站名翻譯風格），非工廠既有正式術語，若後續生管/HR 有正式譯名，可再修正 locale 檔案，不影響其餘實作。
