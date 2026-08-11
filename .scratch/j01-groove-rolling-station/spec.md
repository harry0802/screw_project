Status: ready-for-agent

# 新增站別 J01（輾溝）

Scope: `work/src/modules/prepare`、`work/src/modules/working`、`work/src/locales`、`work/CONTEXT.md`。不涉及 `mes/`（後台維護頁）、`work/src/modules/selfCheck`、`work/src/modules/queryDetail` 的區域看板（Area Board）。

## Problem Statement

現場新增了一個獨立製程 J01（輾溝），是從既有 C01（輾牙）拆分出來、排在 C01 之前的製程步驟。ERP routing 資料已經就緒（`ecb_file.ecb06="J01"`、`ecb_file.ecb17="輾溝"`），但這個系統目前完全不認得 J01：站別下拉選單找不到它、機台篩選查不到對應機台範圍、五語系顯示文字沒有翻譯，導致 J01 這個站的報工作業無法在系統上正常進行。

## Solution

系統新增 J01 站別，行為比照 C01（同一套報工流程、同一批實體機台、同一套機台篩選範圍），唯一差異是 J01 不需要單位重（cold heading unit weight）。J01 的顯示文字（快速換班站別下拉選單、五語系）與機台篩選比照現有 C01 站別的維護模式，新增後即可與 C01 同時、獨立地報工。

目前分散在 `prepare`、`working` 兩個模組裡各自維護的站別相關對照表（機台篩選、站別代碼清單、單位重站別清單、顯示文字對照）在這次改動中合併為單一站別 registry，作為兩個模組共用的唯一事實來源，之後新增或修改站別只需要改一個地方。`mes/`（後台維護頁）目前也有一份獨立、重複的機台篩選 switch，但這次不動、不列入合併範圍。

## User Stories

1. As a 現場報工操作員, I want 在站別下拉選單看到「輾溝」這個新站別, so that 我可以在 J01 開始報工時正確選到這一站
2. As a 現場報工操作員, I want J01 站的報工流程（開站、關站、報工資料寫入）跟 C01 完全一致, so that 我不用重新學一套新的操作方式
3. As a 現場報工操作員, I want 在 J01 站的報工畫面上不會看到單位重欄位, so that 我不會被要求填一個 J01 站根本不需要的資料
4. As a 現場報工操作員, I want 選到 J01 站別時，機台清單顯示的是跟 C01 一樣的機台範圍（`C`/`C1` 類別）, so that 我能找到正確可用的機台，不用切換到其他分類
5. As a 現場報工操作員, I want 我慣用的語言（中/英/越/印尼/泰）裡都看得到「輾溝」這個站名的翻譯, so that 不同國籍的現場人員都能看懂自己選的站
6. As a 使用「快速換班」功能的操作員, I want 掃描 J01 站人員的 QR code 時，如果他的 HR 部門名稱正規化後對應到「輾溝」，能被既有的自動帶入邏輯正確判斷為 J01 站, so that 換班站別自動帶入功能對新站別一樣有效，不需要為 J01 另外寫邏輯
7. As a 使用「生產履歷 / query-detail」查詢工單報工足跡的人員, I want 工單裡有 J01 這個步驟時，能正確看到「輾溝」這個製程名稱與報工紀錄, so that 我能完整追溯這張工單經過的每一站，不會漏掉 J01
8. As a 使用「區域看板」的人員, I want J01 的報工資料照樣可以透過既有「輾牙」分類找到, so that 我不用因為多了一個站別而學一套新的區域查詢方式（ERP 廠區資料本身沒有把 J01/C01 的實體區域分開，J01 用的是跟 C01 完全相同的實體機台）
9. As a 系統維護者, I want 站別相關的機台篩選字串、站別代碼清單、單位重站別清單、顯示文字對照，合併成單一份 registry, so that 之後新增或修改站別（例如將來的 K01、L01…）只需要改一個地方，不會像現在 C01 這樣分散在 3 處各自維護、容易漏改
10. As a 系統維護者, I want 這次合併的範圍只涵蓋 `prepare`、`working` 兩個模組, so that `mes/`（後台維護頁）既有的獨立機台篩選邏輯不會被這次改動意外波及，之後要合併 `mes/` 是另一個獨立的決定
11. As a 系統維護者, I want J01 不被列入「單位重站別清單」, so that 「J01 沒有單位重」這個規則單純靠「不在清單裡」表達，不需要額外的排除邏輯或特殊分支
12. As a 系統維護者, I want `work/CONTEXT.md` 補上 J01 的定義（從 C01 拆分、排列在 C01 之前、報工行為與 C01 一致但無單位重、與 C01 共用機台範圍）, so that 之後的人不用重新考古這些容易被誤解的規則
13. As a QA/測試撰寫者, I want 新的站別 registry 有獨立、不依賴任何網路請求的資料正確性測試涵蓋, so that 之後改動站別資料時能立刻發現遺漏或打錯字，不用等到現場回報才發現

