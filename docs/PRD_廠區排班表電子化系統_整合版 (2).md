# 產品需求規格書 (PRD)：廠區排班表電子化系統

**涵蓋單位：打頭課 / 夾尾與割尾課 / 輾牙課**
**版本：v1.14（v1.11 查證既有 `laravel/` 專案資料庫連線與既有 migration 相容性；v1.12 新增排班範本功能（4.8，新表由8張增為11張）；v1.13 新增工時計算規則（正班/加班/跨日，4.3）、`shift_presets`/`roles` 開放後台CRUD並補status欄位、範本功能5項細節決策、原型索引；v1.14 全文矛盾檢查修正——`emp_id`筆誤、機台範圍維護方式以ADR-0002為準（廢除v1.10 override map規劃）、加班/工時計算統一改前端純函數（移除`OvertimeCalculator`後端服務）、`attendance_exceptions`改用`start_date`/`end_date`區間、新增4.9歷史查詢／4.10排班衝突提示、範本補人步驟與usage tracking——沿用 v1.10 前端併入 `mes`、移除 `system_users` 等結論）**

> ⚠️ **本文件部分內容已比對真實 ERP／既有專案資料庫與既有 `mes`／`work` 前端程式碼，部分仍為未驗證假設，兩者混在文件裡，閱讀時請留意各節標註。**
> 已確認：排班系統**是既有 MES（`webapp`／`webapp_prod`，Oracle）的一部分**，直接建在同一個資料庫裡，不是另開專案事後對接（見第7、8.2節）；`departments` 代碼（B210/B220/B230）直接沿用 `hr.Department`，只有3筆直接寫死；`roles`（技師/助手/半技師...）確認要獨立新建；不新建 `employees` 表，直接參照既有 `webapp.USERS`。**機台不建主檔／同步機制**——`zones` 直接用文字欄位記錄機台範圍與數量，不逐機台管理（見第2、4.1、8.3節），`old_erp.MCH_SPEC` 體系僅供未來需要機台級追蹤時參考。**✅ v1.10 新確認**：前端併入既有 `mes` 專案（Plain JS + Bootstrap Vue Next，非原規劃的 TypeScript/NuxtUI），路由改為 `/staff-schedule` 以避開既有「排程」（APS 生產排程，`/schedule`）撞名；系統操作者權限比照 `mes` 既有 `App.vue` 的部門白名單模式，不新建 `system_users` 認證層或 role 欄位（詳見第5、8.1節）。仍待確認：`wip`／`conmas`／`trigger_rotary_part` 三個連線、Oracle 命名慣例與部署位置、AD/SSO（詳見「資料現況調查清單」與文末附錄），這些調查與本次架構定案為平行、不互相阻塞的任務。
> 名詞邊界對照（避免跟既有網域詞彙混淆，詳見 `mes/CONTEXT.md`「排班」小節與 [ADR-0001](../mes/docs/adr/0001-cut-tail-zone-not-mirroring-hr-subdept.md)）：本文件的 **Zone（區）** ≠ `work/CONTEXT.md` 的「區域 (Area)」（ERP 地理主檔）；本文件的 **Department（課）** ≠ `work/CONTEXT.md` 的「站 (Category)」（製程分類）；本文件的**機台範圍快照** ≠ `work/CONTEXT.md` 的「機台 (Machine)」（`works.machine`，即時 ERP 查詢代碼）——四組概念中文用字相近或相同，但資料來源互相獨立、無 join 關係，刻意不同步。

---

## 1. 產品概述與目標

本專案將廠區三個課別（打頭課、夾尾與割尾課、輾牙課）的 Excel 現場編制排班表全面數位化，以單一系統、共用元件與統一資料模型取代原本三套各自獨立、格式不一的 Excel 表單。**本系統是廠內既有 MES 的一部分**（建置於既有 `webapp`／`webapp_prod` 系統內，見第7、8.2節），不是獨立系統之後再對接 MES。

三課現況共同的痛點：

- 時間欄位可被輸入非時間格式的文字（如「支援修改抽線」誤植進加班欄）。
- 班別、職級（如「技」班未標準化）、備註內容混雜於同一欄位，難以查詢與統計。
- 機動任務、跨單位支援、異常出勤等資訊寫在備註裡，無法系統化追蹤。
- 三課表單各自為政，格式不一致，維護與教育訓練成本高。

**核心目標：**

1. 建立三課共用的資料模型與 UI 元件，一次開發、三課共用，降低維護成本。
2. 用結構化欄位（下拉選單、快速按鈕、多選標籤）取代自由輸入，從源頭防呆。
3. 標準化人員職級、班別時間、任務類型，作為後續 ERP 工時結算與數據分析的基礎。
4. 支援機台區域的動態調整與歷史追溯（因應產線重組）。
5. 分離「標準排班」與「跨單位支援 / 異常出勤」資料，確保資料庫正規化。

**本期範圍界定（重要）：**

- 系統操作者為**廠務／生管**（後台排班作業），非現場外籍作業員直接透過 HMI 操作；因此本期不做觸控 kiosk 等級的現場終端優化。
- **本系統即是 MES 的一部分**，不存在「與 MES 整合」這個外部介接步驟（見第7節）；與 MES 內其他既有模組（`WORKS`／`TASKS`／`SCHEDULES`）之間要不要做資料關聯，是獨立的產品決策，非本期必要範圍。
- 多國語系（繁體中文、英文、越南文、泰文、印尼文）為三課共用需求，本期一併完成。
- **歷年 Excel 排班資料不匯入系統**：系統資料自上線日起算，上線前的歷史排班紀錄維持以原始 Excel 檔案封存查閱，不搬遷至資料庫，以簡化開發範圍並避免舊資料格式不一造成的清理成本。

---

## 2. 名詞定義與階層架構

三份原始 PRD 對「工作站 / 區域 / 機台」用詞並不一致（例如「workstation」在不同文件中分別指課別或區域）。本版統一為三層階層：

```
課別 (Department)  →  區域 (Zone)  →  機台 (Machine)
打頭課              A區 / E區...      A01, E1...
夾尾與割尾課         夾尾區 / 割尾區    AK01, BK01, CP01...
輾牙課              AT~ET（5個字尾區） AT01, BT01...
```

- **Department（課）**：打頭課、夾尾與割尾課、輾牙課，共 3 個，對應現場「三個工作站」的說法。**✅ 已確認**：HR 系統（`hr.Department`）已有對應代碼 `B210`＝打頭課、`B220`＝夾尾課、`B230`＝輾牙課，`departments.code` 直接沿用這組代碼，不用另外編碼。
  - **⚠️ 待決策**：HR 組織結構裡「割尾」是 `B220` 底下的正式子部門 `B221-01`（割尾組），不是跟夾尾同層級的區，跟本文件把「割尾區」當 Zone 處理的假設不完全一致。目前建議：**排班系統維持現有的 Department/Zone 兩層設計**（夾尾與割尾課＝1 個 Department，夾尾區/割尾區＝2 個 Zone），因為這對應現場實際排班操作方式（UI 雙 Tab）；`departments`／`zones` 各自加一個可為空的 `hr_org_code` 欄位，存對應的 HR 組織代碼（`departments.hr_org_code = B220`、割尾 Zone 的 `hr_org_code = B221-01`）供未來報表對照，不強迫我方階層完全鏡射 HR 組織圖。
- **Zone（區）**：課別底下的機台分區，是排班的實際指派單位。夾尾與割尾課在 UI 上以 Tab 呈現「夾尾區」「割尾區」兩個 Zone；輾牙課依 A~E 字尾分為 5 個 Zone。**Zone 不逐機台建立正規化主檔**，改用兩個文字/數字欄位直接記錄：`machine_range_text`（如「C01~C13, C18~C22」，可非連續）、`machine_count`（如 18），由後台人工維護（見 4.1、8.3）。
- **Machine（機台）**：AK01/CP12/E1/AT01 這類代碼**不建獨立主檔**，只以文字形式存在於 `zones.machine_range_text` 與每筆 `daily_schedules` 的快照欄位中。**背景**：真正的生產機台主檔其實已存在於 `old_erp.MCH_SPEC`（605筆）＋`MCH_KIND`＋`MCH_GROUP`＋`MCH_LEAD`（`hr.Machine` 是打卡機主檔，非生產機台），但因為排班系統的交易資料本來就不逐機台指派（見 4.1），做一張同步表＋跨庫排程去維護一份「用不太到的機台清單」投資報酬率不高，v1.8 決定不做，需要時再從 `old_erp.MCH_SPEC` 參考建置。

