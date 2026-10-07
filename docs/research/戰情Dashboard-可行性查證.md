# 打頭站（A01）正向賦能戰情 Dashboard：可行性查證

查證方式：唯讀 SELECT 對沙盒 `webapp` 連線（docker `screw_project-laravel-app-1`），加上讀 code。沙盒快照時間為 **2026-09-21 15:24**（`MAX(works.created_at)`），文內「今日」= 2026-09-21，「近一週」= `end_time >= 2026-09-15`，「近一月」= `>= 2026-08-22`。沙盒沒有 `hr_tw.sfb_file.sfb04` 與 `tc_gea_file`，這兩塊只能標「需查正式環境」。

已有調查（`報工系統-db-背景調查.md`、`報工系統-現有資料清單.md`、`報工系統-DB架構.md`）的結論直接引用，不重做；與本次實測不同處會在「更正表」標出。標「推測」者為未證實。

---

## 1. 一頁結論

| 板 | 判定 | 一句話原因 |
|---|---|---|
| 板1 現場支援廣播站 | **有條件可做** | 綠燈、灰燈可做（A01 機台清單乾淨，110 台）；黃燈能做但「手寫備註」不成立：只有 47/192 筆 `I` 任務對得到中斷紀錄，備註約八成是「OK／完工／Selesai」而非缺料、等天車 |
| 板2 今日戰績 | **有條件可做（目標條做不到）** | 日夜班歸屬用 `end_time` 可算；但產量欄位 A01 近一週只有 64% 有 `ok_quantity`、57% 有毛重；「單日／單週目標」沒有任何資料來源；進行中的 work 產量尚未寫入，「今日」永遠少算 |
| 板3 過關斬將進度圖 | **有條件可做（灰柱不能分區）** | 藍（P）、綠（Y）可按機台區分群；灰（`status IS NULL`）的任務沒有機台，無法放進 A區／BF區；`I` 狀態沒有對應顏色；待開工要靠 ERP `sfb04`（沙盒查不到）才界定得出「當前」 |
| 板4 系統健康度 | **有條件可做（指標與門檻需重設）** | 技術上能算；但依規劃定義，近一週 7 區沒有任何一區 ≥95%，也沒有一區能到三星；且定義會懲罰「交班補刷」多的區 |

**沒有一張板是「整板做不到」，但有兩個子功能做不到**：板2 的「單日／單週目標」、板3 的「按區堆疊待開工」。

---

## 2. 共通基礎：先回答 Q4／Q5／Q6（三塊板都依賴）

### 2.1 「打頭站」怎麼界定（Q5）

- 界定：`schedules.operation_number = 'A01'`。`work/CONTEXT.md:86`（「站 (Category)」）說打頭對應 `STATION_CORE_NAME_MAP` 的 A01。實測 A01 的 `operation_name` 有兩種寫法（`打頭`、`打頭(DẬP ĐẦU)`），但 `operation_number` 一致，用 number 不用 name。
- 實測（沙盒全期間）：

| 指標 | 結果 |
|---|---|
| `works` 總數 | 11,403（`task_id`、`machine` 皆 0% NULL） |
| 經 `tasks→schedules` 屬 A01 的 works | 8,698（**76.3%**），涉及 98 個 distinct 機台 |
| A01 的 schedules | 4,679 筆，`step` **全部 = 1**；每個 schedule 只有 1 個 task（僅 1 個 schedule 有 5 個） |
| A01 tasks 狀態 | NULL 3,239／Y 1,267／I 111／P 65 |

```sql
SELECT COUNT(*), COUNT(DISTINCT w.machine)
FROM works w JOIN tasks t ON t.id=w.task_id JOIN schedules s ON s.id=t.schedule_id
WHERE s.operation_number='A01';   -- 8698, 98
```

### 2.2 機台清單從哪來（Q4）

沒有機台主檔。候選來源實測：

| 來源 | 結果 | 判定 |
|---|---|---|
| `hr_tw.eci_file.ta_eci001 LIKE 'A01%'` | **110 台**：`A01_A`(26, A01–A26)、`A01_B`(15, BF01–BF15)、`A01_C1`(13)、`A01_C2`(16, C15–C30)、`A01_D1`(14)、`A01_D2`(10)、`A01_E`(11)、`A01_EF`(5, EF02–EF06) | **最佳來源** |
| A01 的 98 個 works 機台 vs 上表 | **100% 落在 110 台內**，0 台不在 eci_file；且這 98 台**從未**出現在其他工序（無跨站機台） | 對得乾淨 |
| `eci_file.eci03 IN ('A','A1')`（`stationRegistry.ts:21` 的 `machineFilter: "A;A1"`） | 145 筆，其中 35 筆 `ta_eci001` 為 NULL（A27–A30、B01–B15、EF01 等，疑似停用或髒資料） | 不要單用 `eci03`。前端 `EciFileController` 有 `whereNotNull('ta_eci001')`（`EciFileController.php:24`）所以現場拿到的其實是 110 台 |
| `mes` `zones`（排班 Zone，department 1943 打頭課） | 6 個 zone：`A區`(A01~A26)、`多沖BF區`(BF01~BF15)、`C區`(C01~C13, C15~C30)、`D區`(D01~D14, D16~D25)、`E區`(E01~E11)、`多沖EF區`(EF02~EF06)；`machine_count` 合計 110，與 eci 一致 | **名稱最貼近使用者說的「A區、BF區」**，但沒有 FK 連到 works，要靠 `machine_range_text` 解析 |
| `DISTINCT works.machine` | 98 台（歷史用過的），缺 12 台從未使用的 | 只能當輔助，不能當清單 |

活躍度：110 台中近一週有 work 的 84 台（`A01_C2` 那 16 台**近一週 0 筆**，`A01_D1` 14 台中 11 台）。也就是灰燈裡會有一批「長期沒用的機台」；不排除就會有 **43 台**灰燈（見板1）。

### 2.3 「A區、BF區」分群（Q6）

`tasks.machine` 27,676 筆全 NULL（背景調查 §2.2，本次重驗一致），分群只能靠 `works.machine`。

