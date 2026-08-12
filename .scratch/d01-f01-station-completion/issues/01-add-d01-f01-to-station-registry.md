# 01 — 站別 registry 新增 D01/F01

**What to build:** D01（割邊）、F01（夾翅）加入站別 registry，成為跟既有站別（A01/B01/C01/E01/H01/J01）同等完整、可以在下拉選單選到、可以查到機台、可以報工的正式站別。

機台範圍沿用生管已核實的實體對應：D01（在「割尾」實體位置製作）沿用 E01（割尾）的機台篩選；F01（在「夾尾」實體位置製作）沿用 B01（夾尾）的機台篩選。兩站皆保留單位重欄位（`hasUnitWeight: true`），跟現有硬編碼行為一致。

`working` 模組裡原本因為 D01/F01 不在 registry、只能手動 append 進 `UNIT_WEIGHT_TYPES` 的硬編碼字串與相關註解要移除，改成完全由 registry 衍生（跟其他站別一致）。`useWorkingForm.ts` 裡既有的 `case "D01"`／`case "F01"` 邏輯本身不變，只是資料來源從「知道字串存在」變成「registry 確認存在」。

五語系翻譯（`prepare.station.D01`/`prepare.station.F01`）：
- zh-TW：D01「割邊」、F01「夾翅」
- vi-VN：D01「XẺ BÊN」、F01「DẬP CÁNH」
- en-US：D01「Edge Trimming」、F01「Fin Clamping」
- id-ID：D01「Pemotongan Tepi」、F01「Penjepitan Sirip」
- th-TH：D01「ตัดขอบ」、F01「หนีบครีบ」

`work/CONTEXT.md` 補上 D01、F01 的定義：機台範圍分別沿用割尾 E01、夾尾 B01；這是修復既有硬編碼半殘狀態（`working` 模組早已用到這兩個站別代碼但未收錄進 registry），不是像 J01 那樣的全新拆分站別。

**Blocked by:** None — 可立即開始

**Status:** done

- [x] Registry 新增 `D01`：`coreName: "割邊"`、`labelKey: "prepare.station.D01"`、`machineFilter` 等於 `E01` 的值、`hasUnitWeight: true`
- [x] Registry 新增 `F01`：`coreName: "夾翅"`、`labelKey: "prepare.station.F01"`、`machineFilter` 等於 `B01` 的值、`hasUnitWeight: true`
- [x] `StationCode` 型別新增 `"D01"`、`"F01"`
- [x] `working/lib/types.ts` 移除 `UNIT_WEIGHT_TYPES` 手動 append `"D01"`/`"F01"` 的硬編碼與相關註解，改為完全由 registry 衍生
- [x] 五語系（`zh-TW`/`en-US`/`vi-VN`/`id-ID`/`th-TH`）locale 檔寫入 `prepare.station.D01`、`prepare.station.F01`
- [x] Registry 測試新增：`D01`、`F01` 資料正確性（`machineFilter` 對齊 E01/B01、`hasUnitWeight` 為 `true`）；既有站別（`A01`/`B01`/`C01`/`E01`/`H01`/`J01`）資料維持不變；衍生出的 `MACHINE_FILTER_MAP`/`STATION_CODES`/`UNIT_WEIGHT_TYPES`/`STATION_LABEL_KEY`/`STATION_CORE_NAME_MAP` 皆包含 D01、F01 且與衍生前一致
- [x] `work/CONTEXT.md` 新增 D01、F01 詞條，記錄機台對應關係與「修復半殘狀態」背景