---

## 3. 各課別現況與差異需求

### 3.1 打頭課

- **機台範圍**：E1~E11（穩定），A 區具動態性，曾由 A01~A24 拆分為 A01~A13 與 A14~A26。
- **班別時間**（原兩段時間已換算為「單一區間＋休息扣除」，見 4.2）：

| 班別 | 上班區間        | 休息扣除    | 出現次數 | 系統設定                              |
| :--- | :-------------- | :---------- | :------- | :------------------------------------ |
| 日班 | 07:30~16:00     | 30 分鐘     | 111      | 日班預設值                            |
| 日班 | 08:00~16:30     | 30 分鐘     | 58       | 日班常見選項                          |
| 日班 | 08:00~17:00     | **60 分鐘** | 39       | 日班常見選項（唯一 1 小時休息的組合） |
| 夜班 | 19:30~次日04:00 | 30 分鐘     | 35       | 夜班預設值                            |
| 夜班 | 18:30~次日03:00 | 30 分鐘     | 16       | 夜班常見選項                          |
| 夜班 | 16:00~次日00:30 | 30 分鐘     | 14       | 夜班常見選項                          |

- **加班**：+2H / +3H 快速按鈕，依下班時間自動推算（例：16:30 下班點 +3H → 16:30~19:30）。需支援跨日驗證。
- **職級**：助手(124)、技師(105)、半技師(9)、學習技師(9)。
- **常用人員**：EA031林建南、M0464安東尼、M0401陳文維 等高頻人員。（此欄位為現況調查原始資料，對應功能已於 4.7 廢除，不再實作 Quick Picks）
- **任務標籤**：兼EF5台、機動支援、車件機台 等。
- **異常出勤**：支援熱處理、支援輾牙、請假、返鄉。

### 3.2 夾尾與割尾課

- **機台範圍**：夾尾區 AK01~AK23、BK01~BK10；割尾區 CP01~CP29。UI 以 Tab 徹底分離兩區，解決原 Excel 表格上下拼接、表頭重複的問題。
- **班別時間**（原兩段時間已換算為「單一區間＋休息扣除」，見 4.2）：

| 班別 | 上班區間        | 休息扣除    | 出現次數 | 系統設定                            |
| :--- | :-------------- | :---------- | :------- | :---------------------------------- |
| 日班 | 07:30~16:00     | 30 分鐘     | 42       | 日班選項 A                          |
| 日班 | 08:00~17:00     | **60 分鐘** | 42       | 日班選項 B（唯一 1 小時休息的組合） |
| 日班 | 08:00~16:30     | 30 分鐘     | 19       | 日班選項 C                          |
| 夜班 | 16:00~次日00:30 | 30 分鐘     | 特例     | 保留選項，非預設                    |

- **加班**：欄位嚴格限制僅能輸入時間格式或點選 +1H/+2H/+3H，阻擋任何文字輸入。
- **職級校正**：原「技」班修正為人員屬性「技師」，班別仍歸類日班。
- **常用人員**：ED001林榮吉、M0324阮庭勝、M0450卡羅、ED065潘建民 等。（此欄位為現況調查原始資料，對應功能已於 4.7 廢除，不再實作 Quick Picks）
- **任務標籤**：機動性支援夾尾、加班支援AK/BK、排長尺寸螺絲。
- **異常出勤**：請假區間（如 5/18~5/22）、支援修改抽線、支援多沖，移至獨立模組登錄。

### 3.3 輾牙課

- **機台範圍**：AT~ET，以「T」字尾命名，5 個 Zone，開工時間 07:30 或 08:00 分佈平均，選擇區域後不鎖死上班時間，提供 A/B 選項快速切換。
- **班別時間**（原兩段時間已換算為「單一區間＋休息扣除」，見 4.2）：

| 班別 | 上班區間        | 休息扣除 | 出現次數 | 系統設定       |
| :--- | :-------------- | :------- | :------- | :------------- |
| 日班 | 08:00~16:30     | 30 分鐘  | 83       | 日班預設選項 A |
| 日班 | 07:30~16:00     | 30 分鐘  | 73       | 日班預設選項 B |
| 夜班 | 19:30~次日04:00 | 30 分鐘  | 23       | 夜班預設選項 A |
| 夜班 | 16:00~次日00:30 | 30 分鐘  | 13       | 夜班預設選項 B |

- **加班**：以 +3H 為絕對主力（近 8 成），需實作 +2H/+3H 快速按鈕，自動依下班時間推算（例：17:00 下班點 +3H → 17:00~20:00）。
- **職級**：技師、助手、半技師、培訓半技師。
- **常用人員**：M0301武文如、EE029吳金線、M0420瑞奇 等 10 位全勤同仁。（此欄位為現況調查原始資料，對應功能已於 4.7 廢除，不再實作 Quick Picks）
- **任務標籤**：機動式支援它區、打頭支援、車件、BT1/BT2車件、巡檢車件(管牙)+DY。

---

## 4. 共用核心功能模組

以下模組三課共用同一套元件與資料表，僅資料內容依 `department_id` 區分。

### 4.1 機台與區域管理

- 提供後台管理介面，允許生管／IT 人員新增、停用、合併或拆分機台區域群組——直接編輯 `zones` 的 `machine_range_text`（如「C01~C13, C18~C22」）與 `machine_count`，不透過機台主檔或關聯表。
- **版本正確性靠交易表快照，不靠另建版本控制表**：`zones` 只代表「目前」生效的定義，機台重組（如打頭課 A01~A24 拆分為 A01~A13 與 A14~A26）時後台直接改。每筆 `daily_schedules` 寫入時都會把當下的 `zone_snapshot`／`machine_range_snapshot`／`machine_count_snapshot` 存下來，查詢歷史表單時讀的是這些快照欄位，不受 `zones` 之後被修改影響，不需要為此另外做 effective-dated 的關聯表（詳見 8.3）。
- **排班單位是「區（機台群組）」而非單一機台**：現場排班表以一整組機台（如「C01~C13, C18~C22」共 18 台）配置給數名人員共同負責，每人各自有獨立的上下班時間，並非一人對應一台機台。因此 `daily_schedules` 以 `zone_id` 為排班單位，搭配當天實際涵蓋的機台號碼快照與機台數，不逐機台建立排班紀錄。
- **一人跨區支援**：若某人當天負責的機台範圍實質跨越兩個正式 Zone（而不只是同一 Zone 內號碼不連續），維持該筆紀錄的 `zone_id` 為主要區，另以「兼區支援」任務標籤 + `note` 補充說明次要區域範圍（做法同 4.5 的角色/任務組合處理原則），不另外建立 Zone 多對多關聯表。

### 4.2 班別與時間配置

- **上班時間簡化為單一區間**：原 Excel／舊版設計以「上班時間\_1 + 上班時間\_2」兩段表示（中間空隙代表午休），本版改為單一 `work_start` ~ `work_end` 區間，另加 `break_minutes`（休息分鐘數，**預設 30 分鐘**）欄位，系統自動以「區間時數 − 休息分鐘」算出實際工時，不用讓使用者拆兩段輸入。
  - 實際盤點三課共 13 組歷史班別組合，**僅打頭課「08:00~17:00」與夾尾割尾課「08:00~17:00」這一組（原上班時間\_1/2 為 08:00~12:00、13:00~17:00）休息為 60 分鐘**，其餘全部是 30 分鐘，因此 `break_minutes` 預設 30 分鐘可覆蓋絕大多數情境，此組例外用下一點的覆寫機制處理。
  - 現場排班表若仍需顯示「上班～午休～下班」三段式呈現，由前端依 `work_start` + `break_minutes` 反推顯示文字即可，資料庫不需要重複儲存午休起訖時間。