| 分群鍵 | 準確度 | 備註 |
|---|---|---|
| `eci_file.ta_eci001` | 100% 覆蓋 A01 works | 代碼 `A01_A`／`A01_B`（BF）／`A01_C1+C2`／`A01_D1+D2`／`A01_E`／`A01_EF`；C、D 被 ERP 各拆兩碼，要合併才對得上 zone |
| 機台代碼前綴 `^[A-Z]+` | A01 works 的前綴恰為 A/BF/C/D/E/EF 六種，等同 zone 分群 | 最簡單，不依賴 ERP；但 `AK`、`AT`、`AK` 等其他站前綴不同，不會混入 |
| `work/machineApi.ts:12` `AREA_OVERRIDES` | 更細（`A01_A-1`/`A-2`、`A01_BF-1/2/3`），現場已在用 | 寫死在前端，`mes/CONTEXT.md:27` 說與 mes 的 zone 是手抄、無自動同步 |
| `schedules.workstation_number/name` | 只到「A／打頭」一層，無法分區 | `work/CONTEXT.md:86` 明說與機台無 join 關係 |

**結論**：分區用「前綴 → zone」或 `ta_eci001`（C、D 合併）。**但 task 層級要靠它的 works**：1,443 個 A01 的 Y/P/I task 中，1,217 個只在 1 台機台做過、10 個跨 2 台、且 1,226/1,227 個只落在單一 `ta_eci001`，所以有 works 的 task 分區準確度 >99%。沒有 works 的 task（含全部 `status IS NULL`）**無法分區**。

---

## 3. 板1 現場支援廣播站（有條件可做）

### 3.1 綠燈：`works.end_time IS NULL`（可做，但要處理「幽靈綠燈」）

- 現成端點 `GET /api/work/area-status`（`routes/api.php:233`，`AreaStatusController.php:56-58`）就是 `works.end_time IS NULL` join `work_personals.end_time IS NULL`。
- 快照時 A01 有 **62 個 open work，落在 62 台機台上，0 台重複**（`GROUP BY machine HAVING COUNT(*)>1` 為 0）。全廠 open works 157 筆，其中 task 狀態 P 156 筆、I 1 筆（task 35836 / DT24，`I` 卻有進行中 work，屬異常）。
- **幽靈綠燈風險**：A01 的 62 筆 open work 依 `start_time` 距快照的年齡：<8h 37 筆、1–3 天 8 筆、**>3 天 17 筆**（最久 479 小時）。換班會刪舊建新、報工會關舊開新（`work/CONTEXT.md:7-10, 20`），所以一筆 open work 超過 1 天沒被重建，很可能是操作員忘了報工／收工（推測）。40%（25/62）超過 24 小時。既有 `ReportAlertController` 用 8 小時當「太久沒報工」門檻（`ReportAlertController.php:15`、前端 `STALE_WORK_THRESHOLD_HOURS = 8`），可沿用當「綠燈變淡」提示。

### 3.2 綠燈負責人員（Q3）：可做，join 乾淨

`works → work_personals(work_id, end_time IS NULL) → users`（`AreaStatusController.php:66-80` 已實作，回傳 `user_name`、`code`、`department_name`、`job_name`、個人 `start_time`）。

| 檢查 | 實測 |
|---|---|
| A01 open work 有幾筆完全沒有 personal 列 | **0** |
| A01 open work 沒有「未出站」人員 | **0** |
| 同機台多人 | 15/62 筆有 2 人，最多 2 人，平均 1.24 人 |
| 全廠 open personal 196 筆，`users` 對不到 | **0**；`users.name` 為 NULL **0** |
| 孤兒 personal（`work_id IS NULL`） | 換班留下；因為 join 從 open work 出發，**不會出現在綠燈卡片**（`work/CONTEXT.md:38`），近一個月 605 筆孤兒（背景調查），近一週 572 筆，不影響綠燈 |
| A01 已結案 work 底下 personal `end_time` 仍 NULL | 4 筆（可忽略，不在 open work 底下就不顯示） |

`users.name` 可直接顯示（外勞姓名為中文譯名，283 人皆可顯示）。需要注意這是**個資**，大螢幕公開放送要決定顯示全名或遮蔽（`/api/work/*` 目前無 auth，`routes/api.php:229-` 那一組沒有 middleware，只有 `auth:sanctum` 包在 `mes`、`hr` 等組，`:98, :262`）。

### 3.3 黃燈：`tasks.status='I'`（有條件，且規劃寫法會誤判）

**現況數字（`tasks.status='I'` 共 192 筆，A01 佔 111 筆）**：

| 問題 | 實測 |
|---|---|
| `I` 任務中有多少能對到 `work_delete_logs` | **47/192（24.5%）**；A01 為 18/111（16%）。其餘 145 筆沒有 log |
| 為什麼對不到 | `work_delete_logs` 有 **223 筆 `task_id IS NULL AND machine IS NULL`**（背景調查沒有指出這點）：全部發生在 2026-07-07～09-08 之前的舊寫法，快照欄位還沒補上（`work_delete_logs` 的 task_id／machine 由 migration `2026_09_09_000001/2` 補，與 `WorkController.php:158-166` 的寫入一致）。這 223 筆用 `work_order_id` 也對不回去（比對到 0 筆） |
| `I` 但已重新開工的處理 | 重新進站時前端先把 task 設回 `P` 再開新 work（`usePrepareMutations.ts:38`、`:92`），所以「`status` 回 `P`」是**常態流程**：有 log 的 task 目前狀態分佈為 Y 93／I 47／P 11。`I` 且中斷後又建過新 work 的：**0 筆**（一旦重進就會離開 `I`） |
| 同一 task 多次中斷 | 有 log 的 151 個 task：1 次 73、2 次 28、3 次 15、4–10 次 35。取「最新一筆 `reason IS NOT NULL` 的 log」（`ORDER BY deleted_at DESC`）即可，不要取 `MAX(id)` 不過濾 reason（09-08～09-11 有 311 筆 `reason IS NULL` 的舊行為 log，會蓋掉真原因） |
| 以機台為中心的實際黃燈數（快照時 A01 110 台） | **綠 62／黃候選 5／灰 43** |

**「黃燈候選 5 台」的定義**（machine-centric，建議採用）：該機台**沒有 open work**，且**該機台最新一筆 `reason IS NOT NULL` 的 log 時間 ≥ 該機台最後一筆結案 work 的 `end_time`**，且 log 指向的 task 現在 `status='I'`。實測 5 台全部滿足 task=`I`，但其中只有 **1 台在 24 小時內**。如果直接拿 `tasks.status='I'` 做黃燈，會亮 **111 台（A01）**，其中近 7 天有動靜的僅 4 筆——所以**不能用 `tasks.status='I'` 直接當黃燈**，一定要加時間窗（例如 log 距今 <12/24 小時）與「機台目前沒有 open work」。

**黃燈要怎麼從 task 找機台**：

