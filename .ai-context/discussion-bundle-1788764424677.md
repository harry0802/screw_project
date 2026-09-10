# 討論內容

依研究結果拆下一輪票，共 7 張，分三軌：

---

軌道 A｜請假支援表併入主表（Gap 1）

1. ScheduleResultTable 支援同表混合渲染，打頭課率先落地
   - Blocked by：無，可立即開始
   - 交付內容：ScheduleResultTable 支援「主排班列＋例外列混合渲染在同一個 <table>」（例外列固定排在表格最下面、套色標記、無資料時顯示空狀態文字，沿用 de36f7d 原型已驗證的做法）；resultColumns/exceptionColumns 欄位集合對齊或做聯集。HeadingSchedule.vue 改用這個能力，AttendanceExceptionPanel.vue 不再渲染獨立 <table>。同步把 docs/PRD_...md 4.6 節改寫、標記取代 de36f7d 的驗證結論。可獨立 demo：打頭課請假/支援列出現在主表最下面。
2. 夾尾／輾牙套用同表呈現
   - Blocked by：1
   - 交付內容：TrimCutSchedule.vue、ThreadRollingSchedule.vue 套用票 1 做出的同表呈現能力。

---

軌道 B｜機台 Zone 改大區域分組＋修正資料脫節（Gap 2）

3. Zone 改依大區域分組＋修正資料缺漏，涵蓋打頭／夾尾／輾牙三課
   - Blocked by：無，可立即開始
   - 交付內容：laravel/config/machine_zones.php、StaffScheduleSeeder.php 改成依機台分類表.html 的 stations 大區域分組（打頭收斂成一組涵蓋 A/BF/C/D/E/EF 全部機台，夾尾/輾牙同理），並修正資料脫節：打頭 E 區代碼格式（E101~E103→E01~E11）、補齊遺漏的 C/D/EF 共 58 台、修正 AT~ET 系列被低估的機台數量。HeadingMachinePickerModal.vue 彈窗跟著改成大分頁，並處理單一大 Zone 塞 100+ 台機台時的網格版面可用性（必要時做視覺分段，不等於資料分組）。可獨立 demo：打開選機台彈窗看到大分頁、機台清單與正式庫一致。

---

軌道 C｜擴大新機制到夾尾／輾牙（Gap 3）

4. 驗證/放寬 zone_id 選填規則涵蓋夾尾與輾牙課
   - Blocked by：無，可與其他票平行
   - 交付內容：查證 laravel 目前 zone_id nullable 的驗證規則是否已對 B220/B230 全域生效；若目前特化只對打頭課（B210）放寬，補上讓夾尾/輾牙也適用。
5. 機台選擇彈跳視窗元件課別無關化
   - Blocked by：3
   - 交付內容：HeadingMachinePickerModal.vue 重新命名/抽象化為課別無關元件（如 MachinePickerModal.vue），props 不再假設打頭課專屬語意，供三課共用。
6. 夾尾課（B220）改用新機台選擇機制
   - Blocked by：3、4、5
   - 交付內容：TrimCutSchedule.vue（單筆＋批量）改用票 5 的彈窗，useTrimCutScheduleForm.ts/useTrimCutBatchForm.ts 比照 useHeadingScheduleForm.ts/useHeadingBatchForm.ts 改用 machineCodes 扁平陣列＋Zod schema，payload 拿掉必填 zone_id。可獨立 demo。
7. 輾牙課（B230）改用新機台選擇機制
   - Blocked by：3、4、5
   - 交付內容：ThreadRollingSchedule.vue（單筆＋批量）比照票 6 同樣改法。可獨立 demo。

---

想確認幾點：
- 票 3（Zone 大區域分組＋資料修正＋彈窗網格優化）內容偏多，要不要拆成「後端 Zone 資料改造」跟「彈窗大區域網格 UX」兩張？我合併的理由是這樣才是完整可 demo 的垂直切片，拆開後半張會變成純前端層的水平切片。
- 票 6、7 要不要合併成一張「夾尾＋輾牙同時擴大範圍」？我目前拆開是因為兩課可以各自獨立驗收，互不相依；合併風險是單張票變大。
- 這批票沒有既有 parent issue（不是从 #44 底下開的），要幫你另開一張 parent issue 追蹤這三個驗收缺口，還是直接建 7 張獨立票、body 裡引用 research 文件路徑就好？

---

補充：透過 research 文件（mes/docs/research-staff-schedule-acceptance-gaps.md）定位到的相關檔案完整路徑，供打包程式碼上下文用：

- mes/docs/research-staff-schedule-acceptance-gaps.md
- mes/src/views/staff-schedule/HeadingSchedule.vue
- mes/src/views/staff-schedule/TrimCutSchedule.vue
- mes/src/views/staff-schedule/ThreadRollingSchedule.vue
- mes/src/views/staff-schedule/components/AttendanceExceptionPanel.vue
- mes/src/views/staff-schedule/components/ScheduleResultTable.vue
- mes/src/views/staff-schedule/components/HeadingMachinePickerModal.vue
- mes/src/views/staff-schedule/components/MachineRangeSelect.vue
- mes/src/views/staff-schedule/composables/useHeadingScheduleForm.ts
- mes/src/views/staff-schedule/composables/useHeadingBatchForm.ts
- mes/src/views/staff-schedule/composables/useTrimCutScheduleForm.ts
- mes/src/views/staff-schedule/composables/useTrimCutBatchForm.ts
- mes/src/views/staff-schedule/composables/useThreadRollingScheduleForm.ts
- mes/src/views/staff-schedule/composables/useThreadRollingBatchForm.ts
- mes/src/views/staff-schedule/lib/schemas.ts
- mes/src/views/staff-schedule/lib/machineRange.ts
- mes/docs/adr/0003-heading-zone-aligned-to-work-station-classification.md
- laravel/config/machine_zones.php
- laravel/database/seeders/StaffScheduleSeeder.php
- laravel/app/Http/Controllers/Api/StaffSchedule/DailyScheduleController.php
- work/src/modules/shared/services/machineApi.ts
- tmp/機台分類表.html
- docs/PRD_廠區排班表電子化系統_整合版 (2).md


---

# 程式碼上下文：laravel

This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: config/machine_zones.php, database/seeders/StaffScheduleSeeder.php, app/Http/Controllers/Api/StaffSchedule/DailyScheduleController.php
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
app/
  Http/
    Controllers/
      Api/
        StaffSchedule/
          DailyScheduleController.php
config/
  machine_zones.php
database/
  seeders/
    StaffScheduleSeeder.php
```

# Files

## File: config/machine_zones.php
```php
<?php

/**
 * 機台代碼 → Zone 對照表（issue #19）。
 *
 * 每個 Zone 代碼對應一組機台範圍字串（格式與 daily_schedules 快照欄位一致），
 * ConfigMachineZoneResolver 展開後供 resolveZone()/machinesInZone() 查詢。
 *
 * 資料需與 database/seeders/StaffScheduleSeeder.php 的 zones 種子資料保持一致；
 * 之後若改由後台 DB 維護，只需替換 ConfigMachineZoneResolver 的實作，
 * 呼叫端透過 MachineZoneResolver 介面不需改動。
 *
 * ⚠️ 本檔『A-1』『A-2』『BF-1』『BF-2』『BF-3』Zone 的機台範圍與 work 專案
 * work/src/modules/shared/services/machineApi.ts 的 AREA_OVERRIDES 描述同一批實體
 * 機台，機台重組時務必同時檢查兩份設定（兩者為獨立 repo、獨立維護，沒有自動同步機制，
 * 見 issue #45／ADR 0003）。
 *
 * A/BF 系列子分區對齊 AREA_OVERRIDES（issue #45，推翻 PRD 4.1/4.5 原本排除 BF 的決議）：
 *   A-1  = A01~A13   A-2  = A14~A26
 *   BF-1 = BF01~BF05 BF-2 = BF06~BF10 BF-3 = BF11~BF15
 */
return [
    // 打頭課（B210）：E1~E11 + A/BF 子分區
    'E1' => ['E101~E103'],
    'E2' => ['E201~E203'],
    'E3' => ['E301~E303'],
    'E4' => ['E401~E403'],
    'E5' => ['E501~E503'],
    'E6' => ['E601~E603'],
    'E7' => ['E701~E703'],
    'E8' => ['E801~E803'],
    'E9' => ['E901~E903'],
    'E10' => ['E1001~E1003'],
    'E11' => ['E1101~E1103'],
    'A-1' => ['A01~A13'],
    'A-2' => ['A14~A26'],
    'BF-1' => ['BF01~BF05'],
    'BF-2' => ['BF06~BF10'],
    'BF-3' => ['BF11~BF15'],

    // 夾尾與割尾課（B220）
    'TRIM' => ['AK01~AK23', 'BK01~BK10'],
    'CUT' => ['CP01~CP29'],

    // 輾牙課（B230）：AT~ET
    'AT' => ['AT01~AT05'],
    'BT' => ['BT01~BT05'],
    'CT' => ['CT01~CT05'],
    'DT' => ['DT01~DT05'],
    'ET' => ['ET01~ET05'],
];
```

## File: database/seeders/StaffScheduleSeeder.php
```php
<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\DB;

/**
 * 廠區排班表電子化系統種子資料（issue #20 / PRD 3.1-3.3、8.3 節）。
 *
 * 執行：php artisan db:seed --class=StaffScheduleSeeder
 *
 * Zone 的 machine_range_text／machine_count 依 PRD 現況描述填入起始值，
 * 屬於後台可人工調整的靜態設定（見 PRD 4.1），非本票範圍需要精確到每一台機台。
 */
class StaffScheduleSeeder extends Seeder
{
    public function run(): void
    {
        $connection = DB::connection('webapp');

        $departmentIds = $this->seedDepartments($connection);
        $this->seedRoles($connection);
        $this->seedZones($connection, $departmentIds);
        $this->seedShiftPresets($connection, $departmentIds);
        $this->seedTaskTags($connection, $departmentIds);
    }

    /**
     * @return array<string, int> department code => id
     */
    private function seedDepartments($connection): array
    {
        $departments = [
            ['code' => 'B210', 'name' => '打頭課', 'status' => 'active', 'hr_org_code' => 'B210'],
            ['code' => 'B220', 'name' => '夾尾與割尾課', 'status' => 'active', 'hr_org_code' => 'B220'],
            ['code' => 'B230', 'name' => '輾牙課', 'status' => 'active', 'hr_org_code' => 'B230'],
        ];

        $ids = [];
        foreach ($departments as $department) {
            $ids[$department['code']] = $connection->table('departments')->insertGetId($department);
        }

        return $ids;
    }

    private function seedRoles($connection): void
    {
        $roles = [
            ['title' => '技師', 'sort_order' => 1],
            ['title' => '助手', 'sort_order' => 2],
            ['title' => '半技師', 'sort_order' => 3],
            ['title' => '學習技師', 'sort_order' => 4],
            ['title' => '培訓半技師', 'sort_order' => 5],
        ];

        $connection->table('roles')->insert($roles);
    }

    /**
     * @param  array<string, int>  $departmentIds
     */
    private function seedZones($connection, array $departmentIds): void
    {
        $zones = [];

        // 打頭課：E1~E11（各區暫以 3 台起始，後台可調整）+ A 區
        for ($i = 1; $i <= 11; $i++) {
            $zones[] = [
                'department_id' => $departmentIds['B210'],
                'code' => "E{$i}",
                'name' => "打頭E{$i}區",
                'status' => 'active',
                'hr_org_code' => null,
                'machine_range_text' => "E{$i}01~E{$i}03",
                'machine_count' => 3,
            ];
        }
        // A/BF 子分區對齊 work 專案 AREA_OVERRIDES（issue #45），BF01~BF15 一併納入正式 Zone
        $zones[] = [
            'department_id' => $departmentIds['B210'],
            'code' => 'A-1',
            'name' => 'A-1區',
            'status' => 'active',
            'hr_org_code' => null,
            'machine_range_text' => 'A01~A13',
            'machine_count' => 13,
        ];
        $zones[] = [
            'department_id' => $departmentIds['B210'],
            'code' => 'A-2',
            'name' => 'A-2區',
            'status' => 'active',
            'hr_org_code' => null,
            'machine_range_text' => 'A14~A26',
            'machine_count' => 13,
        ];
        $zones[] = [
            'department_id' => $departmentIds['B210'],
            'code' => 'BF-1',
            'name' => 'BF-1區',
            'status' => 'active',
            'hr_org_code' => null,
            'machine_range_text' => 'BF01~BF05',
            'machine_count' => 5,
        ];
        $zones[] = [
            'department_id' => $departmentIds['B210'],
            'code' => 'BF-2',
            'name' => 'BF-2區',
            'status' => 'active',
            'hr_org_code' => null,
            'machine_range_text' => 'BF06~BF10',
            'machine_count' => 5,
        ];
        $zones[] = [
            'department_id' => $departmentIds['B210'],
            'code' => 'BF-3',
            'name' => 'BF-3區',
            'status' => 'active',
            'hr_org_code' => null,
            'machine_range_text' => 'BF11~BF15',
            'machine_count' => 5,
        ];

        // 夾尾與割尾課：夾尾區（AK+BK）、割尾區（CP）
        $zones[] = [
            'department_id' => $departmentIds['B220'],
            'code' => 'TRIM',
            'name' => '夾尾區',
            'status' => 'active',
            'hr_org_code' => null,
            'machine_range_text' => 'AK01~AK23, BK01~BK10',
            'machine_count' => 33,
        ];
        $zones[] = [
            'department_id' => $departmentIds['B220'],
            'code' => 'CUT',
            'name' => '割尾區',
            'status' => 'active',
            'hr_org_code' => 'B221-01',
            'machine_range_text' => 'CP01~CP29',
            'machine_count' => 29,
        ];

        // 輾牙課：AT~ET 5 個 Zone（各區暫以 5 台起始，後台可調整）
        foreach (['A', 'B', 'C', 'D', 'E'] as $prefix) {
            $zones[] = [
                'department_id' => $departmentIds['B230'],
                'code' => "{$prefix}T",
                'name' => "輾牙{$prefix}T區",
                'status' => 'active',
                'hr_org_code' => null,
                'machine_range_text' => "{$prefix}T01~{$prefix}T05",
                'machine_count' => 5,
            ];
        }

        $connection->table('zones')->insert($zones);
    }

    /**
     * @param  array<string, int>  $departmentIds
     */
    private function seedShiftPresets($connection, array $departmentIds): void
    {
        // work_end_next_day 依現行「work_end < work_start」規則手動標記（issue #39）：
        // 種子資料改用明確欄位，不再讓寫入端重新猜測。
        $presets = [
            // 打頭課（PRD 3.1）
            ['department_id' => $departmentIds['B210'], 'shift_type' => '日班', 'work_start' => '07:30', 'work_end' => '16:00', 'work_end_next_day' => false, 'break_minutes' => 30, 'label' => '日班預設值', 'is_default' => true, 'sort_order' => 1],
            ['department_id' => $departmentIds['B210'], 'shift_type' => '日班', 'work_start' => '08:00', 'work_end' => '16:30', 'work_end_next_day' => false, 'break_minutes' => 30, 'label' => '日班常見選項', 'is_default' => false, 'sort_order' => 2],
            ['department_id' => $departmentIds['B210'], 'shift_type' => '日班', 'work_start' => '08:00', 'work_end' => '17:00', 'work_end_next_day' => false, 'break_minutes' => 60, 'label' => '日班常見選項（60分鐘休息）', 'is_default' => false, 'sort_order' => 3],
            ['department_id' => $departmentIds['B210'], 'shift_type' => '夜班', 'work_start' => '19:30', 'work_end' => '04:00', 'work_end_next_day' => true, 'break_minutes' => 30, 'label' => '夜班預設值', 'is_default' => true, 'sort_order' => 4],
            ['department_id' => $departmentIds['B210'], 'shift_type' => '夜班', 'work_start' => '18:30', 'work_end' => '03:00', 'work_end_next_day' => true, 'break_minutes' => 30, 'label' => '夜班常見選項', 'is_default' => false, 'sort_order' => 5],
            ['department_id' => $departmentIds['B210'], 'shift_type' => '夜班', 'work_start' => '16:00', 'work_end' => '00:30', 'work_end_next_day' => true, 'break_minutes' => 30, 'label' => '夜班常見選項', 'is_default' => false, 'sort_order' => 6],

            // 夾尾與割尾課（PRD 3.2）
            ['department_id' => $departmentIds['B220'], 'shift_type' => '日班', 'work_start' => '07:30', 'work_end' => '16:00', 'work_end_next_day' => false, 'break_minutes' => 30, 'label' => '日班選項A', 'is_default' => true, 'sort_order' => 1],
            ['department_id' => $departmentIds['B220'], 'shift_type' => '日班', 'work_start' => '08:00', 'work_end' => '17:00', 'work_end_next_day' => false, 'break_minutes' => 60, 'label' => '日班選項B（60分鐘休息）', 'is_default' => false, 'sort_order' => 2],
            ['department_id' => $departmentIds['B220'], 'shift_type' => '日班', 'work_start' => '08:00', 'work_end' => '16:30', 'work_end_next_day' => false, 'break_minutes' => 30, 'label' => '日班選項C', 'is_default' => false, 'sort_order' => 3],
            ['department_id' => $departmentIds['B220'], 'shift_type' => '夜班', 'work_start' => '16:00', 'work_end' => '00:30', 'work_end_next_day' => true, 'break_minutes' => 30, 'label' => '夜班保留選項（非預設）', 'is_default' => false, 'sort_order' => 4],

            // 輾牙課（PRD 3.3）
            ['department_id' => $departmentIds['B230'], 'shift_type' => '日班', 'work_start' => '08:00', 'work_end' => '16:30', 'work_end_next_day' => false, 'break_minutes' => 30, 'label' => '日班預設選項A', 'is_default' => true, 'sort_order' => 1],
            ['department_id' => $departmentIds['B230'], 'shift_type' => '日班', 'work_start' => '07:30', 'work_end' => '16:00', 'work_end_next_day' => false, 'break_minutes' => 30, 'label' => '日班預設選項B', 'is_default' => false, 'sort_order' => 2],
            ['department_id' => $departmentIds['B230'], 'shift_type' => '夜班', 'work_start' => '19:30', 'work_end' => '04:00', 'work_end_next_day' => true, 'break_minutes' => 30, 'label' => '夜班預設選項A', 'is_default' => true, 'sort_order' => 3],
            ['department_id' => $departmentIds['B230'], 'shift_type' => '夜班', 'work_start' => '16:00', 'work_end' => '00:30', 'work_end_next_day' => true, 'break_minutes' => 30, 'label' => '夜班預設選項B', 'is_default' => false, 'sort_order' => 4],
        ];

        $connection->table('shift_presets')->insert($presets);
    }

    /**
     * @param  array<string, int>  $departmentIds
     */
    private function seedTaskTags($connection, array $departmentIds): void
    {
        $tags = [
            // 打頭課（PRD 3.1）
            ['department_id' => $departmentIds['B210'], 'name' => '兼EF5台', 'category' => '兼任', 'status' => 'active'],
            ['department_id' => $departmentIds['B210'], 'name' => '機動支援', 'category' => '機動支援', 'status' => 'active'],
            ['department_id' => $departmentIds['B210'], 'name' => '車件機台', 'category' => '加工任務', 'status' => 'active'],

            // 夾尾與割尾課（PRD 3.2）
            ['department_id' => $departmentIds['B220'], 'name' => '機動性支援夾尾', 'category' => '機動支援', 'status' => 'active'],
            ['department_id' => $departmentIds['B220'], 'name' => '加班支援AK/BK', 'category' => '機動支援', 'status' => 'active'],
            ['department_id' => $departmentIds['B220'], 'name' => '排長尺寸螺絲', 'category' => '加工任務', 'status' => 'active'],

            // 輾牙課（PRD 3.3）
            ['department_id' => $departmentIds['B230'], 'name' => '機動式支援它區', 'category' => '機動支援', 'status' => 'active'],
            ['department_id' => $departmentIds['B230'], 'name' => '打頭支援', 'category' => '機動支援', 'status' => 'active'],
            ['department_id' => $departmentIds['B230'], 'name' => '車件', 'category' => '加工任務', 'status' => 'active'],
            ['department_id' => $departmentIds['B230'], 'name' => 'BT1/BT2車件', 'category' => '加工任務', 'status' => 'active'],
            ['department_id' => $departmentIds['B230'], 'name' => '巡檢車件(管牙)+DY', 'category' => '加工任務', 'status' => 'active'],
        ];

        $connection->table('task_tags')->insert($tags);
    }
}
```

## File: app/Http/Controllers/Api/StaffSchedule/DailyScheduleController.php
```php
<?php

namespace App\Http\Controllers\Api\StaffSchedule;

use App\Http\Controllers\Controller;
use App\Models\StaffSchedule\AttendanceException;
use App\Models\StaffSchedule\DailySchedule;
use App\Models\StaffSchedule\Zone;
use App\Services\MachineRangeParseResult;
use App\Services\MachineRangeParser;
use Illuminate\Http\Request;
use Illuminate\Support\Collection;
use Illuminate\Validation\ValidationException;

class DailyScheduleController extends Controller
{
    public function __construct(private readonly MachineRangeParser $machineRangeParser)
    {
    }

    /**
     * 新增一筆排班列（issue #22 單筆新增）。
     *
     * 機台範圍驗證固定套用 issue #19 三條規則，不論前端是否已用下拉選擇器限制輸入，
     * 繞過前端直接打 API 一樣要擋得住：
     *   規則一：格式無法解析 → 422 擋下整份請求
     *   規則二：頭尾寫反 → MachineRangeParser 已自動排序，不擋
     *   規則三：查無此機台代碼 → 不擋，寫入成功但回應帶 warnings 標記未登記機台
     */
    public function store(Request $request)
    {
        $validated = $this->validateRequest($request);

        $zone = empty($validated['zone_id']) ? null : $this->fetchZone((int) $validated['zone_id']);

        $parseResult = $this->validateMachineRange($validated['machine_range_text']);

        $conflicts = $this->detectConflicts((int) $validated['user_id'], $validated['schedule_date'], $zone?->id);

        if (! empty($conflicts) && ! ($validated['confirmed'] ?? false)) {
            return response()->json(['conflict' => true, 'warnings' => $conflicts], 200);
        }

        $schedule = $this->createSchedule($validated, $zone, $parseResult, (int) $request->user()->id);

        return response()->json([
            'data' => $schedule,
            'warnings' => $this->buildWarnings($parseResult, $conflicts),
        ], 201);
    }

    /**
     * 查詢某日期已排班的人員（issue #23 批量新增：已排班的人員不重複帶入）。
     *
     * 打頭課改用機台選擇彈跳視窗後，批量新增排除邏輯改成「機台代碼交集」而非單一 Zone
     * （issue #50），因此改用 department_id 篩選；夾尾與割尾課／輾牙課維持原本 zone_id 篩選。
     * 兩者擇一即可，不要求同時提供。
     */
    public function index(Request $request)
    {
        $validated = $request->validate([
            'zone_id' => ['required_without:department_id', 'nullable', 'integer', 'exists:webapp.zones,id'],
            'department_id' => ['required_without:zone_id', 'nullable', 'integer', 'exists:webapp.departments,id'],
            'schedule_date' => ['required', 'date'],
        ]);

        $schedules = DailySchedule::query()
            ->when(! empty($validated['zone_id']), fn ($query) => $query->where('zone_id', $validated['zone_id']))
            ->when(
                ! empty($validated['department_id']),
                fn ($query) => $query->where('department_id', $validated['department_id'])
            )
            ->whereDate('schedule_date', $validated['schedule_date'])
            ->get();

        return response()->json(['data' => $schedules]);
    }