- **預填不等於鎖定**：`shift_presets` 依 `department_id` 提供下拉選單／快速按鈕，選取後預填 `work_start`／`work_end`／`break_minutes`，但這三個欄位在表單上永遠是**可自由編輯的一般輸入框**，不做成唯讀或只能選單擇一——現場常有比預設值早到、晚退，或前述 60 分鐘休息的例外情況，使用者可直接改動預填值，不需要為每一種例外都在後端多開一筆 preset。此原則同樣適用於 4.3 的加班快速按鈕。
- 加班欄位嚴格限制輸入格式（時間或快速按鈕），阻擋任意文字輸入，從源頭杜絕「支援修改抽線」誤植進時間欄位的問題。
- **✅ v1.13 修正跨日判斷方式**：夜班（例：`work_start` 19:30、`work_end` 次日 04:00）**不用「`work_end < work_start` 時系統自動視為跨日」這種數值比大小的隱性推斷**，改成 `daily_schedules`／`shift_presets`／`schedule_template_items` 都明確加一個 `work_end_next_day` boolean 欄位，由 preset 預填、可覆寫。理由：數值比大小的推斷在「手動覆寫成很奇怪的時間組合」時會誤判，明確欄位不會，見 4.11 原型驗證。
- **✅ v1.13 `shift_presets` 開放後台 CRUD**：跟 `zones`（見4.1）、`roles`、`task_tags` 一樣，開放現場自行新增／停用／調整時間組合（含 `break_minutes`／`work_end_next_day`），不用工程師改資料庫——這是回應「現場彈性」的一貫原則，時間預設選項沒理由是唯一例外。軟停用（`status`／`is_default` 不直接刪除舊組合），避免歷史排班紀錄的 preset 來源對照失效。

### 4.3 加班快速按鈕

- +1H / +2H / +3H 按鈕，依當班下班時間（`work_end`）自動推算加班起訖時間 `ot_start`／`ot_end`，帶入後同樣是可自由編輯的一般輸入框，使用者可再手動微調後確認（同 4.2 之預填原則）。
- **✅ v1.14 修正計算邏輯歸屬（原 v1.8 規劃由後端算，跟本節新增的工時 breakdown 原則矛盾）**：`ot_start`／`ot_end` 推算跟下方的工時 breakdown 一樣，都是**前端純函數**（輸入 `work_end`／`work_end_next_day`／N 小時，輸出 `ot_start`／`ot_end`，含跨日 wrap），不呼叫後端——沒有理由讓比 breakdown 更簡單的日期加法反而多繞一次網路請求。8.1／8.2 的 `OvertimeCalculator` 說法一併修正，前端三課共用同一元件／同一組純函數。
- **✅ v1.13 新增工時計算規則**（原本只存欄位、沒有任何地方算出「總工時」）：
  - **用途確認**：工時數字是**顯示用途**，不涉及薪資／加班費結算（結算依歸既有 HR 系統，見第9節），因此不落地存欄位，前端即時算即可。
  - **正班工時** = `(work_end - work_start，若 work_end_next_day 則 +24h) - break_minutes/60`。
  - **加班工時**：❗**不可沿用 `work_end_next_day`**，必須獨立判斷——只比較 `ot_end` 與 `ot_start` 自己的數值大小，`ot_end < ot_start` 代表加班自己跨了一次午夜，+24h 即可（安全前提：`ot_start` 恆等於 `work_end`、加班最多 +3H，不會再跨第二個午夜）。這條規則已用原型驗證過「沿用 `work_end_next_day`」在邊界案例下會算出負數工時的錯誤結果，見 4.11。
  - 加班時段不扣休息（`break_minutes` 只作用於正班區間），現有資料未見加班中有休息的情境。

### 4.4 人員與職級配置

- **✅ 已確認：不新建 `employees` 表，直接參照既有 `webapp.USERS`**。既有 `laravel/` 專案的 `USERS` 表（`ID`、`EMPLOYEE_ID`／`CODE` 對應 `hr.Employee`、`DEPARTMENT_ID`/`NAME`、`JOB_ID`/`NAME`）已經是 `hr.Employee`／`Department`／`Job` 的定期同步快照，且 `webapp.WORK_PERSONALS` 等既有表已用 `USER_ID` 當外鍵。排班系統的 `daily_schedules.user_id` 直接 FK 到 `webapp.USERS.ID`，不重造一張平行的人員主檔。
  - **⚠️ 待確認**：`USERS.CODE` 是否等同 `hr.Employee.Code`（`D0910101` 格式），跟現場 Excel 慣用的 `EA031`／`M0464` 格式仍對不上，需要進一步核對 `USERS` 表或 `wip`／`conmas` 是否存有這組現場慣用代碼、或者 `EA031` 只是現場自己編的別名，之後在排班介面上要不要保留顯示。
- 標準職級主檔（`roles`）：技師、助手、半技師、學習技師、培訓半技師，選擇人員時自動帶出職級，取代原表單「技」等非標準寫法。**✅ 已確認**：`hr.Job`／`USERS.JOB_NAME` 只有「技師/二等技師/一等技師」，沒有「助手/半技師/學習技師/培訓半技師」，這些是廠內非正式稱呼，`roles` 必須維持獨立新建，不能對接既有職務主檔。
- **不另建「預設職級」對應表**：選擇人員時要預填的職級，用「查這個人在該課別最近一筆 `daily_schedules.role_id_snapshot`」取得建議值即可（該人第一次被排班時沒有建議值，手動選一次就好），不用維護一張獨立的人員-職級對應表。
- 排班紀錄寫入時保存職級快照，避免日後職級調整影響歷史紀錄正確性——這份快照本身同時也是上一點「預設職級」查詢的資料來源，一魚兩吃。

### 4.5 任務標籤（Task Tags）

- 將原本寫在備註欄、可歸類、會重複出現的機動任務，改為可複選標籤（Checkbox / 多選 Select），依課別分類顯示（見 3.1~3.3 各課標籤範例）。
- 標籤與排班紀錄為多對多關聯，便於後續依標籤統計（如「本月機動支援夾尾的總人次」、「誰教過其他技師」）。
- **角色/任務組合不固定的處理原則**：現場常見「職級 + 多重任務」的自由組合（例：「技師/兼BF區支援」「技師/機動支援(教導技師)」「支援BF11-15」），其中「教導技師」這類會反覆出現、可歸類的角色型任務，獨立新增為標籤（如「教導/訓練」），可勾選、可統計；但「BF11-15」這種指到**具體機台號碼區間**的描述，因人因事變動、不可能窮舉成固定標籤，改由 `daily_schedules.note`（補充說明，自由文字，選填）承接，不強制結構化。
  - 這與最初要消除的「備註欄位髒資料」問題不同：原問題是自由文字被誤填進「時間」等格式化欄位，或整段任務描述完全埋在備註裡查不到；現在可歸類的任務都已拆進標籤，`note` 只承接真正無法預先窮舉的細節，不影響時間欄位防呆與標籤統計的效果。
  - 若日後發現 `note` 裡某個範圍或描述高頻重複出現，可再將其拉出獨立為正式標籤，不影響既有資料結構。

### 4.6 跨單位與異常出勤（獨立模組）