## Implementation Decisions

- **單一 Seam：站別 registry**。在 `work/src/modules/shared/` 新增一份站別 registry（純資料模組，無 I/O），J01 一筆的內容為：站別代碼 `J01`、正規化核心字「輾溝」、i18n key `prepare.station.J01`、機台篩選字串 `"C;C1"`（沿用 C01 的值）、是否需要單位重 `false`。C01 及其餘既有站別（`A01`/`B01`/`E01`/`H01`）比照既有資料一併搬進這份 registry。
- **消費端全部改為衍生（derive），不再各自維護一份**：
  - `work/src/modules/prepare/lib/constants.ts` 的 `MACHINE_FILTER_MAP`、`STATION_CODES`、`STATION_LABEL_KEY`、`STATION_CORE_NAME_MAP` 改為從 registry 衍生（型別 `StationCode` 隨之新增 `"J01"`）。
  - `work/src/modules/working/composables/useWorkingQuery.ts` 裡獨立維護的 `getMachineFilter` switch 改為從 registry 衍生（不再手動列 case）。
  - `work/src/modules/working/lib/types.ts` 的 `UNIT_WEIGHT_TYPES` 改為從 registry 衍生（只收 `hasUnitWeight: true` 的站別代碼；J01 因 `hasUnitWeight: false` 自動不會出現在清單裡，達成「J01 沒有單位重」這個規則，`useWorkingForm.ts` 既有的 `showUnitWeight` 判斷邏輯與 `switch (operation_number)` 初始化邏輯不需要改動，J01 落在既有 switch 的 default（無動作）分支）。
- **不合併的部分**：`mes/src/views/maintain/WorkStatus.vue`（後台維護頁）目前也有一份獨立、重複的機台篩選 switch 與欄位排版 switch，這次維持現狀、不加 J01 case、不合併進 registry——後台維護頁本來就不分站別篩選顯示，J01 資料會以空值／既有通用欄位呈現，不影響既有頁面運作。
- **不需要改動的模組**：
  - `query-detail` 模組（`work/src/modules/queryDetail/`）與 Laravel `QueryDetailController`：現有邏輯已經是通用地讀取 `operation_number`/`operation_name`/`cold_heading_unit_weight`，沒有針對 C01 的特殊分支，J01 的資料一旦出現在 `schedules` 就會被正確顯示，不需要修改。
  - 「快速換班」自動帶入邏輯（`prepare` 模組既有的部門名稱正規化比對）：比對邏輯已經是查 registry（原 `STATION_CORE_NAME_MAP`）而非寫死站別，J01 加入 registry 後自動生效，不需要另外改動比對邏輯本身。
  - 區域看板（`AREA_STATUS_CATEGORY_LABEL`，`query-detail`／`selfCheck` 兩處）：不新增「輾溝」分類。已用真實 ERP 資料確認 `TC_GEA_FILE.TC_GEA02`（區域看板比對用的實體區域名稱欄位）全庫完全沒有「輾溝」這個字——J01 用的是跟 C01 完全相同的實體機台，ERP 本身在「區域」這個維度沒有把兩者分開。J01 的報工資料會自然落在既有「輾牙」分類底下。
- **五語系翻譯**：`prepare.station.J01` key 需寫入全部 5 個 locale 檔（`zh-TW`/`en-US`/`vi-VN`/`id-ID`/`th-TH`），比照既有 `prepare.station.C01` 等 key 的維護模式，`zh-TW` 為「輾溝」。
- **`work/CONTEXT.md`**：在既有「站 (Category)」詞條或新增一條 J01 詞條，記錄「J01 是從 C01 拆分出來、排列在 C01 之前的獨立製程，報工行為與 C01 一致但無單位重，與 C01 共用機台範圍與區域看板分類」這幾件容易被誤解的事實，避免之後重新考古。

## Testing Decisions

