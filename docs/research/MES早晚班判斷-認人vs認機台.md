# MES 早晚班判斷：認人 vs 認機台

調查日：2026-11-11。範圍：用排班（`daily_schedules`、`shift_presets`）決定一筆報工屬早班或晚班，以及補報工表單「選機台後出現 早／晚／自訂 按鈕」是否可行。標「（推測）」的是沒有程式碼直接佐證的判斷。

## 結論先講

- **歸班（報表）用「認人」，補報工按鈕用「認機台」，兩者都退回同一套「課別預設班別切點」。**
- 認人的資料條件很好：一人一天只有一筆現行排班列，且兩邊的人是同一張 `users` 表。
- 認機台在資料上做得到（有現成的範圍展開器），但一台機台一天會對到多列、多個班，只適合拿來「給候選時段」，不適合拿來「判定歸屬」。

## 1. 人的身分：兩邊是同一個人

- `work_personals.user_id` 直接 join `users.id`：`laravel/app/Services/ReportAlert/WorkOperatorLookup.php:28-30`。
- 排班寫入時驗證 `user_ids.*` 必須存在於 `webapp.users,id`：`laravel/app/Http/Controllers/Api/StaffSchedule/DailyScheduleController.php:204`。兩表同在 `webapp` 連線（`laravel/app/Models/StaffSchedule/DailySchedule.php:20`）。
- 報工的人存在 `work_personals`（`user_id`、`work_id`、各自的 `start_time`／`end_time`）：`laravel/database/migrations/2026_01_01_000700_create_work_personals_table.php:16-23`；同一筆報工同一人只有一列：`WorkOperatorLookup.php:10`。
- 人員出站時間只在報工當下寫入，換班不碰出站人員那筆：`work/CONTEXT.md:36`、`:21`。→ 個人 `end_time` 可能是空的，要退回用 `works.end_time`。
- 同人同天只能有一筆現行排班列，由資料庫唯一索引保證（作廢／已取代／空位列不算）：`laravel/database/migrations/2026_09_30_000003_add_current_person_day_unique_index_to_daily_schedules_table.php:9-24`。
- 跨課也不會重複：別課已有現行列就整批擋下：`DailyScheduleController.php:91-95`。→ 「某人某天」查排班一定是 0 或 1 筆。

## 2. 機台範圍的格式與比對

- 欄位是文字快照 `machine_range_snapshot`，原本 NOT NULL，後改可空（沒機台的列）：`laravel/database/migrations/2026_09_03_000006_create_daily_schedules_table.php:30`、`2026_09_29_000001_add_version_chain_to_daily_schedules_table.php:62-74`。
- 格式：逗號分段，每段是「單一代碼」或「代碼~代碼」，如 `C01~C13, C18~C22`：`mes/docs/adr/0002-zone-machine-range-as-free-text-not-entity.md:3`；多段範例見 `mes/src/views/staff-schedule/lib/machineRange.ts:62-63`。
- **已有展開器**：後端 `MachineRangeParser::parse()` 把文字展開成機台代碼清單（頭尾寫反自動排序、全形擋下）：`laravel/app/Services/MachineRangeParser.php:7-15, 26-85`；前端 `expandMachineRangeText()`：`machineRange.ts:30-33`。
- 寫入時存的是正規化後的文字：`laravel/app/Services/WeeklyScheduleEditor.php:540-547`。
- **打錯字不會被擋**：格式對但查無此機台只標「未登記」、照樣允許送出（規則三）：`MachineRangeParser.php:14, 73-77`。
- 代碼格式：排班的機台清單來自 `config/machine_zones.php`（如 `A01~A26`、`BF01~BF15`、`AK01~AK23`）：`laravel/config/machine_zones.php:20-36`；報工的 `works.machine` 是 ERP `eci_file.eci01`，實際有 `BF12`、`A06` 這類格式：`work/CONTEXT.md:121`。兩邊看起來同一套代碼（推測：config 是 2026-09-02 正式庫快照整理，`machine_zones.php:14`，但沒有程式強制兩邊一致，ERP 新增機台時 config 不會跟著變）。
- ADR-0002 明說排班的機台分類跟報工的站別體系「刻意脫鉤、無 join 關係」：`mes/docs/adr/0002-zone-machine-range-as-free-text-not-entity.md:5`。
- **一台機台一天會出現在多列**：機台組＝同一天機台範圍完全相同的多筆排班列（多人共組）：`mes/CONTEXT.md:132-133`；早晚班各一組人也是各自一列（推測：排班列沒有任何「機台＋日期」唯一約束，只有「人＋日期」）。範圍也可能部分重疊（A01~A13 與 A01~A05 的人），沒有規則禁止。