- **✅ v1.15 修正：本節原規劃「改以獨立頁籤或彈出視窗（Modal）登錄」已被 throwaway 原型（`throwaway/staff-schedule-prototype` branch, commit `de36f7d`）驗證推翻，並已於 issue #35（`ScheduleResultTable` 同表混合渲染，打頭課率先落地）正式落地生產。** 改為：請假、返鄉、跨課支援、支援修改抽線、支援多沖等非標準排班行為**跟正常排班列同一張 `<table>` 呈現**，固定排序在表格最下面、套用琥珀色/警示底色標記跟正常排班列區分；此區塊預設就存在——沒有例外資料時顯示空狀態文字（如「目前無請假／支援紀錄」），不是整塊隱藏。`resultColumns`／`exceptionColumns` 欄位定義收斂成同一組欄位設定的聯集，例外列不適用的欄位（如機台範圍、班別）留空，不另外開獨立表格或 Modal。打頭課（`HeadingSchedule.vue`）已落地；夾尾／輾牙課套用同一能力見 issue #59。
- 請假、返鄉、跨課支援、支援修改抽線、支援多沖等非標準排班行為，資料庫層一律移出主排班表，寫入獨立的 `attendance_exceptions` 表，避免污染機台稼動資料（UI 呈現方式見上一點的 v1.15 修正，資料庫層仍是獨立表，只是畫面上同表呈現）。
- 跨課支援需記錄目標支援課別，便於雙邊課別對帳工時。
- **✅ v1.14 修正：`attendance_exceptions` 改用 `start_date`／`end_date` 區間，取代原本的單一 `exception_date`**。理由：3.2 節現況資料明確出現「請假區間（如 5/18~5/22）」這種跨多天的請假，單一日期欄位無法一次登錄，會被迫拆成 5 筆重複紀錄；改用區間後，單日情境就是 `start_date = end_date`，多日請假一筆搞定。查詢「某天是否有人請假」時用 `WHERE :date BETWEEN start_date AND end_date`。
  - **⚠️ 這是本輪暫定方案，非現場最終確認**：具體排假的操作習慣（比如是否需要跳過假日/國定假日、半天假怎麼處理）還沒細問，先用區間欄位頂住已知的多日請假需求，細節之後再補。
  - 排班規劃的前瞻天數（現場實際排班表大約抓一週）跟這裡的請假登錄區間是兩件獨立的事，不要混為一談——請假區間是「這個人哪幾天不能來」的登錄需求，跟系統一次能編輯多少天班表無關，見第9節待確認事項。

### 4.7 人員選擇改為部門/區域搜尋（不做「常用人員」Quick Picks）

- **✅ v1.11 廢除本節原規劃的「近30天出現次數最多」動態 Top N 快速選人功能**。原始構想是想解決「Excel 手動輸入太慢」的問題，但重新檢視現場出勤型態後發現：三課出勤本來就是固定班底、每天上班人數穩定，代表每個人的出現頻率分布本身就很平坦——算出來的「Top N 常用人員」跟「這個課別全部的人」幾乎是同一組，統計結果沒有鑑別度，做了也等於沒做，屬於過度設計。
- **改為兩種模式並存的部門/區域篩選＋搜尋**，不做任何「猜測常用」的排序邏輯，決定性、可預測：
  1. **預設：本課篩選**——排班時先選課別／Zone，直接列出（或打字搜尋）該課別下 `webapp.USERS`（`WHERE DEPARTMENT_ID = :department_id`），對應絕大多數「排本課的人」情境。
  2. **彈性：全部部門搜尋**——UI 提供切換（如一個 tab 或勾選「跨課搜尋」），拿掉 `DEPARTMENT_ID` 篩選條件，改成對全體 `webapp.USERS` 打字搜尋（姓名／工號），涵蓋臨時插人、跨課支援等現場常見的例外情境，不需要為此另建欄位或表——跟模式 1 是同一支查詢 API，差別只在有沒有帶 `department_id` 參數。
  3. 若該次選人屬於跨課支援情境，選完人後照現有規劃另外在 `attendance_exceptions`（`exception_type='跨課支援'`）登錄，`daily_schedules` 本身沒有限制 `user_id` 必須屬於 `department_id`，兩者是獨立欄位，不會互相卡住。
- 不建任何常用人員相關資料表（無論是統計快取表或人工釘選表），這不是「先不做，以後可能要做」的待辦，是明確判斷此功能對本專案出勤型態無效益後的定案。

### 4.8 排班範本（另存為範本／匯入套用）

- **✅ v1.12 新增**。對應現場「Excel 複製整張表再微調」的既有習慣：生管／廠務排完一套覺得往後還會重複用的配置（如某課的標準日班配置、產能吃緊時的加開配置），可以**主動另存為一個有名字的範本**，之後在任何一天直接匯入套用，只需微調少數異動的人（請假/臨調/機動支援），不用每次從零重排。
- **跟 4.7「部門/區域搜尋」及「複製上一天」是三種不同層次的輔助，不互相取代**：
  - 4.7 部門/區域搜尋：解決「找人」的問題，每次排班都會用到
  - 複製上一天（單筆/整天）：解決「今天大致跟昨天一樣」的臨時偷懶需求，不用命名、不用管理，查昨天資料現查現用即可
  - **本節「範本」**：解決「這套配置我要留著，之後還會反覆用很多次，甚至可能好幾天/好幾週後才會再用一次」的需求，所以需要有名字、可管理、不綁定特定日期，值得獨立存表
- **新增 `schedule_templates`／`schedule_template_items`／`schedule_template_task_tags` 3 張表**（8.3節結構詳見表定義），新表總數由 8 張增為 **11 張**：
  - `schedule_templates`：範本主體，含名稱、所屬課別、狀態（active/archived 軟停用）
  - `schedule_template_items`：範本內每一列的 Zone×人員×班別配置，欄位對齊 `daily_schedules` 可複製的部分
  - `schedule_template_task_tags`：範本項目對應的任務標籤（pivot，結構對齊 `schedule_task_tags`）
- **關鍵技術決策：範本不存快照欄位**。`schedule_template_items` 刻意不存 `zone_snapshot`／`machine_range_snapshot` 這類快照文字——範本可能被保留數週甚至數月才匯入套用一次，若把快照存進範本，套用時很可能已經跟 `zones` 主檔現況不一致（機台範圍調整、Zone 改名）。因此**匯入套用當下才向 `zones` 主檔重新查詢現在的值**，寫入新產生的 `daily_schedules` 快照欄位，確保快照永遠代表「套用當下的真實狀態」，不是「建立範本當下的舊狀態」。
- **匯入流程**：選擇範本 + 指定目標 `schedule_date` → 逐筆讀 `schedule_template_items`，對每一列即時查詢對應 `zone_id` 現在的 `zones.name`／`machine_range_text`／`machine_count` 產生快照，寫入一筆新的 `daily_schedules`（`zone_id`／`user_id`／`role_id_snapshot`／`shift_type`／時間欄位／`note` 直接複製），並將對應 `schedule_template_task_tags` 複製為新的 `schedule_task_tags`。使用者匯入後即進入正常編輯畫面微調，微調不影響範本本身（範本是可重複使用的骨架，不會因為某次匯入後微調而被覆寫，除非使用者明確選擇「更新範本」）。
- **✅ v1.13 補充 5 項細節決策（來自需求訪談）**：
  1. **`schedule_template_items.user_id` 可為空**：範本可以是「精確複製一整天具體的人」（`user_id` 填滿），也可以是「只描述某 zone 需要幾個什麼角色/班別」的骨架（`user_id` 留空，匯入時才選人）。兩種用法都成立，不強制二選一。
  2. **匯入時若目標日期已有排班資料**：採**疊加＋匯入前警告**，不阻擋、不自動跳過——`daily_schedules` 本來就允許同一 zone 當天多筆(多人)紀錄（見核心交易表 Note），疊加不是錯誤狀態；只是匯入前跳出「這天已有排班，匯入將會疊加現有資料，請確認」提示，避免使用者誤觸。
  3. **範本鎖定單一課別**：`schedule_templates.department_id` 是唯一權威欄位，應用層驗證範本內每個 `schedule_template_items.zone_id` 所屬 `zones.department_id` 必須等於範本宣告的課別，不允許跨課別混合的範本——三課排班操作本來就是分 tab 進行，跨課範本會讓「這個範本套用在哪個畫面」變得模糊。
  4. **匯入可選擇部分項目**：匯入畫面列出範本內所有項目並預設全勾選，使用者可取消勾選不需要的項目再匯入，不用「整包匯入後再刪多餘的列」。
  5. **範本可編輯，編輯不回溯影響歷史匯入結果**：`schedule_templates`／`schedule_template_items` 可以修改（比如職務調整後更新範本內容），但編輯只影響「以後匯入」的結果——過去已匯入產生的 `daily_schedules` 是獨立的一筆資料，不會被回溯修改，這跟主檔／快照的既有設計精神一致。
