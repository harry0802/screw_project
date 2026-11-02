# KPI 紀錄｜work（報工前端，Vue 3 + Nuxt UI + TanStack Query）

> 期間：2026-09-01 ～ 2026-10-06｜作者：harry（32 筆）

---

## 1. 站別生產日報表（queryDetail）｜09-01 ～ 09-02

- **項目類型**：功能開發＋Bug 修復
- **核心動作**：日報表遷移至 Nuxt UI Table，新增「排除未出站」開關（#15），修復釘選／resize 崩潰
- **專業說明**：
  - 遷移 Nuxt UI Table（行為不變）；Excel 匯出數量／重量欄位改為**數值型別**（原為文字，Excel 無法加總）。
  - 修復 pinning／resize 表頭 slot 讀不到 `column/header` 導致整頁渲染崩潰；補釘選切換與 localStorage 持久化元件測試。
  - 站點日報表等 API 改走統一 http client，**422 錯誤訊息可正確顯示**。
  - `fetchMachinesInArea` 遷移至 TanStack Query；補 ADR 0007（站別日報表 UTC 決策）修斷鏈引用。

## 2. 單重逐筆化（#65、#66）｜09-08 ～ 09-10

- **項目類型**：功能開發＋技術重構
- **核心動作**：報工送出時把單重逐筆寫入 work 記錄，顯示資料來源
- **專業說明**：
  - 報工送出寫單重（#65）；`WorkLogTable` 顯示逐筆單重（#66），後以現場回饋**移除「排程值」來源標示避免混淆**。
  - 新增 `resolveUnitWeight` 共用函數、停止寫回 `schedules`；`WorkLogGrid` 逐筆單重取代整表共用排程值。
  - AK/CP 複合機現場確認，修正 B01/F01/E01/D01 `machineFilter` 與單位重。
  - 影響：重量不再被整張排程值綁死，報表重量與實際報工一致；CONTEXT.md 同步改寫為「`works.unit_weight` 主線＋三層 fallback」。

## 3. 換班與中斷任務｜09-09 ～ 09-10
- 換班改呼叫後端**單一 Transaction API**，取代四支序列呼叫（避免中途失敗留下半套資料）。
- 中斷任務連坐名單改讀當前工站在場人員，不讀 userStore（修錯誤連坐）。
- `useMachineContext` 改吃參數、拆掉重複 `useWorkingQuery()`；`useUserStore` 改名 `usePrepareHandoffStore` 消除撞名。

## 4. 設計系統 BaseDrawer／BaseSwitch｜09-02、09-15
- BaseSwitch 退回薄的 Nuxt UI pass-through。
- BaseDrawer：修復點擊 combobox 下拉選項誤關 Drawer；完全關閉 Reka 自動外部互動關閉，改自行處理遮罩點擊；精抽工單隱藏掃描 input 移進 content slot。

## 5. 異常警示（#195～#198）｜10-06
- **項目類型**：功能開發
- **核心動作**：異常警示頁加站統計卡與站篩選（#197）、「已中斷」子分頁（#198）、孤兒任務顯示「尚未上機」＋搜尋防抖 500ms（#196）、篩選列整併（狀態按鈕合一、站別卡改單行標籤）。
- 補 CONTEXT「異常警示」詞條（#195）；移除誤加的 `homreen.gif`。

## 6. 建置
- 重產 `package-lock.json`，修正 `npm ci` 缺 `unplugin` 與 `picomatch` 版本不符。