## 3. 沒機台、支援、請假

- 沒機台的列（支援維修、培訓技師）仍是現行排班列，只是 `machine_range_snapshot` 為 null：`mes/CONTEXT.md:136-137, 162`；`DailySchedule.php:11-12`。
- 異常出勤分兩種：「仍上班」→ 保留排班列、清空機台；「不上班」→ 作廢排班列：`mes/CONTEXT.md:140`；實作 `laravel/app/Services/SituationRegistrar.php:286-314`。
- 作廢 / 改版都是填 `superseded_at`，預設查詢只看 `superseded_at IS NULL`：`DailySchedule.php:14-16, 68-71`。
- 對兩方案的影響：
  - **認人**：支援者、維修人員、跨課支援者都還有一筆現行列，班別時間照用，**不受影響**。請假（列已作廢）的人若出現在報工上 → 查不到 → 退回課別預設切點。
  - **認機台**：「仍上班」類異常會把機台清掉，那人去別台幫忙的時段完全對不到；沒機台的列本來就對不到。機台只會看到「原本排在那台的人」的時段。

## 4. 現有切班程式碼

| 位置 | 切點 | 依據 |
|---|---|---|
| `laravel/app/Services/CapacityReview/ShiftDateResolver.php:7-44` | 課別預設日班／夜班開始時間；空檔歸前一班；用 `works.end_time` | ADR-0014 |
| `laravel/app/Services/CapacityReview/MonthlyReportBuilder.php:122-133` | 讀 `shift_presets.is_default` 的 `日班`／`夜班` `work_start`，缺了退 08:00／20:00 | 同上 |
| `laravel/app/Services/ReportAlert/UntranscribedReportFinder.php:25-28, 174-185` | 寫死 08:00／20:00 | 對齊 work 當班報表（`:15-17`） |
| `mes/src/views/report-alerts/lib/constants.ts:36-59` | 寫死 08／20 時，與上面後端常數一致 | 同上 |

- `shift_presets` 結構：`department_id`、`shift_type`、`work_start`、`work_end`、`is_default`：`laravel/database/migrations/2026_09_03_000004_create_shift_presets_table.php:14-25`；已有查詢 API `GET /mes/staff-schedule/shift-presets?department_id=`：`laravel/routes/api.php:194`、`mes/src/views/staff-schedule/services/api.ts:346`。
- ADR-0014 已預告：「依人員實際排班（`work_personals` → 排班列）歸班是另一個題目，等排班上線後再評估」：`mes/docs/adr/0014-shift-date-cut-from-schedule-default-presets.md:26`。→ 認人是既有路線的自然延伸。
- **可共用的部分**：`ShiftDateResolver` 的「給兩個切點 → 回傳班別日＋早晚」邏輯。認人＝每人換一組切點（他自己的上班／下班），找不到才用課別預設 resolver；認機台要先選出「哪一列」才有切點，`ShiftDateResolver` 幫不上選列這一步。
- 未打 WIP（`UntranscribedReportFinder`）刻意跟 work 前端當班報表同條件，改切點要兩邊一起改：`UntranscribedReportFinder.php:15-17`。

## 5. 補報工表單現況

- 異常警示的孤兒補報工欄位：人員（多選）、機台、進站時間、出站時間、單重、精抽工單／爐號：`mes/src/views/report-alerts/lib/backfillForm.ts:20-29`。
- 時間預設：進站＝拆單建立時間、出站＝現在：`backfillForm.ts:48-58`；用兩個原生 `datetime-local` 輸入框手填：`mes/src/views/report-alerts/components/OrphanBackfillForm.vue:172-184`。
- 機台選單來自站別機台清單，值是 ERP `eci01`，依 `ta_eci001` 分組：`backfillForm.ts:80-92`、`OrphanBackfillForm.vue:61-71, 158-168`。
- 報工狀態頁另有一份補報工面板（`mes/src/views/work-status/components/BackfillPanel.vue`），用 `DatetimeInput` 元件：`BackfillPanel.vue:285-300`；驗證規則兩邊共用 `buildBackfillSchema`：`backfillForm.ts:94-114`。
- 送出的人員只有 `user_id`，沒有個人時間：`backfillForm.ts:123`（推測：後端把整筆起訖套給每位人員）。