```sql
-- 每台 A01 機台最新一筆有原因的中斷，且之後沒有新 work
SELECT l.machine, l.task_id, l.reason, l.reason_note, l.deleted_at
FROM work_delete_logs l
WHERE l.reason IS NOT NULL AND l.machine IS NOT NULL
  AND l.deleted_at = (SELECT MAX(x.deleted_at) FROM work_delete_logs x
                      WHERE x.machine=l.machine AND x.reason IS NOT NULL)
  AND NOT EXISTS (SELECT 1 FROM works w WHERE w.machine=l.machine
                  AND (w.end_time IS NULL OR w.created_at > l.deleted_at))
  AND EXISTS (SELECT 1 FROM tasks t WHERE t.id=l.task_id AND t.status='I');
```

`work_delete_logs` 快照的 `machine` 是刪除當下 `works.machine`（`WorkController.php:158-166`），所以 log 本身就自帶機台，**不需要**從 `tasks` 找機台（`tasks.machine` 是 NULL）。

**手寫備註（Q1 核心）**：

- `reason_note` **只有 `reason='other'` 才有值**：全期間 609 筆 log 中 125 筆 `other` 全有備註（100%），其他 9 種原因 `reason_note` 一律 NULL（0 筆）。code 層：`reason_note` 只有 `required_if:reason,other`（`WorkController.php:146`），其他原因可 nullable，但實際沒有人填。
- `I` 任務中最新 log 為 `other` 的 37 筆，備註都有內容。A01 機台有原因的 log 全期間只有 34 筆，全部在 09-08 之後（更早的 log 沒有機台欄位）。
- 備註實際內容（`other` 125 筆的分佈）：`Ok`41、`Selesai/ok`17、`OK`7、`Order selesai`7、`完工`6、`Oke`4、`Selesai / ok`3、`Sudah selesai/ok`3、`完成`2 … 約 **80% 是「做完了／OK」（印尼文 Selesai＝完成）**，代表操作員拿「中斷」當「收工」用；剩餘約 22 筆（17.6%）是工令不對、不同站、換機台等。
- **沒有任何一筆備註提到「天車」**，`缺模具` 是 enum `lackOfMold` 而非自由文字（`work/CONTEXT.md:106`）。
- 10 筆最新 `other` 備註樣本（備註內容無人名，不需遮蔽；機台為機台代號）：

| deleted_at | 機台 | 備註 |
|---|---|---|
| 2026-09-19 15:42 | BT01 | Ok |
| 2026-09-18 13:48 | D22 | 歸打頭 |
| 2026-09-17 09:49 | AK16 | 完成 |
| 2026-09-16 18:52 | BT08 | Selesai/ok |
| 2026-09-14 09:07 | BF10 | 不同站 |
| 2026-09-14 09:04 | BF02 | 工單與車台號不符 |
| 2026-09-12 15:30 | DT22 | Oke |
| 2026-09-11 10:50 | M01 | 測試 |
| 2026-09-10 14:53 | AK23 | 換機台 |
| 2026-09-11 17:52 | BT10 | Selesai |

**黃燈卡片建議顯示**：`reason` 的中文標籤（`equipmentFailure`→設備故障、`lackOfMold`→缺模具 …，對應 `work/CONTEXT.md:106`，enum 定義在 `WorkController.php:18-29`）；`reason='other'` 才附備註，且要預期內容大多是「OK」，需要過濾掉「完工類」備註或當成「已收工」處理（推測，需與現場確認語意）。

### 3.4 灰燈：無未結案紀錄的機台

- 清單用 `eci_file.ta_eci001 LIKE 'A01%'`（110 台）減去 open work 機台，快照時為 **43 台**（不含黃燈候選 5 台）。
- 其中 `A01_C2`（C15–C30，16 台）近一週 0 筆使用，`A01_A` 26 台中 22 台近一週有用。這些**應以「近 N 天無 work」歸為「停用」而非「待機」**（需與現場確認 C15–C30 是否閒置，推測為停用或已搬遷）。
- 灰燈語意問題：「無 open work」不等於「待機可用」，可能是沒排單、換模、下班。沒有機台狀態資料（背景調查 §3 缺項），大螢幕上不宜寫「待機」。
- `tc_gea_file`（區域中文名 `TC_GEA02`）沙盒沒有這張表（`ORA-00942`），上述區名需查正式環境；替代方案是直接用 zone 名稱（A區／多沖BF區 …）。

### 3.5 現成 API 能撐多少（Q10 板1 部分）

| 端點 | 位置 | 回傳 | 能否直接支撐 |
|---|---|---|---|
| `GET /api/work/area-status?area=` 或 `?machines=` | `routes/api.php:233`、`AreaStatusController.php` | 只回 **open work** 的機台：`work_id, task_id, machine, start_time, work_order_id, step, operation_name, workstation_name, batch_no, ima02, personnel[]` | 綠燈完全夠用；**沒有** task 狀態、**沒有**無 open work 的機台、**沒有**中斷原因 |
| `GET /api/work/working-area` | `WorkingAreaController.php` | open works 依 `ta_eci001` 分組，只有 `work_id, work_machine, task_id, batch_number` | 綠燈分區計數可用，無人員 |
| `GET /api/work/report-alerts` | `ReportAlertController.php` | `status='P'` 且「無 work」或「open work >8h」的拆單 | 可當「綠燈變淡／卡單」警示來源，不含 I |
| `GET /api/tiptop/eci-file?filter=` | `EciFileController.php` | 機台清單（`ta_eci001 NOT NULL`） | 灰燈清單來源，需 `filter=ta_eci001:...`；目前前端以 `eci03:A;A1` 取 |

缺：**一支「A01 全機台狀態」端點**（機台 ×（綠／黃／灰）＋ 原因＋人員＋距上次報工時間）。這在後端一次 SQL 就能組出來，不需要前端拼 3 支 API。

### 3.6 即時性

- `works.start_time/end_time` 是伺服器 `date()` 寫入（`WorkController.php:83-84, 120-122`），時鐘可信。
- 現有看板輪詢：`useAreaStatusFlow.ts:48`、`useQueryDetailQuery.ts:14,34` 皆 30 秒；`useReportAlertsFlow` 5 分鐘。大螢幕用 30 秒足夠。
- `works` 在沙盒只有 PK 索引（背景調查 §2.1），`whereNull(end_time)` 是全表掃描；正式環境資料量未知（需查）。

---

## 4. 板2 今日戰績（有條件可做；目標條做不到）