- 好的測試只驗證「對外可觀察的行為」（衍生出的資料內容、回傳值），不驗證內部實作細節，依專案 `Vitest-testing-principle.md`。
- **Seam（主要，唯一）：站別 registry 本身**。純資料模組，直接單元測試，不需 MSW／不需 Vue 元件掛載。需涵蓋的案例：
  - registry 裡存在 `J01` 這一筆，且 `machineFilter` 等於 C01 的值（`"C;C1"`）、`hasUnitWeight` 為 `false`
  - 既有 5 個站別（`A01`/`B01`/`C01`/`E01`/`H01`）的資料在合併後維持不變（防止合併過程中打錯字或漏搬資料）
  - 從 registry 衍生出的 `MACHINE_FILTER_MAP`、`STATION_CODES`、`UNIT_WEIGHT_TYPES`、`STATION_LABEL_KEY`、`STATION_CORE_NAME_MAP` 內容與衍生前一致（衍生邏輯本身的正確性）
  - `UNIT_WEIGHT_TYPES` 衍生結果不包含 `J01`
  - 前例：`work/src/modules/shared/utils/sanitizeTiptopKeyword.test.ts`、`work/src/modules/working/utils/removableWorkstations.test.ts`（同為不依賴 I/O 的純函式／純資料測試風格）。
- **不另外新增的測試**：`useWorkingQuery.ts`、`useWorkingForm.ts`、`usePrepareEntry.ts` 等消費端本身不另外寫新測試——這些消費端只是改成呼叫 registry 衍生出的既有匯出值，型別與呼叫介面不變，測到 registry 資料正確就足以保證消費端行為正確。五語系翻譯文字與「快速換班」自動帶入功能的既有測試（如已存在）不需要為 J01 新增案例，因為比對邏輯本身是資料驅動、不分站別。

## Out of Scope

- `mes/`（後台維護頁 `WorkStatus.vue`）的機台篩選與欄位排版 switch：這次不加 J01 case，也不合併進 registry。
- `selfCheck` 模組：這次不動，不加 J01 相關的比對邏輯或類別。
- 區域看板（`AREA_STATUS_CATEGORY_LABEL`）新增「輾溝」分類：目前 ERP 資料不支援（`TC_GEA_FILE.TC_GEA02` 沒有「輾溝」文字），這次不建立。
- ERP 端（Tiptop `ECB_FILE`/`ECA_FILE`/`ECI_FILE`）的 routing 或機台主檔異動：已確認 ERP 端資料就緒，這次改動範圍完全限於這個 repo 的應用程式碼。
- `MACHINE_FILTER_MAP` 裡查無 ERP 資料的另外 4 個站別代碼（`001`/`002`/`00E`/`00D`）：既有規則維持不動，不列入這次 registry 合併範圍的資料正確性保證對象（可以搬進 registry 結構，但不是這次要新增或修改的重點）。

## Further Notes

- 關鍵背景事實（已用真實 ERP 資料查證，非猜測）：
  - 這次的範例工單 F313-2607000460 的 ERP routing 資料為 `ECB03=15`（J01）緊接在 `ECB03=20`（C01）之前，`ECB08`（工作站代號）兩者皆為 `"C"`。
  - `ECB_FILE.ECB17`（每個 routing 步驟自己的製程名稱欄位）J01 為「輾溝」、C01 為「輾牙」——這是 `schedules.operation_name` 真正的資料來源，兩者天生就不同，不需要額外處理。
  - `ECA_FILE.ECA02`（工作站說明，`schedules.workstation_name` 的來源）J01 與 C01 皆為「輾牙」，兩者相同——這是預期內的，因為兩個製程共用同一個工作站代號 `C`。
  - `TC_GEA_FILE`（區域看板資料來源）全庫掃描完全沒有「輾溝」文字，只有「輾牙AT」「輾牙BT1」等既有區域名稱。
  - J01 目前在 ERP 全庫的 routing 資料只有 3 筆（相對 C01 的 1074 筆），是剛開始鋪開的新製程，之後會有更多料號陸續補上 J01 的 routing。
- 建議實作時同步確認：`work/CONTEXT.md`「站 (Category)」詞條原本只提到「打頭／輾牙／夾尾」三個區域看板分類，這次可以順便註記「輾牙分類同時涵蓋 C01 與 J01 兩個 `operation_number`，兩者在 ERP 區域資料上無法區分」這件容易被誤解的事實。