### 「早／晚／自訂」按鈕可行性

可行，工程量小。建議資料順序：
1. 這台機台、這一天的現行排班列 → 依 `shift_type` 分組，取各組 `work_start` ～（`ot_end` 或 `work_end`，`work_end_next_day` 決定是否跨日）。
2. 對不到 → 該課 `shift_presets` 的預設日班／夜班。
3. 再沒有 → 08:00／20:00（與 ADR-0014 的 fallback 一致：`0014…md:25`）。

要注意：
- 「這一天」是哪天？孤兒任務可能卡好幾天（`backfillForm.ts:61`），按鈕要搭配日期（預設＝進站時間那天，推測最順）。
- 同機台同 `shift_type` 有多列且時間不同（有人加班、有人沒有）→ 取最早上班～最晚下班，或直接退預設（待決）。
- 已選人員時，**先用人的排班**、再看機台，會比只看機台準（推測）。
- 需要新增一支「依日期＋機台（或人）查班別時段」的 API，並同步更新 OpenAPI（`.claude/rules/openapi-contract.md`）。

## 比較表

| 面向 | A 認人 | B 認機台 |
|---|---|---|
| 查詢複雜度 | 低：`user_id + 日期` 唯一，直接取 | 中：當天全課排班列逐列展開範圍、比對機台，再處理多筆 |
| 資料可靠度 | 高：同一張 `users`、資料庫唯一約束 | 中：範圍是文字，可存未登記代碼；與 ERP 機台無強制一致 |
| 交班重疊（早班加班到晚班已上工） | 看「這個人」的下班時間，自然分開 | 同機台同時對到兩個班，要另訂規則 |
| 加班 OT | 用該人 `ot_end` 延長窗口即可 | 同組有人加班有人沒有 → 窗口不一致 |
| 機台不在任何排班列 | 不相干 | 對不到 → 退預設 |
| 同筆報工兩人不同班 | 每人各自判斷；整筆歸屬需另定規則（如以最後出站者） | 不會發生（只有機台一個答案），但可能是錯的答案 |
| 機台範圍打錯 | 不受影響 | 直接對錯或對不到 |
| 支援／請假／沒機台 | 支援、維修照常有班別；請假的人退預設 | 支援者時段消失；只看得到原排在那台的人 |
| 個人出站時間空白 | 退用 `works.end_time` | 不相干（用 `works.end_time`） |
| 適合用途 | 報表歸班、異常警示 | 補報工按鈕給候選時段 |

## 建議

- **報表歸班：方案 A 認人**，找不到排班列才退 `ShiftDateResolver` 的課別預設切點；把現有 resolver 改成「切點可由個人排班提供」即可共用。
- **補報工按鈕：方案 B 認機台當候選**，有選人時優先用人，最後都退課別預設→ 08:00／20:00。按鈕只是「幫忙填時間」，填錯使用者看得到、可改，對資料可靠度要求低，適合用 B。
- 先不要動 `UntranscribedReportFinder` 的 08:00／20:00：它綁著 work 前端當班報表，要改就三處一起改（`UntranscribedReportFinder.php:15-17`、`constants.ts:56-59`、`work/src/modules/prepare/lib/shiftReport.ts`）。

## 待決事項

1. 一筆報工多人、各自不同班時，整筆歸哪班？（以最後出站者／多數人／機台候選）
2. 個人時間比對用「出站時間落在窗口內」還是「進出站重疊最多的班」？跨窗口的長時段報工怎麼算？
3. 窗口結尾用 `ot_end` 還是 `work_end`？空檔（下班到下一班開始）是否沿用 ADR-0014「歸前一班」？
4. 排班過去日可改（ADR-0011），歸班要即時重算還是報工當下存快照？（ADR-0014 選了不存快照）
5. 補報工按鈕：同機台同班多列時間不一時取聯集還是退預設？「早／晚」以 `shift_type`（日班／夜班）分，還是允許課別自訂的其他班別也出按鈕？
6. 補報工的「日期」怎麼選：進站那天、出站那天、或另給日期選單？
7. ERP 新增機台但 `config/machine_zones.php` 沒跟上時，要不要做對帳檢查（類似 schema drift 檢查）？
8. 產能檢討（ADR-0014）與未打 WIP（08/20）是否要統一到同一套切點？目前兩份報表早晚班數字本來就允許不一致（`0014…md:23`）。