### 4.1 日夜班歸屬（Q8）

- 班別定義：早班 08:00–19:59、晚班 20:00–07:59（`work/CONTEXT.md:50`，「當班報表」），以 `works.end_time` 判定。夜班跨午夜，需歸屬到「班別開始那天」：`TRUNC(end_time - 8/24)` 作班別日期，`TO_CHAR(end_time,'HH24') BETWEEN 8 AND 19` 為日班。
- 近一週 A01 已結案 works 依此歸屬（節錄，完整見下）：

| 班別日 | 日班 works／機台數 | 夜班 works／機台數 |
|---|---|---|
| 09-14 | 64／47 | 37／30 |
| 09-15 | 85／53 | 36／29 |
| 09-16 | 87／57 | 49／34 |
| 09-17 | 89／58 | 52／41 |
| 09-18 | 78／53 | 42／36 |
| 09-19（六） | 37／30 | 28／27 |
| 09-20（日） | **0** | **0** |
| 09-21（一，快照 15:24） | 21／19（未完） | — |

- **「昨日日班／昨日夜班／今日日班」並排的可行性**：以 09-18 為基準日（09-17 日夜班 + 09-18 日班），78 台有資料的機台中三格都有 `ok_quantity>0` 的只有 **29 台（37%）**；以 09-21 為基準日（昨日是週日）**0 台**三格齊全。要處理假日與「該格無資料顯示 –」。
- 同一台機台一個班別平均只有 1.37 筆報工（最多 5），單格數字很不穩定；機台換工單時 PCS 不可比（推測，同一機台不同料號）。

### 4.2 產出欄位選哪個（Q8）

A01 已結案 works 各欄位空值率：

| 欄位 | 全期間（n=8,636） | 近一週（n=641） |
|---|---|---|
| `ok_quantity` NULL | 18.2% | **34.2%** |
| `ok_quantity > 0` | 69.3% | 64.1% |
| `ok_quantity = 0` | 7.8% | 1.4% |
| `ok_quantity < 0` | 4.7%（402 筆） | 0.3%（2 筆） |
| `end_quantity` NULL | 28.3% | 34.2% |
| `gross_production_weight` NULL | 49.5% | **42.6%** |
| 桶數三欄全 NULL | 43.1% | 36.7% |
| `end_count`（終止數計數器）NULL | 99.8% | 99.5% |
| `unit_weight` NULL | 87.1% | 0% |

近一週交叉：`ok>0` 且有毛重 206、`ok>0` 無毛重 205、`ok` 無但**有毛重 162**、兩者皆無 68（10.6%）。兩個欄位互補，用任一個會漏掉 35–40% 的報工；若要「產出重量或數量」，需定義**主指標＋fallback**（例如以 `ok_quantity` 為主，缺則用毛重，且不可相加因單位不同：PCS vs KG）。近一週 A01 毛重合計 140,882 kg（368 筆有值），`ok_quantity>0` 合計 23,566,120 pcs。

**注意：「終止數」與 `end_count` 是兩件事**。規劃說的「未填終止數」，在 code 是 `end_quantity`（報工表單的終止數量，A01 屬 `OPERATION_BLOCK_TYPES`，`working/lib/types.ts:68`；`ok_quantity = end_quantity − start_quantity`，`useWorkingForm.ts:144`；`start_quantity` 取工單累計 `ok_qty_sum`，`:265`）。`work/CONTEXT.md:46-47` 描述的「終止數／end_count」是 2026-08-27 新增的機台計數器欄位，A01 近一週 99.5% 是 NULL，**不能拿來過濾**。

### 4.3 後端濾條件後剩多少

「濾掉未填終止數（`end_quantity IS NULL`）與產出為負數（`ok_quantity<0`）」：

| 範圍 | 全部 | 保留 | 因未填 `end_quantity` 被濾 | 因 `ok<0` 被濾 |
|---|---|---|---|---|
| A01 近一週 | 641 | **420（65.5%）** | 219 | 2 |
| A01 全期間 | 8,636 | 6,119（70.9%） | 2,442 | 402 |

- 近一週被濾掉的 219 筆裡有 **159 筆有毛重**，毛重合計 59,521 kg，占近一週毛重 140,882 kg 的 **42.2%**。也就是規劃的過濾規則會把 4 成的毛重一併丟掉（若板2 用毛重當產出）。
- 負值成因：`start_quantity` 取工單累計，`end_quantity` 沒填時 `ok = 0 − start`（實測樣本 work 11045：`ok=−423500, start=423500, end=NULL`）；但 402 筆負值中有 75 筆 `end_quantity` 有值（終止數輸入比起始數小）。全期間負值合計 −141,032,149 vs 正值 480,797,738，若不過濾，全期間總量會少算約 29%。**負值本質是「沒填終止數」，濾掉之後總量反而是低估的**（因為這筆真的有生產）。

### 4.4 「35% 單子交班時 2 分鐘內補刷」（Q8）

- 已結案 work 工時 <2 分鐘：**全廠近一週 24.8%（n=1,085）**、全期間 24.3%（n=11,246）；**A01 近一週 30.0%（n=641）**、全期間 25.9%（n=8,636）。所以背景調查的 24.8% 復現無誤。A01 範圍更高。
- 沒有找到能算出 **35%** 的定義。最接近的三種算法：
  - 短工時 work 中，`end_time` 落在 06–07 時或 18–19 時（交班前後）的占比：A01 近一週 72/192 = **37.5%**；全廠近一週 106/269 = **39.4%**；A01 全期間 45%。
  - 把「短」放寬到 <5 分鐘：A01 近一週 40.9%、全廠 32.0%。
  - 06–07 時單一小時內的短工時占該小時所有報工：06 時 46.9%、07 時 36.1%（A01 近一週）。
  - 推測「35%」是把「短工時中約三分之一到四成發生在交班窗口」誤讀成「35% 的單子在交班時補刷」。**正確講法**：A01 近一週有 **30%** 的報工區間不到 2 分鐘，而這些短區間**只有約 37.5% 落在交班窗口**，其餘約六成發生在一般時段。
- 短工時的結構（A01 全期間 2,238 筆）：**30.6%（685）是該 task 的第一筆 work**（進站後立刻報工，如先把上班前累積的終止數補進去）、**20.2%（453）是已完工 task 的最後一筆**（報工後緊接完工，兩次寫入相隔數秒）、其餘 1,100 筆（49.2%）為一般。**且 A01 近一週的短工時有 96/192（50%）`ok_quantity>0`**，即這些不是空紀錄，是有填量的正常報工。
- 「補刷」的說法（`work/CONTEXT.md` 沒定義）在資料上只能證明「工時很短」，證明不了「補刷」。也就是背景調查也標的「推測，未證實」。

