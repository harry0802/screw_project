# 01 — 新增站別 J01（輾溝），並將站別對照表合併為單一 registry

**What to build:** 現場能在 J01 站正常報工：站別下拉選單看得到「輾溝」、機台篩選顯示與 C01 相同的機台範圍（`C;C1`）、報工畫面不出現單位重欄位、五語系（中/英/越/印尼/泰）都看得到站名翻譯、「快速換班」掃 QR 時能依部門名稱正規化自動判斷為 J01。同時把 `prepare`、`working` 兩個模組裡分散維護的站別對照表（機台篩選、站別代碼清單、單位重站別清單、顯示文字對照）合併成 `work/src/modules/shared/` 底下單一份純資料 registry，作為兩模組共用的唯一事實來源；既有 5 個站別（A01/B01/C01/E01/H01）的資料原樣搬入，不改變任何既有行為。

**Blocked by:** None — can start immediately

**Status:** done（commit `3cac2b4`，含 code review 額外修正的 `executeCompleteWork` J01 完工 ok_quantity 覆蓋缺口）

- [x] `work/src/modules/shared/` 新增站別 registry（純資料模組，無 I/O），含 A01/B01/C01/E01/H01/J01 六筆資料：站別代碼、正規化核心字、i18n key（`prepare.station.<code>`）、機台篩選字串、`hasUnitWeight`
- [x] J01 一筆：`machineFilter` 等於 C01 的值 `"C;C1"`、`hasUnitWeight: false`、核心字「輾溝」
- [x] `prepare/lib/constants.ts` 的 `MACHINE_FILTER_MAP`、`STATION_CODES`（新增 `"J01"`）、`STATION_LABEL_KEY`、`STATION_CORE_NAME_MAP` 改為從 registry 衍生
- [x] `working/composables/useWorkingQuery.ts` 的 `getMachineFilter` switch 改為從 registry 衍生查表，不再手動列 case
- [x] `working/lib/types.ts` 的 `UNIT_WEIGHT_TYPES` 改為從 registry 衍生（只收 `hasUnitWeight: true` 的站別代碼），J01 因此不出現在清單裡；`useWorkingForm.ts` 既有的 `showUnitWeight`／`switch (operation_number)` 邏輯不用改
- [x] 五語系檔（`zh-TW`/`en-US`/`vi-VN`/`id-ID`/`th-TH`）都寫入 `prepare.station.J01`，`zh-TW` 為「輾溝」
- [x] `work/CONTEXT.md`「站 (Category)」詞條補上 J01：從 C01 拆分、排列在 C01 之前、報工行為與 C01 一致但無單位重、與 C01 共用機台範圍與區域看板分類（輾牙分類同時涵蓋 C01 與 J01）
- [x] registry 純資料單元測試（不依賴網路請求）：J01 這一筆存在且 `machineFilter`/`hasUnitWeight` 正確；既有 5 站資料合併後不變；衍生出的 `MACHINE_FILTER_MAP`/`STATION_CODES`/`UNIT_WEIGHT_TYPES`/`STATION_LABEL_KEY`/`STATION_CORE_NAME_MAP` 內容與衍生前一致；`UNIT_WEIGHT_TYPES` 不含 `J01`
- [x] 不動 `mes/`（後台維護頁 `WorkStatus.vue`）、`selfCheck`、`query-detail`、區域看板分類——這些依 spec 判定不需改動