- **✅ v1.14 新增 2 項補充**：
  1. **骨架範本（`user_id` 留空）匯入後的補人步驟，直接沿用 4.7 的一般排班表單，不另外做特殊精靈流程**：匯入產生的 `daily_schedules` 列，`user_id` 為空的欄位在畫面上就是一般的空白排班列，使用者用 4.7 的 `EmployeeDepartmentSearch` 正常選人填入即可——這跟表單「所有欄位永遠可自由填寫/修改」的既有原則（見4.2「預填不等於鎖定」）是同一件事，不需要為骨架範本另外設計專屬的「補人精靈」UI。
  2. **`schedule_templates` 新增 `last_used_at`／`usage_count` 欄位**：每次成功匯入套用時更新這兩個值，供後台管理畫面依「最近使用」排序、篩選出長期沒人用的舊範本協助清理，純粹是維運方便性欄位，不影響匯入邏輯本身。

### 4.9 歷史查詢與月曆檢視

- **✅ v1.14 新增**。呼應第1節核心目標「用結構化資料取代 Excel，作為後續查詢與統計基礎」——過去用 Excel 難以回溯查詢，本系統至少要能取代這個基本需求，目前 4.1~4.8 都只定義了「當下排班」的操作，缺一個「回頭看」的畫面。
- **最小可行版本**：一個依 `department_id` + 日期區間查詢 `daily_schedules`／`attendance_exceptions` 的列表／月曆檢視，可選擇性依 `zone_id`／`user_id` 篩選，唯讀（不可在此畫面編輯，要編輯回到當天的排班表單）。
- 不額外做複雜的統計圖表或匯出格式設計（如樞紐分析、Excel 匯出範本），本期先求「查得到」，統計報表需求若明確浮現，屬於後續獨立規劃項目。

### 4.10 排班衝突提示（不阻擋，僅警告）

- **✅ v1.14 新增**。目前 `daily_schedules`／`attendance_exceptions` 之間沒有任何一致性檢查，以下兩種情況目前會悄悄發生而不被察覺：
  1. 同一個 `user_id` 同一個 `schedule_date` 被排進兩個不同 `zone_id`（可能是誤植，也可能是刻意的機動支援兩頭跑）
  2. 同一個 `user_id`／`schedule_date` 同時存在於 `attendance_exceptions`（該天已登記請假／返鄉）卻又被排進 `daily_schedules`
- **做法比照 4.8 匯入衝突處理的既有原則：疊加＋警告，不阻擋**——這兩種情況都有合理的例外可能（機動支援本來就會同一人跨兩區；請假登記後又取消也可能忘記刪除 exception），系統只在儲存當下跳出提示（如「這個人今天已經在 XX 區排班/已登記請假，確定要繼續嗎？」），使用者確認後照樣可以存檔，不強制回頭修正。
- 這是後端 `ScheduleService` 存檔時的一個查詢+提示邏輯，不需要新增欄位或表。

### 4.11 原型索引（UI／邏輯分開存放）

排班表這個功能的原型驗證分兩處存放，技術棧不同、驗證的問題也不同，**寫 spec／回頭查決策依據時要兩處都查**：

- **UI 版面原型**：`mes/` 子專案，`throwaway/staff-schedule-unified-table-prototype` 分支。驗證「打頭課排班表單筆/批量/請假支援/結果合併成一張表」的版面（A/B/C 三種），已定案選 **C 版面**（側欄手風琴＋可拖拉表格＋splitpanes resize），定案 commit：`2f7b6f9 feat: 打頭課排班表定案改用 C 版面`。
- **邏輯原型**：本專案（`screw_project`）`plans/prototypes/`，`throwaway/staff-schedule-prototype` 分支：
  - `machine-zone-resolver.logic-prototype.html`——機台範圍文字展開＋分區查詢邏輯，對應 ADR-0002／`plans/staff-schedule-implementation-approaches.md` 問題一
  - `shift-hours-calculator.logic-prototype.html`——4.3 節工時計算的正班/加班/跨日驗證，對應「不可沿用 work_end_next_day」的決策
- 兩者都是 **throwaway 分支上的原型**，不會被合併進 main，main 只保留驗證後定案的邏輯/UI 本身；本節僅留指標，避免決策依據隨對話遺失。

---

## 5. 系統角色與權限

系統操作者限定為廠務／生管內部人員，非現場作業員直接操作。**✅ v1.10 修正：不建 `system_users` 獨立認證層，直接沿用 `mes` 既有登入機制**——排班系統是併入 `mes` 前端的一個新路由（見 8.1），使用者本來就是透過 `mes` 現有帳號登入，`profileStore.user` 已帶出 `department_id`／`department_name`／`job_name`；`mes` 目前唯一存在的權限判斷方式是寫死在 `App.vue` 的「部門白名單」（比對 `department_id` 是否落在特定清單內），排班系統比照這個既有模式，不引入新的 role 概念：

- **可編輯**：`department_id` 屬於廠務／生管指定部門的使用者，可新增／編輯／刪除排班紀錄、異常出勤、任務標籤指派。
- **唯讀**：其餘所有能登入 `mes` 並開啟這個路由的使用者，一律唯讀（可查詢與匯出報表，不可異動資料）——不用「scheduler/viewer」這種額外角色語意，單純是「部門白名單內可編輯，白名單外唯讀」的一段判斷式，跟 `App.vue` 既有「品質管理」選單的權限寫法一致。

**不整合廠內 AD/SSO**，沿用 `mes` 現有登入方式即可，不是本期新決策。**課別範圍授權本期不做**：內部可編輯帳號數量很少，v1.10 先讓所有可編輯帳號預設看得到三課，不建任何課別範圍的多對多表；**觸發條件**：一旦有任何一個帳號被要求「只能碰特定課、看不到其他課」，就是啟動這塊開發的訊號，屆時再加欄位或表，現在不用預留 schema。

---

## 6. 多國語系

系統介面支援繁體中文、英文、越南文、泰文、印尼文，共 5 語系。除靜態 UI 文案外，`task_tags`、`shift_presets` 等資料庫內容亦需支援多語顯示，實作方式待定（詳見第 10 節待確認事項）。

---

## 7. 與 MES 其他模組的關係

**✅ 已確認：本系統本身就是 MES 的一部分**，建置於既有 MES 系統（`webapp`／`webapp_prod`，Oracle）之內，不是外部系統事後對接。原本規劃的「MES 整合（延後至下一階段）」框架不成立，`daily_schedules.synced_to_mes_at` 這類「同步狀態」欄位也一併移除——沒有一個外部 MES 需要同步過去，排班資料跟 `WORKS`／`TASKS`／`SCHEDULES` 這些既有生產資料本來就在同一個資料庫裡。