### 4.5 全廠總量火力條與目標（做不到目標）

- **沒有任何「目標」資料來源**：`schedule_date.produce_quantity`（每日計畫產量）沙盒 0 筆，且只有舊 `ScheduleController` 讀取（`ScheduleController.php:33,112,168`）；`tasks.quantity_assigned` 是整張拆單總量（PCS，A01 待開工 3,239 筆合計 1,006,950,514）不是日目標；`daily_schedules` 是**人員排班**表，欄位只有人員、班別、機台範圍快照，不是產量計畫。`mes` 的 `Schedule.vue`（`/schedule`）是否有每日計畫量，正式環境要另查（`mes/CONTEXT.md:19` 說它「依工單排產能算計畫生產量」）。
- 可行替代：目標 = 手動設定（存新表）或以「近 N 週同班別平均」當基準線（自動算，不需新資料源）。
- 總量條可累加 `ok_quantity>0` 與 `end_time` 落在該班別日的合計，但要記得單位（PCS）。

### 4.6 「今日」會少算的資料缺口（Q12）

- **進行中 work 完全沒有產量**：全廠 157 筆 open work，`start_quantity`、`ok_quantity`、`gross_production_weight` 三欄非空的皆為 **0 筆**。產量只在「報工」或「完工」那一刻寫入（`work/CONTEXT.md:7`），所以早班在 15:24 時 A01 只有 21 筆結案，全日日班預期約 80 筆（09-15～09-18 日班 78–89 筆）。**「今日戰績」在班別中途永遠是低估**；尖峰在 06–07、18–19 時報工（背景調查 §3.4）。
- **換班會刪 work**（`WorkController.php:236-`，刪舊建新）：被刪的 work 是還沒報工的 open work，本身不含產量；若操作員沒在換班前報工，該段產量就不會被記錄，日夜班對決會偏低。沙盒 `works.id` 範圍 10,822–33,331 卻只有 11,403 筆（有約 11,100 個 id 缺口；含刪除與 Oracle 序列快取造成的跳號，比例無法拆分，**推測**換班刪除是主因之一），近一週 `work_id IS NULL` 的孤兒 personal 共 572 筆，間接佐證換班量大。前端是否強制換班前報工，我沒查證。

---

## 5. 板3 過關斬將進度圖（有條件可做；灰柱不能分區）

### 5.1 三個狀態各自能不能按區堆疊

| 顏色 | 定義 | 能否分區 | A01 快照數字 |
|---|---|---|---|
| 灰「待開工」 | `tasks.status IS NULL` | **不能**：task 沒有機台（`tasks.machine` 全 NULL）、沒有 works | 3,239 |
| 藍「奮戰中」 | `status='P'`，以 open work 的機台分區 | 能 | 65（62 個有 open work、3 個無 open work 的孤兒 P） |
| 綠「完工」 | `status='Y'`，以最後一筆 work 的機台分區 | 能（有 works 者） | 1,267；其中 207 筆完全沒有 work |
| （規劃沒提）`I` | 中斷 | 能（有 works 者，102/111） | 111 |

- 藍柱分區（open work 機台）：A 15、BF 13、C 7、D 17（D1 11 + D2 6）、E 8、EF 2，合計 62。
- 綠柱：`status='Y'` 但**沒有任何 work 的有 207 筆**，`updated_at` 分佈在 2026-08-27～09-21，`updated_at` 皆非 NULL。這些是不經現場報工被設為完工的（可能是 mes 後台 `WorkStatus.vue` 的手動狀態修改，`STATUS_OPTIONS` 見 `mes/src/views/maintain/WorkStatus.vue:14-18`；推測），計入綠柱會灌水且無法分區。
- 「完工時間」用 `MAX(works.end_time)`，不要用 `tasks.updated_at`（A01 Y 任務平均差 111 分鐘，最大差 61,488 分鐘）。
- 已完工 A01 task（有 works 者）中，**今日完工 5 筆，近 7 天 83 筆**（快照 15:24）。

### 5.2 「待開工」怎麼界定「當前」（Q7）

直接算會爆表：A01 `status IS NULL` 3,239 筆，占 A01 task 的 69%。

| 過濾方式 | 實測 |
|---|---|
| 排程建立日（`schedules.created_at`）近 7 天 | 55 |
| 近 14 天 | 231 |
| 近 30 天 | 532 |
| 近 45 天 | 710 |
| 近 60 天 | 933 |
| 近 90 天 | 1,199 |
| 全部 | 3,239（含 3 月 319、4 月 1,118、5 月 508 的舊單，明顯是永遠不會開工的殘單） |

- **用建立日切窗不可靠**：已開工的 A01 task（n=1,227）從 schedule 建立到首筆 work 的天數，P25 22 天、**P50 35 天**、P75 48 天、P90 62 天；只有 15 筆在 7 天內、488 筆（40%）在 30 天內開工。切 30 天會漏掉六成會被開工的單；切 60 天的 933 筆仍含大量殘單。
- 沙盒 `hr_tw.sfb_file` **沒有 `sfb04`（工單狀態）欄位**（沙盒只有 SFB01/05/08/22/221、TA_SFB001/003/004/013/014/018）；ERP schema 參考檔 `laravel/docs/tiptop-old-erp-schema-reference.md:41` 有 `SFB04 VARCHAR2(1)`，所以**正式環境（`tiptop` 連線）才能用工單狀態濾掉已結案／取消的工單**，沙盒無法驗證。這是界定「當前待開工」的最可靠條件，需查正式環境。
- 其他濾條件都不成立：
  - `schedule_date`（每日計畫量）0 筆；
  - `daily_schedules` 是人員排班，跟 task 無關；
  - 同一工單有其他工序已開工 → 對 A01 無意義，因為 A01 全是 step 1（沒有前序），實測「有後續工序已開工」的 NULL 任務為 0；
  - 同 schedule 有兄弟 task 已開工：0。
- 建議：待開工**只顯示一個全廠總數**（不分區），並用 ERP `sfb04` 未結案且建立日近 60 天為界；分區的只有藍與綠與黃。

### 5.3 現成 API 支撐度

- `report-alerts` 只回 `status='P'` 的異常項，不含各狀態計數。
- 沒有「各狀態 task 計數 × 區」的端點；`working-area` 只覆蓋 open work（藍）。要新增一支聚合端點（見 §9）。