    /**
     * 批量新增排班列（issue #23）：共用機台範圍／班別／加班，多選人員一次寫入多筆。
     *
     * 機台範圍與班別設定對整批共用，只解析一次；每個人員各自產生一筆 daily_schedules，
     * 各自帶完整快照欄位，行為與 store() 單筆新增一致。打頭課改用機台選擇彈跳視窗後
     * 不再送出 zone_id（issue #50，比照 issue #46 的 store() 作法），沒有 zone 時
     * department_id 改由前端直接指定。
     */
    public function storeBatch(Request $request)
    {
        $validated = $this->validateBatchRequest($request);

        $zone = empty($validated['zone_id']) ? null : $this->fetchZone((int) $validated['zone_id']);

        $parseResult = $this->validateMachineRange($validated['machine_range_text']);

        $conflictsByUser = $this->detectBatchConflicts($validated['user_ids'], $validated['schedule_date'], $zone?->id);

        if ($conflictsByUser->isNotEmpty() && ! ($validated['confirmed'] ?? false)) {
            return response()->json(['conflict' => true, 'warnings' => $conflictsByUser], 200);
        }

        $createdBy = (int) $request->user()->id;

        $schedules = collect($validated['user_ids'])->map(
            fn (int $userId) => $this->createSchedule(
                [...$validated, 'user_id' => $userId],
                $zone,
                $parseResult,
                $createdBy
            )
        )->values();

        return response()->json([
            'data' => $schedules,
            'warnings' => $this->buildWarnings(
                $parseResult,
                $conflictsByUser->isNotEmpty() ? ['per_user_conflicts' => $conflictsByUser] : []
            ),
        ], 201);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateBatchRequest(Request $request): array
    {
        return $request->validate([
            'schedule_date' => ['required', 'date'],
            'zone_id' => ['nullable', 'integer', 'exists:webapp.zones,id'],
            'department_id' => ['required_without:zone_id', 'nullable', 'integer', 'exists:webapp.departments,id'],
            'user_ids' => ['required', 'array', 'min:1'],
            'user_ids.*' => ['distinct', 'integer', 'exists:webapp.users,id'],
            'role_id' => ['required', 'integer', 'exists:webapp.roles,id'],
            'shift_type' => ['required', 'string', 'max:20'],
            'work_start' => ['required', 'date_format:H:i'],
            'work_end' => ['required', 'date_format:H:i'],
            // 跨日與否改由前端明確送出，後端只驗證格式，不再用 work_end < work_start 重新推斷
            // （issue #39：這個推斷曾在使用者手動調整成不尋常時間組合時算出負數工時）。
            'work_end_next_day' => ['required', 'boolean'],
            'break_minutes' => ['nullable', 'integer', 'min:0'],
            'ot_start' => ['nullable', 'date_format:H:i'],
            'ot_end' => ['nullable', 'date_format:H:i'],
            'machine_range_text' => ['required', 'string'],
            'note' => ['nullable', 'string'],
            'task_tag_ids' => ['nullable', 'array'],
            'task_tag_ids.*' => ['integer', 'exists:webapp.task_tags,id'],
            // 收到排班衝突警告後，使用者確認仍要送出（issue #40）
            'confirmed' => ['sometimes', 'boolean'],
        ]);
    }

    /**
     * @return array<string, mixed>
     */
    private function validateRequest(Request $request): array
    {
        return $request->validate([
            'schedule_date' => ['required', 'date'],
            // 打頭課改用機台選擇彈跳視窗後不再送出 zone_id（issue #46）；沒有 zone 時
            // department_id 改由前端直接指定，不能再靠 zone 反推。
            'zone_id' => ['nullable', 'integer', 'exists:webapp.zones,id'],
            'department_id' => ['required_without:zone_id', 'nullable', 'integer', 'exists:webapp.departments,id'],
            'user_id' => ['required', 'integer', 'exists:webapp.users,id'],
            'role_id' => ['required', 'integer', 'exists:webapp.roles,id'],
            'shift_type' => ['required', 'string', 'max:20'],
            'work_start' => ['required', 'date_format:H:i'],
            'work_end' => ['required', 'date_format:H:i'],
            'work_end_next_day' => ['required', 'boolean'],
            'break_minutes' => ['nullable', 'integer', 'min:0'],
            // 只能是時間格式或由 +1H/+2H/+3H 快速按鈕帶入，不能是任意文字（issue #18 使用者故事 9）
            'ot_start' => ['nullable', 'date_format:H:i'],
            'ot_end' => ['nullable', 'date_format:H:i'],
            'machine_range_text' => ['required', 'string'],
            'note' => ['nullable', 'string'],
            // 可歸類的機動任務多選標籤（issue #18 使用者故事 11，issue #26 打頭課落地）
            'task_tag_ids' => ['nullable', 'array'],
            'task_tag_ids.*' => ['integer', 'exists:webapp.task_tags,id'],
            // 收到排班衝突警告後，使用者確認仍要送出（issue #40）
            'confirmed' => ['sometimes', 'boolean'],
        ]);
    }

    private function fetchZone(int $zoneId): Zone
    {
        return Zone::findOrFail($zoneId);
    }

    private function validateMachineRange(string $text): MachineRangeParseResult
    {
        $result = $this->machineRangeParser->parse($text);

        if (! $result->ok) {
            throw ValidationException::withMessages([
                'machine_range_text' => [$result->error],
            ]);
        }

        return $result;
    }

    /**
     * @param  array<string, mixed>  $validated
     */
    private function createSchedule(
        array $validated,
        ?Zone $zone,
        MachineRangeParseResult $parseResult,
        int $createdBy
    ): DailySchedule {
        // 有 zone 時 department_id 由 zone 反推，不信任前端傳入值，避免 zone/department 不一致；
        // 沒有 zone（issue #46）時直接信任前端送出的 department_id。
        $schedule = DailySchedule::create([
            'schedule_date' => $validated['schedule_date'],
            'department_id' => $zone?->department_id ?? $validated['department_id'],
            'zone_id' => $zone?->id,
            'user_id' => $validated['user_id'],
            'role_id_snapshot' => $validated['role_id'],
            'shift_type' => $validated['shift_type'],
            'work_start' => $validated['work_start'],
            'work_end' => $validated['work_end'],
            'work_end_next_day' => $validated['work_end_next_day'],
            'break_minutes' => $validated['break_minutes'] ?? 30,
            'ot_start' => $validated['ot_start'] ?? null,
            'ot_end' => $validated['ot_end'] ?? null,
            'zone_snapshot' => $zone?->name,
            'machine_range_snapshot' => $parseResult->normalizedText,
            'machine_count_snapshot' => count($parseResult->machines),
            'note' => $validated['note'] ?? null,
            'created_by' => $createdBy,
        ]);

        if (! empty($validated['task_tag_ids'])) {
            $schedule->taskTags()->sync($validated['task_tag_ids']);
            $schedule->load('taskTags');
        }

        return $schedule;
    }

    /**
     * 存檔衝突提示（issue #40）：同一人同一天已排進其他 Zone，或這天已登記異常出勤（請假/返鄉等）。
     * 兩者都只是警告，不阻擋送出——呼叫端自行決定是否要求 confirmed 才寫入。
     *
     * @return array<string, mixed>
     */
    private function detectConflicts(int $userId, string $scheduleDate, ?int $currentZoneId): array
    {
        $conflicts = [];

        $conflictingZoneIds = DailySchedule::query()
            ->where('user_id', $userId)
            ->whereDate('schedule_date', $scheduleDate)
            ->when(
                $currentZoneId !== null,
                fn ($query) => $query->where('zone_id', '!=', $currentZoneId),
                // 這筆新排班沒有 zone（issue #46），有 zone 的既有排班就視為跨 Zone 衝突
                fn ($query) => $query->whereNotNull('zone_id')
            )
            ->pluck('zone_id')
            ->map(fn ($zoneId) => (int) $zoneId)
            ->unique()
            ->values();

        if ($conflictingZoneIds->isNotEmpty()) {
            $conflicts['cross_zone_conflict'] = $conflictingZoneIds->all();
        }

        if ($this->hasAttendanceExceptionConflict($userId, $scheduleDate)) {
            $conflicts['attendance_exception_conflict'] = true;
        }

        return $conflicts;
    }

    private function hasAttendanceExceptionConflict(int $userId, string $scheduleDate): bool
    {
        return AttendanceException::query()
            ->where('user_id', $userId)
            ->whereDate('exception_date', '<=', $scheduleDate)
            ->where(function ($query) use ($scheduleDate) {
                $query->whereNull('exception_end_date')
                    ->whereDate('exception_date', $scheduleDate)
                    ->orWhereDate('exception_end_date', '>=', $scheduleDate);
            })
            ->exists();
    }

    /**
     * @param  array<int, int>  $userIds
     * @return Collection<int, array<string, mixed>>
     */
    private function detectBatchConflicts(array $userIds, string $scheduleDate, ?int $zoneId): Collection
    {
        return collect($userIds)
            ->mapWithKeys(fn (int $userId) => [$userId => $this->detectConflicts($userId, $scheduleDate, $zoneId)])
            ->filter(fn (array $conflicts) => ! empty($conflicts));
    }

    /**
     * @param  array<string, mixed>  $conflicts
     * @return array<string, mixed>
     */
    private function buildWarnings(MachineRangeParseResult $parseResult, array $conflicts): array
    {
        return [
            ...($parseResult->hasUnregisteredMachines()
                ? ['unregistered_machines' => $this->unregisteredMachineCodes($parseResult)]
                : []),
            ...$conflicts,
        ];
    }

    /**
     * @return array<int, string>
     */
    private function unregisteredMachineCodes(MachineRangeParseResult $parseResult): array
    {
        return array_values(array_map(
            fn (array $machine): string => $machine['code'],
            array_filter($parseResult->machines, fn (array $machine): bool => ! $machine['registered'])
        ));
    }
}
```


---

# 程式碼上下文：mes

This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: docs/research-staff-schedule-acceptance-gaps.md, src/views/staff-schedule/HeadingSchedule.vue, src/views/staff-schedule/TrimCutSchedule.vue, src/views/staff-schedule/ThreadRollingSchedule.vue, src/views/staff-schedule/components/AttendanceExceptionPanel.vue, src/views/staff-schedule/components/ScheduleResultTable.vue, src/views/staff-schedule/components/HeadingMachinePickerModal.vue, src/views/staff-schedule/components/MachineRangeSelect.vue, src/views/staff-schedule/composables/useHeadingScheduleForm.ts, src/views/staff-schedule/composables/useHeadingBatchForm.ts, src/views/staff-schedule/composables/useTrimCutScheduleForm.ts, src/views/staff-schedule/composables/useTrimCutBatchForm.ts, src/views/staff-schedule/composables/useThreadRollingScheduleForm.ts, src/views/staff-schedule/composables/useThreadRollingBatchForm.ts, src/views/staff-schedule/lib/schemas.ts, src/views/staff-schedule/lib/machineRange.ts, docs/adr/0003-heading-zone-aligned-to-work-station-classification.md
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
````
docs/
  adr/
    0003-heading-zone-aligned-to-work-station-classification.md
  research-staff-schedule-acceptance-gaps.md
src/
  views/
    staff-schedule/
      components/
        AttendanceExceptionPanel.vue
        HeadingMachinePickerModal.vue
        MachineRangeSelect.vue
        ScheduleResultTable.vue
      composables/
        useHeadingBatchForm.ts
        useHeadingScheduleForm.ts
        useThreadRollingBatchForm.ts
        useThreadRollingScheduleForm.ts
        useTrimCutBatchForm.ts
        useTrimCutScheduleForm.ts
      lib/
        machineRange.ts
        schemas.ts
      HeadingSchedule.vue
      ThreadRollingSchedule.vue
      TrimCutSchedule.vue
````

# Files

## File: docs/research-staff-schedule-acceptance-gaps.md
````markdown
# Research: 打頭課選機台重新設計（issue #44/#45-#51）驗收缺口查證

給使用者驗收 issue #44（打頭課選機台重新設計）三點缺口回報的前置查證。範圍涵蓋 `mes/`（前端）、`laravel/`（Zone 設定）、`work/`（機台分區對齊來源）三個 context 的實際原始碼與設定檔，並比對 `tmp/機台分類表.html`（2026-09-02 查詢的正式庫唯讀快照）。不採信規劃文件或猜測，找不到證據的部分明確標註。

---

## Gap 1：請假／支援表仍在主表格外面

### 使用者原話

> 請假支援的table還是依然放在主table外面

### 查證結果

**現況（production）**：`mes/src/views/staff-schedule/HeadingSchedule.vue:355-371` 把「請假／支援」做成側欄手風琴的第三個獨立區塊（`sectionOpen.exception`），內容渲染 `AttendanceExceptionPanel.vue`（`HeadingSchedule.vue:366-370`）。`AttendanceExceptionPanel.vue:161-165` 內部自己再渲染一個獨立的 `<ScheduleResultTable :columns="exceptionColumns" :rows="submittedExceptions" />`——跟主排班結果表（`HeadingSchedule.vue:380-384` 的 `ScheduleResultTable :columns="resultColumns" :rows="submittedRows"`）是**兩個完全獨立的表格實例、兩組不同欄位設定、兩份不同的資料陣列**，DOM 上也不相鄰（一個在 `Pane` 主表格區，一個在側欄手風琴展開時才出現）。`TrimCutSchedule.vue:352,362,375` 是同一種結構。

`AttendanceExceptionPanel.vue:1-5` 檔案頭部註解明確寫著：

```
// 請假／支援例外列（issue #24）：「＋請假／支援一列」下拉選單選定假別類型後，
// 依類型顯示對應欄位（日期區間 / 工作站 / 目標支援課別），跟正常排班列同表呈現，
// 但由 View 負責排在表格最下面、套用琥珀色底標記。
// 結果清單改為與排班結果表格共用同一套視覺主題的 <table>（issue #35），維持獨立一張表。
```

這段註解本身就自相矛盾地記錄了設計演變：issue #24 的原始意圖是「跟正常排班列同表呈現」，但 issue #35 執行時改成「共用同一套**視覺主題**（樣式）的 `<table>`，但**維持獨立一張表**（DOM 結構）」——即只做到視覺風格一致，沒有做到結構合併。

**PRD 原始規劃**：`docs/PRD_廠區排班表電子化系統_整合版 (2).md:166` 明確寫：

> 請假、返鄉、跨課支援、支援修改抽線、支援多沖等非標準排班行為，一律移出主排班表，改以獨立頁籤或彈出視窗（Modal）登錄，避免污染機台稼動資料。

也就是說，**現行 production 行為（獨立區塊/獨立表）完全符合 PRD 4.6 原始規劃**，不是實作疏漏。

**但這個規劃已被使用者自己在原型階段推翻**：`throwaway/staff-schedule-unified-table-prototype` 分支的 commit `de36f7d`（2026-09-05，訊息「prototype: 一週一張表＋異常出勤同表呈現邏輯原型（throwaway）」）明確寫：

> 單檔 HTML/JS，推翻 PRD 4.6 原規劃（請假/返鄉獨立頁籤或彈窗），改驗證現場實際操作單位：
> - ……
> - 請假／返鄉／跨課支援不獨立成彈窗，改成**同一張表格最下面固定一區**，用顏色標記跟正常排班列區分；此區塊預設就存在，沒資料時顯示空狀態文字，不是整塊隱藏

`docs/PRD_...md:222` 也記錄了這個原型分支的存在與定案版面（C 版面：側欄手風琴＋可拖拉表格＋splitpanes resize，定案 commit `2f7b6f9`），但只提到版面（single/batch/exception 三手風琴 + splitpanes resize），**沒有提到「異常出勤同表呈現」這條原型驗證結論有沒有被納入定案範圍**。

比對 `HeadingSchedule.vue` 現況：側欄手風琴的三個區塊（single/batch/exception）確實落地了（`HeadingSchedule.vue:35` `sectionOpen = { single, batch, exception }`），splitpanes resize 也落地了（`HeadingSchedule.vue:149-386`）——這兩點是 C 版面的一部分。但「異常出勤同表呈現」這條 de36f7d 驗證出的結論**沒有落地**，AttendanceExceptionPanel 目前仍是獨立表格，跟 de36f7d 驗證的「同一張表格最下面固定一區」完全是兩種不同的實作。

**issue #44/#45-#51 範圍確認**：查 `mes` git log，issue #45-#51 全部聚焦在「選機台」相關（Zone 對齊、machine_range 純函數、Zod schema、機台選擇彈跳視窗、批量新增共用彈窗、prototype 清理），沒有任何一張票的訊息提到 attendance exception 表格結構。`AttendanceExceptionPanel.vue` 最後一次語意變更是 issue #35（結果表格視覺統一），比 #44 更早，#44 系列完全沒有動過這個檔案的表格結構。

### 驗證結論：(b) 已在原型階段驗證但未落地的規劃缺口，不是 #44 造成的回歸

- 不是 bug／regression——#44 系列票從未觸碰過 `AttendanceExceptionPanel.vue` 的表格結構。
- 也不是「完全沒人想過」的全新需求——`de36f7d` 已經用原型驗證過「同一張表格最下面固定一區」的具體做法（含空狀態文字、顏色標記），而且明確記錄「推翻 PRD 4.6」。
- 現行 production 行為反而是嚴格遵照 PRD 4.6 原文（獨立頁籤/彈窗的變體：獨立手風琴區塊 + 獨立表格）做的，只是這條 PRD 條文本身已經被使用者自己在原型驗證階段判定不符合現場操作習慣，但這個判定從未走完「回頭修正 PRD → 開票 → 實作」的路徑。

### 後續票需要調整的地方（僅列方向，非實作）

- 確認 `docs/PRD_...md:166`（4.6 節）是否要正式改寫成「同一張表格最下面固定一區」，並在 PRD 上標記取代 de36f7d 的驗證結論。
- 目標對象需明確涵蓋三個課別頁面：`HeadingSchedule.vue`、`TrimCutSchedule.vue`、`ThreadRollingSchedule.vue`（三者目前都是同一種「獨立 AttendanceExceptionPanel 表格」結構，`ThreadRollingSchedule.vue:400` 同樣獨立呼叫）。
- 需要重新設計 `ScheduleResultTable` 是否要支援「主資料列 + 例外列混合渲染同一個 `<table>`」，或改成兩個資料陣列在 View 層合併後傳入同一個表格元件（欄位集合需要對齊或做聯集，因為 `resultColumns` 與 `exceptionColumns` 目前是完全不同的欄位定義）。
- 需要重新確認顏色標記／空狀態文字等 de36f7d 已驗證的細節是否要原樣沿用。

---

## Gap 2：機台分類沒有依照 `tmp/機台分類表.html` 的大區域分組，三個工作站都要

### 使用者原話

> 機台的規劃還是沒有按造我們的 tmp/機台分類表.html 不用拆到小區域但我們想要 大區域按造這樣 目前的三的工作站都要

### 查證結果

**`tmp/機台分類表.html` 的實際結構**：檔案第 394 行標註「查詢日期 2026-09-02」，是正式庫唯讀查詢的 390 筆機台快照（第 710 行註解）。每筆資料含 `stations`（大區域／工作站，如 `"A01(打頭)"`）、`ta_eci001`／`area_name`（細分子區，如 `"A01_A"`／`"打頭A"`）兩種不同粒度的分組欄位。用腳本展開 `rawData.data`（390 筆）統計後：

| `stations`（大區域） | 底下涵蓋的細分子區（`area_name`） |
|---|---|
| `A01(打頭)` | 打頭A、打頭C1、打頭C2、打頭D1、打頭D2、打頭E、多沖BF、多沖EF（8 個子區，共 110 台） |
| `B01(夾尾)` / `F01(夾翅)` | 夾尾夾翅AK1、AK2、BK（3 個子區） |
| `C01(輾牙)` / `J01(輾溝)` | 輾牙AT、BT1、BT2、CT1、CT2、DT1、DT2、ET（8 個子區） |
| `D01(割邊)` / `E01(割尾)` | 割邊割尾CPA01~CPA13、CPC14~CPC20、CPC21~CPC29（3 個子區） |
| `H01(滲碳熱處理)` | 熱處理區 |

使用者要的是**依 `stations` 這個大區域欄位分組**（例如整個「A01(打頭)」算一組），不要照 `area_name`/`ta_eci001` 拆到「打頭A」「打頭C1」這種細分子區。

**現況 `laravel/config/machine_zones.php`（全檔已讀，22-51 行）**：

```php
// 打頭課（B210）：E1~E11 + A/BF 子分區
'E1' => ['E101~E103'], 'E2' => ['E201~E203'], ... 'E11' => ['E1101~E1103'],
'A-1' => ['A01~A13'],  'A-2' => ['A14~A26'],
'BF-1' => ['BF01~BF05'], 'BF-2' => ['BF06~BF10'], 'BF-3' => ['BF11~BF15'],

// 夾尾與割尾課（B220）
'TRIM' => ['AK01~AK23', 'BK01~BK10'],
'CUT' => ['CP01~CP29'],

// 輾牙課（B230）：AT~ET
'AT' => ['AT01~AT05'], 'BT' => ['BT01~BT05'], 'CT' => ['CT01~CT05'],
'DT' => ['DT01~DT05'], 'ET' => ['ET01~ET05'],
```

這是**細粒度分組**（16 個小 Zone，其中打頭課一個就拆成 A-1/A-2/BF-1/BF-2/BF-3 五個子區 + E1~E11 十一個子區＝16 個 Zone），跟 `stations` 大區域（打頭課理論上該是「A01(打頭)」一組）完全是不同粒度。`database/seeders/StaffScheduleSeeder.php:66-155` 的 zones 種子資料與 `machine_zones.php` 逐條對應，同樣是細粒度。

**前端 UI 行為印證**：`mes/src/views/staff-schedule/components/HeadingMachinePickerModal.vue:156-174` 的左側 Zone 清單直接 `v-for="zone in props.zoneGroups"` 把 API 回傳的每個 Zone（即上面 16 個細粒度 Zone 之一）各自渲染成一個可切換的分頁按鈕——這就是使用者說的「拆到小區域」：打頭課的選機台彈窗左側會列出 16 個小分頁，而不是使用者想要的「大區域」（例如一個「打頭」分頁把 A/BF/C/D/E 全部機台放在同一個網格裡）。

**比對發現的額外問題（比單純粒度不對更嚴重）——`machine_zones.php` 資料本身已經跟正式庫脫節**：

1. `打頭E` 子區：`機台分類表.html` 顯示現場實際機台代碼是 `E01`~`E11`（單一代碼，11 台），但 `machine_zones.php:24-34` 定義的是 `E1 => 'E101~E103'`、`E2 => 'E201~E203'` 這種三位數子代碼格式（`E1xx`/`E2xx`.../`E11xx`）——**代碼格式完全對不上，現場根本沒有 `E101`/`E102`/`E103` 這種機台**。
2. `machine_zones.php` 完全沒有涵蓋「打頭C1/C2」（C01~C30，29 台）、「打頭D1/D2」（D01~D25，24 台）、「多沖EF」（EF02~EF06，5 台）——這三個子區在 `機台分類表.html` 裡都明確歸在 `A01(打頭)` 大區域下，共 58 台機台，但現行打頭課 Zone 設定完全沒有這些機台，選機台彈窗根本選不到它們。
3. `TRIM`/`CUT`（夾尾／割尾）與 `AT`~`ET`（輾牙）的機台範圍粗看格式正確（`AK01~AK23`、`BK01~BK10`、`CP01~CP29`、`AT01~AT05` 等），但 `機台分類表.html` 顯示 `輾牙AT` 實際到 `AT23`（23 台，非 `machine_zones.php` 定義的 `AT01~AT05` 只 5 台）、`輾牙BT1/BT2` 到 `BT32`、`CT1/CT2` 到 `CT30`、`DT1/DT2` 到 `DT24`、`ET` 到 `ET08`——現行 `AT/BT/CT/DT/ET` 各只定義 5 台（`AT01~AT05` 等），跟正式庫實際機台數量差距懸殊。

**`work/` 的 `AREA_OVERRIDES` 對齊來源**（ADR-0003 宣稱的對齊依據）：`work/src/modules/shared/services/machineApi.ts:12-54` 的 `AREA_OVERRIDES` 表把 `A01~A26`、`BF01~BF15` 覆寫成 `A01_A-1`／`A01_A-2`／`A01_BF-1/2/3` 這種**同樣是細粒度子分區**（跟 `機台分類表.html` 的 `ta_eci001`/`area_name` 同一層級，不是 `stations` 大區域層級）。`ADR-0003`（`mes/docs/adr/0003-heading-zone-aligned-to-work-station-classification.md`）記載的決策原文：「這次把打頭課的 Zone 定義一次性手動對齊 work 現在的分類……mes 的 `A` Zone 整包 `A01~A26`，work 卻拆成 `A-1`/`A-2`/`BF-1` 等子分區」——**ADR-0003 對齊的目標本身就是細粒度分區**，跟使用者現在要的「大區域、不拆小區」是相反方向。commit `040d2b4`（issue #45，2026-09-07，就是今天）正是這次對齊的實作，時間點在 `機台分類表.html` 查詢日期（2026-09-02）之後，代表：**這份更權威的大區域參考表在對齊工作進行時已經存在，但當時對齊的依據選的是 `work` 的細粒度 `AREA_OVERRIDES`，不是這份表**。

`work` 自己也沒有 `stations` 這種大區域層級的資料結構（`AREA_OVERRIDES` 只有細分區），所以「大區域分組」這個粒度目前在 `work`/`mes`/`laravel` 三個 repo 都不存在，只存在於 `tmp/機台分類表.html` 這份較新的查詢快照裡。

### 驗證結論：(c) 舊決策（ADR-0003）方向與使用者現在要的相反，且資料本身已與正式庫脫節——不是回歸，是要推翻先前決策

- ADR-0003 是明確做過的架構決策，決策方向（細粒度對齊 `work` 的 `AREA_OVERRIDES`）跟使用者現在的要求（大區域、依 `stations` 分組）方向相反，需要新的 ADR 記錄推翻理由，而不是當成 bug 修。
- 但同時發現了一個獨立於粒度問題之外、更急迫的資料正確性問題：`machine_zones.php` 現有的 E1~E11／機台代碼格式已經跟 2026-09-02 查詢的正式庫快照對不上（`E101~E103` 格式在現場不存在），且完全遺漏 C/D/EF 三個子區共 58 台打頭課機台、AT~ET 系列機台數量嚴重低估——這部分不管粒度怎麼改都要先修正，屬於資料正確性缺陷。

### 後續票需要調整的地方

- 決定「大區域」分組的資料來源：是否要把 `tmp/機台分類表.html` 的 `stations` 欄位（或其對應的正式庫欄位，需向 ERP/`tiptop` 連線確認對應欄位，`laravel/CLAUDE.md` 白名單規則下 `tiptop` 連線唯讀）當作新的 Zone 分組依據，取代目前手動抄 `work` `AREA_OVERRIDES` 的方式。
- `laravel/config/machine_zones.php` 需要整份重寫：打頭課從 16 個小 Zone 收斂成大區域（可能是 1 個「打頭」大 Zone，內部机台清單涵蓋 A/BF/C/D/E/EF 全部 110+ 台）；夾尾／割尾／輾牙同理。
- 需要同步補上目前完全遺漏的打頭課 C/D/EF 子區機台（58 台）、修正 AT~ET 系列被低估的機台數量，這是獨立於分組粒度之外的資料正確性修正，即使這次不改分組粒度也該修。
- `database/seeders/StaffScheduleSeeder.php` 需要同步改寫（目前與 `machine_zones.php` 逐條對應）。
- `HeadingMachinePickerModal.vue` 的左側 Zone 清單（`picker-zone-list`）UI 邏輯不用大改，因為它本來就是單純 `v-for` 渲染 API 回傳的 Zone 陣列——只要後端 Zone 資料改成大區域粒度，UI 自然會變成大分頁；但要注意大區域下機台數量可能破百（打頭 110+ 台），`picker-machine-grid` 目前的網格版面（`grid-template-columns: repeat(auto-fill, minmax(92px, 1fr))`）需要驗證單一 Zone 塞 100+ 顆機台方塊時的可用性，必要時要考慮是否要在大 Zone 內部再做視覺分組（不等於 Zone 資料分組，純顯示分段）。
- 「目前的三的工作站都要」對應到 `laravel/config/machine_zones.php` 目前的三段註解分組（打頭課 B210／夾尾與割尾課 B220／輾牙課 B230），這點確認後續票要涵蓋全部三課，不能只改打頭課。

---

## Gap 3：目前只有打頭課支援新機制，夾尾／輾牙都要

### 使用者原話

> 目前的設定只有打頭 但我們 夾尾輾牙 全部都要

### 查證結果

**新機制（selector popup + Zod schema + machineCodes 陣列）目前唯一使用者：`HeadingSchedule.vue`。**

- `HeadingSchedule.vue:12,77-79,401-410` 使用 `HeadingMachinePickerModal.vue`，`row.machineCodes`/`batchRow.machineCodes` 是扁平字串陣列（跨 Zone 自由選）。
- `mes/src/views/staff-schedule/lib/schemas.ts:11` 的 `machineCodesSchema`（issue #47 的 Zod schema）只被 `useHeadingScheduleForm.ts:6` import。
- `useHeadingScheduleForm.ts` 全檔（含 145-226 行 `zoneGroups`/送出邏輯）**沒有 `zone_id`**——新機制送出的 payload 已經不带 `zone_id`，改成扁平機台代碼清單，呼應 issue #44 background「zone_id 變成可選」。

**舊機制（Zone 分頁 + `MachineRangeSelect` 連續區間選取 + `zone_id` 必填）仍是 `TrimCutSchedule.vue`／`ThreadRollingSchedule.vue` 唯一實作：**

- `TrimCutSchedule.vue:12,143-192,269` 與 `ThreadRollingSchedule.vue:14,152-194,294` 都還在用 `MachineRangeSelect.vue` + Zone 分頁按鈕（`v-for="zone in zones"` + `activeZoneCode`）。
- `useTrimCutScheduleForm.ts:191`、`useTrimCutBatchForm.ts:142`、`useThreadRollingScheduleForm.ts:177`、`useThreadRollingBatchForm.ts:154` 全部**仍在 payload 裡送 `zone_id: zone.id`**（必填，非新機制的可選 `zone_id`），且用 `buildMachineRangeText`（單一連續區間字串）而非 `compressMachineCodes`（機台代碼陣列壓縮）。

**`laravel/config/machine_zones.php` 是否已經有夾尾／輾牙的 Zone 資料**：**已經有**（見 Gap 2 引用的第 41-50 行）——`TRIM`/`CUT`（夾尾與割尾課 B220）、`AT`/`BT`/`CT`/`DT`/`ET`（輾牙課 B230）都已定義。也就是說，後端 Zone 設定資料層面本來就涵蓋三課，不需要從零生資料；缺的是**前端**：`TrimCutSchedule.vue`/`ThreadRollingSchedule.vue` 改用 `HeadingMachinePickerModal` 風格的彈窗、對應的 composable 改用 `machineCodes` 扁平陣列、payload 改成可選 `zone_id`。不過 Gap 2 已指出 `TRIM`/`CUT`/`AT`~`ET` 這批既有資料本身跟正式庫（`機台分類表.html`）對不上（機台數量被嚴重低估），所以「資料已經有」不代表「資料是對的」——擴大 UI 範圍時勢必要跟 Gap 2 的資料修正一起做，否則新彈窗選出來的機台清單一樣是錯的。

**這是刻意排除的既定範圍，不是遺漏**：`mes/docs/adr/0003-heading-zone-aligned-to-work-station-classification.md` 標題本身就是「**打頭課** Zone 機台分類一次性對齊」，全篇沒有任何一句提到夾尾／割尾／輾牙。另查 `mes` git log，issue #45（`040d2b4`）commit 訊息「打頭課 Zone 對齊 work 站別分類」、issue #49（`cb5a55c`）「打頭課單筆新增改用機台選擇彈跳視窗」、issue #50（`34c65cd`）「批量新增：共用機台選擇彈跳視窗」——**全部票名稱都明確寫「打頭課」**，範圍界定清楚，不是命名疏忽。`background` 段落提到的「Zone 配置對齊 + zod schema + machineRange.ts 純函數 + 彈窗落地生產 + 批次共用 + 原型清理」六項子票內容也全部只涉及打頭課檔案（`useHeadingScheduleForm.ts`/`useHeadingBatchForm.ts`/`HeadingSchedule.vue`/`HeadingMachinePickerModal.vue`），未觸碰 `TrimCut*`/`ThreadRolling*` 任何檔案。

### 驗證結論：(c) 確認是刻意排除的既定範圍，現在要求擴大，不是 bug

- ADR-0003 標題與內文、issue #45-#51 六張票的 commit 訊息與觸碰檔案範圍，一致地把這次重新設計限定在打頭課，夾尾／割尾／輾牙從未被規劃進本次任務——這不是遺漏，是明確的範圍邊界。
- 擴大到三課不是全新開發：新 UI 元件（`HeadingMachinePickerModal.vue`）、Zod schema（`machineCodesSchema`）、機台代碼壓縮／展開純函數（`machineRange.ts`）都已經是課別無關的通用實作，理論上可以直接複用給 `TrimCutSchedule.vue`/`ThreadRollingSchedule.vue`；後端 `zone_id` nullable 的改動（issue #46，`laravel` 側）若也是全域生效（未逐一確認 `laravel` 端是否針對打頭課特化，需要後續票查證 `laravel` 的 validation 規則是否只對 B210 課別放寬 `zone_id`），可能不需要再動後端。
- 但要注意：夾尾／輾牙目前用的 `TRIM`/`CUT`/`AT`~`ET` Zone 資料本身有 Gap 2 指出的資料正確性問題（機台數量被低估），擴大範圍時必須先／同時解決 Gap 2 的資料修正，否則只是把一個設計對的彈窗套在錯的資料上。

### 後續票需要調整的地方

- 確認 `laravel` 端 issue #46（`zone_id nullable`）的 validation 規則是全域還是只對打頭課（B210）生效，若是特化需要額外開放給 B220/B230。
- `TrimCutSchedule.vue`／`ThreadRollingSchedule.vue` 改用 `HeadingMachinePickerModal.vue`（或依 Gap 2 大區域分組調整後的新版彈窗元件，元件名稱可能需要改成課別無關的命名，如 `MachinePickerModal.vue`，因為屆時不會只服務打頭課）。
- `useTrimCutScheduleForm.ts`/`useTrimCutBatchForm.ts`/`useThreadRollingScheduleForm.ts`/`useThreadRollingBatchForm.ts` 比照 `useHeadingScheduleForm.ts`/`useHeadingBatchForm.ts` 改用 `machineCodes` 扁平陣列 + `machineCodesSchema` + `compressMachineCodes`，payload 拿掉必填 `zone_id`。
- 這批改動要排在 Gap 2 的 Zone 資料修正之後或一起做，避免對著錯誤機台清單重工。

---

## 三點缺口總覽

| # | 缺口 | 驗證結論 | 關鍵證據 |
|---|---|---|---|
| 1 | 請假支援表在主表外面 | (b) 已驗證但未落地的規劃缺口 | PRD 4.6 原規劃如此；`de36f7d` 已推翻並驗證新做法，但未排入 #44 系列範圍 |
| 2 | 機台分類沒有大區域分組 | (c) 舊決策（ADR-0003）方向相反，需推翻；另發現資料已與正式庫脫節 | `machine_zones.php` 全檔 vs `機台分類表.html` 的 `stations` 欄位；打頭課遺漏 C/D/EF 共 58 台機台 |
| 3 | 只有打頭課支援新機制 | (c) 確認是 ADR-0003 刻意排除的既定範圍 | ADR-0003 標題與 issue #45-#51 commit 訊息一致限定「打頭課」；`TrimCutSchedule.vue`/`ThreadRollingSchedule.vue` 仍用舊 `MachineRangeSelect`+`zone_id` |

---

## 為何存放在 `mes/docs/research-staff-schedule-acceptance-gaps.md`

比照既有先例 `mes/docs/research-work-delete-logs-schema-design.md`／`mes/docs/research-ts-migration-vue-tanstack-query.md` 的命名慣例與行文格式（同屬「給某個 issue/驗收的前置查證」文件類型），扁平放在 `mes/docs/` 下，未另建 `investigations/`/`research/` 子目錄（全 repo 三個 context 都沒有這類子目錄慣例，AHA 原則下不預先過度設計）。
````

## File: docs/adr/0003-heading-zone-aligned-to-work-station-classification.md
````markdown
# 打頭課 Zone 機台分類一次性對齊 work 站別分類，機台範圍改存代碼清單

打頭課排班表的 Zone 機台分類長期與 `work` 專案的站別/區域分類（`stationRegistry`/`AREA_OVERRIDES`）各自獨立維護、對不上（mes 的 `A` Zone 整包 `A01~A26`，work 卻拆成 `A-1`/`A-2`/`BF-1` 等子分區）。這次把打頭課的 Zone 定義一次性手動對齊 work 現在的分類，包含原本因 PRD 4.1/4.5 刻意不建正式 Zone 的 BF01~BF15 系列，這次也一併納入正式 Zone；同時把 `machine_range_text`（單一連續區間字串）換成機台代碼清單，落地 [ADR-0002](0002-zone-machine-range-as-free-text-not-entity.md)「未來方向」提到的「正式的機台清單」，一筆排班紀錄的機台指派也不再限制屬於單一 Zone，可跨 Zone、跳號自由選擇。

**Considered Options**：曾考慮直接技術對接 work 的機台登記資料當唯讀來源（ADR-0002 建議的方向），但這牽涉兩個獨立 repo 間建立資料依賴，範圍超出這次任務；改為先手動抄一次值對齊。

**Consequences**：`laravel/config/machine_zones.php` 與 work 的 `AREA_OVERRIDES` 仍是兩份獨立維護、無自動同步機制的設定——這次只是把「現在對不上」修好一次，未來 work 那邊機台異動不會自動反映到 mes，需要人工發現並再次手動同步，這是已知技術債，不在本次解決範圍。已知未來計畫是另外做一個 Zone 維護畫面供後台人工調整機台清單，屆時可以一併評估要不要解決同步問題。

**Status**: accepted
````

## File: src/views/staff-schedule/components/HeadingMachinePickerModal.vue
````vue
<script setup lang="ts">
// 打頭課「選機台」彈跳視窗（issue #49）：落地自 prototype 變體 B（雙欄主從，已於
// throwaway/staff-schedule-unified-table-prototype commit bc1d05d 拍板）。
// 自訂彈窗殼子，不用 BModal 預設 header/footer 樣式，套用
// docs/staff-schedule-design-system.md 的「表格調性」token（--sg-*）。
import { computed, onMounted, onUnmounted, ref } from "vue";

import { compressMachineCodes } from "../lib/machineRange";
import type { MachineZoneGroup } from "../lib/types";

const props = defineProps<{ zoneGroups: MachineZoneGroup[] }>();
const selected = defineModel<string[]>("selected", { required: true });
const showModal = defineModel<boolean>("open", { required: true });

const activeZoneCode = ref(props.zoneGroups[0]?.code ?? "");
const activeZone = computed(
  () => props.zoneGroups.find((zone) => zone.code === activeZoneCode.value) ?? props.zoneGroups[0]
);

const selectedSet = computed(() => new Set(selected.value));

// 連續選取模式：開啟時點兩下（起點→終點）選取這個 zone 裡的一段連號機台，選完起點/終點
// 重置，可以連續框好幾段；開啟期間單點不會取消已選機台（避免「框到一半手殘點掉」），
// 要單點取消得先關掉這個模式，回到一般 toggle 行為。
const rangeMode = ref(false);
const rangeAnchor = ref<string | null>(null);

function toggleRangeMode() {
  rangeMode.value = !rangeMode.value;
  rangeAnchor.value = null;
}

function switchZone(code: string) {
  activeZoneCode.value = code;
  rangeAnchor.value = null;
}

function addMachines(codes: string[]) {
  selected.value = [...new Set([...selected.value, ...codes])];
}

function handleTileClick(code: string) {
  if (!rangeMode.value) {
    toggleMachine(code);
    return;
  }

  if (rangeAnchor.value === null) {
    rangeAnchor.value = code;
    addMachines([code]);
    return;
  }

  const zoneMachines = activeZone.value?.machines ?? [];
  const anchorIndex = zoneMachines.indexOf(rangeAnchor.value);
  const clickedIndex = zoneMachines.indexOf(code);
  if (anchorIndex === -1 || clickedIndex === -1) {
    rangeAnchor.value = code;
    return;
  }

  const [lowerIndex, upperIndex] =
    anchorIndex <= clickedIndex ? [anchorIndex, clickedIndex] : [clickedIndex, anchorIndex];
  addMachines(zoneMachines.slice(lowerIndex, upperIndex + 1));
  rangeAnchor.value = null;
}

function toggleMachine(code: string) {
  selected.value = selectedSet.value.has(code)
    ? selected.value.filter((item) => item !== code)
    : [...selected.value, code];
}

function removeMachine(code: string) {
  selected.value = selected.value.filter((item) => item !== code);
}

function selectAllInActiveZone() {
  addMachines(activeZone.value?.machines ?? []);
}

function clearActiveZone() {
  const zoneSet = new Set(activeZone.value?.machines ?? []);
  selected.value = selected.value.filter((code) => !zoneSet.has(code));
}

function clearAll() {
  selected.value = [];
}

function selectedCountInZone(zone: MachineZoneGroup): number {
  return zone.machines.filter((code) => selectedSet.value.has(code)).length;
}

function isZoneFullySelected(zone: MachineZoneGroup): boolean {
  return zone.machines.length > 0 && selectedCountInZone(zone) === zone.machines.length;
}

const summaryText = computed(() =>
  selected.value.length === 0 ? "尚未選擇機台" : compressMachineCodes(selected.value)
);

function handleKeydown(event: KeyboardEvent) {
  if (event.key === "Escape") showModal.value = false;
}
onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => window.removeEventListener("keydown", handleKeydown));
</script>

<template>
  <Teleport to="body">
    <Transition name="picker-fade">
      <div v-if="showModal" class="picker-overlay" @click.self="showModal = false">
        <Transition name="picker-pop" appear>
          <div class="picker-panel" role="dialog" aria-modal="true" aria-label="選機台">
            <header class="picker-header">
              <div class="picker-title">
                <IMaterialSymbolsPrecisionManufacturingOutlineRounded class="picker-title-icon" />
                <span>選機台</span>
                <span class="picker-title-count">已選 {{ selected.length }} 台</span>
              </div>
              <button
                type="button"
                class="picker-close"
                aria-label="關閉"
                @click="showModal = false"
              >
                <IMaterialSymbolsCloseRounded />
              </button>
            </header>

            <div class="picker-chip-tray">
              <span v-for="code in selected" :key="code" class="picker-chip">
                {{ code }}
                <button
                  type="button"
                  class="picker-chip-remove"
                  :aria-label="`移除 ${code}`"
                  @click="removeMachine(code)"
                >
                  <IMaterialSymbolsCloseRounded />
                </button>
              </span>
              <button
                v-if="selected.length"
                type="button"
                class="picker-clear-all"
                @click="clearAll"
              >
                清空全部
              </button>
              <span v-else class="picker-empty-hint">尚未選擇機台，點右側方格加入</span>
            </div>

            <div class="picker-body">
              <aside class="picker-zone-list">
                <button
                  v-for="zone in props.zoneGroups"
                  :key="zone.code"
                  type="button"
                  class="picker-zone-item"
                  :class="{ active: zone.code === activeZoneCode }"
                  @click="switchZone(zone.code)"
                >
                  <span class="picker-zone-name">{{ zone.name }}</span>
                  <span class="picker-zone-count">
                    <IMaterialSymbolsCheckRounded
                      v-if="isZoneFullySelected(zone)"
                      class="picker-zone-check"
                    />
                    {{ selectedCountInZone(zone) }}/{{ zone.machines.length }}
                  </span>
                </button>
              </aside>

              <section class="picker-grid-panel">
                <div class="picker-grid-toolbar">
                  <span class="picker-grid-zone-name">{{ activeZone?.name }}</span>
                  <div class="picker-grid-actions">
                    <button
                      type="button"
                      class="picker-toolbar-btn"
                      :class="{ active: rangeMode }"
                      @click="toggleRangeMode"
                    >
                      <IMaterialSymbolsLinearScale />
                      連續選取{{ rangeMode ? "中" : "" }}
                    </button>
                    <button type="button" class="picker-toolbar-btn" @click="selectAllInActiveZone">
                      <IMaterialSymbolsSelectAllRounded />
                      全選本區
                    </button>
                    <button type="button" class="picker-toolbar-btn" @click="clearActiveZone">
                      <IMaterialSymbolsDeselectRounded />
                      清空本區
                    </button>
                  </div>
                </div>

                <p v-if="rangeMode" class="picker-range-hint">
                  {{
                    rangeAnchor
                      ? `已選起點 ${rangeAnchor}，再點一台作為終點完成範圍選取`
                      : "點選一台機台作為範圍起點，關閉連續選取才能單點取消"
                  }}
                </p>

                <div class="picker-machine-grid">
                  <button
                    v-for="machine in activeZone?.machines ?? []"
                    :key="machine"
                    type="button"
                    class="picker-tile"
                    :class="{ selected: selectedSet.has(machine), anchor: machine === rangeAnchor }"
                    @click="handleTileClick(machine)"
                  >
                    {{ machine }}
                    <IMaterialSymbolsCheckRounded
                      v-if="selectedSet.has(machine)"
                      class="picker-tile-check"
                    />
                  </button>
                </div>
              </section>
            </div>

            <footer class="picker-footer">
              <span class="picker-summary">{{ summaryText }}</span>
              <button type="button" class="picker-confirm" @click="showModal = false">
                完成選擇
              </button>
            </footer>
          </div>
        </Transition>
      </div>
    </Transition>
  </Teleport>
</template>

<style scoped>
@import "../lib/design-tokens.css";

.picker-overlay {
  position: fixed;
  inset: 0;
  background: rgba(15, 23, 42, 0.55);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 3000;
  padding: var(--sg-space-4);
}

.picker-panel {
  width: min(1040px, 95vw);
  max-height: min(720px, 90vh);
  display: flex;
  flex-direction: column;
  background: var(--sg-surface);
  border-radius: var(--sg-radius-lg);
  box-shadow: var(--sg-shadow-md);
  font-family: "Fira Sans", system-ui, sans-serif;
  overflow: hidden;
}

.picker-fade-enter-active,
.picker-fade-leave-active {
  transition: opacity var(--sg-motion-fast);
}
.picker-fade-enter-from,
.picker-fade-leave-to {
  opacity: 0;
}

.picker-pop-enter-active {
  transition:
    transform var(--sg-motion-fast),
    opacity var(--sg-motion-fast);
}
.picker-pop-leave-active {
  transition:
    transform 100ms ease-in,
    opacity 100ms ease-in;
}
.picker-pop-enter-from,
.picker-pop-leave-to {
  transform: scale(0.96);
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .picker-pop-enter-active,
  .picker-pop-leave-active,
  .picker-fade-enter-active,
  .picker-fade-leave-active {
    transition: none;
  }
}

.picker-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: var(--sg-space-6) var(--sg-space-6) var(--sg-space-4);
  border-bottom: 1px solid var(--sg-border);
}
.picker-title {
  display: flex;
  align-items: center;
  gap: var(--sg-space-3);
  font-weight: 700;
  color: var(--sg-fg);
  font-size: 20px;
}
.picker-title-icon {
  font-size: 28px;
  color: var(--sg-primary);
}
.picker-title-count {
  font-size: 14px;
  font-weight: 500;
  color: var(--sg-text-muted);
  background: var(--sg-muted);
  padding: 4px 12px;
  border-radius: 999px;
}
.picker-close {
  width: 44px;
  height: 44px;
  min-width: 44px;
  min-height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border: none;
  background: transparent;
  border-radius: 999px;
  color: var(--sg-text-muted);
  font-size: 22px;
  cursor: pointer;
  transition: background-color var(--sg-motion-fast);
}
.picker-close:hover {
  background: var(--sg-muted);
  color: var(--sg-fg);
}
.picker-close:focus-visible {
  outline: 2px solid var(--sg-primary);
  outline-offset: 2px;
}

.picker-chip-tray {
  display: flex;
  flex-wrap: wrap;
  align-content: flex-start;
  align-items: center;
  row-gap: var(--sg-space-2);
  column-gap: var(--sg-space-2);
  padding: var(--sg-space-3) var(--sg-space-6);
  min-height: 36px;
  max-height: 108px;
  overflow-y: auto;
  border-bottom: 1px solid var(--sg-border);
  background: var(--sg-bg);
}
.picker-chip {
  display: inline-flex;
  flex: 0 0 auto;
  align-items: center;
  gap: 6px;
  background: var(--sg-primary-soft);
  color: var(--sg-fg);
  border-radius: 999px;
  padding: 6px 6px 6px 14px;
  font-family: "Fira Code", monospace;
  font-size: 14px;
  font-weight: 500;
  white-space: nowrap;
}
.picker-chip-remove {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 22px;
  height: 22px;
  border: none;
  background: rgba(30, 58, 138, 0.12);
  color: var(--sg-fg);
  border-radius: 50%;
  cursor: pointer;
  font-size: 14px;
}
.picker-chip-remove:hover {
  background: var(--sg-primary);
  color: #fff;
}
.picker-clear-all {
  flex: 0 0 auto;
  border: none;
  background: none;
  color: var(--sg-warning);
  font-size: 14px;
  font-weight: 600;
  cursor: pointer;
  text-decoration: underline;
  padding: var(--sg-space-1) var(--sg-space-2);
}
.picker-empty-hint {
  flex: 0 0 auto;
  font-size: 14px;
  color: var(--sg-text-faint);
}

.picker-body {
  flex: 1;
  display: flex;
  min-height: 0;
}

.picker-zone-list {
  width: 220px;
  flex-shrink: 0;
  overflow-y: auto;
  border-right: 1px solid var(--sg-border);
  padding: var(--sg-space-3);
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.picker-zone-item {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 8px;
  padding: var(--sg-space-3) var(--sg-space-4);
  min-height: 48px;
  border: none;
  background: none;
  border-radius: var(--sg-radius-sm);
  text-align: left;
  font-size: 15px;
  color: var(--sg-fg);
  cursor: pointer;
  transition: background-color var(--sg-motion-fast);
}
.picker-zone-item:hover {
  background: var(--sg-muted);
}
.picker-zone-item.active {
  background: var(--sg-primary);
  color: #fff;
}
.picker-zone-item:focus-visible {
  outline: 2px solid var(--sg-primary);
  outline-offset: -2px;
}
.picker-zone-count {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  font-size: 13px;
  font-family: "Fira Code", monospace;
  opacity: 0.85;
  flex-shrink: 0;
}
.picker-zone-check {
  font-size: 15px;
}

.picker-grid-panel {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
}

.picker-grid-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sg-space-3);
  flex-wrap: wrap;
  padding: var(--sg-space-3) var(--sg-space-4) 0;
}
.picker-grid-zone-name {
  font-size: 15px;
  font-weight: 700;
  color: var(--sg-fg);
}
.picker-grid-actions {
  display: flex;
  align-items: center;
  gap: var(--sg-space-2);
  flex-wrap: wrap;
}
.picker-toolbar-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  min-height: 36px;
  padding: 6px var(--sg-space-3);
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-sm);
  background: var(--sg-surface);
  color: var(--sg-text-muted);
  font-size: 13px;
  font-weight: 600;
  cursor: pointer;
  transition:
    background-color var(--sg-motion-fast),
    color var(--sg-motion-fast),
    border-color var(--sg-motion-fast);
}
.picker-toolbar-btn:hover {
  border-color: var(--sg-primary);
  color: var(--sg-fg);
}
.picker-toolbar-btn:focus-visible {
  outline: 2px solid var(--sg-primary);
  outline-offset: 2px;
}
.picker-toolbar-btn.active {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: #fff;
}

.picker-range-hint {
  margin: var(--sg-space-2) var(--sg-space-4) 0;
  padding: var(--sg-space-2) var(--sg-space-3);
  background: var(--sg-primary-soft);
  color: var(--sg-fg);
  font-size: 13px;
  border-radius: var(--sg-radius-sm);
}

.picker-machine-grid {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  padding: var(--sg-space-4);
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(92px, 1fr));
  gap: var(--sg-space-3);
  align-content: start;
}
.picker-tile {
  position: relative;
  min-height: 56px;
  border: 1px solid var(--sg-border);
  border-radius: var(--sg-radius-sm);
  background: var(--sg-surface);
  color: var(--sg-fg);
  font-family: "Fira Code", monospace;
  font-size: 15px;
  font-weight: 600;
  cursor: pointer;
  transition:
    transform var(--sg-motion-fast),
    border-color var(--sg-motion-fast),
    background-color var(--sg-motion-fast),
    box-shadow var(--sg-motion-fast);
}
.picker-tile:hover {
  border-color: var(--sg-primary);
  transform: translateY(-1px);
  box-shadow: var(--sg-shadow-sm);
}
.picker-tile:focus-visible {
  outline: 2px solid var(--sg-primary);
  outline-offset: 2px;
}
.picker-tile.selected {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: #fff;
}
.picker-tile.anchor {
  border-color: var(--sg-warning);
  border-style: dashed;
  border-width: 2px;
}
.picker-tile-check {
  position: absolute;
  top: -8px;
  right: -8px;
  font-size: 18px;
  background: #fff;
  color: var(--sg-primary);
  border-radius: 50%;
  box-shadow: var(--sg-shadow-sm);
}

@media (prefers-reduced-motion: reduce) {
  .picker-tile {
    transition: none;
  }
  .picker-tile:hover {
    transform: none;
  }
}

.picker-footer {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--sg-space-4);
  padding: var(--sg-space-4) var(--sg-space-6);
  border-top: 1px solid var(--sg-border);
  background: var(--sg-bg);
}
.picker-summary {
  font-size: 14px;
  color: var(--sg-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.picker-confirm {
  flex-shrink: 0;
  border: none;
  background: var(--sg-primary);
  color: #fff;
  font-weight: 600;
  font-size: 15px;
  padding: var(--sg-space-3) var(--sg-space-6);
  border-radius: var(--sg-radius-sm);
  cursor: pointer;
  transition: background-color var(--sg-motion-fast);
}
.picker-confirm:hover {
  background: var(--sg-primary-hover);
}
.picker-confirm:focus-visible {
  outline: 2px solid var(--sg-primary);
  outline-offset: 2px;
}
</style>
````

## File: src/views/staff-schedule/lib/schemas.ts
````typescript
import { z } from "zod";

// 機台代碼格式對齊 machineRange.ts 的 SINGLE_CODE_PATTERN（字母前綴 + 數字，如 "A01"）：
// 機台選擇彈跳視窗送出前的最後一層前端驗證，繞過彈跳視窗直接組陣列送出也擋得住。
const MACHINE_CODE_PATTERN = /^[A-Za-z]+\d+$/;

export const machineCodeSchema = z
  .string()
  .regex(MACHINE_CODE_PATTERN, "機台代碼格式不正確");

export const machineCodesSchema = z
  .array(machineCodeSchema)
  .min(1, "請至少選擇一個機台")
  .refine((codes) => new Set(codes).size === codes.length, "機台代碼不可重複");
````

## File: src/views/staff-schedule/components/MachineRangeSelect.vue
````vue
<script setup lang="ts">
// 機台範圍起訖下拉選擇器（issue #22）：從該 Zone 展開後的機台代碼清單挑起訖，不打字。
// 預設帶整組範圍、可自由改窄；起訖寫反時不擋（見 lib/machineRange.ts buildMachineRangeText）。
defineProps<{
  machines: string[];
  disabled?: boolean;
}>();

const start = defineModel<string>("start", { default: "" });
const end = defineModel<string>("end", { default: "" });
</script>

<template>
  <div class="d-flex align-items-center gap-1">
    <BFormSelect v-model="start" size="sm" :disabled="disabled" aria-label="機台範圍起始">
      <option v-for="machine in machines" :key="machine" :value="machine">{{ machine }}</option>
    </BFormSelect>
    <span class="text-muted">~</span>
    <BFormSelect v-model="end" size="sm" :disabled="disabled" aria-label="機台範圍結束">
      <option v-for="machine in machines" :key="machine" :value="machine">{{ machine }}</option>
    </BFormSelect>
  </div>
</template>
````

## File: src/views/staff-schedule/composables/useThreadRollingBatchForm.ts
````typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, unref, watch } from "vue";

import { buildMachineRangeText } from "../lib/machineRange";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleBatchMutation } from "./useCreateDailyScheduleBatchMutation";
import { useDailySchedulesQuery } from "./useDailySchedulesQuery";
import type { DailyScheduleRecord, Role, Zone } from "./useHeadingScheduleForm";
import { formatTaskTagLabel } from "./useHeadingScheduleForm";
import type { StartTimeOption } from "./useThreadRollingScheduleForm";

interface BatchRowDraft {
  scheduleDate: string;
  roleId: number | null;
  presetId: number | null;
  rangeStart: string;
  rangeEnd: string;
  shiftType: string;
  workStart: string;
  workEnd: string;
  workEndNextDay: boolean;
  breakMinutes: number;
  otStart: string;
  otEnd: string;
  taskTagIds: number[];
}

interface SelectedEmployee {
  id: number;
  code: string;
  name: string;
}

function emptyBatchRow(): BatchRowDraft {
  return {
    scheduleDate: dayjs().format("YYYY-MM-DD"),
    roleId: null,
    presetId: null,
    rangeStart: "",
    rangeEnd: "",
    shiftType: "",
    workStart: "",
    workEnd: "",
    workEndNextDay: false,
    breakMinutes: 30,
    otStart: "",
    otEnd: "",
    taskTagIds: [],
  };
}

interface UseThreadRollingBatchFormDeps {
  activeZone: Ref<Zone | undefined>;
  machines: Ref<string[]>;
  roles: Ref<Role[]>;
}

type EnrichedRow = DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string };

interface UseThreadRollingBatchFormOptions {
  onBatchCreated?: (rows: EnrichedRow[]) => void;
}

// 輾牙課批量新增業務流程（issue #27，套用 issue #23 已驗證的共用元件）：共用機台範圍／班別／加班／
// 任務標籤設定，多選人員一次送出多筆。activeZone／machines／roles 由 useThreadRollingScheduleForm 提供
// （同一頁面共用同一組 Zone 狀態）；onBatchCreated 由呼叫端（view）決定新增結果要併入哪個共用列表顯示。
export function useThreadRollingBatchForm(
  { activeZone, machines, roles }: UseThreadRollingBatchFormDeps,
  { onBatchCreated }: UseThreadRollingBatchFormOptions = {}
) {
  const batchRow = ref(emptyBatchRow());
  const selectedEmployees = ref<SelectedEmployee[]>([]);

  // 切換 Zone 時機台代碼隸屬不同 Zone，範圍需重新預設；已選人員也一併清空，
  // 避免帶著上一個 Zone 選好的人員誤送進新 Zone。
  watch(machines, (nextMachines) => {
    batchRow.value.rangeStart = nextMachines[0] ?? "";
    batchRow.value.rangeEnd = nextMachines[nextMachines.length - 1] ?? "";
    selectedEmployees.value = [];
  });

  const scheduledQuery = useDailySchedulesQuery(
    computed(() => unref(activeZone)?.id),
    computed(() => batchRow.value.scheduleDate)
  );

  const scheduledUserIds = computed(() =>
    (scheduledQuery.data.value ?? []).map((s: { user_id: number }) => s.user_id)
  );

  function applyPreset(preset: {
    shift_type: string;
    work_start: string;
    work_end: string;
    work_end_next_day?: boolean;
    break_minutes: number;
  }) {
    batchRow.value.shiftType = preset.shift_type;
    batchRow.value.workStart = preset.work_start;
    batchRow.value.workEnd = preset.work_end;
    batchRow.value.workEndNextDay =
      preset.work_end_next_day ?? guessWorkEndNextDay(preset.work_start, preset.work_end);
    batchRow.value.breakMinutes = preset.break_minutes;
  }

  function applyOvertime({ otStart, otEnd }: { otStart: string; otEnd: string }) {
    batchRow.value.otStart = otStart;
    batchRow.value.otEnd = otEnd;
  }

  // 開工時間 A/B 選項快速切換（PRD 3.3）：只覆寫 work_start，不連動 work_end／break_minutes。
  function applyStartTime(option: StartTimeOption) {
    batchRow.value.workStart = option.value;
  }

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推。
  const isCrossDayShift = computed(() => batchRow.value.workEndNextDay);

  // 前端只做即時 UX 提示，不是最終驗證權威——繞過前端直接打 API 一樣要被後端擋下（issue #18）。
  const canSubmitBatch = computed(
    () =>
      selectedEmployees.value.length > 0 &&
      Boolean(batchRow.value.roleId) &&
      Boolean(batchRow.value.rangeStart) &&
      Boolean(batchRow.value.rangeEnd) &&
      Boolean(batchRow.value.shiftType) &&
      Boolean(batchRow.value.workStart) &&
      Boolean(batchRow.value.workEnd)
  );

  const batchMutation = useCreateDailyScheduleBatchMutation({
    onSuccess: (result: { data: DailyScheduleRecord[] }) => {
      // 批量送出的回應順序與 user_ids 送出順序一致（後端保證），逐一對應 selectedEmployees 併入姓名／職級／任務標籤。
      const roleTitle = roles.value.find((roleOption) => roleOption.id === batchRow.value.roleId)?.title ?? "";
      const enriched: EnrichedRow[] = result.data.map((created, index) => ({
        ...created,
        employeeLabel: `${selectedEmployees.value[index].code} ${selectedEmployees.value[index].name}`,
        roleTitle,
        taskTagLabel: formatTaskTagLabel(created.taskTags),
      }));
      onBatchCreated?.(enriched);
      // AC：連續加入多批時，共用設定保留、只清空人員選擇，方便連續換人加入。
      selectedEmployees.value = [];
    },
  });

  function submitBatch() {
    const zone = unref(activeZone);
    if (!canSubmitBatch.value || !zone) return;

    batchMutation.mutate({
      schedule_date: batchRow.value.scheduleDate,
      zone_id: zone.id,
      user_ids: selectedEmployees.value.map((person) => person.id),
      role_id: batchRow.value.roleId,
      shift_type: batchRow.value.shiftType,
      work_start: batchRow.value.workStart,
      work_end: batchRow.value.workEnd,
      work_end_next_day: batchRow.value.workEndNextDay,
      break_minutes: batchRow.value.breakMinutes,
      ot_start: batchRow.value.otStart || null,
      ot_end: batchRow.value.otEnd || null,
      machine_range_text: buildMachineRangeText(
        unref(machines),
        batchRow.value.rangeStart,
        batchRow.value.rangeEnd
      ),
      task_tag_ids: batchRow.value.taskTagIds.length ? batchRow.value.taskTagIds : null,
    });
  }

  return {
    batchRow,
    selectedEmployees,
    scheduledUserIds,
    isCrossDayShift,
    canSubmitBatch,
    batchMutation,
    applyPreset,
    applyOvertime,
    applyStartTime,
    submitBatch,
  };
}
````

## File: src/views/staff-schedule/composables/useThreadRollingScheduleForm.ts
````typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, watch } from "vue";

import { buildMachineRangeText, expandMachineRangeText } from "../lib/machineRange";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleMutation } from "./useCreateDailyScheduleMutation";
import type { DailyScheduleRecord, Role, ShiftPreset, Zone } from "./useHeadingScheduleForm";
import { formatTaskTagLabel } from "./useHeadingScheduleForm";
import { useRolesQuery } from "./useRolesQuery";
import { useShiftPresetsQuery } from "./useShiftPresetsQuery";
import { useZonesQuery } from "./useZonesQuery";

export interface StartTimeOption {
  code: string;
  label: string;
  value: string;
}

interface ScheduleRowDraft {
  scheduleDate: string;
  userId: number | null;
  employeeLabel: string;
  roleId: number | null;
  presetId: number | null;
  rangeStart: string;
  rangeEnd: string;
  shiftType: string;
  workStart: string;
  workEnd: string;
  workEndNextDay: boolean;
  breakMinutes: number;
  otStart: string;
  otEnd: string;
  taskTagIds: number[];
}

function emptyRow(): ScheduleRowDraft {
  return {
    scheduleDate: dayjs().format("YYYY-MM-DD"),
    userId: null,
    employeeLabel: "",
    roleId: null,
    presetId: null,
    rangeStart: "",
    rangeEnd: "",
    shiftType: "",
    workStart: "",
    workEnd: "",
    workEndNextDay: false,
    breakMinutes: 30,
    otStart: "",
    otEnd: "",
    taskTagIds: [],
  };
}

// 輾牙課排班表單業務流程（issue #27，套用 issue #22 已驗證的共用元件）：5 個 Zone（AT~ET）
// 切換、機台範圍預設、班別/加班預填、任務標籤多選、單筆新增送出。
// 結果清單併入 employeeLabel／roleTitle／taskTagLabel（issue #34，比照打頭課 #33 做法）。
// View 只負責畫面組合，這裡集中管理狀態與副作用。
export function useThreadRollingScheduleForm(departmentId: Ref<number | null | undefined> | number) {
  const zonesQuery = useZonesQuery(departmentId);
  const rolesQuery = useRolesQuery();
  const shiftPresetsQuery = useShiftPresetsQuery(departmentId);

  const activeZoneCode = ref("");
  const row = ref(emptyRow());
  const submittedRowsRaw = ref<
    Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string; _batchId: number }>
  >([]);
  let nextBatchId = 0;

  // 單筆與批量新增共用同一個列表顯示，每次送出（無論單筆或批量）
  // 都標記同一組 _batchId，讓畫面能用細藍色 top-border 區分不同批次。
  function appendSubmittedRows(
    rows: Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string }>
  ) {
    const batchId = nextBatchId++;
    submittedRowsRaw.value = [
      ...submittedRowsRaw.value,
      ...rows.map((created) => ({ ...created, _batchId: batchId })),
    ];
  }

  const submittedRows = computed(() =>
    submittedRowsRaw.value.map((created, index) => ({
      ...created,
      isNewBatch: index === 0 || created._batchId !== submittedRowsRaw.value[index - 1]._batchId,
    }))
  );

  const zones = computed<Zone[]>(() => zonesQuery.data.value ?? []);
  const roles = computed<Role[]>(() => rolesQuery.data.value ?? []);

  // Zone 清單載入後，預設選第一個分頁（見 State Initializer Pattern：只在清單「首次出現」時初始化一次）。
  watch(zones, (nextZones) => {
    if (!activeZoneCode.value && nextZones.length > 0) {
      activeZoneCode.value = nextZones[0].code;
    }
  });

  const activeZone = computed(() => zones.value.find((zone) => zone.code === activeZoneCode.value));

  const machines = computed(() => expandMachineRangeText(activeZone.value?.machine_range_text));

  // 切換 Zone（或機台清單剛載入）時，重置這一列草稿：機台代碼隸屬不同 Zone，
  // 舊草稿的其他欄位（人員／班別）沿用意義不大，直接清空避免跨 Zone 誤送。
  watch(machines, (nextMachines) => {
    row.value = emptyRow();
    row.value.rangeStart = nextMachines[0] ?? "";
    row.value.rangeEnd = nextMachines[nextMachines.length - 1] ?? "";
  });

  function selectEmployee(person: { id: number; code: string; name: string }) {
    row.value.userId = person.id;
    row.value.employeeLabel = `${person.code} ${person.name}`;
  }

  function applyPreset(preset: ShiftPreset) {
    row.value.shiftType = preset.shift_type;
    row.value.workStart = preset.work_start;
    row.value.workEnd = preset.work_end;
    row.value.workEndNextDay = preset.work_end_next_day ?? guessWorkEndNextDay(preset.work_start, preset.work_end);
    row.value.breakMinutes = preset.break_minutes;
  }

  function applyOvertime({ otStart, otEnd }: { otStart: string; otEnd: string }) {
    row.value.otStart = otStart;
    row.value.otEnd = otEnd;
  }

  // 開工時間 A/B 選項快速切換（PRD 3.3）：只覆寫 work_start，選擇區域後不鎖死上班時間，
  // work_end／break_minutes 維持使用者目前的設定不動。
  function applyStartTime(option: StartTimeOption) {
    row.value.workStart = option.value;
  }

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推。
  const isCrossDayShift = computed(() => row.value.workEndNextDay);

  // 前端只做即時 UX 提示，不是最終驗證權威——繞過前端直接打 API 一樣要被後端擋下（issue #18）。
  const canSubmitRow = computed(
    () =>
      Boolean(row.value.userId) &&
      Boolean(row.value.roleId) &&
      Boolean(row.value.rangeStart) &&
      Boolean(row.value.rangeEnd) &&
      Boolean(row.value.shiftType) &&
      Boolean(row.value.workStart) &&
      Boolean(row.value.workEnd)
  );

  const createMutation = useCreateDailyScheduleMutation({
    onSuccess: (result: { data: DailyScheduleRecord }) => {
      const roleTitle = roles.value.find((roleOption) => roleOption.id === row.value.roleId)?.title ?? "";
      appendSubmittedRows([
        {
          ...result.data,
          employeeLabel: row.value.employeeLabel,
          roleTitle,
          taskTagLabel: formatTaskTagLabel(result.data.taskTags),
        },
      ]);
      const resetMachines = machines.value;
      row.value = emptyRow();
      row.value.rangeStart = resetMachines[0] ?? "";
      row.value.rangeEnd = resetMachines[resetMachines.length - 1] ?? "";
    },
  });

  function submitRow() {
    if (!canSubmitRow.value || !activeZone.value) return;

    createMutation.mutate({
      schedule_date: row.value.scheduleDate,
      zone_id: activeZone.value.id,
      user_id: row.value.userId,
      role_id: row.value.roleId,
      shift_type: row.value.shiftType,
      work_start: row.value.workStart,
      work_end: row.value.workEnd,
      work_end_next_day: row.value.workEndNextDay,
      break_minutes: row.value.breakMinutes,
      ot_start: row.value.otStart || null,
      ot_end: row.value.otEnd || null,
      machine_range_text: buildMachineRangeText(
        machines.value,
        row.value.rangeStart,
        row.value.rangeEnd
      ),
      task_tag_ids: row.value.taskTagIds.length ? row.value.taskTagIds : null,
    });
  }

  return {
    zonesQuery,
    rolesQuery,
    shiftPresetsQuery,
    zones,
    roles,
    activeZoneCode,
    activeZone,
    machines,
    row,
    isCrossDayShift,
    canSubmitRow,
    submittedRows,
    appendSubmittedRows,
    createMutation,
    selectEmployee,
    applyPreset,
    applyOvertime,
    applyStartTime,
    submitRow,
  };
}
````

## File: src/views/staff-schedule/composables/useTrimCutBatchForm.ts
````typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, unref, watch } from "vue";

import { buildMachineRangeText } from "../lib/machineRange";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleBatchMutation } from "./useCreateDailyScheduleBatchMutation";
import { useDailySchedulesQuery } from "./useDailySchedulesQuery";
import type { DailyScheduleRecord, Role, Zone } from "./useTrimCutScheduleForm";

interface BatchRowDraft {
  scheduleDate: string;
  roleId: number | null;
  presetId: number | null;
  rangeStart: string;
  rangeEnd: string;
  shiftType: string;
  workStart: string;
  workEnd: string;
  workEndNextDay: boolean;
  breakMinutes: number;
  otStart: string;
  otEnd: string;
}

interface SelectedEmployee {
  id: number;
  code: string;
  name: string;
}

function emptyBatchRow(): BatchRowDraft {
  return {
    scheduleDate: dayjs().format("YYYY-MM-DD"),
    roleId: null,
    presetId: null,
    rangeStart: "",
    rangeEnd: "",
    shiftType: "",
    workStart: "",
    workEnd: "",
    workEndNextDay: false,
    breakMinutes: 30,
    otStart: "",
    otEnd: "",
  };
}

interface UseTrimCutBatchFormDeps {
  activeZone: Ref<Zone | undefined>;
  machines: Ref<string[]>;
  roles: Ref<Role[]>;
}

interface UseTrimCutBatchFormOptions {
  onBatchCreated?: (rows: Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string }>) => void;
}

// 批量新增業務流程（issue #23）：共用機台範圍／班別／加班設定，多選人員一次送出多筆。
// activeZone／machines／roles 由 useTrimCutScheduleForm 提供（同一頁面共用同一組 Zone 狀態）；
// onBatchCreated 由呼叫端（view）決定新增結果要併入哪個共用列表顯示。
export function useTrimCutBatchForm(
  { activeZone, machines, roles }: UseTrimCutBatchFormDeps,
  { onBatchCreated }: UseTrimCutBatchFormOptions = {}
) {
  const batchRow = ref(emptyBatchRow());
  const selectedEmployees = ref<SelectedEmployee[]>([]);

  // 切換 Zone 時機台代碼隸屬不同 Zone，範圍需重新預設；已選人員也一併清空，
  // 避免帶著上一個 Zone 選好的人員誤送進新 Zone。
  watch(machines, (nextMachines) => {
    batchRow.value.rangeStart = nextMachines[0] ?? "";
    batchRow.value.rangeEnd = nextMachines[nextMachines.length - 1] ?? "";
    selectedEmployees.value = [];
  });

  const scheduledQuery = useDailySchedulesQuery(
    computed(() => unref(activeZone)?.id),
    computed(() => batchRow.value.scheduleDate)
  );

  const scheduledUserIds = computed(() =>
    (scheduledQuery.data.value ?? []).map((s: { user_id: number }) => s.user_id)
  );

  function applyPreset(preset: {
    shift_type: string;
    work_start: string;
    work_end: string;
    work_end_next_day?: boolean;
    break_minutes: number;
  }) {
    batchRow.value.shiftType = preset.shift_type;
    batchRow.value.workStart = preset.work_start;
    batchRow.value.workEnd = preset.work_end;
    batchRow.value.workEndNextDay =
      preset.work_end_next_day ?? guessWorkEndNextDay(preset.work_start, preset.work_end);
    batchRow.value.breakMinutes = preset.break_minutes;
  }

  function applyOvertime({ otStart, otEnd }: { otStart: string; otEnd: string }) {
    batchRow.value.otStart = otStart;
    batchRow.value.otEnd = otEnd;
  }

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推。
  const isCrossDayShift = computed(() => batchRow.value.workEndNextDay);

  // 前端只做即時 UX 提示，不是最終驗證權威——繞過前端直接打 API 一樣要被後端擋下（issue #18）。
  const canSubmitBatch = computed(
    () =>
      selectedEmployees.value.length > 0 &&
      Boolean(batchRow.value.roleId) &&
      Boolean(batchRow.value.rangeStart) &&
      Boolean(batchRow.value.rangeEnd) &&
      Boolean(batchRow.value.shiftType) &&
      Boolean(batchRow.value.workStart) &&
      Boolean(batchRow.value.workEnd)
  );

  const batchMutation = useCreateDailyScheduleBatchMutation({
    onSuccess: (result: { data: DailyScheduleRecord[] }) => {
      // 批量送出的回應順序與 user_ids 送出順序一致（後端保證），逐一對應 selectedEmployees 併入姓名／職級。
      const roleTitle = roles.value.find((roleOption) => roleOption.id === batchRow.value.roleId)?.title ?? "";
      const enriched = result.data.map((created, index) => ({
        ...created,
        employeeLabel: `${selectedEmployees.value[index].code} ${selectedEmployees.value[index].name}`,
        roleTitle,
      }));
      onBatchCreated?.(enriched);
      // AC：連續加入多批時，共用設定保留、只清空人員選擇，方便連續換人加入。
      selectedEmployees.value = [];
    },
  });

  function submitBatch() {
    const zone = unref(activeZone);
    if (!canSubmitBatch.value || !zone) return;

    batchMutation.mutate({
      schedule_date: batchRow.value.scheduleDate,
      zone_id: zone.id,
      user_ids: selectedEmployees.value.map((person) => person.id),
      role_id: batchRow.value.roleId,
      shift_type: batchRow.value.shiftType,
      work_start: batchRow.value.workStart,
      work_end: batchRow.value.workEnd,
      work_end_next_day: batchRow.value.workEndNextDay,
      break_minutes: batchRow.value.breakMinutes,
      ot_start: batchRow.value.otStart || null,
      ot_end: batchRow.value.otEnd || null,
      machine_range_text: buildMachineRangeText(
        unref(machines),
        batchRow.value.rangeStart,
        batchRow.value.rangeEnd
      ),
    });
  }

  return {
    batchRow,
    selectedEmployees,
    scheduledUserIds,
    isCrossDayShift,
    canSubmitBatch,
    batchMutation,
    applyPreset,
    applyOvertime,
    submitBatch,
  };
}
````

## File: src/views/staff-schedule/composables/useTrimCutScheduleForm.ts
````typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, watch } from "vue";

import { buildMachineRangeText, expandMachineRangeText } from "../lib/machineRange";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleMutation } from "./useCreateDailyScheduleMutation";
import { useRolesQuery } from "./useRolesQuery";
import { useShiftPresetsQuery } from "./useShiftPresetsQuery";
import { useZonesQuery } from "./useZonesQuery";

// api.js（未轉 TS）目前只有 JSDoc 型別，此處手寫對齊的 interface（見 research 文件第 2 節）。
export interface Role {
  id: number;
  title: string;
}

export interface Zone {
  id: number;
  code: string;
  name: string;
  machine_range_text: string;
  machine_count?: number;
}

export interface ShiftPreset {
  id: number;
  label: string;
  shift_type: string;
  work_start: string;
  work_end: string;
  work_end_next_day?: boolean;
  break_minutes: number;
}

export interface DailyScheduleRecord {
  id: number;
  zone_snapshot: string;
  machine_range_snapshot: string;
  work_start: string;
  work_end: string;
  break_minutes: number;
  ot_start: string | null;
  ot_end: string | null;
  note: string | null;
  [key: string]: unknown;
}

export interface SubmittedScheduleRow extends DailyScheduleRecord {
  employeeLabel: string;
  roleTitle: string;
  isNewBatch: boolean;
}

interface ScheduleRowDraft {
  scheduleDate: string;
  userId: number | null;
  employeeLabel: string;
  roleId: number | null;
  presetId: number | null;
  rangeStart: string;
  rangeEnd: string;
  shiftType: string;
  workStart: string;
  workEnd: string;
  workEndNextDay: boolean;
  breakMinutes: number;
  otStart: string;
  otEnd: string;
}

function emptyRow(): ScheduleRowDraft {
  return {
    scheduleDate: dayjs().format("YYYY-MM-DD"),
    userId: null,
    employeeLabel: "",
    roleId: null,
    presetId: null,
    rangeStart: "",
    rangeEnd: "",
    shiftType: "",
    workStart: "",
    workEnd: "",
    workEndNextDay: false,
    breakMinutes: 30,
    otStart: "",
    otEnd: "",
  };
}

// 夾尾與割尾課排班表單業務流程（issue #22）：Zone 切換、機台範圍預設、班別/加班預填、
// 單筆新增送出。View 只負責畫面組合，這裡集中管理狀態與副作用。
export function useTrimCutScheduleForm(departmentId: Ref<number | null | undefined> | number) {
  const zonesQuery = useZonesQuery(departmentId);
  const rolesQuery = useRolesQuery();
  const shiftPresetsQuery = useShiftPresetsQuery(departmentId);

  const activeZoneCode = ref("");
  const row = ref(emptyRow());
  const submittedRowsRaw = ref<Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string; _batchId: number }>>([]);
  let nextBatchId = 0;

  // 單筆與批量新增（issue #23）共用同一個列表顯示，每次送出（無論單筆或批量）
  // 都標記同一組 _batchId，讓畫面能用細藍色 top-border 區分不同批次。
  function appendSubmittedRows(rows: Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string }>) {
    const batchId = nextBatchId++;
    submittedRowsRaw.value = [
      ...submittedRowsRaw.value,
      ...rows.map((created) => ({ ...created, _batchId: batchId })),
    ];
  }

  const submittedRows = computed<SubmittedScheduleRow[]>(() =>
    submittedRowsRaw.value.map((created, index) => ({
      ...created,
      isNewBatch: index === 0 || created._batchId !== submittedRowsRaw.value[index - 1]._batchId,
    }))
  );

  const zones = computed<Zone[]>(() => zonesQuery.data.value ?? []);
  const roles = computed<Role[]>(() => rolesQuery.data.value ?? []);

  // Zone 清單載入後，預設選第一個分頁（見 State Initializer Pattern：只在清單「首次出現」時初始化一次）。
  watch(zones, (nextZones) => {
    if (!activeZoneCode.value && nextZones.length > 0) {
      activeZoneCode.value = nextZones[0].code;
    }
  });

  const activeZone = computed(() => zones.value.find((zone) => zone.code === activeZoneCode.value));

  const machines = computed(() => expandMachineRangeText(activeZone.value?.machine_range_text));

  // 切換 Zone（或機台清單剛載入）時，重置這一列草稿：機台代碼隸屬不同 Zone，
  // 舊草稿的其他欄位（人員／班別）沿用意義不大，直接清空避免跨 Zone 誤送。
  watch(machines, (nextMachines) => {
    row.value = emptyRow();
    row.value.rangeStart = nextMachines[0] ?? "";
    row.value.rangeEnd = nextMachines[nextMachines.length - 1] ?? "";
  });

  function selectEmployee(person: { id: number; code: string; name: string }) {
    row.value.userId = person.id;
    row.value.employeeLabel = `${person.code} ${person.name}`;
  }

  function applyPreset(preset: ShiftPreset) {
    row.value.shiftType = preset.shift_type;
    row.value.workStart = preset.work_start;
    row.value.workEnd = preset.work_end;
    row.value.workEndNextDay = preset.work_end_next_day ?? guessWorkEndNextDay(preset.work_start, preset.work_end);
    row.value.breakMinutes = preset.break_minutes;
  }

  function applyOvertime({ otStart, otEnd }: { otStart: string; otEnd: string }) {
    row.value.otStart = otStart;
    row.value.otEnd = otEnd;
  }

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推。
  const isCrossDayShift = computed(() => row.value.workEndNextDay);

  // 前端只做即時 UX 提示，不是最終驗證權威——繞過前端直接打 API 一樣要被後端擋下（issue #18）。
  const canSubmitRow = computed(
    () =>
      Boolean(row.value.userId) &&
      Boolean(row.value.roleId) &&
      Boolean(row.value.rangeStart) &&
      Boolean(row.value.rangeEnd) &&
      Boolean(row.value.shiftType) &&
      Boolean(row.value.workStart) &&
      Boolean(row.value.workEnd)
  );

  const createMutation = useCreateDailyScheduleMutation({
    onSuccess: (result: { data: DailyScheduleRecord }) => {
      const roleTitle = roles.value.find((roleOption) => roleOption.id === row.value.roleId)?.title ?? "";
      appendSubmittedRows([{ ...result.data, employeeLabel: row.value.employeeLabel, roleTitle }]);
      const resetMachines = machines.value;
      row.value = emptyRow();
      row.value.rangeStart = resetMachines[0] ?? "";
      row.value.rangeEnd = resetMachines[resetMachines.length - 1] ?? "";
    },
  });

  function submitRow() {
    if (!canSubmitRow.value || !activeZone.value) return;

    createMutation.mutate({
      schedule_date: row.value.scheduleDate,
      zone_id: activeZone.value.id,
      user_id: row.value.userId,
      role_id: row.value.roleId,
      shift_type: row.value.shiftType,
      work_start: row.value.workStart,
      work_end: row.value.workEnd,
      work_end_next_day: row.value.workEndNextDay,
      break_minutes: row.value.breakMinutes,
      ot_start: row.value.otStart || null,
      ot_end: row.value.otEnd || null,
      machine_range_text: buildMachineRangeText(
        machines.value,
        row.value.rangeStart,
        row.value.rangeEnd
      ),
    });
  }

  return {
    zonesQuery,
    rolesQuery,
    shiftPresetsQuery,
    zones,
    roles,
    activeZoneCode,
    activeZone,
    machines,
    row,
    isCrossDayShift,
    canSubmitRow,
    submittedRows,
    appendSubmittedRows,
    createMutation,
    selectEmployee,
    applyPreset,
    applyOvertime,
    submitRow,
  };
}
````

## File: src/views/staff-schedule/components/AttendanceExceptionPanel.vue
````vue
<script setup lang="ts">
// 請假／支援例外列（issue #24）：「＋請假／支援一列」下拉選單選定假別類型後，
// 依類型顯示對應欄位（日期區間 / 工作站 / 目標支援課別），跟正常排班列同表呈現，
// 但由 View 負責排在表格最下面、套用琥珀色底標記。
// 結果清單改為與排班結果表格共用同一套視覺主題的 <table>（issue #35），維持獨立一張表。
import { computed, toRef } from "vue";

import { useAttendanceExceptionForm } from "../composables/useAttendanceExceptionForm";
import { ATTENDANCE_EXCEPTION_TYPES, PLACEHOLDER_WORKSTATIONS } from "../lib/constants";
import type { ScheduleResultColumn, SubmittedExceptionRow } from "../lib/types";
import EmployeeSearchSelect from "./EmployeeSearchSelect.vue";
import ScheduleResultTable from "./ScheduleResultTable.vue";

// api.js（未轉 TS）目前只有 JSDoc 型別，此處手寫對齊的 interface（見 research 文件第 2 節）。
interface DepartmentOption {
  id: number;
  code: string;
  name: string;
}

const props = defineProps<{
  departmentId?: number | null;
  departments?: DepartmentOption[];
  // 各課異常出勤類型不同（見 issue #26：打頭課不開放跨課支援／支援修改抽線／支援多沖），
  // 預設帶出全部類型以維持既有呼叫端（TrimCutSchedule.vue）行為不變。
  exceptionTypes?: string[];
}>();

const departmentsProp = computed(() => props.departments ?? []);
const exceptionTypesProp = computed(
  () => props.exceptionTypes ?? Object.values(ATTENDANCE_EXCEPTION_TYPES)
);

const departmentIdRef = toRef(props, "departmentId");

const {
  row,
  needsDateRange,
  needsWorkstation,
  needsTargetDepartment,
  canSubmitRow,
  submittedExceptions,
  createMutation,
  selectEmployee,
  submitRow,
} = useAttendanceExceptionForm(departmentIdRef);

const otherDepartments = (departments: DepartmentOption[]) =>
  departments.filter((department) => department.id !== props.departmentId);

function targetDepartmentLabel(targetDepartmentId: number | null | undefined): string {
  if (!targetDepartmentId) return "";
  return (
    departmentsProp.value.find((department) => department.id === targetDepartmentId)?.name ?? ""
  );
}

// 例外列結果表格欄位設定（issue #35）：例外類型／日期區間／工作站／目標支援課別／備註／人員，
// 是全新的一組欄位，不是複用排班列的欄位設定。
const exceptionColumns: ScheduleResultColumn<SubmittedExceptionRow>[] = [
  { key: "employeeLabel", label: "人員", render: (row) => row.employeeLabel },
  { key: "exception_type", label: "例外類型", render: (row) => row.exception_type },
  {
    key: "exception_date",
    label: "日期區間",
    render: (row) =>
      row.exception_end_date
        ? `${row.exception_date} ~ ${row.exception_end_date}`
        : row.exception_date,
  },
  { key: "workstation", label: "工作站", render: (row) => row.workstation ?? "" },
  {
    key: "target_department_id",
    label: "目標支援課別",
    render: (row) => targetDepartmentLabel(row.target_department_id),
  },
  { key: "remark", label: "備註", render: (row) => row.remark ?? "" },
];
</script>

<template>
  <div>
    <div class="d-flex align-items-center gap-2 mb-2">
      <BFormSelect
        v-model="row.exceptionType"
        size="sm"
        style="max-width: 220px"
        aria-label="＋請假／支援一列"
      >
        <option value="" disabled>＋請假／支援一列</option>
        <option v-for="type in exceptionTypesProp" :key="type" :value="type">
          {{ type }}
        </option>
      </BFormSelect>
    </div>

    <BCard v-if="row.exceptionType" class="mb-3 border-warning">
      <div class="d-flex flex-wrap gap-3">
        <div style="min-width: 220px">
          <div class="small text-muted mb-1">人員</div>
          <EmployeeSearchSelect @select="selectEmployee" />
          <div v-if="row.employeeLabel" class="small text-muted mt-1">
            已選：{{ row.employeeLabel }}
          </div>
        </div>

        <div>
          <div class="small text-muted mb-1">{{ needsDateRange ? "起始日期" : "日期" }}</div>
          <BFormInput v-model="row.exceptionDate" type="date" size="sm" aria-label="例外日期" />
        </div>

        <div v-if="needsDateRange">
          <div class="small text-muted mb-1">結束日期</div>
          <BFormInput v-model="row.exceptionEndDate" type="date" size="sm" aria-label="結束日期" />
        </div>

        <div v-if="needsWorkstation">
          <div class="small text-muted mb-1">工作站</div>
          <BFormSelect v-model="row.workstation" size="sm" aria-label="工作站">
            <option value="" disabled>工作站</option>
            <option
              v-for="station in PLACEHOLDER_WORKSTATIONS"
              :key="station.code"
              :value="station.code"
            >
              {{ station.name }}
            </option>
          </BFormSelect>
        </div>

        <div v-if="needsTargetDepartment">
          <div class="small text-muted mb-1">目標支援課別</div>
          <BFormSelect v-model="row.targetDepartmentId" size="sm" aria-label="目標支援課別">
            <option :value="null" disabled>目標支援課別</option>
            <option
              v-for="department in otherDepartments(departmentsProp)"
              :key="department.id"
              :value="department.id"
            >
              {{ department.name }}
            </option>
          </BFormSelect>
        </div>

        <div style="min-width: 200px">
          <div class="small text-muted mb-1">備註</div>
          <BFormTextarea v-model="row.remark" size="sm" rows="1" aria-label="備註" />
        </div>
      </div>

      <BButton
        class="mt-3"
        variant="warning"
        :disabled="!canSubmitRow || createMutation.isPending.value"
        @click="submitRow"
      >
        新增例外列
      </BButton>
    </BCard>

    <ScheduleResultTable
      v-if="submittedExceptions.length"
      :columns="exceptionColumns"
      :rows="submittedExceptions"
    />
  </div>
</template>
````

## File: src/views/staff-schedule/composables/useHeadingBatchForm.ts
````typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, unref } from "vue";

import { compressMachineCodes, expandMachineRangeText } from "../lib/machineRange";
import { machineCodesSchema } from "../lib/schemas";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleBatchMutation } from "./useCreateDailyScheduleBatchMutation";
import { useDailySchedulesByDepartmentQuery } from "./useDailySchedulesQuery";
import type { DailyScheduleRecord, Role } from "./useHeadingScheduleForm";
import { formatTaskTagLabel } from "./useHeadingScheduleForm";

interface BatchRowDraft {
  scheduleDate: string;
  roleId: number | null;
  presetId: number | null;
  machineCodes: string[];
  shiftType: string;
  workStart: string;
  workEnd: string;
  workEndNextDay: boolean;
  breakMinutes: number;
  otStart: string;
  otEnd: string;
  taskTagIds: number[];
}

interface SelectedEmployee {
  id: number;
  code: string;
  name: string;
}

function emptyBatchRow(): BatchRowDraft {
  return {
    scheduleDate: dayjs().format("YYYY-MM-DD"),
    roleId: null,
    presetId: null,
    machineCodes: [],
    shiftType: "",
    workStart: "",
    workEnd: "",
    workEndNextDay: false,
    breakMinutes: 30,
    otStart: "",
    otEnd: "",
    taskTagIds: [],
  };
}

interface UseHeadingBatchFormDeps {
  departmentId: Ref<number | null | undefined> | number;
  roles: Ref<Role[]>;
}

type EnrichedRow = DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string };

interface UseHeadingBatchFormOptions {
  onBatchCreated?: (rows: EnrichedRow[]) => void;
}

// 打頭課批量新增業務流程（issue #26，套用 issue #23 已驗證的共用元件）：共用機台選擇（issue #49
// 落地的彈跳視窗，issue #50 共用）／班別／加班／任務標籤設定，多選人員一次送出多筆。roles 由
// useHeadingScheduleForm 提供（同一頁面共用）；onBatchCreated 由呼叫端（view）決定新增結果要併入
// 哪個共用列表顯示。
export function useHeadingBatchForm(
  { departmentId, roles }: UseHeadingBatchFormDeps,
  { onBatchCreated }: UseHeadingBatchFormOptions = {}
) {
  const batchRow = ref(emptyBatchRow());
  const selectedEmployees = ref<SelectedEmployee[]>([]);

  // 已排班排除邏輯改成「機台代碼交集」而非單一 Zone（issue #50）：機台選擇彈跳視窗可跨 Zone
  // 選取，查詢範圍改成整個課別當天的排班紀錄，逐筆展開 machine_range_snapshot 跟目前選取的
  // 機台代碼比對交集，交集非空才視為衝突人員。
  const scheduledQuery = useDailySchedulesByDepartmentQuery(
    departmentId,
    computed(() => batchRow.value.scheduleDate)
  );

  const scheduledUserIds = computed(() => {
    const selectedMachines = new Set(batchRow.value.machineCodes);
    return (scheduledQuery.data.value ?? [])
      .filter((s: { machine_range_snapshot: string }) =>
        expandMachineRangeText(s.machine_range_snapshot).some((code) => selectedMachines.has(code))
      )
      .map((s: { user_id: number }) => s.user_id);
  });

  function applyPreset(preset: {
    shift_type: string;
    work_start: string;
    work_end: string;
    work_end_next_day?: boolean;
    break_minutes: number;
  }) {
    batchRow.value.shiftType = preset.shift_type;
    batchRow.value.workStart = preset.work_start;
    batchRow.value.workEnd = preset.work_end;
    batchRow.value.workEndNextDay =
      preset.work_end_next_day ?? guessWorkEndNextDay(preset.work_start, preset.work_end);
    batchRow.value.breakMinutes = preset.break_minutes;
  }

  function applyOvertime({ otStart, otEnd }: { otStart: string; otEnd: string }) {
    batchRow.value.otStart = otStart;
    batchRow.value.otEnd = otEnd;
  }

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推。
  const isCrossDayShift = computed(() => batchRow.value.workEndNextDay);

  // 前端只做即時 UX 提示，不是最終驗證權威——繞過前端直接打 API 一樣要被後端擋下（issue #18）。
  const canSubmitBatch = computed(
    () =>
      selectedEmployees.value.length > 0 &&
      Boolean(batchRow.value.roleId) &&
      machineCodesSchema.safeParse(batchRow.value.machineCodes).success &&
      Boolean(batchRow.value.shiftType) &&
      Boolean(batchRow.value.workStart) &&
      Boolean(batchRow.value.workEnd)
  );

  const batchMutation = useCreateDailyScheduleBatchMutation({
    onSuccess: (result: { data: DailyScheduleRecord[] }) => {
      // 批量送出的回應順序與 user_ids 送出順序一致（後端保證），逐一對應 selectedEmployees 併入姓名／職級／任務標籤。
      const roleTitle = roles.value.find((roleOption) => roleOption.id === batchRow.value.roleId)?.title ?? "";
      const enriched: EnrichedRow[] = result.data.map((created, index) => ({
        ...created,
        employeeLabel: `${selectedEmployees.value[index].code} ${selectedEmployees.value[index].name}`,
        roleTitle,
        taskTagLabel: formatTaskTagLabel(created.taskTags),
      }));
      onBatchCreated?.(enriched);
      // AC：連續加入多批時，共用設定保留、只清空人員選擇，方便連續換人加入。
      selectedEmployees.value = [];
    },
  });

  function submitBatch() {
    if (!canSubmitBatch.value) return;

    batchMutation.mutate({
      schedule_date: batchRow.value.scheduleDate,
      department_id: unref(departmentId) ?? null,
      user_ids: selectedEmployees.value.map((person) => person.id),
      role_id: batchRow.value.roleId,
      shift_type: batchRow.value.shiftType,
      work_start: batchRow.value.workStart,
      work_end: batchRow.value.workEnd,
      work_end_next_day: batchRow.value.workEndNextDay,
      break_minutes: batchRow.value.breakMinutes,
      ot_start: batchRow.value.otStart || null,
      ot_end: batchRow.value.otEnd || null,
      machine_range_text: compressMachineCodes(batchRow.value.machineCodes),
      task_tag_ids: batchRow.value.taskTagIds.length ? batchRow.value.taskTagIds : null,
    });
  }

  return {
    batchRow,
    selectedEmployees,
    scheduledUserIds,
    isCrossDayShift,
    canSubmitBatch,
    batchMutation,
    applyPreset,
    applyOvertime,
    submitBatch,
  };
}
````

## File: src/views/staff-schedule/lib/machineRange.ts
````typescript
// 機台範圍展開（issue #19/#22）：把 Zone 的 machine_range_text（如 "AK01~AK23, BK01~BK10"）
// 展開成起訖下拉選擇器要用的機台代碼清單。
//
// 這裡只負責「展開已知合法的設定資料」，不做完整格式驗證——Zone 的 machine_range_text
// 來自後端 config/machine_zones.php，視為已驗證過的內部設定；使用者自由輸入文字的完整
// 三條規則驗證（格式擋下／頭尾自動排序／未登記標紅）最終權威一律在後端 MachineRangeParser，
// 前端下拉選擇器只從這份展開清單挑選，不允許打字，天生就不會觸發規則一、規則三。
const RANGE_SEGMENT_PATTERN = /^([A-Za-z]+)(\d+)~([A-Za-z]+)(\d+)$/;

function expandSegment(segment: string): string[] {
  const trimmed = segment.trim();
  if (trimmed === "") return [];

  const match = trimmed.match(RANGE_SEGMENT_PATTERN);
  if (!match) return [trimmed.toUpperCase()];

  const [, prefix, startDigits, , endDigits] = match;
  const width = Math.max(startDigits.length, endDigits.length);
  const start = Number(startDigits);
  const end = Number(endDigits);
  const [lower, upper] = start <= end ? [start, end] : [end, start];

  const codes: string[] = [];
  for (let i = lower; i <= upper; i += 1) {
    codes.push(`${prefix.toUpperCase()}${String(i).padStart(width, "0")}`);
  }
  return codes;
}

export function expandMachineRangeText(text: string | null | undefined): string[] {
  if (!text) return [];
  return text.split(",").flatMap(expandSegment);
}

// 把使用者在起訖下拉選擇器挑的兩個機台代碼組成範圍字串；順序寫反時自動排序（issue #18 規則二），
// 不視為錯誤、不擋、不警示。
export function buildMachineRangeText(
  machines: string[],
  startCode: string,
  endCode: string
): string {
  const startIndex = machines.indexOf(startCode);
  const endIndex = machines.indexOf(endCode);
  if (startIndex === -1 || endIndex === -1) return "";

  const [lowerCode, upperCode] =
    startIndex <= endIndex ? [startCode, endCode] : [endCode, startCode];

  return lowerCode === upperCode ? lowerCode : `${lowerCode}~${upperCode}`;
}

const SINGLE_CODE_PATTERN = /^([A-Za-z]+)(\d+)$/;

function isConsecutiveCode(prev: string, next: string): boolean {
  const prevMatch = prev.match(SINGLE_CODE_PATTERN);
  const nextMatch = next.match(SINGLE_CODE_PATTERN);
  if (!prevMatch || !nextMatch) return false;
  if (prevMatch[1] !== nextMatch[1]) return false;
  return Number(nextMatch[2]) === Number(prevMatch[2]) + 1;
}

// 把機台選擇彈跳視窗的扁平機台代碼陣列壓成顯示字串／`machine_range_text` 格式：
// 連續段落用 `~` 表示，跳號或跨區段落逐一列出（如 "A01~A05, B10, B15~B20"）。
export function compressMachineCodes(codes: string[]): string {
  if (codes.length === 0) return "";

  const sorted = [...codes].sort();
  const segments: string[] = [];
  let rangeStart = sorted[0];
  let rangeEnd = sorted[0];

  for (let i = 1; i < sorted.length; i += 1) {
    if (isConsecutiveCode(rangeEnd, sorted[i])) {
      rangeEnd = sorted[i];
      continue;
    }
    segments.push(rangeStart === rangeEnd ? rangeStart : `${rangeStart}~${rangeEnd}`);
    rangeStart = sorted[i];
    rangeEnd = sorted[i];
  }
  segments.push(rangeStart === rangeEnd ? rangeStart : `${rangeStart}~${rangeEnd}`);

  return segments.join(", ");
}

// 連續選取模式：在同一個 Zone 展開後的機台代碼清單中，計算「起點→終點」之間完整的機台代碼區間
// （含頭尾），起訖點在清單中的先後順序不影響結果。
export function computeMachineRangeBetween(
  zoneMachines: string[],
  startCode: string,
  endCode: string
): string[] {
  const startIndex = zoneMachines.indexOf(startCode);
  const endIndex = zoneMachines.indexOf(endCode);
  if (startIndex === -1 || endIndex === -1) return [];

  const [lowerIndex, upperIndex] =
    startIndex <= endIndex ? [startIndex, endIndex] : [endIndex, startIndex];
  return zoneMachines.slice(lowerIndex, upperIndex + 1);
}
````

## File: src/views/staff-schedule/components/ScheduleResultTable.vue
````vue
<script setup lang="ts" generic="TRow extends { id: number | string; isNewBatch?: boolean }">
import { computed } from "vue";

import type { ScheduleResultColumn } from "../lib/types";

const props = defineProps<{
  columns: ScheduleResultColumn<TRow>[];
  rows: TRow[];
}>();

// 欄位設定驅動渲染：呼叫端決定欄位組合與順序，這裡只負責統一視覺主題與批次分隔線。
// 依 vue-style-guide.md「Template 表達式複雜度」規範，含函數呼叫的儲存格值在此預先算好，
// 不在 template 內呼叫 column.render()。
const displayRows = computed(() =>
  props.rows.map((sourceRow) => ({
    key: sourceRow.id,
    isNewBatch: sourceRow.isNewBatch,
    cells: props.columns.map((column) => ({
      key: column.key,
      value: column.render(sourceRow),
    })),
  }))
);
</script>

<template>
  <div class="schedule-result-table table-responsive">
    <table class="table table-bordered table-sm align-middle mb-0">
      <thead>
        <tr>
          <th v-for="column in columns" :key="column.key">{{ column.label }}</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="displayRow in displayRows"
          :key="displayRow.key"
          :class="{ 'batch-start': displayRow.isNewBatch }"
        >
          <td v-for="cell in displayRow.cells" :key="cell.key">{{ cell.value }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
/* 視覺主題沿用原型 VariantATable.vue（throwaway/staff-schedule-prototype，commit debc5a0）
   已拍板的配色／字體／sticky 表頭／批次分隔線，僅套用在結果顯示區，不重新設計。
   色票／字體 token 抽到 ../lib/design-tokens.css 供本模組其他頁面共用，見該檔案說明。 */
@import "../lib/design-tokens.css";

.schedule-result-table {
  font-family: "Fira Sans", system-ui, sans-serif;
  border: 1px solid var(--sg-border-strong);
  border-radius: 10px;
  overflow: hidden;
}

.schedule-result-table :deep(table) {
  font-family: "Fira Sans", sans-serif;
  border-color: var(--sg-border);
}

.schedule-result-table :deep(thead) th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: var(--sg-muted);
  color: var(--sg-fg);
  font-size: 13px;
  text-transform: uppercase;
  letter-spacing: 0.03em;
  border-bottom: 2px solid var(--sg-border);
}

.schedule-result-table :deep(tbody) tr:hover {
  background: var(--sg-muted);
}

.schedule-result-table :deep(tbody) td {
  font-size: 15px;
  vertical-align: middle;
}

/* 批次分隔線：同一批（單筆或批量）新增的資料共用同一組粗上框線，跟上一批視覺分開。 */
.schedule-result-table :deep(tr.batch-start) td {
  border-top: 2px solid var(--sg-primary) !important;
}
</style>
````

## File: src/views/staff-schedule/composables/useHeadingScheduleForm.ts
````typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, unref } from "vue";

import { compressMachineCodes, expandMachineRangeText } from "../lib/machineRange";
import { machineCodesSchema } from "../lib/schemas";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleMutation } from "./useCreateDailyScheduleMutation";
import { useRolesQuery } from "./useRolesQuery";
import { useShiftPresetsQuery } from "./useShiftPresetsQuery";
import { useZonesQuery } from "./useZonesQuery";

// api.js（未轉 TS）目前只有 JSDoc 型別，此處手寫對齊的 interface（見 research 文件第 2 節）。
export interface Role {
  id: number;
  title: string;
}

export interface Zone {
  id: number;
  code: string;
  name: string;
  machine_range_text: string;
  machine_count?: number;
}

export interface ShiftPreset {
  id: number;
  label: string;
  shift_type: string;
  work_start: string;
  work_end: string;
  work_end_next_day?: boolean;
  break_minutes: number;
}

export interface TaskTag {
  id: number;
  name: string;
}

export interface DailyScheduleRecord {
  id: number;
  zone_snapshot: string;
  machine_range_snapshot: string;
  work_start: string;
  work_end: string;
  break_minutes: number;
  ot_start: string | null;
  ot_end: string | null;
  note: string | null;
  taskTags?: TaskTag[];
  [key: string]: unknown;
}

export interface SubmittedScheduleRow extends DailyScheduleRecord {
  employeeLabel: string;
  roleTitle: string;
  taskTagLabel: string;
  isNewBatch: boolean;
}

interface ScheduleRowDraft {
  scheduleDate: string;
  userId: number | null;
  employeeLabel: string;
  roleId: number | null;
  presetId: number | null;
  machineCodes: string[];
  shiftType: string;
  workStart: string;
  workEnd: string;
  workEndNextDay: boolean;
  breakMinutes: number;
  otStart: string;
  otEnd: string;
  taskTagIds: number[];
}

function emptyRow(): ScheduleRowDraft {
  return {
    scheduleDate: dayjs().format("YYYY-MM-DD"),
    userId: null,
    employeeLabel: "",
    roleId: null,
    presetId: null,
    machineCodes: [],
    shiftType: "",
    workStart: "",
    workEnd: "",
    workEndNextDay: false,
    breakMinutes: 30,
    otStart: "",
    otEnd: "",
    taskTagIds: [],
  };
}

// 後端回傳的 taskTags 是本次送出當下才知道的權威來源，直接依它組出顯示用標籤，
// 不需要另外查表比對 taskTagIds（issue #33）。
export function formatTaskTagLabel(taskTags: TaskTag[] | undefined): string {
  return (taskTags ?? []).map((tag) => tag.name).join("、");
}

// 打頭課排班表單業務流程（issue #26，套用 issue #22 已驗證的共用元件）：Zone 切換、
// 機台範圍預設、班別/加班預填、任務標籤多選、單筆新增送出。
// View 只負責畫面組合，這裡集中管理狀態與副作用。
export function useHeadingScheduleForm(departmentId: Ref<number | null | undefined> | number) {
  const zonesQuery = useZonesQuery(departmentId);
  const rolesQuery = useRolesQuery();
  const shiftPresetsQuery = useShiftPresetsQuery(departmentId);

  const row = ref(emptyRow());
  const submittedRowsRaw = ref<
    Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string; _batchId: number }>
  >([]);
  let nextBatchId = 0;

  // 單筆與批量新增共用同一個列表顯示，每次送出（無論單筆或批量）
  // 都標記同一組 _batchId，讓畫面能用細藍色 top-border 區分不同批次。
  function appendSubmittedRows(
    rows: Array<DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string }>
  ) {
    const batchId = nextBatchId++;
    submittedRowsRaw.value = [
      ...submittedRowsRaw.value,
      ...rows.map((created) => ({ ...created, _batchId: batchId })),
    ];
  }

  const submittedRows = computed<SubmittedScheduleRow[]>(() =>
    submittedRowsRaw.value.map((created, index) => ({
      ...created,
      isNewBatch: index === 0 || created._batchId !== submittedRowsRaw.value[index - 1]._batchId,
    }))
  );

  const zones = computed<Zone[]>(() => zonesQuery.data.value ?? []);
  const roles = computed<Role[]>(() => rolesQuery.data.value ?? []);

  // 打頭課全部 Zone 展開後的機台清單，供機台選擇彈跳視窗依 Zone 分組顯示（issue #49，
  // issue #50 批量新增共用同一份彈跳視窗）。單筆／批量新增的機台代碼都是跨 Zone 的扁平陣列，
  // 不再綁定單一 Zone，調整機台選取不會重置同一列草稿的其他欄位。
  const zoneGroups = computed(() =>
    zones.value.map((zone) => ({
      code: zone.code,
      name: zone.name,
      machines: expandMachineRangeText(zone.machine_range_text),
    }))
  );

  function selectEmployee(person: { id: number; code: string; name: string }) {
    row.value.userId = person.id;
    row.value.employeeLabel = `${person.code} ${person.name}`;
  }

  function applyPreset(preset: ShiftPreset) {
    row.value.shiftType = preset.shift_type;
    row.value.workStart = preset.work_start;
    row.value.workEnd = preset.work_end;
    row.value.workEndNextDay = preset.work_end_next_day ?? guessWorkEndNextDay(preset.work_start, preset.work_end);
    row.value.breakMinutes = preset.break_minutes;
  }

  function applyOvertime({ otStart, otEnd }: { otStart: string; otEnd: string }) {
    row.value.otStart = otStart;
    row.value.otEnd = otEnd;
  }

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推；
  // 套用班別時已帶入正確值，這裡只給畫面呈現「跨日班別」提示用。
  const isCrossDayShift = computed(() => row.value.workEndNextDay);

  // 前端只做即時 UX 提示，不是最終驗證權威——繞過前端直接打 API 一樣要被後端擋下（issue #18）。
  const canSubmitRow = computed(
    () =>
      Boolean(row.value.userId) &&
      Boolean(row.value.roleId) &&
      machineCodesSchema.safeParse(row.value.machineCodes).success &&
      Boolean(row.value.shiftType) &&
      Boolean(row.value.workStart) &&
      Boolean(row.value.workEnd)
  );

  const createMutation = useCreateDailyScheduleMutation({
    onSuccess: (result: { data: DailyScheduleRecord }) => {
      const roleTitle = roles.value.find((roleOption) => roleOption.id === row.value.roleId)?.title ?? "";
      appendSubmittedRows([
        {
          ...result.data,
          employeeLabel: row.value.employeeLabel,
          roleTitle,
          taskTagLabel: formatTaskTagLabel(result.data.taskTags),
        },
      ]);
      row.value = emptyRow();
    },
  });

  function submitRow() {
    if (!canSubmitRow.value) return;

    createMutation.mutate({
      schedule_date: row.value.scheduleDate,
      department_id: unref(departmentId) ?? null,
      user_id: row.value.userId,
      role_id: row.value.roleId,
      shift_type: row.value.shiftType,
      work_start: row.value.workStart,
      work_end: row.value.workEnd,
      work_end_next_day: row.value.workEndNextDay,
      break_minutes: row.value.breakMinutes,
      ot_start: row.value.otStart || null,
      ot_end: row.value.otEnd || null,
      machine_range_text: compressMachineCodes(row.value.machineCodes),
      task_tag_ids: row.value.taskTagIds.length ? row.value.taskTagIds : null,
    });
  }

  return {
    zonesQuery,
    rolesQuery,
    shiftPresetsQuery,
    zones,
    roles,
    zoneGroups,
    row,
    isCrossDayShift,
    canSubmitRow,
    submittedRows,
    appendSubmittedRows,
    createMutation,
    selectEmployee,
    applyPreset,
    applyOvertime,
    submitRow,
  };
}
````

## File: src/views/staff-schedule/ThreadRollingSchedule.vue
````vue
<script setup lang="ts">
// 輾牙課排班表（issue #27）：套用 issue #22（核心排班列）已驗證的共用元件，
// 接上輾牙課專屬設定：AT~ET 5 個 Zone、開工時間 07:30/08:00 A/B 快速切換、
// +2H/+3H 加班快速按鈕（+3H 為主力）、任務標籤、常用人員快速選擇、例外列。
// 結果顯示區表格化（issue #34）：消費 #33 已擴充的共用展示元件與含任務標籤欄的欄位設定。
import "splitpanes/dist/splitpanes.css";

import { Pane, Splitpanes } from "splitpanes";
import { computed, reactive } from "vue";

import AttendanceExceptionPanel from "./components/AttendanceExceptionPanel.vue";
import EmployeeMultiSelect from "./components/EmployeeMultiSelect.vue";
import EmployeeSearchSelect from "./components/EmployeeSearchSelect.vue";
import MachineRangeSelect from "./components/MachineRangeSelect.vue";
import OvertimeQuickButtons from "./components/OvertimeQuickButtons.vue";
import ScheduleResultTable from "./components/ScheduleResultTable.vue";
import ShiftPresetSelector from "./components/ShiftPresetSelector.vue";
import TaskTagMultiSelect from "./components/TaskTagMultiSelect.vue";
import { useDepartmentsQuery } from "./composables/useDepartmentsQuery";
import { useStaffScheduleAccess } from "./composables/useStaffScheduleAccess";
import { useThreadRollingBatchForm } from "./composables/useThreadRollingBatchForm";
import { useThreadRollingScheduleForm } from "./composables/useThreadRollingScheduleForm";
import {
  THREAD_ROLLING_DEPARTMENT_CODE,
  THREAD_ROLLING_OVERTIME_QUICK_HOURS,
  THREAD_ROLLING_START_TIME_OPTIONS,
} from "./lib/constants";
import type { ScheduleResultColumn } from "./lib/types";

const SIDEBAR_DEFAULT_SIZE_PERCENT = 22;
const SIDEBAR_MIN_SIZE_PERCENT = 16;
const TABLE_MIN_SIZE_PERCENT = 50;

// 三個區塊各自獨立開關（不是互斥手風琴），預設單筆新增先展開。
const sectionOpen = reactive({ single: true, batch: false, exception: false });
function toggleSection(key: keyof typeof sectionOpen) {
  sectionOpen[key] = !sectionOpen[key];
}

const { canEdit } = useStaffScheduleAccess();
const { data: departments } = useDepartmentsQuery();

const departmentId = computed(
  () =>
    departments.value?.find((department) => department.code === THREAD_ROLLING_DEPARTMENT_CODE)?.id
);

const {
  zonesQuery,
  shiftPresetsQuery,
  roles,
  zones,
  activeZoneCode,
  activeZone,
  machines,
  row,
  canSubmitRow,
  submittedRows,
  createMutation,
  selectEmployee,
  applyPreset,
  applyOvertime,
  applyStartTime,
  submitRow,
  appendSubmittedRows,
} = useThreadRollingScheduleForm(departmentId);

const {
  batchRow,
  selectedEmployees,
  scheduledUserIds,
  canSubmitBatch,
  batchMutation,
  applyPreset: applyBatchPreset,
  applyOvertime: applyBatchOvertime,
  applyStartTime: applyBatchStartTime,
  submitBatch,
} = useThreadRollingBatchForm({ activeZone, machines, roles }, { onBatchCreated: appendSubmittedRows });

const shiftPresets = computed(() => shiftPresetsQuery.data.value ?? []);

// 輾牙課結果表格欄位設定（issue #34：與打頭課 #33 一致，含任務標籤欄，直接複用同一組欄位設定）。
const resultColumns: ScheduleResultColumn[] = [
  { key: "employeeLabel", label: "人員", render: (row) => String(row.employeeLabel ?? "") },
  { key: "roleTitle", label: "職級", render: (row) => String(row.roleTitle ?? "") },
  {
    key: "machine_range_snapshot",
    label: "機台範圍",
    render: (row) => String(row.machine_range_snapshot ?? ""),
  },
  {
    key: "shift",
    label: "班別",
    render: (row) => `${row.work_start}~${row.work_end}`,
  },
  { key: "work_start", label: "上班", render: (row) => String(row.work_start ?? "") },
  { key: "work_end", label: "下班", render: (row) => String(row.work_end ?? "") },
  {
    key: "break_minutes",
    label: "休息(分)",
    render: (row) => String(row.break_minutes ?? ""),
  },
  {
    key: "overtime",
    label: "加班",
    render: (row) => (row.ot_start ? `${row.ot_start}~${row.ot_end}` : "—"),
  },
  { key: "taskTagLabel", label: "任務標籤", render: (row) => String(row.taskTagLabel ?? "") },
  { key: "note", label: "備註", render: (row) => String(row.note ?? "") },
];

const unregisteredMachines = computed(
  () => createMutation.data.value?.warnings?.unregistered_machines ?? []
);

// axios 錯誤在 catch/rejected 型別上無法被 TanStack Query 自動推導（見 research 文件），
// 這裡用最小範圍的型別斷言取用 response.data.errors，不影響其餘型別安全。
interface ValidationErrorLike {
  response?: { data?: { errors?: Record<string, string[]> } };
}

const submitErrorMessage = computed(() => {
  const errors = (createMutation.error.value as ValidationErrorLike | null)?.response?.data?.errors;
  if (!errors) return createMutation.isError.value ? "新增失敗，請稍後再試" : "";
  return Object.values(errors).flat().join("；");
});

const batchSubmitErrorMessage = computed(() => {
  const errors = (batchMutation.error.value as ValidationErrorLike | null)?.response?.data?.errors;
  if (!errors) return batchMutation.isError.value ? "批量新增失敗，請稍後再試" : "";
  return Object.values(errors).flat().join("；");
});
</script>

<template>
  <BContainer fluid>
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h3 class="mb-0">輾牙課排班表</h3>
      <RouterLink :to="{ name: '排班範本管理', query: { department_id: departmentId } }">
        另存為範本／範本管理
      </RouterLink>
    </div>

    <BAlert v-if="!canEdit" variant="info" show>目前為唯讀權限，無法新增／編輯排班。</BAlert>

    <div v-if="zonesQuery.isLoading.value">Zone 清單載入中...</div>
    <BAlert v-else-if="zonesQuery.isError.value" variant="danger" show>Zone 清單載入失敗</BAlert>

    <template v-else>
      <div class="btn-group mb-3 flex-wrap" role="group" aria-label="Zone 分頁">
        <BButton
          v-for="zone in zones"
          :key="zone.code"
          size="sm"
          :variant="zone.code === activeZoneCode ? 'primary' : 'outline-primary'"
          @click="activeZoneCode = zone.code"
        >
          {{ zone.name }}
        </BButton>
      </div>

      <p v-if="activeZone" class="text-muted small mb-3">
        Zone 整體機台範圍：<strong>{{ activeZone.machine_range_text }}</strong> （共
        {{ activeZone.machine_count }} 台）
      </p>

      <BCard v-if="canEdit" class="mb-4">
        <div class="d-flex flex-wrap gap-3">
          <div>
            <div class="small text-muted mb-1">排班日期</div>
            <BFormInput v-model="row.scheduleDate" type="date" size="sm" aria-label="排班日期" />
          </div>

          <div style="min-width: 220px">
            <div class="small text-muted mb-1">人員</div>
            <EmployeeSearchSelect @select="selectEmployee" />
            <div v-if="row.employeeLabel" class="small text-muted mt-1">
              已選：{{ row.employeeLabel }}
            </div>
          </div>

          <div>
            <div class="small text-muted mb-1">職級</div>
            <BFormSelect v-model="row.roleId" size="sm" aria-label="職級">
              <option :value="null" disabled>職級</option>
              <option v-for="roleOption in roles" :key="roleOption.id" :value="roleOption.id">
                {{ roleOption.title }}
              </option>
            </BFormSelect>
          </div>

          <div>
            <div class="small text-muted mb-1">機台範圍</div>
            <MachineRangeSelect
              v-model:start="row.rangeStart"
              v-model:end="row.rangeEnd"
              :machines="machines"
            />
          </div>

          <div>
            <div class="small text-muted mb-1">班別</div>
            <ShiftPresetSelector
              v-model="row.presetId"
              :presets="shiftPresets"
              @apply="applyPreset"
            />
            <div class="d-flex gap-1 mt-1 align-items-center">
              <span class="small text-muted">開工</span>
              <BButton
                v-for="option in THREAD_ROLLING_START_TIME_OPTIONS"
                :key="option.code"
                size="sm"
                variant="outline-secondary"
                @click="applyStartTime(option)"
              >
                {{ option.label }}
              </BButton>
            </div>
            <div class="d-flex gap-1 mt-1">
              <BFormInput v-model="row.workStart" type="time" size="sm" aria-label="上班時間" />
              <BFormInput v-model="row.workEnd" type="time" size="sm" aria-label="下班時間" />
              <BFormInput
                v-model.number="row.breakMinutes"
                type="number"
                size="sm"
                style="max-width: 80px"
                aria-label="休息分鐘"
              />
            </div>
            <BFormCheckbox v-model="row.workEndNextDay" class="mt-1" size="sm">
              跨日（下班時間為隔天）
            </BFormCheckbox>
          </div>

          <div>
            <div class="small text-muted mb-1">加班</div>
            <OvertimeQuickButtons
              :work-end="row.workEnd"
              :hours="THREAD_ROLLING_OVERTIME_QUICK_HOURS"
              @apply="applyOvertime"
            />
            <div class="d-flex gap-1 mt-1">
              <BFormInput v-model="row.otStart" type="time" size="sm" aria-label="加班開始" />
              <BFormInput v-model="row.otEnd" type="time" size="sm" aria-label="加班結束" />
            </div>
          </div>

          <div style="min-width: 220px">
            <div class="small text-muted mb-1">任務標籤</div>
            <TaskTagMultiSelect v-model="row.taskTagIds" :department-id="departmentId" />
          </div>
        </div>

        <BAlert v-if="submitErrorMessage" variant="danger" show class="mt-3">
          {{ submitErrorMessage }}
        </BAlert>

        <BButton
          class="mt-3"
          variant="primary"
          :disabled="!canSubmitRow || createMutation.isPending.value"
          @click="submitRow"
        >
          新增一列
        </BButton>
      </BCard>

      <BCard v-if="canEdit" class="mb-4">
        <h5 class="mb-3">批量新增</h5>
        <div class="d-flex flex-wrap gap-3">
          <div>
            <div class="small text-muted mb-1">排班日期</div>
            <BFormInput
              v-model="batchRow.scheduleDate"
              type="date"
              size="sm"
              aria-label="批量排班日期"
            />
          </div>

          <div>
            <div class="small text-muted mb-1">職級</div>
            <BFormSelect v-model="batchRow.roleId" size="sm" aria-label="批量職級">
              <option :value="null" disabled>職級</option>
              <option v-for="roleOption in roles" :key="roleOption.id" :value="roleOption.id">
                {{ roleOption.title }}
              </option>
            </BFormSelect>
          </div>

          <div>
            <div class="small text-muted mb-1">機台範圍</div>
            <MachineRangeSelect
              v-model:start="batchRow.rangeStart"
              v-model:end="batchRow.rangeEnd"
              :machines="machines"
            />
          </div>

          <div>
            <div class="small text-muted mb-1">班別</div>
            <ShiftPresetSelector
              v-model="batchRow.presetId"
              :presets="shiftPresets"
              @apply="applyBatchPreset"
            />
            <div class="d-flex gap-1 mt-1 align-items-center">
              <span class="small text-muted">開工</span>
              <BButton
                v-for="option in THREAD_ROLLING_START_TIME_OPTIONS"
                :key="option.code"
                size="sm"
                variant="outline-secondary"
                @click="applyBatchStartTime(option)"
              >
                {{ option.label }}
              </BButton>
            </div>
            <div class="d-flex gap-1 mt-1">
              <BFormInput
                v-model="batchRow.workStart"
                type="time"
                size="sm"
                aria-label="批量上班時間"
              />
              <BFormInput
                v-model="batchRow.workEnd"
                type="time"
                size="sm"
                aria-label="批量下班時間"
              />
              <BFormInput
                v-model.number="batchRow.breakMinutes"
                type="number"
                size="sm"
                style="max-width: 80px"
                aria-label="批量休息分鐘"
              />
            </div>
            <BFormCheckbox v-model="batchRow.workEndNextDay" class="mt-1" size="sm">
              跨日（下班時間為隔天）
            </BFormCheckbox>
          </div>

          <div>
            <div class="small text-muted mb-1">加班</div>
            <OvertimeQuickButtons
              :work-end="batchRow.workEnd"
              :hours="THREAD_ROLLING_OVERTIME_QUICK_HOURS"
              @apply="applyBatchOvertime"
            />
            <div class="d-flex gap-1 mt-1">
              <BFormInput
                v-model="batchRow.otStart"
                type="time"
                size="sm"
                aria-label="批量加班開始"
              />
              <BFormInput
                v-model="batchRow.otEnd"
                type="time"
                size="sm"
                aria-label="批量加班結束"
              />
            </div>
          </div>

          <div style="min-width: 220px">
            <div class="small text-muted mb-1">任務標籤</div>
            <TaskTagMultiSelect v-model="batchRow.taskTagIds" :department-id="departmentId" />
          </div>

          <div style="min-width: 260px">
            <div class="small text-muted mb-1">多選人員（已在此 Zone 排班者不重複列出）</div>
            <EmployeeMultiSelect v-model="selectedEmployees" :exclude-user-ids="scheduledUserIds" />
          </div>
        </div>

        <BAlert v-if="batchSubmitErrorMessage" variant="danger" show class="mt-3">
          {{ batchSubmitErrorMessage }}
        </BAlert>

        <BButton
          class="mt-3"
          variant="primary"
          :disabled="!canSubmitBatch || batchMutation.isPending.value"
          @click="submitBatch"
        >
          批量加入（{{ selectedEmployees.length }} 人）
        </BButton>
      </BCard>

      <BAlert v-if="unregisteredMachines.length" variant="warning" show>
        以下機台代碼未登記，已標記錯誤但不影響本次寫入：{{ unregisteredMachines.join(", ") }}
      </BAlert>

      <ScheduleResultTable v-if="submittedRows.length" :columns="resultColumns" :rows="submittedRows" />

      <AttendanceExceptionPanel
        v-if="canEdit"
        class="mt-4"
        :department-id="departmentId"
        :departments="departments ?? []"
      />
    </template>
  </BContainer>
</template>
````

## File: src/views/staff-schedule/TrimCutSchedule.vue
````vue
<script setup lang="ts">
// 夾尾與割尾課排班表（issue #22）：Zone 分頁切換 + 單筆新增一列，
// UI 版面沿用 prototype（throwaway/staff-schedule-prototype，commit debc5a0）已拍板的設計，
// 程式碼依 feature-slice-architecture.md／vue-style-guide.md 重新起。
// 結果顯示區表格化＋人員/職級補齊（issue #32）。
import { Pane, Splitpanes } from "splitpanes";
import { computed, reactive } from "vue";

import AttendanceExceptionPanel from "./components/AttendanceExceptionPanel.vue";
import EmployeeMultiSelect from "./components/EmployeeMultiSelect.vue";
import EmployeeSearchSelect from "./components/EmployeeSearchSelect.vue";
import MachineRangeSelect from "./components/MachineRangeSelect.vue";
import OvertimeQuickButtons from "./components/OvertimeQuickButtons.vue";
import ScheduleResultTable from "./components/ScheduleResultTable.vue";
import ShiftPresetSelector from "./components/ShiftPresetSelector.vue";
import { useDepartmentsQuery } from "./composables/useDepartmentsQuery";
import { useStaffScheduleAccess } from "./composables/useStaffScheduleAccess";
import { useTrimCutBatchForm } from "./composables/useTrimCutBatchForm";
import { useTrimCutScheduleForm } from "./composables/useTrimCutScheduleForm";
import { TRIM_CUT_DEPARTMENT_CODE } from "./lib/constants";
import type { ScheduleResultColumn } from "./lib/types";

import "splitpanes/dist/splitpanes.css";

const SIDEBAR_DEFAULT_SIZE_PERCENT = 22;
const SIDEBAR_MIN_SIZE_PERCENT = 16;
const TABLE_MIN_SIZE_PERCENT = 50;

// 三個區塊各自獨立開關（不是互斥手風琴），預設單筆新增先展開。
const sectionOpen = reactive({ single: true, batch: false, exception: false });
function toggleSection(key: keyof typeof sectionOpen) {
  sectionOpen[key] = !sectionOpen[key];
}

const { canEdit } = useStaffScheduleAccess();
const { data: departments } = useDepartmentsQuery();

const departmentId = computed(
  () => departments.value?.find((department) => department.code === TRIM_CUT_DEPARTMENT_CODE)?.id
);

const {
  zonesQuery,
  shiftPresetsQuery,
  roles,
  zones,
  activeZoneCode,
  activeZone,
  machines,
  row,
  canSubmitRow,
  submittedRows,
  createMutation,
  selectEmployee,
  applyPreset,
  applyOvertime,
  submitRow,
  appendSubmittedRows,
} = useTrimCutScheduleForm(departmentId);

const {
  batchRow,
  selectedEmployees,
  scheduledUserIds,
  canSubmitBatch,
  batchMutation,
  applyPreset: applyBatchPreset,
  applyOvertime: applyBatchOvertime,
  submitBatch,
} = useTrimCutBatchForm({ activeZone, machines, roles }, { onBatchCreated: appendSubmittedRows });

const shiftPresets = computed(() => shiftPresetsQuery.data.value ?? []);

// 夾尾與割尾課結果表格欄位設定（issue #32：無任務標籤欄，本課本來就不用此概念）。
const resultColumns: ScheduleResultColumn[] = [
  { key: "employeeLabel", label: "人員", render: (row) => String(row.employeeLabel ?? "") },
  { key: "roleTitle", label: "職級", render: (row) => String(row.roleTitle ?? "") },
  {
    key: "machine_range_snapshot",
    label: "機台範圍",
    render: (row) => String(row.machine_range_snapshot ?? ""),
  },
  {
    key: "shift",
    label: "班別",
    render: (row) => `${row.work_start}~${row.work_end}`,
  },
  { key: "work_start", label: "上班", render: (row) => String(row.work_start ?? "") },
  { key: "work_end", label: "下班", render: (row) => String(row.work_end ?? "") },
  {
    key: "break_minutes",
    label: "休息(分)",
    render: (row) => String(row.break_minutes ?? ""),
  },
  {
    key: "overtime",
    label: "加班",
    render: (row) => (row.ot_start ? `${row.ot_start}~${row.ot_end}` : "—"),
  },
  { key: "note", label: "備註", render: (row) => String(row.note ?? "") },
];

const unregisteredMachines = computed(
  () => createMutation.data.value?.warnings?.unregistered_machines ?? []
);

// axios 錯誤在 catch/rejected 型別上無法被 TanStack Query 自動推導（見 research 文件），
// 這裡用最小範圍的型別斷言取用 response.data.errors，不影響其餘型別安全。
interface ValidationErrorLike {
  response?: { data?: { errors?: Record<string, string[]> } };
}

const submitErrorMessage = computed(() => {
  const errors = (createMutation.error.value as ValidationErrorLike | null)?.response?.data?.errors;
  if (!errors) return createMutation.isError.value ? "新增失敗，請稍後再試" : "";
  return Object.values(errors).flat().join("；");
});

const batchSubmitErrorMessage = computed(() => {
  const errors = (batchMutation.error.value as ValidationErrorLike | null)?.response?.data?.errors;
  if (!errors) return batchMutation.isError.value ? "批量新增失敗，請稍後再試" : "";
  return Object.values(errors).flat().join("；");
});
</script>

<template>
  <BContainer fluid>
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h3 class="mb-0">夾尾與割尾課排班表</h3>
      <RouterLink :to="{ name: '排班範本管理', query: { department_id: departmentId } }">
        另存為範本／範本管理
      </RouterLink>
    </div>

    <BAlert v-if="!canEdit" variant="info" show>目前為唯讀權限，無法新增／編輯排班。</BAlert>

    <div v-if="zonesQuery.isLoading.value">Zone 清單載入中...</div>
    <BAlert v-else-if="zonesQuery.isError.value" variant="danger" show>Zone 清單載入失敗</BAlert>

    <template v-else>
      <div class="btn-group mb-3" role="group" aria-label="Zone 分頁">
        <BButton
          v-for="zone in zones"
          :key="zone.code"
          size="sm"
          :variant="zone.code === activeZoneCode ? 'primary' : 'outline-primary'"
          @click="activeZoneCode = zone.code"
        >
          {{ zone.name }}
        </BButton>
      </div>

      <p v-if="activeZone" class="text-muted small mb-3">
        Zone 整體機台範圍：<strong>{{ activeZone.machine_range_text }}</strong> （共
        {{ activeZone.machine_count }} 台）
      </p>

      <Splitpanes v-if="canEdit" class="schedule-workspace">
        <Pane
          :size="SIDEBAR_DEFAULT_SIZE_PERCENT"
          :min-size="SIDEBAR_MIN_SIZE_PERCENT"
          class="sidebar-pane"
        >
          <aside class="sidebar">
            <button
              type="button"
              class="accordion-head"
              :class="{ active: sectionOpen.single }"
              @click="toggleSection('single')"
            >
              <IMaterialSymbolsExpandMoreRounded v-if="sectionOpen.single" class="chevron" />
              <IMaterialSymbolsChevronRightRounded v-else class="chevron" />
              單筆新增
            </button>
            <div v-if="sectionOpen.single" class="accordion-body">
              <div class="field-label">排班日期</div>
              <BFormInput v-model="row.scheduleDate" type="date" size="sm" aria-label="排班日期" />

              <div class="field-label mt-2">人員</div>
              <EmployeeSearchSelect @select="selectEmployee" />
              <div v-if="row.employeeLabel" class="picked-hint">已選：{{ row.employeeLabel }}</div>

              <div class="field-label mt-2">職級</div>
              <BFormSelect v-model="row.roleId" size="sm" aria-label="職級">
                <option :value="null" disabled>職級</option>
                <option v-for="roleOption in roles" :key="roleOption.id" :value="roleOption.id">
                  {{ roleOption.title }}
                </option>
              </BFormSelect>

              <div class="field-label mt-2">機台範圍</div>
              <MachineRangeSelect
                v-model:start="row.rangeStart"
                v-model:end="row.rangeEnd"
                :machines="machines"
              />

              <div class="field-label mt-2">班別</div>
              <ShiftPresetSelector
                v-model="row.presetId"
                :presets="shiftPresets"
                @apply="applyPreset"
              />
              <div class="d-flex gap-1 mt-1">
                <BFormInput v-model="row.workStart" type="time" size="sm" aria-label="上班時間" />
                <BFormInput v-model="row.workEnd" type="time" size="sm" aria-label="下班時間" />
                <BFormInput
                  v-model.number="row.breakMinutes"
                  type="number"
                  size="sm"
                  style="max-width: 72px"
                  aria-label="休息分鐘"
                />
              </div>
              <BFormCheckbox v-model="row.workEndNextDay" class="mt-1" size="sm">
                跨日（下班時間為隔天）
              </BFormCheckbox>

              <div class="field-label mt-2">加班</div>
              <OvertimeQuickButtons :work-end="row.workEnd" @apply="applyOvertime" />
              <div class="d-flex gap-1 mt-1">
                <BFormInput v-model="row.otStart" type="time" size="sm" aria-label="加班開始" />
                <BFormInput v-model="row.otEnd" type="time" size="sm" aria-label="加班結束" />
              </div>

              <BAlert v-if="submitErrorMessage" variant="danger" show class="mt-3">
                {{ submitErrorMessage }}
              </BAlert>

              <BButton
                class="mt-3 w-100"
                size="sm"
                variant="primary"
                :disabled="!canSubmitRow || createMutation.isPending.value"
                @click="submitRow"
              >
                新增一列
              </BButton>
            </div>

            <button
              type="button"
              class="accordion-head"
              :class="{ active: sectionOpen.batch }"
              @click="toggleSection('batch')"
            >
              <IMaterialSymbolsExpandMoreRounded v-if="sectionOpen.batch" class="chevron" />
              <IMaterialSymbolsChevronRightRounded v-else class="chevron" />
              批量新增
            </button>
            <div v-if="sectionOpen.batch" class="accordion-body">
              <div class="field-label">排班日期</div>
              <BFormInput
                v-model="batchRow.scheduleDate"
                type="date"
                size="sm"
                aria-label="批量排班日期"
              />

              <div class="field-label mt-2">職級</div>
              <BFormSelect v-model="batchRow.roleId" size="sm" aria-label="批量職級">
                <option :value="null" disabled>職級</option>
                <option v-for="roleOption in roles" :key="roleOption.id" :value="roleOption.id">
                  {{ roleOption.title }}
                </option>
              </BFormSelect>

              <div class="field-label mt-2">機台範圍</div>
              <MachineRangeSelect
                v-model:start="batchRow.rangeStart"
                v-model:end="batchRow.rangeEnd"
                :machines="machines"
              />

              <div class="field-label mt-2">班別</div>
              <ShiftPresetSelector
                v-model="batchRow.presetId"
                :presets="shiftPresets"
                @apply="applyBatchPreset"
              />
              <div class="d-flex gap-1 mt-1">
                <BFormInput
                  v-model="batchRow.workStart"
                  type="time"
                  size="sm"
                  aria-label="批量上班時間"
                />
                <BFormInput
                  v-model="batchRow.workEnd"
                  type="time"
                  size="sm"
                  aria-label="批量下班時間"
                />
                <BFormInput
                  v-model.number="batchRow.breakMinutes"
                  type="number"
                  size="sm"
                  style="max-width: 72px"
                  aria-label="批量休息分鐘"
                />
              </div>
              <BFormCheckbox v-model="batchRow.workEndNextDay" class="mt-1" size="sm">
                跨日（下班時間為隔天）
              </BFormCheckbox>

              <div class="field-label mt-2">加班</div>
              <OvertimeQuickButtons :work-end="batchRow.workEnd" @apply="applyBatchOvertime" />
              <div class="d-flex gap-1 mt-1">
                <BFormInput
                  v-model="batchRow.otStart"
                  type="time"
                  size="sm"
                  aria-label="批量加班開始"
                />
                <BFormInput
                  v-model="batchRow.otEnd"
                  type="time"
                  size="sm"
                  aria-label="批量加班結束"
                />
              </div>

              <div class="field-label mt-2">多選人員（已在此 Zone 排班者不重複列出）</div>
              <EmployeeMultiSelect v-model="selectedEmployees" :exclude-user-ids="scheduledUserIds" />

              <BAlert v-if="batchSubmitErrorMessage" variant="danger" show class="mt-3">
                {{ batchSubmitErrorMessage }}
              </BAlert>

              <BButton
                class="mt-3 w-100"
                size="sm"
                variant="primary"
                :disabled="!canSubmitBatch || batchMutation.isPending.value"
                @click="submitBatch"
              >
                批量加入（{{ selectedEmployees.length }} 人）
              </BButton>
            </div>

            <button
              type="button"
              class="accordion-head exception-head"
              :class="{ active: sectionOpen.exception }"
              @click="toggleSection('exception')"
            >
              <IMaterialSymbolsExpandMoreRounded v-if="sectionOpen.exception" class="chevron" />
              <IMaterialSymbolsChevronRightRounded v-else class="chevron" />
              請假／支援
            </button>
            <div v-if="sectionOpen.exception" class="accordion-body">
              <AttendanceExceptionPanel :department-id="departmentId" :departments="departments ?? []" />
            </div>
          </aside>
        </Pane>

        <Pane :min-size="TABLE_MIN_SIZE_PERCENT">
          <BAlert v-if="unregisteredMachines.length" variant="warning" show>
            以下機台代碼未登記，已標記錯誤但不影響本次寫入：{{ unregisteredMachines.join(", ") }}
          </BAlert>

          <ScheduleResultTable
            v-if="submittedRows.length"
            :columns="resultColumns"
            :rows="submittedRows"
          />
        </Pane>
      </Splitpanes>

      <template v-else>
        <BAlert v-if="unregisteredMachines.length" variant="warning" show>
          以下機台代碼未登記，已標記錯誤但不影響本次寫入：{{ unregisteredMachines.join(", ") }}
        </BAlert>

        <ScheduleResultTable
          v-if="submittedRows.length"
          :columns="resultColumns"
          :rows="submittedRows"
        />
      </template>
    </template>
  </BContainer>
</template>

<style scoped>
@import "./lib/design-tokens.css";

.schedule-workspace {
  font-family: "Fira Sans", system-ui, sans-serif;
  /* .splitpanes class 直接掛在這個元素本身（不是後代），高度規則不能包一層 :deep()。 */
  height: calc(100vh - 220px);
  min-height: 480px;
}

.schedule-workspace :deep(.splitpanes__splitter) {
  background: var(--sg-muted);
  border-left: 1px solid var(--sg-border);
  border-right: 1px solid var(--sg-border);
  position: relative;
  width: 6px;
}
.schedule-workspace :deep(.splitpanes__splitter:hover) {
  background: var(--sg-primary);
}
.schedule-workspace :deep(.splitpanes__pane) {
  overflow: auto;
}

.sidebar-pane {
  min-width: 0;
}

.sidebar {
  min-width: 0;
  height: 100%;
  background: var(--sg-surface);
  border: 1px solid var(--sg-border-strong);
  border-radius: var(--sg-radius-md);
  padding: var(--sg-space-3);
  box-shadow: var(--sg-shadow-md);
}

.sidebar :deep(input),
.sidebar :deep(select),
.sidebar :deep(.multiselect) {
  max-width: 100%;
}

.accordion-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 4px;
  text-align: left;
  border: 1px solid var(--sg-border);
  background: var(--sg-bg);
  padding: var(--sg-space-2) var(--sg-space-3);
  margin-bottom: 2px;
  font-size: 14px;
  font-weight: 700;
  color: var(--sg-text-muted);
  border-radius: var(--sg-radius-sm);
  cursor: pointer;
  transition:
    background-color var(--sg-motion-fast),
    color var(--sg-motion-fast);
}
.accordion-head .chevron {
  font-size: 18px;
  flex-shrink: 0;
}
.accordion-head:hover {
  border-color: var(--sg-primary);
  color: var(--sg-fg);
}
.accordion-head.active {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: #fff;
}
.exception-head.active {
  background: var(--sg-warning);
  border-color: var(--sg-warning);
  color: #fff;
}

.accordion-body {
  padding: var(--sg-space-3);
  margin-bottom: var(--sg-space-2);
  background: var(--sg-surface);
  border: 1px solid var(--sg-border);
  border-top: none;
  border-radius: 0 0 var(--sg-radius-sm) var(--sg-radius-sm);
}

.field-label {
  font-size: 12px;
  color: var(--sg-text-muted);
  margin-bottom: 4px;
}
.picked-hint {
  font-size: 12px;
  color: var(--sg-text-muted);
  margin-top: 4px;
}
</style>
````

## File: src/views/staff-schedule/HeadingSchedule.vue
````vue
<script setup lang="ts">
// 打頭課排班表（issue #26）：套用 issue #22（核心排班列）已驗證的共用元件，
// 接上打頭課專屬設定：E1~E11 + A區機台、+2H/+3H 加班快速按鈕、任務標籤、
// 支援熱處理／支援輾牙／請假／返鄉例外類型。
// 結果顯示區表格化＋任務標籤欄擴充共用元件（issue #33）。
import { Pane, Splitpanes } from "splitpanes";
import { computed, reactive, ref } from "vue";

import AttendanceExceptionPanel from "./components/AttendanceExceptionPanel.vue";
import EmployeeMultiSelect from "./components/EmployeeMultiSelect.vue";
import EmployeeSearchSelect from "./components/EmployeeSearchSelect.vue";
import HeadingMachinePickerModal from "./components/HeadingMachinePickerModal.vue";
import OvertimeQuickButtons from "./components/OvertimeQuickButtons.vue";
import ScheduleResultTable from "./components/ScheduleResultTable.vue";
import ShiftPresetSelector from "./components/ShiftPresetSelector.vue";
import TaskTagMultiSelect from "./components/TaskTagMultiSelect.vue";
import { useDepartmentsQuery } from "./composables/useDepartmentsQuery";
import { useHeadingBatchForm } from "./composables/useHeadingBatchForm";
import { useHeadingScheduleForm } from "./composables/useHeadingScheduleForm";
import { useStaffScheduleAccess } from "./composables/useStaffScheduleAccess";
import {
  HEADING_ATTENDANCE_EXCEPTION_TYPES,
  HEADING_DEPARTMENT_CODE,
  HEADING_OVERTIME_QUICK_HOURS,
} from "./lib/constants";
import type { ScheduleResultColumn } from "./lib/types";

import "splitpanes/dist/splitpanes.css";

const SIDEBAR_DEFAULT_SIZE_PERCENT = 22;
const SIDEBAR_MIN_SIZE_PERCENT = 16;
const TABLE_MIN_SIZE_PERCENT = 50;

// 三個區塊各自獨立開關（不是互斥手風琴），預設單筆新增先展開。
const sectionOpen = reactive({ single: true, batch: false, exception: false });
function toggleSection(key: keyof typeof sectionOpen) {
  sectionOpen[key] = !sectionOpen[key];
}

const { canEdit } = useStaffScheduleAccess();
const { data: departments } = useDepartmentsQuery();

const departmentId = computed(
  () => departments.value?.find((department) => department.code === HEADING_DEPARTMENT_CODE)?.id
);

const {
  zonesQuery,
  shiftPresetsQuery,
  roles,
  zoneGroups,
  row,
  canSubmitRow,
  submittedRows,
  createMutation,
  selectEmployee,
  applyPreset,
  applyOvertime,
  submitRow,
  appendSubmittedRows,
} = useHeadingScheduleForm(departmentId);

const {
  batchRow,
  selectedEmployees,
  scheduledUserIds,
  canSubmitBatch,
  batchMutation,
  applyPreset: applyBatchPreset,
  applyOvertime: applyBatchOvertime,
  submitBatch,
} = useHeadingBatchForm({ departmentId, roles }, { onBatchCreated: appendSubmittedRows });

const shiftPresets = computed(() => shiftPresetsQuery.data.value ?? []);

// 單筆／批量新增共用同一顆「選機台」彈跳視窗（issue #49／#50）：機台代碼是跨 Zone 的扁平陣列，
// 分別直接綁 row.machineCodes／batchRow.machineCodes，各自獨立開關。
const singleMachineModalOpen = ref(false);
const batchMachineModalOpen = ref(false);

// 打頭課結果表格欄位設定（issue #33：含任務標籤欄，供輾牙課 #34 直接複用）。
const resultColumns: ScheduleResultColumn[] = [
  { key: "employeeLabel", label: "人員", render: (row) => String(row.employeeLabel ?? "") },
  { key: "roleTitle", label: "職級", render: (row) => String(row.roleTitle ?? "") },
  {
    key: "machine_range_snapshot",
    label: "機台範圍",
    render: (row) => String(row.machine_range_snapshot ?? ""),
  },
  {
    key: "shift",
    label: "班別",
    render: (row) => `${row.work_start}~${row.work_end}`,
  },
  { key: "work_start", label: "上班", render: (row) => String(row.work_start ?? "") },
  { key: "work_end", label: "下班", render: (row) => String(row.work_end ?? "") },
  {
    key: "break_minutes",
    label: "休息(分)",
    render: (row) => String(row.break_minutes ?? ""),
  },
  {
    key: "overtime",
    label: "加班",
    render: (row) => (row.ot_start ? `${row.ot_start}~${row.ot_end}` : "—"),
  },
  { key: "taskTagLabel", label: "任務標籤", render: (row) => String(row.taskTagLabel ?? "") },
  { key: "note", label: "備註", render: (row) => String(row.note ?? "") },
];

const unregisteredMachines = computed(
  () => createMutation.data.value?.warnings?.unregistered_machines ?? []
);

// axios 錯誤在 catch/rejected 型別上無法被 TanStack Query 自動推導（見 research 文件），
// 這裡用最小範圍的型別斷言取用 response.data.errors，不影響其餘型別安全。
interface ValidationErrorLike {
  response?: { data?: { errors?: Record<string, string[]> } };
}

const submitErrorMessage = computed(() => {
  const errors = (createMutation.error.value as ValidationErrorLike | null)?.response?.data?.errors;
  if (!errors) return createMutation.isError.value ? "新增失敗，請稍後再試" : "";
  return Object.values(errors).flat().join("；");
});

const batchSubmitErrorMessage = computed(() => {
  const errors = (batchMutation.error.value as ValidationErrorLike | null)?.response?.data?.errors;
  if (!errors) return batchMutation.isError.value ? "批量新增失敗，請稍後再試" : "";
  return Object.values(errors).flat().join("；");
});
</script>

<template>
  <BContainer fluid>
    <div class="d-flex justify-content-between align-items-center mb-3">
      <h3 class="mb-0">打頭課排班表</h3>
      <RouterLink :to="{ name: '排班範本管理', query: { department_id: departmentId } }">
        另存為範本／範本管理
      </RouterLink>
    </div>

    <BAlert v-if="!canEdit" variant="info" show>目前為唯讀權限，無法新增／編輯排班。</BAlert>

    <div v-if="zonesQuery.isLoading.value">Zone 清單載入中...</div>
    <BAlert v-else-if="zonesQuery.isError.value" variant="danger" show>Zone 清單載入失敗</BAlert>

    <template v-else>
      <Splitpanes v-if="canEdit" class="schedule-workspace">
        <Pane
          :size="SIDEBAR_DEFAULT_SIZE_PERCENT"
          :min-size="SIDEBAR_MIN_SIZE_PERCENT"
          class="sidebar-pane"
        >
          <aside class="sidebar">
            <button
              type="button"
              class="accordion-head"
              :class="{ active: sectionOpen.single }"
              @click="toggleSection('single')"
            >
              <IMaterialSymbolsExpandMoreRounded v-if="sectionOpen.single" class="chevron" />
              <IMaterialSymbolsChevronRightRounded v-else class="chevron" />
              單筆新增
            </button>
            <div v-if="sectionOpen.single" class="accordion-body">
              <div class="field-label">排班日期</div>
              <BFormInput v-model="row.scheduleDate" type="date" size="sm" aria-label="排班日期" />

              <div class="field-label mt-2">人員</div>
              <EmployeeSearchSelect @select="selectEmployee" />
              <div v-if="row.employeeLabel" class="picked-hint">已選：{{ row.employeeLabel }}</div>

              <div class="field-label mt-2">職級</div>
              <BFormSelect v-model="row.roleId" size="sm" aria-label="職級">
                <option :value="null" disabled>職級</option>
                <option v-for="roleOption in roles" :key="roleOption.id" :value="roleOption.id">
                  {{ roleOption.title }}
                </option>
              </BFormSelect>

              <div class="field-label mt-2">機台</div>
              <BButton
                size="sm"
                variant="outline-primary"
                class="w-100"
                @click="singleMachineModalOpen = true"
              >
                選機台{{ row.machineCodes.length ? `（已選 ${row.machineCodes.length} 台）` : "" }}
              </BButton>

              <div class="field-label mt-2">班別</div>
              <ShiftPresetSelector
                v-model="row.presetId"
                :presets="shiftPresets"
                @apply="applyPreset"
              />
              <div class="d-flex gap-1 mt-1">
                <BFormInput v-model="row.workStart" type="time" size="sm" aria-label="上班時間" />
                <BFormInput v-model="row.workEnd" type="time" size="sm" aria-label="下班時間" />
                <BFormInput
                  v-model.number="row.breakMinutes"
                  type="number"
                  size="sm"
                  style="max-width: 72px"
                  aria-label="休息分鐘"
                />
              </div>
              <BFormCheckbox v-model="row.workEndNextDay" class="mt-1" size="sm">
                跨日（下班時間為隔天）
              </BFormCheckbox>

              <div class="field-label mt-2">加班</div>
              <OvertimeQuickButtons
                :work-end="row.workEnd"
                :hours="HEADING_OVERTIME_QUICK_HOURS"
                @apply="applyOvertime"
              />
              <div class="d-flex gap-1 mt-1">
                <BFormInput v-model="row.otStart" type="time" size="sm" aria-label="加班開始" />
                <BFormInput v-model="row.otEnd" type="time" size="sm" aria-label="加班結束" />
              </div>

              <div class="field-label mt-2">任務標籤</div>
              <TaskTagMultiSelect v-model="row.taskTagIds" :department-id="departmentId" />

              <BAlert v-if="submitErrorMessage" variant="danger" show class="mt-3">
                {{ submitErrorMessage }}
              </BAlert>

              <BButton
                class="mt-3 w-100"
                size="sm"
                variant="primary"
                :disabled="!canSubmitRow || createMutation.isPending.value"
                @click="submitRow"
              >
                新增一列
              </BButton>
            </div>

            <button
              type="button"
              class="accordion-head"
              :class="{ active: sectionOpen.batch }"
              @click="toggleSection('batch')"
            >
              <IMaterialSymbolsExpandMoreRounded v-if="sectionOpen.batch" class="chevron" />
              <IMaterialSymbolsChevronRightRounded v-else class="chevron" />
              批量新增
            </button>
            <div v-if="sectionOpen.batch" class="accordion-body">
              <div class="field-label">排班日期</div>
              <BFormInput
                v-model="batchRow.scheduleDate"
                type="date"
                size="sm"
                aria-label="批量排班日期"
              />

              <div class="field-label mt-2">職級</div>
              <BFormSelect v-model="batchRow.roleId" size="sm" aria-label="批量職級">
                <option :value="null" disabled>職級</option>
                <option v-for="roleOption in roles" :key="roleOption.id" :value="roleOption.id">
                  {{ roleOption.title }}
                </option>
              </BFormSelect>

              <div class="field-label mt-2">機台</div>
              <BButton
                size="sm"
                variant="outline-primary"
                class="w-100"
                @click="batchMachineModalOpen = true"
              >
                選機台{{ batchRow.machineCodes.length ? `（已選 ${batchRow.machineCodes.length} 台）` : "" }}
              </BButton>

              <div class="field-label mt-2">班別</div>
              <ShiftPresetSelector
                v-model="batchRow.presetId"
                :presets="shiftPresets"
                @apply="applyBatchPreset"
              />
              <div class="d-flex gap-1 mt-1">
                <BFormInput
                  v-model="batchRow.workStart"
                  type="time"
                  size="sm"
                  aria-label="批量上班時間"
                />
                <BFormInput
                  v-model="batchRow.workEnd"
                  type="time"
                  size="sm"
                  aria-label="批量下班時間"
                />
                <BFormInput
                  v-model.number="batchRow.breakMinutes"
                  type="number"
                  size="sm"
                  style="max-width: 72px"
                  aria-label="批量休息分鐘"
                />
              </div>
              <BFormCheckbox v-model="batchRow.workEndNextDay" class="mt-1" size="sm">
                跨日（下班時間為隔天）
              </BFormCheckbox>

              <div class="field-label mt-2">加班</div>
              <OvertimeQuickButtons
                :work-end="batchRow.workEnd"
                :hours="HEADING_OVERTIME_QUICK_HOURS"
                @apply="applyBatchOvertime"
              />
              <div class="d-flex gap-1 mt-1">
                <BFormInput
                  v-model="batchRow.otStart"
                  type="time"
                  size="sm"
                  aria-label="批量加班開始"
                />
                <BFormInput
                  v-model="batchRow.otEnd"
                  type="time"
                  size="sm"
                  aria-label="批量加班結束"
                />
              </div>

              <div class="field-label mt-2">任務標籤</div>
              <TaskTagMultiSelect v-model="batchRow.taskTagIds" :department-id="departmentId" />

              <div class="field-label mt-2">多選人員（機台代碼與目前選取有交集者不重複列出）</div>
              <EmployeeMultiSelect
                v-model="selectedEmployees"
                :exclude-user-ids="scheduledUserIds"
              />

              <BAlert v-if="batchSubmitErrorMessage" variant="danger" show class="mt-3">
                {{ batchSubmitErrorMessage }}
              </BAlert>

              <BButton
                class="mt-3 w-100"
                size="sm"
                variant="primary"
                :disabled="!canSubmitBatch || batchMutation.isPending.value"
                @click="submitBatch"
              >
                批量加入（{{ selectedEmployees.length }} 人）
              </BButton>
            </div>

            <button
              type="button"
              class="accordion-head exception-head"
              :class="{ active: sectionOpen.exception }"
              @click="toggleSection('exception')"
            >
              <IMaterialSymbolsExpandMoreRounded v-if="sectionOpen.exception" class="chevron" />
              <IMaterialSymbolsChevronRightRounded v-else class="chevron" />
              請假／支援
            </button>
            <div v-if="sectionOpen.exception" class="accordion-body">
              <AttendanceExceptionPanel
                :department-id="departmentId"
                :departments="departments ?? []"
                :exception-types="HEADING_ATTENDANCE_EXCEPTION_TYPES"
              />
            </div>
          </aside>
        </Pane>

        <Pane :min-size="TABLE_MIN_SIZE_PERCENT">
          <BAlert v-if="unregisteredMachines.length" variant="warning" show>
            以下機台代碼未登記，已標記錯誤但不影響本次寫入：{{ unregisteredMachines.join(", ") }}
          </BAlert>

          <ScheduleResultTable
            v-if="submittedRows.length"
            :columns="resultColumns"
            :rows="submittedRows"
          />
        </Pane>
      </Splitpanes>

      <template v-else>
        <BAlert v-if="unregisteredMachines.length" variant="warning" show>
          以下機台代碼未登記，已標記錯誤但不影響本次寫入：{{ unregisteredMachines.join(", ") }}
        </BAlert>

        <ScheduleResultTable
          v-if="submittedRows.length"
          :columns="resultColumns"
          :rows="submittedRows"
        />
      </template>
    </template>

    <HeadingMachinePickerModal
      v-model:open="singleMachineModalOpen"
      v-model:selected="row.machineCodes"
      :zone-groups="zoneGroups"
    />
    <HeadingMachinePickerModal
      v-model:open="batchMachineModalOpen"
      v-model:selected="batchRow.machineCodes"
      :zone-groups="zoneGroups"
    />
  </BContainer>
</template>

<style scoped>
@import "./lib/design-tokens.css";

.schedule-workspace {
  font-family: "Fira Sans", system-ui, sans-serif;
  /* .splitpanes class 直接掛在這個元素本身（不是後代），高度規則不能包一層 :deep()。 */
  height: calc(100vh - 220px);
  min-height: 480px;
}

.schedule-workspace :deep(.splitpanes__splitter) {
  background: var(--sg-muted);
  border-left: 1px solid var(--sg-border);
  border-right: 1px solid var(--sg-border);
  position: relative;
  width: 6px;
}
.schedule-workspace :deep(.splitpanes__splitter:hover) {
  background: var(--sg-primary);
}
.schedule-workspace :deep(.splitpanes__pane) {
  overflow: auto;
}

.sidebar-pane {
  min-width: 0;
}

.sidebar {
  min-width: 0;
  height: 100%;
  background: var(--sg-surface);
  border: 1px solid var(--sg-border-strong);
  border-radius: var(--sg-radius-md);
  padding: var(--sg-space-3);
  box-shadow: var(--sg-shadow-md);
}

.sidebar :deep(input),
.sidebar :deep(select),
.sidebar :deep(.multiselect) {
  max-width: 100%;
}

.accordion-head {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 4px;
  text-align: left;
  border: 1px solid var(--sg-border);
  background: var(--sg-bg);
  padding: var(--sg-space-2) var(--sg-space-3);
  margin-bottom: 2px;
  font-size: 14px;
  font-weight: 700;
  color: var(--sg-text-muted);
  border-radius: var(--sg-radius-sm);
  cursor: pointer;
  transition:
    background-color var(--sg-motion-fast),
    color var(--sg-motion-fast);
}
.accordion-head .chevron {
  font-size: 18px;
  flex-shrink: 0;
}
.accordion-head:hover {
  border-color: var(--sg-primary);
  color: var(--sg-fg);
}
.accordion-head.active {
  background: var(--sg-primary);
  border-color: var(--sg-primary);
  color: #fff;
}
.exception-head.active {
  background: var(--sg-warning);
  border-color: var(--sg-warning);
  color: #fff;
}

.accordion-body {
  padding: var(--sg-space-3);
  margin-bottom: var(--sg-space-2);
  background: var(--sg-surface);
  border: 1px solid var(--sg-border);
  border-top: none;
  border-radius: 0 0 var(--sg-radius-sm) var(--sg-radius-sm);
}

.field-label {
  font-size: 12px;
  color: var(--sg-text-muted);
  margin-bottom: 4px;
}
.picked-hint {
  font-size: 12px;
  color: var(--sg-text-muted);
  margin-top: 4px;
}
</style>
````


---

# 程式碼上下文：work

This file is a merged representation of a subset of the codebase, containing specifically included files, combined into a single document by Repomix.

# File Summary

## Purpose
This file contains a packed representation of a subset of the repository's contents that is considered the most important context.
It is designed to be easily consumable by AI systems for analysis, code review,
or other automated processes.

## File Format
The content is organized as follows:
1. This summary section
2. Repository information
3. Directory structure
4. Repository files (if enabled)
5. Multiple file entries, each consisting of:
  a. A header with the file path (## File: path/to/file)
  b. The full contents of the file in a code block

## Usage Guidelines
- This file should be treated as read-only. Any changes should be made to the
  original repository files, not this packed version.
- When processing this file, use the file path to distinguish
  between different files in the repository.
- Be aware that this file may contain sensitive information. Handle it with
  the same level of security as you would the original repository.

## Notes
- Some files may have been excluded based on .gitignore rules and Repomix's configuration
- Binary files are not included in this packed representation. Please refer to the Repository Structure section for a complete list of file paths, including binary files
- Only files matching these patterns are included: src/modules/shared/services/machineApi.ts
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
src/
  modules/
    shared/
      services/
        machineApi.ts
```

# Files

## File: src/modules/shared/services/machineApi.ts
```typescript
import axios from "axios";
import { z } from "zod";

import type { components } from "@/api/types.generated";

type WorkingArea = components["schemas"]["WorkingArea"];
type WorkingAreaWork = components["schemas"]["WorkingAreaWork"];

//! 機台次分區覆寫表 — 單一事實來源，供 working / prepare 共用
//! ERP ta_eci001 只切到「A01_B」「A01_A」這層，但現場要在 BF / A 系列機台上再細分，
//! 分組名稱掛 A01_ 前綴標示所屬工作站，跟現有 ta_eci001 命名慣例（如 A01_A、C01_BT1）一致
const AREA_OVERRIDES: Record<string, string> = {
  BF01: "A01_BF-1",
  BF02: "A01_BF-1",
  BF03: "A01_BF-1",
  BF04: "A01_BF-1",
  BF05: "A01_BF-1",
  BF06: "A01_BF-2",
  BF07: "A01_BF-2",
  BF08: "A01_BF-2",
  BF09: "A01_BF-2",
  BF10: "A01_BF-2",
  BF11: "A01_BF-3",
  BF12: "A01_BF-3",
  BF13: "A01_BF-3",
  BF14: "A01_BF-3",
  BF15: "A01_BF-3",
  A01: "A01_A-1",
  A02: "A01_A-1",
  A03: "A01_A-1",
  A04: "A01_A-1",
  A05: "A01_A-1",
  A06: "A01_A-1",
  A07: "A01_A-1",
  A08: "A01_A-1",
  A09: "A01_A-1",
  A10: "A01_A-1",
  A11: "A01_A-1",
  A12: "A01_A-1",
  A13: "A01_A-1",
  A14: "A01_A-2",
  A15: "A01_A-2",
  A16: "A01_A-2",
  A17: "A01_A-2",
  A18: "A01_A-2",
  A19: "A01_A-2",
  A20: "A01_A-2",
  A21: "A01_A-2",
  A22: "A01_A-2",
  A23: "A01_A-2",
  A24: "A01_A-2",
  A25: "A01_A-2",
  A26: "A01_A-2",
};

const MachineSchema = z
  .object({ eci01: z.string(), ta_eci001: z.string() })
  .transform((m) => ({ ...m, ta_eci001: AREA_OVERRIDES[m.eci01] ?? m.ta_eci001 }));

export type Machine = z.infer<typeof MachineSchema>;

/**
 * @function fetchMachines
 * @description 依設備類別代碼查詢可用設備清單（ECI 檔），並套用機台次分區覆寫
 * @param {string} filterStr - eci03 過濾條件，多值以分號分隔（如 "M1;M4"）
 * @returns {Promise<Machine[]>} 設備清單，含 eci01（設備代號）與 ta_eci001（區域，已套用次分區覆寫）
 */
export function fetchMachines(filterStr: string): Promise<Machine[]> {
  return axios
    .get("/tiptop/eci-file", {
      params: { filter: `eci_file.eci03:${filterStr}`, sort: "eci_file.eci01" },
    })
    .then((r) => z.array(MachineSchema).parse(r.data.data ?? []));
}

/**
 * @function fetchMachinesByCodes
 * @description 依設備代號查詢設備清單（ECI 檔），用於補查不在類別篩選範圍內的機台（如跨區重工站點）
 * @param {string} codesStr - eci01 設備代號，多值以分號分隔（如 "A01;AT01"）
 * @returns {Promise<Machine[]>} 設備清單
 */
export function fetchMachinesByCodes(codesStr: string): Promise<Machine[]> {
  return axios
    .get("/tiptop/eci-file", {
      params: { filter: `eci_file.eci01:${codesStr}`, sort: "eci_file.eci01" },
    })
    .then((r) => z.array(MachineSchema).parse(r.data.data ?? []));
}

/**
 * @function regroupWorkingAreas
 * @description 將 /work/working-area 回傳的區域分組，依同一份 AREA_OVERRIDES 覆寫表重新分組
 * @description （該端點回傳的 area 是原始 ta_eci001，不會知道次分區，需在前端依 work_machine 重新分組）
 */
export function regroupWorkingAreas(areas: WorkingArea[]): WorkingArea[] {
  const grouped = new Map<string, WorkingAreaWork[]>();
  for (const a of areas) {
    for (const w of a.works ?? []) {
      const label = (w.work_machine && AREA_OVERRIDES[w.work_machine]) || (a.area ?? "");
      const list = grouped.get(label) ?? [];
      list.push(w);
      grouped.set(label, list);
    }
  }
  return [...grouped.entries()].map(([area, works]) => ({ area, works }));
}
```