- `WORKS`／`TASKS`（生產工令執行紀錄）、`SCHEDULES`／`SCHEDULE_DATE`（製程流程排程）在概念上跟 `daily_schedules`（人員排班：誰哪天在哪個 Zone 上什麼班）仍是不同層次的資料——前者是「工單怎麼跑」，後者是「人怎麼排」，本期維持兩者資料表分開，不合併、不建 FK 關聯。
- 因為都在同一個資料庫，**未來如果要做「排班 vs 實際產出」的對照分析**（例如某個 Zone 當天排了幾人、實際跑了多少工單/產量），隨時可以用 `daily_schedules.zone_snapshot`/`schedule_date` 對 `WORKS.START_TIME`/`MACHINE`（自由文字比對）做同資料庫 JOIN，不需要額外的整合機制；但這不是本期要做的功能，先不建對應欄位或邏輯，避免過度設計。**✅ 未來實作方向已定案（詳見 `plans/staff-schedule-implementation-approaches.md` 問題二）**：屆時採**即時 Parse**（分析當下直接讀 `machine_range_snapshot` 文字即時展開比對，不另存一份展開後的機台清單），理由是 MVP 階段資料量僅幾百筆，即時 parse 開發成本最低、也不會產生「文字快照」與「展開清單」兩份資料互相漂移的一致性風險；不採寫入時展開存 JSON 或人工 Excel 過渡。此方向與問題一（機台範圍維護機制）的技術決策仍有連動——若問題一做出結構化機台分組能力，未來即時 parse 的邏輯可直接複用該能力，可靠度較高；待資料量成長到 parse 效能真的成為瓶頸時，可再評估升級為寫入時展開存 JSON。**本期（機台範圍即時 Parse 這項決策本身）仍不新增任何欄位或表**，這只是先把路線定下來，不是現在動工（8.3 節表總數變化見排班範本功能4.8，與本項無關）。
- **⚠️ 待確認**：既有連線清單中的 `wip`（work-in-process）與 `conmas` 目前連不上（TLS／IP 白名單問題），命名上看起來也像生產/MES 相關系統，需要釐清它們跟 `webapp`（本系統所在的 MES 資料庫）是同一套 MES 的不同模組，還是完全獨立的另一套系統。

---

## 8. 系統架構

### 8.1 前端

- **✅ v1.10 修正：併入既有 `mes` 專案，不是另開 SPA**。`mes` 的實際技術棧是 **Vue 3（Composition API）+ Vite + Bootstrap Vue Next + Axios，Plain JS（無 TypeScript，無 NuxtUI/Tailwind）**——原 v1.9 規劃的 TypeScript/NuxtUI/Tailwind 是誤植（那其實是 `work/` 專案的技術棧，跟 `mes/` 是兩個不同前端），本次已核對 `mes/CLAUDE.md` 與現有原始碼修正。
- **路由撞名處理**：`mes` 現有導覽列已有「排程」連到 `/schedule`（`Schedule.vue`），是 APS 生產排程（依工單排產能、算計畫生產量），跟本系統「人員排班表」是完全不同的業務但中文名稱容易混淆。**本系統路由改為 `/staff-schedule`，導覽列顯示「排班」**，與既有「排程」並列但不衝突；頁面內以課別切換（如 tab 或內部路由參數），頁面內容由 API 回傳的 `zones`／`shift_presets`／`task_tags` 動態驅動，不寫死於前端程式碼。
- **共用元件**（沿用 Bootstrap Vue Next，元件命名邏輯不變，實作改用 `BTable`/`BFormXxx` 等既有元件庫）：
  - `ScheduleGrid`：以 Zone（機台群組）為列，同一 Zone 底下可有多名人員各自獨立的排班列（夾尾／割尾課即以此呈現雙 Tab），非逐機台建列。
  - `ShiftPresetSelector`：讀取 `shift_presets` 動態產生選項。
  - `OvertimeQuickButtons`：+1H/+2H/+3H，前端純函數計算（見4.3 v1.14修正），不呼叫後端。
  - `EmployeeDepartmentSearch`：預設依課別/Zone 篩選並可打字搜尋 `webapp.USERS`，另提供切換「跨課搜尋」模式涵蓋臨時插人／跨課支援情境（見4.7），取代原規劃「近30天排班次數最多」動態 Top N（該規劃已廢除）。
  - `TaskTagMultiSelect`：讀取 `task_tags`，多選標籤。
  - `ExceptionModal`：跨課支援／異常出勤登錄，三課共用。
- **權限**：不新增登入機制，沿用 `mes` 現有 `profileStore.user`（`department_id`）；比照 `App.vue` 既有的部門白名單寫法判斷「可編輯」或「唯讀」，細節見第5節，不引入 `scheduler`/`viewer` 這類新角色語意。
- **i18n**：沿用 `mes` 現有 i18n 方案（若 `mes` 目前無 i18n 基礎建設，需另行評估導入方式，這點待補充調查），語系檔依模組拆分（`common` / `schedule` / `taskTags` 等）。

### 8.2 後端

- **✅ 已確認：本系統就是既有 MES 的一部分，併入既有 `laravel/` 專案，不另開新專案**。該專案（`webapp`本機沙盒／`webapp_prod`正式環境，Oracle `topprod`）就是廠內既有 MES 系統本身，內含 31~32 張表，其中 `WORKS`/`TASKS`/`SCHEDULES`（生產工令與製程排程）、`USERS`（`hr` 員工同步快照）、`WORK_PERSONALS`（人員與工令關聯，含起訖時間與 `BREAK` 欄位）都跟排班系統高度相關（見第7節）。
- **✅ v1.11 已查證**：`composer.json` 確認 **Laravel 12 + PHP ^8.2**，Oracle driver **`yajra/laravel-oci8` ^12.0 已安裝**且既有 migration（如 `works`/`work_delete_logs`/`work_amendments`）已經在用，相容性不是問題，新表直接照抄既有寫法即可。`database/migrations` 走標準 Laravel timestamp 命名（`YYYY_MM_DD_HHMMSS_description.php`），無特殊 prefix 規範；因專案同時接多個資料庫連線，新 migration 一律要顯式指定 `Schema::connection('webapp')->create(...)`，不能省略。

- **✅ 已確認關鍵限制：所有新表只能建在 `webapp`，不對 `hr`／`tiptop`／`old_erp`／`wip`／`conmas` 新增或修改任何表**。這些是公司既有 ERP／人資系統，本專案對它們只有唯讀連線，不是可以自由建表的開發環境。
  - 本文件第 8.3 節列出的 11 張新表（`departments`／`zones`／`roles`／`shift_presets`／`task_tags`／`daily_schedules`／`schedule_task_tags`／`attendance_exceptions`／`schedule_templates`／`schedule_template_items`／`schedule_template_task_tags`，後 3 張為 v1.12 新增範本功能，見4.8）**全部建在 `webapp`**，跟既有 `USERS`／`WORKS`／`TASKS` 等表同一個資料庫、同一個 Oracle 環境。
  - `daily_schedules.user_id` → `webapp.USERS.id` 是**同資料庫的真實外鍵**，可以正常建 FK constraint。
  - `departments` 只有 3 筆（B210/B220/B230），代碼幾乎不會變動，直接在 migration／seeder 裡寫死即可，不需要跨庫同步排程。
  - **v1.8 起不再需要任何跨庫同步排程**：`employees` 免同步（既有 `webapp.USERS` 已由既有系統維護）；`machines` 因為決定不建機台主檔（見第2、4.1節），原本規劃的 `old_erp.MCH_SPEC` 同步排程也一併取消。這代表跨庫存取只剩「唯讀查詢既有資料」的需求，沒有任何需要寫回其他資料庫、或定期批次同步的邏輯，開發複雜度降低不少。

- **技術棧**：Laravel API。
- **架構**：單一 Laravel monolith，Controller 依課別路由（`/api/v1/departments/{code}/...`），核心邏輯收斂於 Service 層供三課共用：
  - `ScheduleService`：加班格式驗證、跨日時間驗證。
  - **✅ v1.14 移除 `OvertimeCalculator` 後端服務**：+N 小時快速計算與工時 breakdown 統一改為前端純函數（見4.3），不需要後端服務層處理，後端只需驗證使用者送出的 `ot_start`／`ot_end`／`work_end_next_day` 格式是否合法（`ScheduleService` 職責），不重算數值。
- **Oracle 注意事項**：Laravel 無原生 Oracle driver，需採用第三方套件（如社群 `yajra/laravel-oracle`），需先確認其與專案 Laravel 版本的相容性，及 Oracle 特有語法（如 `ROWNUM`/`FETCH FIRST` 取代 `LIMIT`）對 Query Builder 的影響。

### 8.3 資料庫 Schema（統一版）

-- 以下所有表皆建在既有 `webapp`（本機沙盒）／`webapp_prod`（正式環境）資料庫，
-- 不對 hr/tiptop/old_erp/wip/conmas 這些既有 ERP/人資系統新增或修改任何表（見 8.2）