---

## 6. 板4 系統健康度（有條件可做；指標與門檻需重設）

### 6.1 「有填產量」與「工時 >2 分鐘」的定義（Q9）

依規劃：`ok_quantity > 0 AND (end_time − start_time) > 2 分鐘`（以 work 為單位）。三種「有填產量」定義各自的近一週 A01 分區得分（以 `ta_eci001` 分區，`n` 為已結案 work 數）：

| 區 | n | A：`ok>0` | B：`ok IS NOT NULL` | C：`ok>0 OR 毛重>0` |
|---|---|---|---|---|
| A01_A（A區） | 220 | 62.3% | 62.7% | 62.3% |
| A01_B（BF區） | 175 | 50.9% | 50.9% | **79.4%** |
| A01_C1 | 74 | 60.8% | 63.5% | 70.3% |
| A01_D1 | 8 | 0% | 0% | 12.5% |
| A01_D2 | 26 | 46.2% | 46.2% | 61.5% |
| A01_E（E區） | 112 | **12.5%** | 12.5% | 61.6% |
| A01_EF | 26 | 69.2% | 76.9% | 76.9% |

- **95%／60% 門檻沒有鑑別力**：在定義 A 下，7 個區**沒有任何一區 ≥95%**（最高 69.2%，三星不可能出現），只有 A、C1、EF 三區勉強 ≥60%，其餘落入空星；單日單區（≥5 筆）30 個格子中 19 個 <60%、11 個 60–86%、**0 個 ≥95%**。機台層級（近一週 ≥3 筆的 63 台）：<60% 有 34 台、60–95% 有 25 台、≥95% 只有 4 台。整體 A01 近一週全體是 **48–52%**（分日 37.8%～57.1%）。
- 若改成 **task 層級**（近 7 天完工的 A01 task，`SUM(ok)>0` 且 `SUM(工時)>2 分鐘`）：A 32/32、BF 14/14、C1 13/14、D2 6/6、E 14/14、EF 3/3，近乎全是 100%（全期間 92.3%；`ok>0 OR 毛重>0` 為 99.6%）——**一律三星**，一樣沒有鑑別力，且各區樣本 3–32 筆。
- **兩個粒度剛好在兩個極端**：work 層級全空星、task 層級全三星。門檻要重新校準。
- 小樣本問題：D1 近一週只有 8 筆 work、EF 26 筆，單日單區更少，星等會大幅跳動。

### 6.2 「40% 漏填產量」的驗證（Q9）

| 範圍 | `ok_quantity IS NULL` | `NULL 或 ≤0` | 兩者（ok 與毛重）皆 NULL |
|---|---|---|---|
| A01 近一週 | **34.2%** | 35.9% | 9.4% |
| A01 近一月 | 30.2% | 32.1% | — |
| A01 全期間 | 18.2% | — | — |
| 全廠近一週 | 46.6% | 48.1% | 6.1% |
| 全廠全期間已結案 | 28.3% | **38.2%** | — |

「40%」大致等於**全廠、全期間、`NULL 或 ≤0`** 的 38.2%，不是 A01。A01 近一週是 34.2%（34–36%），全期間 18.2%；而若把毛重也算，A01 近一週真正「產量與毛重都沒有」的只有 **9.4%**。E 工序 100% NULL、C01 72.8% NULL（近一週），不同站別填寫欄位本來就不同（背景調查 §3.2），A01 的漏填率被其他站拉高的數字拿來講 A01 站是誤導。

### 6.3 交班補刷的設計風險（Q9）

- 分區短工時（<2 分鐘）比例（A01 近一週）：A區 36.8%、D2 38.5%、E 38.4%、C1 28.4%、BF 16.0%、EF 15.4%、D1 75%（n=8）。
- **「有填量但被判不及格」**（`ok>0` 但工時 ≤2 分鐘）：A區 25.5%、C1 24.3%、BF 6.9%、E 5.4%。也就是 A區與 C1 的分數被拉低的主因是短工時（25% 已填量的報工被判失敗），BF 與 E 則是真的沒填（未填率 42.3%、82.1%）。**同一個分數兩種截然不同的問題**，UI 上會把「交班報工多的區」（A區）和「沒填量的區」（E）混為一談。
- 06–07 時交班窗口短工時占比 36–47%（19 時僅 6%）：夜班→日班交班（06–07 時）補報明顯多於日班→夜班。所以早班接手多、交接頻繁的區在 06–07 時被扣分較多（**推測**：與排班和交接方式有關，尚未驗證）。
- 結構性原因：`work` 是「關舊開新」的區間紀錄，第一筆 work（進站後補累計數）、完工前最後一筆（報工＋完工兩次寫入）本來就會很短（見 §4.4：30.6% 與 20.2%），並非壞行為。
- 「今日最佳報工團隊：A區」在此定義下會**選出短工時多但有填量的區**還是**填得完整的區**，取決於定義；且最佳排名對小樣本區（D1、EF）不穩。
- 建議指標：只算「有填量的比例」（不含工時條件），或把工時條件改為「同一機台同一班別合併後的區間 >2 分鐘」；把短工時另外獨立當「交班品質」指標，不與填寫率混算。

---

## 7. 「六成中斷原因選其他」重算（Q2）

背景調查已列（`報工系統-db-背景調查.md` §3.3）：近一月 `NULL` 68.2%（311 筆，全部落在 09-08～09-11 的舊行為），`other` 20.6%（94 筆），排除 `NULL` 後 `other` 占具名原因 64.8%（94/145）。本次重算與補充：

| 分母 | other 占比 |
|---|---|
| 全部 log 列（近一月 456） | 20.6%（94） |
| 有原因的 log（近一月 145） | **64.8%** |
| 有原因的 log（09-12 之後，55 筆，舊行為已停） | 63.6%（35） |
| 有原因的 log（全期間 298） | **41.9%**（125） |
| A01 機台的 log（有原因，近一月＝全期間 34 筆） | 52.9%（18） |

- 「六成」**只在「排除 NULL 後、近一月或 09-12 之後」成立（64.8%／63.6%）**；如果分母含 NULL 是 20.6%，全期間具名是 41.9%。全期間占比較低的原因是 07～09 初的舊資料以 `equipmentFailure`（72）為主。09-12 之後幾乎都是 `other`（35/55），趨勢上「其他」在增加，值得關注但需要更多天數。
- 更關鍵的是**內容**：`other` 備註約 80% 是「OK／完工／Selesai」（見 §3.3），也就是**大部分「其他」不是異常，是把「中斷」按鈕當成「收工」用**。所以正確講法是：「有原因的中斷中約六成選『其他』，而其他之中約八成備註是完工／OK，真正是問題的『其他』只占具名原因的約 7%（22/298）」。
- 這也影響黃燈：`tasks.status='I'` 有相當比例其實是**已做完卻被按成中斷**，燈會誤亮黃（推測，需與現場確認 `Ok`／`Selesai` 的語意）。
- A01 的 log 全部發生在 09-08 之後；A01 近一月 34 筆，`other` 18 筆，其中「完工類」備註 11 筆（61%）。

---

## 8. 更正表：規劃內的數字／聲稱 vs 實測

| # | 原聲稱 | 實測 | 結論 |
|---|---|---|---|
| 1 | 六成中斷原因選其他 | 具名原因中 64.8%（近一月）／63.6%（09-12 後）／41.9%（全期間）；含 NULL 分母則 20.6% | 條件成立才對；且 other 備註約 80% 是「OK／完工」 |
| 2 | 黃燈顯示「等天車、缺模具」手寫備註 | 備註僅 `other` 有；沒有任何一筆提到天車；缺模具是 enum；內容大多「OK」 | 聲稱不成立；備註不適合當大字 |
| 3 | `tasks.status='I'` 即黃燈 | `I` 共 192（A01 111），近 7 天有動靜僅 4 筆，只有 47 筆對得到 log；機台層級實際黃燈候選 5 台 | 必須改成 machine-centric＋時間窗 |
| 4 | 35% 單子交班時 2 分鐘內補刷 | <2 分鐘：全廠近一週 24.8%、A01 近一週 30.0%；短工時中落在交班窗口 37.5%（A01）／39.4%（全廠） | 35% 找不到定義；可能是把「短工時中在交班窗口的占比」誤讀 |
| 5 | 40% 漏填產量 | A01 近一週 34.2%、近一月 30.2%、全期間 18.2%；全廠全期間（NULL 或 ≤0）38.2%；A01 兩欄皆無僅 9.4% | 40% 是全廠數字，不適用 A01；A01 站更該講毛重互補 |
| 6 | 後端濾掉未填終止數與負值 | A01 近一週保留 65.5%（420/641）；被濾掉的 219 筆含 159 筆有毛重，占毛重 42.2%；負值＝沒填終止數＝有生產但被歸零 | 濾掉會低估；規劃裡的「終止數」指 `end_quantity`，不是 `end_count`（99.5% NULL） |
| 7 | 95% 三星／<60% 空星 | 近一週 7 區沒有一區 ≥95%；work 層級全落在空星～二星，task 層級全三星 | 門檻無鑑別力，需重設 |
| 8 | 灰燈＝無未結案紀錄的機台＝待機 | A01 110 台中灰 43，含 16 台近一週 0 筆的 `A01_C2` | 需排除停用機台；不宜稱「待機」 |
| 9 | 綠燈＝`end_time IS NULL` | A01 62 台，其中 25 台（40%）open work 超過 24 小時、17 台超過 3 天 | 需標示「疑似忘記收工」 |
| 10 | 過關斬將灰＝待開工 | A01 `status IS NULL` 3,239，近 60 天 933；無機台無法分區；`I` 沒有顏色；`Y` 含 207 筆沒有任何 work | 灰柱改總數；補 `I`；`Y` 要排除無 work |
| 11 | 單日／單週目標 | 無資料來源（`schedule_date` 0 筆，`daily_schedules` 是人員排班） | 做不到，需新增 |

---

## 9. 規劃中沒提到、但會卡關的資料問題（Q12）

1. **中斷 log 缺 task／machine**：`work_delete_logs` 223 筆（36.6%）沒有 `task_id`／`machine`，其餘只從 2026-09-08 起。正式環境是否已有這兩欄要查（最新的 migration `2026_09_09_000001/2` 尚未列入 `webapp-schema-drift-findings.md`，該調查日期是 2026-09-08，早於這兩個 migration）。
2. **`tasks.status` 孤兒 P**：A01 有 3 筆 P 卻沒有 open work（近 30 天以上沒動靜）；全廠 7 筆（背景調查 §3.2）。藍柱會多算。另有 1 筆 `I` 任務有 open work。
3. **狀態切換非原子**：進站時前端先呼叫 `updateTaskStatus(P)` 再 `createWork`（`usePrepareMutations.ts:38-40`），失敗會留下 P 無 work。
4. **`Y` 但沒有 work**：A01 207 筆。
5. **進行中 work 無產量**：見 §4.6。
6. **換班刪 work**：見 §4.6；被刪 work 底下的人員變成孤兒 personal，「今日人員出勤」類統計會漏。
7. **短工時 / 補報工**：`work_amendments` 沙盒 0 筆（背景調查 §2.6）；正式環境若有 mes 後台補報工，會出現 `end_time` 遠早於 `created_at` 的 work，且補報工不影響現場現況。
8. **假日**：09-20（週日）0 筆，對決板需要日曆。
9. **時區**：`works` 時間為本地 naive 字串（`StationDailyReportController.php:23-25` 註解），班別切分不需 UTC 轉換。
10. **正式環境 schema 差異**：`tasks.ta_sfb001`、`tasks.work_order_id` 沙盒有、正式沒有（`webapp-schema-drift-findings.md`）；新 SQL 不可引用。`tasks.status`／`schedules.operation_number` 正式環境是 `VARCHAR2(1)`／`VARCHAR2(50)`，`'A01'` 長度在 50 內不受影響。`tasks.task_no` 型別不同，不要用。
11. **`eci_file` 兩個位置**：沙盒 `hr_tw.eci_file` 有 518 筆；`EciFileController` 用 `tiptop` 連線，`AreaStatusController` 用 `webapp` 連線的 `hr_tw.eci_file`（跨 schema join）。正式環境 `hr_tw` 是否與 `tiptop` 同步、多久同步，要查。
12. **無 auth**：`/api/work/*` 沒有 middleware，大螢幕如果直連，人員姓名任何人可取；要決定是否遮蔽。
13. **`I` 的語意混雜**：中斷＝也被拿來當收工（§7）。

---

## 10. 要做需新增什麼

### 資料