```sql
-- ========== 主檔（5張）==========
departments (id, code, name, status, hr_org_code)
-- 打頭課/夾尾與割尾課/輾牙課；code 直接沿用已確認的 hr.Department.Code（B210/B220/B230）
-- 只有3筆、幾乎不變動，migration/seeder 寫死即可，不用開發跨庫同步排程
-- hr_org_code 供未來報表對照 HR 組織代碼，暫等同 code，割尾等子部門情境見 Zone

zones (id, department_id, code, name, status, hr_org_code, machine_range_text, machine_count)
-- 夾尾區/割尾區/A區/E區/AT~ET區...
-- hr_org_code 可為空，割尾區可填 hr.Department 的 B221-01 供報表對照，其餘 Zone 通常為空（HR 無對應子部門）
-- machine_range_text 例如 "C01~C13, C18~C22"（可非連續），machine_count 例如 18，後台人工維護
-- ✅ v1.8：不建 machines/machine_zone_assignments，機台資訊直接以文字存在這兩欄，理由見第2、4.1節
-- ❌ v1.14 廢除 v1.10 曾規劃的「參考 work/machineApi.ts AREA_OVERRIDES 結構化 override map」維護方式：
--    此規劃與 ADR-0002（見 mes/docs/adr/0002-zone-machine-range-as-free-text-not-entity.md）互相矛盾——
--    ADR-0002 已拍板 machine_range_text 維持純自由文字、機台不做實體化，override map 屬於「結構化機台清單」
--    的一種，等於間接推翻 ADR-0002。**本節以 ADR-0002 為準**：後台維護就是純文字欄位，直接編輯（見4.1）；
--    override map／機台實體化留待 ADR-0002 記載的「未來方向」（拖拉重分區等真實需求出現時）再評估，現在不做

roles (id, title, status, sort_order)
-- 技師/助手/半技師/學習技師/培訓半技師；✅ 已確認獨立新建，hr.Job/USERS.JOB_NAME 無完整對應
-- ✅ v1.8：不建 employee_role_assignments，「預設職級」查 daily_schedules.role_id_snapshot 最近一筆即可（見4.4）
-- ✅ v1.13：新增 status 欄位，開放後台 CRUD，軟停用不硬刪除（daily_schedules.role_id_snapshot 有FK指向歷史紀錄，見4.4）

shift_presets (id, department_id, shift_type, work_start, work_end, work_end_next_day, break_minutes, label, is_default, status, sort_order)
-- break_minutes 預設 30，三課各自的日班/夜班選項皆收斂於此表
-- 唯一例外（08:00~17:00 該組合）break_minutes 設為 60
-- ✅ v1.13：work_end_next_day 明確標記夜班預設值是否跨日（如19:30~次日04:00），不用數值比大小猜（見4.3）
-- ✅ v1.13：新增 status 欄位，開放後台 CRUD，軟停用不硬刪除（見4.2）

task_tags (id, department_id, name, category, status)
-- category: 機動支援/加工任務/兼任...

-- ========== 系統帳號 ==========
-- ✅ v1.10：不建 system_users，沿用 mes 既有登入與 profileStore.user.department_id，
--    可編輯/唯讀判斷比照 mes App.vue 既有的部門白名單寫法，不落地成任何新表或新欄位（見第5、8.1節）

-- ========== 交易資料（三課共用同一組表，3張；人員選擇見4.7為部門/區域搜尋，非資料表）==========
daily_schedules (
  id, schedule_date, department_id, zone_id,   -- 以 Zone(機台群組)為排班單位，不設 machine_id；同一 zone_id 當天可有多筆(多人)紀錄
  user_id,                                  -- FK → webapp.USERS.ID（不新建 employees 表，見 4.4）
  role_id_snapshot,
  shift_type, work_start, work_end, work_end_next_day, break_minutes,   -- 由 preset 預填，可手動覆寫；work_end_next_day 明確標記跨日（見4.2）；work_hours 顯示用途不落地存欄位，計算規則見4.3
  ot_start, ot_end,   -- ot_start 恆等於 work_end；ot_end 跨日判斷須獨立比較 ot_end/ot_start 數值，不可沿用 work_end_next_day（見4.3、4.11原型驗證）
  zone_snapshot,                            -- 當時的區域名稱快照
  machine_range_snapshot,                   -- 當時實際涵蓋機台號碼快照，可非連續，如 "C01~C13, C18~C22"
  machine_count_snapshot,                   -- 當時機台數，如 18
  note,                                     -- 補充說明，自由文字、選填，承接無法窮舉成標籤的細節（見 4.5）
  created_by, updated_by, created_at, updated_at
  -- ✅ v1.9：移除 synced_to_mes_at，本系統即MES本身，無外部同步狀態需要記錄（見第7節）
)

schedule_task_tags (schedule_id, task_tag_id)
-- 多對多 pivot table

attendance_exceptions (
  id, start_date, end_date, user_id, department_id,   -- ✅ v1.14 改用區間取代單一 exception_date，見4.6；user_id FK → webapp.USERS.ID
  exception_type,          -- 請假/返鄉/跨課支援/其他
  target_department_id,    -- 跨課支援時的目標課別
  remark, status, approved_by
)

-- ========== 範本（3張，v1.12 新增，見4.8） ==========
schedule_templates (
  id, department_id, name,   -- name 為主管自訂範本名稱
  status,                    -- active/archived，軟停用
  last_used_at, usage_count, -- ✅ v1.14 新增，供後台依最近使用排序/清理，見4.8
  created_by, created_at, updated_at
)

schedule_template_items (
  id, template_id, zone_id, user_id,   -- user_id 可為空，見4.8第1點
  role_id,
  shift_type, work_start, work_end, work_end_next_day, break_minutes, ot_start, ot_end, note
  -- ✅ 刻意不存 zone_snapshot/machine_range_snapshot 等快照欄位，
  --    匯入套用當下才向 zones 主檔重新查詢現在的值寫入新的 daily_schedules，避免範本存了過期快照
)

schedule_template_task_tags (template_item_id, task_tag_id)
-- 多對多 pivot table，結構對齊 schedule_task_tags
```

**v1.10 共 8 張新表**（主檔5＋交易3，不再有獨立的帳號表），**v1.12 再新增範本3張（`schedule_templates`／`schedule_template_items`／`schedule_template_task_tags`，見4.8），共 11 張**。`schedule_audit_logs`（異動稽核軌跡）本期不做——本系統是排班「計畫值」的數位化，不是加班費/工時結算依據（結算依歸既有報工系統與 HR 系統，見第9節），`daily_schedules` 本身的 `updated_by`/`updated_at` 已夠用；真的需要完整異動記錄再加，屬於錦上添花而非本期必要功能。

---

## 9. 待確認 / 後續規劃事項