- 機台狀態：先不新增表；用「A01 110 台（eci_file）− open work − 近 N 天無 work（停用）」推導。若要「待機／停機」語意，才需要機台狀態資料。
- 目標：新增「日／週目標」設定（可為手動設定或用歷史平均當基準），不必依賴 `schedule_date`。
- 停用機台清單：新增設定（或用「近 N 天無 work」自動判定）。
- 中斷語意：現場確認 `other` 備註「OK／完工／Selesai」的意義；若確認是收工，考慮在報工 Modal 新增「收工」原因（`work/CONTEXT.md:106` 的 enum）或讓 `Ok` 類備註歸為完工，這項是**產品決策**，不是看板能解決的。
- 產量口徑：決定 A01 主指標用 `ok_quantity`（PCS）還是毛重（KG），以及 fallback 規則。

### API（後端，`laravel/routes/api.php` 的 `work` 群組）

1. `GET /api/work/dashboard/machine-status?station=A01`：一次回傳 A01 全機台狀態，含 `zone`、`state`（green／yellow／grey／stale）、`work_id`、`task_id`、`work_order_id`、`batch_no`、人員陣列、`last_report_at`、黃燈時的 `reason`／`reason_note`／`deleted_at`。SQL 邏輯見 §3.3。
2. `GET /api/work/dashboard/shift-output?date=`：依 `TRUNC(end_time-8/24)`＋班別歸屬，回傳 zone × 班別的 `ok_quantity` 合計、毛重合計、筆數、機台數；同時回傳 `end_quantity IS NULL` 的筆數與漏填標記，讓前端能顯示資料品質。
3. `GET /api/work/dashboard/task-progress?station=A01`：各 zone 的 P／Y／I 計數（藍／綠／黃），待開工另回全廠一個數字（需 `sfb04`）。
4. `GET /api/work/dashboard/report-health?station=A01&from=&to=`：以 zone 回傳「有填量比例」與「短工時比例」兩個獨立指標及 n。

### 前端

- 現有可延用：`work/src/modules/queryDetail/`（`QueryDetailAreaBoard.vue` 機台卡片、`useAreaStatusFlow.ts` 30 秒輪詢、`useReportAlertsFlow.ts`）；`mes` 無現成 dashboard 頁，也無圖表套件（`mes/package.json`、`work/package.json` 都沒有 echarts／chart.js）。`mes/src/views/` 無看板路由（`mes/src/router/index.js` 只有 schedule、staff-schedule、qa、old-erp、maintain）。
- 放哪裡：現場大螢幕不需登入，較適合放 `work/`；但 `work` 的 `queryDetail` 有帳密登入門檻（`work/CONTEXT.md:42`），`prepare` 免登入。建議放新路由（不在 `prepare` 內），走公開 API 但遮蔽個資。
- 需引入圖表庫（板3 堆疊柱、板2 火力條、板4 星等）。
- 專案規範（`CLAUDE.md`）：狀態碼用常數（`TASK_STATUS`、reason enum、班別小時）、Composable 抽輪詢、`ref` 不用 `reactive`、`useIntervalFn`／`useDocumentVisibility` 之類 VueUse 優先。

---

## 11. 需查正式環境的清單（交 DBA）

1. `work_delete_logs` 是否有 `TASK_ID`、`SCHEDULE_ID`、`WORK_ORDER_ID`、`BATCH_NO`、`MACHINE` 欄位；`task_id IS NULL` 的比例；`reason` 為 NULL 的筆數分佈。
2. `hr_tw.sfb_file` 或 `tiptop.SFB_FILE.SFB04` 的值域；A01 `status IS NULL` 的 task 對應工單有多少已結案（`sfb04`）。
3. `tc_gea_file`：`TC_GEA01`（對應 `ta_eci001`）與 `TC_GEA02` 區域名稱，確認 `A01_A`、`A01_B` … 的中文名是否就是「A區」「多沖BF區」。
4. `eci_file`：`ta_eci001 LIKE 'A01%'` 是否也是 110 台；`eci03='A'` 且 `ta_eci001 IS NULL` 的 35 台是否已停用（A27–A30、B01–B15 等）。
5. `works` 資料量與索引（`task_id`、`machine`、`end_time`、`created_at`）；輪詢 30 秒的 `WHERE end_time IS NULL` 是否需要索引。
6. A01 近 30 天：`ok_quantity`、`gross_production_weight`、`end_quantity` 的空值率（沙盒與正式環境是否一致；沙盒 `unit_weight` 近一週 0% NULL 但全期間 87% NULL，顯示欄位隨版本推廣）。
7. `tasks.status='Y'` 但沒有 work 的 A01 筆數（207）是否在正式環境也存在，以及是誰寫的（`work_amendments`、`updated_by`）。
8. `schedule_date` 是否有資料（每日計畫量）；`mes` `/schedule` 頁面實際使用的欄位。
9. `work_amendments` 補報工筆數，以及補報工 work 的 `end_time` 與 `created_at` 差距。
10. 換班前是否強制報工（前端 `SwitchShiftModal.vue`、`PrepareShiftChangeZone.vue` 我沒有追到底），以及正式環境的換班量（`work_personals.work_id IS NULL` 的每日筆數）。
11. `tasks.status='P'` 但無 open work 的孤兒 P、`I` 但有 open work 的筆數。
12. 大螢幕的個資決策：`/api/work/*` 是否在正式環境有網路層存取限制。

---

## 附錄：主要來源

- `laravel/routes/api.php:229-255`（work 路由群組，無 middleware）
- `laravel/app/Http/Controllers/Api/Work/AreaStatusController.php:56-80`
- `laravel/app/Http/Controllers/Api/Work/WorkController.php:18-29, 83-84, 120-122, 136-181, 236-`
- `laravel/app/Http/Controllers/Api/Work/ReportAlertController.php:15, 36-68`
- `laravel/app/Http/Controllers/Api/Work/WorkingAreaController.php`
- `laravel/app/Http/Controllers/Api/Tiptop/EciFileController.php:24`
- `work/src/modules/prepare/composables/usePrepareMutations.ts:38, 92`
- `work/src/modules/working/composables/useWorkingForm.ts:143-144, 265`；`work/src/modules/working/lib/types.ts:68-73`
- `work/src/modules/shared/services/machineApi.ts:12-58`（`AREA_OVERRIDES`）
- `work/CONTEXT.md:7-10, 20, 31, 38, 50, 86, 95, 99, 106`
- `mes/CONTEXT.md:19, 27`
- `laravel/docs/webapp-schema-drift-findings.md`、`laravel/docs/tiptop-old-erp-schema-reference.md:41`
- 沙盒實測 SQL 均為唯讀 SELECT，快照 2026-09-21 15:24。