1. **多語內容儲存方式**：`task_tags`／`shift_presets` 等資料庫內容的多語顯示，採「固定欄位」（如 `name_zh`/`name_en`/`name_vi`/`name_th`/`name_id`）或「通用翻譯表」（`translations` 表），待定案後寫入 migration；另需確認 `mes` 目前是否已有 i18n 基礎建設可沿用（見 8.1）。
2. ~~MES 介接方式~~：**已解決**，本系統本身就是 MES 的一部分，不存在外部介接問題（見第7節）。
3. ~~系統帳號權限細節~~：**已解決（v1.10）**，不建 `system_users`／role 欄位，沿用 `mes` 既有 `department_id` 白名單模式判斷可編輯／唯讀，課別範圍授權觸發條件見第5節。
4. **他加祿語（Tagalog）**：原打頭課 PRD 曾列出，本版依討論結果暫不列入 5 語系範圍，如仍有需求需再確認。
5. **【與本次架構定案平行進行、不互相阻塞】`wip`／`conmas`／`trigger_rotary_part` 三個連線問題排除**：**✅ v1.11 已查證部分事實**——`trigger_rotary_part` 在 `config/database.php` 的 host/port/service_name（`192.168.1.181:1521/topprod`）跟 `webapp`／`tiptop` 完全相同，很可能是同一顆 Oracle 實例的不同帳號/schema，不是完全獨立的另一套系統，風險比原先評估的低；`wip` 是 **SQL Server**（資料庫名 `WIP_HR_TW`，不是純生產命名，跟原先「命名上最像生產系統」的猜測方向可能有誤），目前被已知的 TLS/DH 金鑰協商問題卡住，需要 IT 部門協助升級憑證/DH 參數才能繼續；`conmas` 是 **PostgreSQL**（`irepodb`），跟其餘 Oracle 家族是完全不同廠牌的獨立系統。三者實際內容仍待確認，若日後查出其中真有排班相關資料，需回頭檢視 `daily_schedules` 是否有遺漏欄位。
6. ~~`webapp.USERS.CODE` 是否等同 Excel 慣用工號格式~~：**已定案（v1.10）不處理**，現場慣用代碼由前端透過使用者所屬課別自然分配即可，不需額外對應欄位或調查。
7. `old_erp`（O805，Oracle，host `192.168.1.2`）與 `hr`（HRMDB，**✅ v1.11 已查證為 SQL Server**，host `192.168.1.185`）的權責關係，哪個是現行主用人資系統——兩者是不同資料庫引擎、不同主機，確認不是同一套系統的兩個化名。
8. ~~既有 `laravel/` 專案的 `composer.json`／migrations 慣例~~：**已解決（v1.11）**，見 8.2 節。B 類（Oracle schema 命名慣例、部署位置）、C 類（ERP 工時結算欄位）、D 類（AD/SSO 技術文件）仍待查。
9. **【v1.14 新增】排班規劃前瞻天數**：現場實際排班表大約是抓「未來一週」在排（提前排好給下週用），但目前系統畫面／UI 沒有針對這個「一次規劃一週」的操作模式設計（例如一次開一週的空白表單、跨 7 天批次操作）——現有的 `daily_schedules` 是逐日一筆，理論上排一週就是連續 7 天分別建立紀錄，schema 面沒有阻礙，但 UI／UX 面（一次要填 7 天份、要不要有「複製到接下來 6 天」的批次操作）還沒細部設計，跟 4.8 範本／複製上一天功能有沒有需要疊加使用，待進一步確認現場實際排班節奏後再定案。

---

## 附錄：本版尚待驗證的關鍵假設

**已確認（v1.9）**：

- ✅ `departments.code` 直接沿用 `hr.Department.Code`（B210/B220/B230），不用重建，migration/seeder 寫死即可。
- ✅ `roles` 職級主檔必須獨立新建，`hr.Job`／`USERS.JOB_NAME` 無完整對應（只有技師系列，無助手/半技師/學習技師/培訓半技師）。
- ✅ 不新建 `employees` 表，直接參照既有 `webapp.USERS`（已是 `hr.Employee` 的同步快照，且既有 `WORK_PERSONALS` 等表已用其做外鍵），同資料庫可建真實 FK。
- ✅ **本系統就是既有 MES 的一部分**，併入既有 `laravel/` 專案（`webapp`／`webapp_prod` 即該 MES 自身的 Oracle DB），不另開新專案、不需要外部介接（見第7節）。
- ✅ **關鍵限制**：所有新表只能建在 `webapp`，不得對 `hr`／`tiptop`／`old_erp`／`wip`／`conmas` 新增或修改任何表。
- ✅ **精簡**：不建 `machines`／`machine_zone_assignments`（機台範圍改用 `zones` 上的文字欄位）、`employee_role_assignments`（預設職級改查最近一筆排班快照）、`employee_quick_picks`（v1.11 判定出勤頻率無鑑別度，此功能整個廢除，改為部門/區域搜尋，見4.7）、`schedule_audit_logs`（本期不做，`updated_by`/`updated_at` 已夠用）、`synced_to_mes_at`（本系統即MES，無外部同步狀態需要記錄）。`old_erp.MCH_SPEC`／`MCH_KIND`／`MCH_GROUP`／`MCH_LEAD` 這組既有機台主檔體系仍在，只是本期決定不同步，需要機台級追蹤時可再參考建置。

**已確認（v1.10，經比對 `mes`／`work` 現有程式碼與 domain 文件後修正）**：

- ✅ **前端併入既有 `mes` 專案**，技術棧是 `mes` 實際使用的 Vue 3 + Vite + Bootstrap Vue Next + Plain JS（v1.9 誤植為 TypeScript/NuxtUI/Tailwind，那是 `work/` 專案的技術棧，已修正，見 8.1）。
- ✅ **路由改為 `/staff-schedule`**，避開 `mes` 既有「排程」（APS 生產排程）已佔用的 `/schedule` 路由撞名。
- ✅ **不建 `system_users`／不建 role 欄位**：沿用 `mes` 既有登入與 `profileStore.user.department_id`，可編輯／唯讀比照 `App.vue` 既有的部門白名單判斷式，新表總數由 9 張降為 **8 張**（見第5、8.1、8.3節）。v1.12 因新增排班範本功能（見4.8）再增加 3 張，目前共 **11 張**。
- ✅ **不處理 `webapp.USERS.CODE` 對應現場工號問題**：前端透過使用者所屬課別自然分配顯示，不建額外對應欄位，也不列入待驗證調查範圍。
- ✅ **機台範圍維護參考既有 `work/src/modules/shared/services/machineApi.ts` 的 `AREA_OVERRIDES` 手法**：用結構化 override map 取代純自由文字，降低人工維護與實際機台脫節的風險（見 8.3）。
- ✅ **名詞邊界**：本系統的 Zone／Department／機台範圍快照與既有 `work` 網域的 區域(Area)／站(Category)／機台(Machine) 是四組獨立、無 join 關係的概念，中文用字相近但刻意不同步，已寫入 `mes/CONTEXT.md`；割尾建模為與夾尾平行的 Zone（不鏡射 HR 子部門 `B221-01`）已寫入 [ADR-0001](../mes/docs/adr/0001-cut-tail-zone-not-mirroring-hr-subdept.md)。

**已確認（v1.11，查證 `laravel/composer.json`／`config/database.php`／既有 migration 後）**：

- ✅ Laravel 12 + PHP ^8.2，Oracle driver `yajra/laravel-oci8` ^12.0 已安裝且既有 migration 已在用，不需再評估相容性。
- ✅ Migration 命名走標準 Laravel timestamp 慣例，新表一律顯式指定 `Schema::connection('webapp')->create(...)`（見 8.2）。
- ✅ `webapp`／`tiptop`／`trigger_rotary_part` 三個連線的 host/port/service_name 完全相同（`192.168.1.181:1521/topprod`），極可能是同一顆 Oracle 實例的不同帳號/schema，`trigger_rotary_part` 風險評級下修（見第9節第5點）。
- ✅ `wip` 是 SQL Server（資料庫名 `WIP_HR_TW`），目前卡在已知的 TLS/DH 金鑰協商問題，需 IT 協助處理，不是單純「還沒設定」；`conmas` 是 PostgreSQL（`irepodb`），跟其餘 Oracle 家族是不同廠牌的獨立系統。
- ✅ `old_erp`（Oracle，`192.168.1.2`）與 `hr`（SQL Server，`192.168.1.185`，HRMDB）是不同資料庫引擎、不同主機，確認不是同一套系統的兩個化名，但何者為現行主用系統仍待確認。

**仍待驗證**（與上述架構定案為平行、不互相阻塞的調查項目）：

- `wip`／`conmas`／`trigger_rotary_part` 三個連線的**實際內容**尚未查明（連線資訊已確認，但裡面存什麼表、跟排班有沒有關係還不知道）；若查出其中藏有排班相關資料，需回頭檢視 `daily_schedules` 欄位是否有遺漏。
- `old_erp` 與 `hr` 的權責關係，哪個是現行主用人資系統。
- Oracle schema 的命名慣例（table/欄位英文命名、prefix）是否需配合廠內既有規範調整，本文件目前用的是英文蛇形命名，不一定符合既有系統慣例。
- `mes` 目前是否已有可沿用的 i18n 基礎建設，若無需評估導入方式（見第9節第1點）。
