# 討論內容

打頭課排班表機台選取重新設計（issue #44）拆成以下 6 張票，依 blocking 順序排列：

---

1. 打頭課 Zone 分類對齊 work 站別分類（config + seeder）
- Blocked by：無，可立即開始
- 交付內容：laravel/config/machine_zones.php 重新定義 Zone（拆分 A-1/A-2 等子分區、納入 BF01~BF15），StaffScheduleSeeder 種子資料同步更新。可查詢資料庫驗證 Zone/機台歸屬與 work 一致。

2. 後端 zone_id 改選填 + machine_range_snapshot 容量查證
- Blocked by：無（與票 1 各自獨立的 migration/驗證變更，可平行進行）
- 交付內容：migration 把 daily_schedules.zone_id 改 nullable，DailyScheduleController 驗證規則跟進；查證 machine_range_snapshot 欄位長度是否夠長，不足則追加 migration。延伸 DailyScheduleStoreTest 驗證 zone_id 省略、跨 Zone 混合 machine_range_text 都能正確存檔。

3. 前端機台選取 Zod schema
- Blocked by：無
- 交付內容：新增 mes/src/views/staff-schedule/lib/schemas.ts，定義機台代碼陣列 schema（非空、格式、不重複），含單元測試涵蓋合法/不合法輸入。

4. 單筆新增：機台選擇彈跳視窗落地生產
- Blocked by：1、2、3
- 交付內容：把原型變體 B（雙欄主從，throwaway/staff-schedule-unified-table-prototype commit bc1d05d）落地取代 MachineRangeSelect，支援跨 Zone/跳號/連續選取模式/全選/清空/已選標籤列；移除頁面 Zone 分頁列與範圍提示文字；canSubmitRow 改用 Zod schema 驗證；送出不再帶 zone_id。單筆新增排班流程可獨立 demo。

5. 批量新增：共用彈窗 + 已排班排除邏輯改機台交集
- Blocked by：4
- 交付內容：批量新增表單共用票 4 的彈窗元件；useHeadingBatchForm.ts 的 useDailySchedulesQuery 改用 department_id+date 篩選，前端算機台代碼交集決定 scheduledUserIds（僅動打頭課這支，Trim/Cut、輾牙課維持原樣）。批量新增排除邏輯可獨立 demo。

6. 清理原型檔案
- Blocked by：4、5
- 交付內容：刪除 HeadingMachinePickerPrototypeA/B/C.prototype.vue 與 PrototypeVariantSwitcher.prototype.vue，確認正式頁面無殘留 variant 路由/query 參數。

---

想確認幾點：
- 顆粒度可以嗎？票 4、5 算是這次最大的兩張，要不要再拆（例如把「移除 Zone 分頁列 UI」拆成獨立小票）？
- blocking 關係有沒有問題，例如票 1、2、3 是否真的能三個平行跑，還是你覺得該讓 2 也等 1（怕兩者都碰 Zone 相關資料有隱性耦合）？
- 確認後我就照 GitHub 單一 repo、ready-for-agent + context:mes/context:laravel 標籤依序建票（跨 laravel/mes 的票會兩個 context label 都加，例如票 4）。

---

補充：討論中提到的既有相關檔案完整路徑（供打包程式碼上下文用）：

- laravel/config/machine_zones.php
- laravel/app/Services/MachineRangeParser.php
- laravel/app/Services/MachineRangeParseResult.php
- laravel/tests/Unit/Services/MachineRangeParserTest.php
- mes/src/views/staff-schedule/components/MachineRangeSelect.vue
- mes/src/views/staff-schedule/lib/machineRange.ts
- mes/src/views/staff-schedule/lib/machineRange.test.ts
- mes/src/views/staff-schedule/composables/useHeadingBatchForm.ts
- mes/src/views/staff-schedule/composables/useHeadingBatchForm.test.ts
- mes/src/views/staff-schedule/composables/useHeadingScheduleForm.ts
- mes/src/views/staff-schedule/composables/useHeadingScheduleForm.test.ts
- mes/src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeA.prototype.vue
- mes/src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeB.prototype.vue
- mes/src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeC.prototype.vue
- mes/src/views/staff-schedule/components/prototype/PrototypeVariantSwitcher.prototype.vue
- mes/docs/adr/0003-heading-zone-aligned-to-work-station-classification.md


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
- Only files matching these patterns are included: config/machine_zones.php, app/Services/MachineRangeParser.php, app/Services/MachineRangeParseResult.php, tests/Unit/Services/MachineRangeParserTest.php
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
app/
  Services/
    MachineRangeParser.php
    MachineRangeParseResult.php
config/
  machine_zones.php
tests/
  Unit/
    Services/
      MachineRangeParserTest.php
```

# Files

## File: app/Services/MachineRangeParser.php
```php
<?php

namespace App\Services;

use App\Contracts\MachineZoneResolver;

/**
 * 機台範圍自由文字解析器（issue #19、#18「機台範圍文字解析規則」拍板結果）。
 *
 * 前後端規則必須一致，此類別的規則不可只靠前端擋，繞過前端直接打 API 也要擋得住：
 *   規則一：格式無法解析的片段（全形字元、非「單一代碼」也非「代碼~代碼」格式、前後綴不一致）
 *          → 整段文字判定失敗，不做部分容錯
 *   規則二：範圍頭尾寫反 → 不算錯誤，自動排序正規化
 *   規則三：格式正確但查無此機台代碼 → 該筆標記未登記，其餘正常機台照常展開，允許送出
 */
class MachineRangeParser
{
    private const SEGMENT_PATTERN = '/^([A-Za-z]+)(\d+)$/';

    private const RANGE_PATTERN = '/^([A-Za-z]+)(\d+)\s*~\s*([A-Za-z]+)(\d+)$/';

    public function __construct(private readonly MachineZoneResolver $resolver)
    {
    }

    public function parse(string $text): MachineRangeParseResult
    {
        if (! mb_check_encoding($text, 'ASCII')) {
            return new MachineRangeParseResult(
                ok: false,
                error: '包含全形字元或無法辨識的字元，請重新輸入',
                machines: [],
                normalizedText: $text,
            );
        }

        $segments = array_filter(
            array_map('trim', explode(',', $text)),
            fn (string $segment): bool => $segment !== '',
        );

        if ($segments === []) {
            return new MachineRangeParseResult(
                ok: false,
                error: '未輸入任何機台範圍',
                machines: [],
                normalizedText: $text,
            );
        }

        $codes = [];
        $normalizedSegments = [];

        foreach ($segments as $segment) {
            $parsed = $this->parseSegment($segment);

            if ($parsed === null) {
                return new MachineRangeParseResult(
                    ok: false,
                    error: "無法辨識的格式：「{$segment}」（非「單一代碼」也非「代碼~代碼」格式）",
                    machines: [],
                    normalizedText: $text,
                );
            }

            [$normalizedSegment, $segmentCodes] = $parsed;
            $normalizedSegments[] = $normalizedSegment;
            array_push($codes, ...$segmentCodes);
        }

        $codes = array_values(array_unique($codes));

        $machines = array_map(function (string $code): array {
            $zone = $this->resolver->resolveZone($code);

            return ['code' => $code, 'zone' => $zone, 'registered' => $zone !== null];
        }, $codes);

        return new MachineRangeParseResult(
            ok: true,
            error: null,
            machines: $machines,
            normalizedText: implode(', ', $normalizedSegments),
        );
    }

    /**
     * @return array{0: string, 1: array<int, string>}|null [正規化後的片段文字, 展開出的機台代碼清單]，格式無法解析時回傳 null
     */
    private function parseSegment(string $segment): ?array
    {
        if (preg_match(self::RANGE_PATTERN, $segment, $matches)) {
            [, $prefix1, $digits1, $prefix2, $digits2] = $matches;

            if (strtoupper($prefix1) !== strtoupper($prefix2)) {
                return null;
            }

            $start = (int) $digits1;
            $end = (int) $digits2;
            $width = max(strlen($digits1), strlen($digits2));

            if ($end < $start) {
                [$start, $end] = [$end, $start];
            }

            $prefix = strtoupper($prefix1);
            $codes = [];
            for ($i = $start; $i <= $end; $i++) {
                $codes[] = $prefix.str_pad((string) $i, $width, '0', STR_PAD_LEFT);
            }

            $normalized = sprintf('%s%s~%s%s', $prefix, str_pad((string) $start, $width, '0', STR_PAD_LEFT), $prefix, str_pad((string) $end, $width, '0', STR_PAD_LEFT));

            return [$normalized, $codes];
        }

        if (preg_match(self::SEGMENT_PATTERN, $segment, $matches)) {
            [, $prefix, $digits] = $matches;

            return [strtoupper($prefix).$digits, [strtoupper($prefix).$digits]];
        }

        return null;
    }
}
```

## File: app/Services/MachineRangeParseResult.php
```php
<?php

namespace App\Services;

/**
 * MachineRangeParser 的解析結果（issue #19）。
 */
final class MachineRangeParseResult
{
    /**
     * @param  array<int, array{code: string, zone: ?string, registered: bool}>  $machines
     */
    public function __construct(
        public readonly bool $ok,
        public readonly ?string $error,
        public readonly array $machines,
        public readonly string $normalizedText,
    ) {
    }

    /**
     * 是否所有展開出的機台代碼都有對應 Zone（規則三：未登記機台不擋整份表單，但呼叫端可用此值判斷是否要標紅）。
     */
    public function hasUnregisteredMachines(): bool
    {
        foreach ($this->machines as $machine) {
            if (! $machine['registered']) {
                return true;
            }
        }

        return false;
    }
}
```

## File: tests/Unit/Services/MachineRangeParserTest.php
```php
<?php

namespace Tests\Unit\Services;

use App\Contracts\MachineZoneResolver;
use App\Services\MachineRangeParser;
use Tests\TestCase;

class MachineRangeParserTest extends TestCase
{
    /**
     * 比照 prototype（throwaway/staff-schedule-prototype，commit 8a2568b）的假分區清冊：
     * C01~C13 → C區-1、C18~C22 → C區-2、A01~A05 → A區。
     */
    private function parser(): MachineRangeParser
    {
        $resolver = new class implements MachineZoneResolver
        {
            public function resolveZone(string $machineCode): ?string
            {
                $zones = [];
                for ($i = 1; $i <= 13; $i++) {
                    $zones['C'.str_pad((string) $i, 2, '0', STR_PAD_LEFT)] = 'C區-1';
                }
                for ($i = 18; $i <= 22; $i++) {
                    $zones['C'.str_pad((string) $i, 2, '0', STR_PAD_LEFT)] = 'C區-2';
                }
                for ($i = 1; $i <= 5; $i++) {
                    $zones['A'.str_pad((string) $i, 2, '0', STR_PAD_LEFT)] = 'A區';
                }

                return $zones[strtoupper($machineCode)] ?? null;
            }

            public function machinesInZone(string $zoneCode): array
            {
                return [];
            }
        };

        return new MachineRangeParser($resolver);
    }

    public function test_parses_normal_input_into_machine_codes(): void
    {
        $result = $this->parser()->parse('C01~C13, C18~C22');

        $this->assertTrue($result->ok);
        $this->assertCount(18, $result->machines);
        $this->assertFalse($result->hasUnregisteredMachines());
        $this->assertSame('C01~C13, C18~C22', $result->normalizedText);
    }

    public function test_rejects_fullwidth_characters(): void
    {
        $result = $this->parser()->parse('Ｃ０１～Ｃ１３，Ｃ１８～Ｃ２２');

        $this->assertFalse($result->ok);
        $this->assertNotNull($result->error);
        $this->assertSame([], $result->machines);
    }

    public function test_tolerates_extra_whitespace_and_repeated_commas(): void
    {
        $result = $this->parser()->parse('  C01 ~ C13 ,, C18~C22 ,  ');

        $this->assertTrue($result->ok);
        $this->assertCount(18, $result->machines);
    }

    public function test_normalizes_reversed_range_without_error(): void
    {
        $result = $this->parser()->parse('C13~C01, C18~C22');

        $this->assertTrue($result->ok);
        $this->assertNull($result->error);
        $this->assertSame('C01~C13, C18~C22', $result->normalizedText);
        $this->assertCount(18, $result->machines);
    }

    public function test_marks_unregistered_machine_but_keeps_others(): void
    {
        $result = $this->parser()->parse('C01~C05, X99, C18~C20');

        $this->assertTrue($result->ok);
        $this->assertTrue($result->hasUnregisteredMachines());

        $unregistered = array_values(array_filter($result->machines, fn (array $m): bool => ! $m['registered']));
        $this->assertCount(1, $unregistered);
        $this->assertSame('X99', $unregistered[0]['code']);

        $registered = array_filter($result->machines, fn (array $m): bool => $m['registered']);
        $this->assertCount(8, $registered);
    }

    public function test_rejects_mismatched_prefix_in_range(): void
    {
        $result = $this->parser()->parse('C01~D05');

        $this->assertFalse($result->ok);
        $this->assertNotNull($result->error);
    }

    public function test_rejects_unparseable_segment(): void
    {
        $result = $this->parser()->parse('not-a-machine-code');

        $this->assertFalse($result->ok);
        $this->assertNotNull($result->error);
    }

    public function test_rejects_empty_input(): void
    {
        $result = $this->parser()->parse('   ');

        $this->assertFalse($result->ok);
    }
}
```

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
 * ⚠️ 本檔『A』Zone 的機台範圍若與 work/src/modules/shared/services/machineApi.ts 的
 * AREA_OVERRIDES 描述同一批實體機台，機台重組時務必同時檢查兩份設定（兩者為獨立
 * repo、獨立維護，沒有自動同步機制）。BF01~BF15 系列機台刻意不登記在此（PRD 4.1／4.5
 * 已定案走任務標籤＋note 自由文字，不建正式 Zone），不要把它們補進來。
 */
return [
    // 打頭課（B210）：E1~E11 + A 區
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
    'A' => ['A01~A26'],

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
- Only files matching these patterns are included: src/views/staff-schedule/components/MachineRangeSelect.vue, src/views/staff-schedule/lib/machineRange.ts, src/views/staff-schedule/lib/machineRange.test.ts, src/views/staff-schedule/composables/useHeadingBatchForm.ts, src/views/staff-schedule/composables/useHeadingBatchForm.test.ts, src/views/staff-schedule/composables/useHeadingScheduleForm.ts, src/views/staff-schedule/composables/useHeadingScheduleForm.test.ts, src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeA.prototype.vue, src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeB.prototype.vue, src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeC.prototype.vue, src/views/staff-schedule/components/prototype/PrototypeVariantSwitcher.prototype.vue, docs/adr/0003-heading-zone-aligned-to-work-station-classification.md
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
docs/
  adr/
    0003-heading-zone-aligned-to-work-station-classification.md
src/
  views/
    staff-schedule/
      components/
        prototype/
          HeadingMachinePickerPrototypeA.prototype.vue
          HeadingMachinePickerPrototypeB.prototype.vue
          HeadingMachinePickerPrototypeC.prototype.vue
          PrototypeVariantSwitcher.prototype.vue
        MachineRangeSelect.vue
      composables/
        useHeadingBatchForm.test.ts
        useHeadingBatchForm.ts
        useHeadingScheduleForm.test.ts
        useHeadingScheduleForm.ts
      lib/
        machineRange.test.ts
        machineRange.ts
```

# Files

## File: docs/adr/0003-heading-zone-aligned-to-work-station-classification.md
```markdown
# 打頭課 Zone 機台分類一次性對齊 work 站別分類，機台範圍改存代碼清單

打頭課排班表的 Zone 機台分類長期與 `work` 專案的站別/區域分類（`stationRegistry`/`AREA_OVERRIDES`）各自獨立維護、對不上（mes 的 `A` Zone 整包 `A01~A26`，work 卻拆成 `A-1`/`A-2`/`BF-1` 等子分區）。這次把打頭課的 Zone 定義一次性手動對齊 work 現在的分類，包含原本因 PRD 4.1/4.5 刻意不建正式 Zone 的 BF01~BF15 系列，這次也一併納入正式 Zone；同時把 `machine_range_text`（單一連續區間字串）換成機台代碼清單，落地 [ADR-0002](0002-zone-machine-range-as-free-text-not-entity.md)「未來方向」提到的「正式的機台清單」，一筆排班紀錄的機台指派也不再限制屬於單一 Zone，可跨 Zone、跳號自由選擇。

**Considered Options**：曾考慮直接技術對接 work 的機台登記資料當唯讀來源（ADR-0002 建議的方向），但這牽涉兩個獨立 repo 間建立資料依賴，範圍超出這次任務；改為先手動抄一次值對齊。

**Consequences**：`laravel/config/machine_zones.php` 與 work 的 `AREA_OVERRIDES` 仍是兩份獨立維護、無自動同步機制的設定——這次只是把「現在對不上」修好一次，未來 work 那邊機台異動不會自動反映到 mes，需要人工發現並再次手動同步，這是已知技術債，不在本次解決範圍。已知未來計畫是另外做一個 Zone 維護畫面供後台人工調整機台清單，屆時可以一併評估要不要解決同步問題。

**Status**: accepted
```

## File: src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeA.prototype.vue
```vue
<script setup lang="ts">
// PROTOTYPE (throwaway/staff-schedule-prototype) — 變體 A：手風琴清單彈窗。
// 每個 zone 一個可展開／收合區塊，內部平鋪 checkbox，區塊標題有「全選/全不選」。
import { computed, reactive } from "vue";

import { formatMachineSummary } from "./formatMachineSummary.prototype";

interface ZoneGroup {
  code: string;
  name: string;
  machines: string[];
}

const props = defineProps<{ zoneGroups: ZoneGroup[] }>();
const selected = defineModel<string[]>("selected", { required: true });

const showModal = defineModel<boolean>("open", { required: true });

const expanded = reactive<Record<string, boolean>>({});
function toggleExpand(code: string) {
  expanded[code] = !expanded[code];
}

const selectedSet = computed(() => new Set(selected.value));

function toggleMachine(code: string) {
  selected.value = selectedSet.value.has(code)
    ? selected.value.filter((item) => item !== code)
    : [...selected.value, code];
}

function selectedCountInZone(zone: ZoneGroup): number {
  return zone.machines.filter((code) => selectedSet.value.has(code)).length;
}

function selectAllInZone(zone: ZoneGroup) {
  const merged = new Set([...selected.value, ...zone.machines]);
  selected.value = [...merged];
}

function clearZone(zone: ZoneGroup) {
  const zoneSet = new Set(zone.machines);
  selected.value = selected.value.filter((code) => !zoneSet.has(code));
}

const summaryText = computed(() => formatMachineSummary(selected.value));
</script>

<template>
  <BModal v-model="showModal" title="選機台（原型 A：手風琴）" size="lg" hide-footer>
    <p class="summary">
      已選 <strong>{{ selected.length }}</strong> 台：{{ summaryText }}
    </p>

    <div v-for="zone in props.zoneGroups" :key="zone.code" class="zone-block">
      <button type="button" class="zone-head" @click="toggleExpand(zone.code)">
        <span>{{ zone.name }}（{{ selectedCountInZone(zone) }}/{{ zone.machines.length }}）</span>
        <span>{{ expanded[zone.code] ? "▾" : "▸" }}</span>
      </button>

      <div v-if="expanded[zone.code]" class="zone-body">
        <div class="zone-actions">
          <BButton size="sm" variant="outline-primary" @click="selectAllInZone(zone)">全選</BButton>
          <BButton size="sm" variant="outline-secondary" @click="clearZone(zone)">全不選</BButton>
        </div>
        <div class="checkbox-grid">
          <BFormCheckbox
            v-for="machine in zone.machines"
            :key="machine"
            :model-value="selectedSet.has(machine)"
            @update:model-value="toggleMachine(machine)"
          >
            {{ machine }}
          </BFormCheckbox>
        </div>
      </div>
    </div>

    <div class="footer-actions">
      <BButton variant="primary" @click="showModal = false">完成選擇</BButton>
    </div>
  </BModal>
</template>

<style scoped>
.summary {
  font-size: 13px;
  color: #475569;
  margin-bottom: 12px;
}
.zone-block {
  border: 1px solid #dbeafe;
  border-radius: 8px;
  margin-bottom: 6px;
  overflow: hidden;
}
.zone-head {
  width: 100%;
  display: flex;
  justify-content: space-between;
  padding: 8px 12px;
  background: #f8fafc;
  border: none;
  font-weight: 600;
  cursor: pointer;
}
.zone-body {
  padding: 10px 12px;
}
.zone-actions {
  display: flex;
  gap: 6px;
  margin-bottom: 8px;
}
.checkbox-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 4px;
}
.footer-actions {
  margin-top: 12px;
  text-align: right;
}
</style>
```

## File: src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeB.prototype.vue
```vue
<script setup lang="ts">
// PROTOTYPE (throwaway/staff-schedule-prototype) — 變體 B：雙欄主從選機台。
// 拍板方向（2026-09）：自訂彈窗殼子，不用 BModal 預設 header/footer 樣式，
// 套用 docs/staff-schedule-design-system.md 的「表格調性」token（--sg-*），
// 對齊 ui-ux-pro-max 建議的 Data-Dense Dashboard 風格：高密度、方格選取、
// 選取態用實色填滿＋角標打勾，不用 checkbox。
import { computed, onMounted, onUnmounted, ref } from "vue";

import { formatMachineSummary } from "./formatMachineSummary.prototype";

interface ZoneGroup {
  code: string;
  name: string;
  machines: string[];
}

const props = defineProps<{ zoneGroups: ZoneGroup[] }>();
const selected = defineModel<string[]>("selected", { required: true });
const showModal = defineModel<boolean>("open", { required: true });

const activeZoneCode = ref(props.zoneGroups[0]?.code ?? "");
const activeZone = computed(
  () => props.zoneGroups.find((zone) => zone.code === activeZoneCode.value) ?? props.zoneGroups[0]
);

const selectedSet = computed(() => new Set(selected.value));

// 連續選取模式（PROTOTYPE）：開啟時點兩下（起點→終點）選取這個 zone 裡的一段連號機台，
// 選完起點/終點重置，可以連續框好幾段；開啟期間單點不會取消已選機台（避免「框到一半手殘
// 點掉」），要單點取消得先關掉這個模式，回到一般 toggle 行為。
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

function selectedCountInZone(zone: ZoneGroup): number {
  return zone.machines.filter((code) => selectedSet.value.has(code)).length;
}

function isZoneFullySelected(zone: ZoneGroup): boolean {
  return zone.machines.length > 0 && selectedCountInZone(zone) === zone.machines.length;
}

const summaryText = computed(() => formatMachineSummary(selected.value));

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
@import "../../lib/design-tokens.css";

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
```

## File: src/views/staff-schedule/components/prototype/HeadingMachinePickerPrototypeC.prototype.vue
```vue
<script setup lang="ts">
// PROTOTYPE (throwaway/staff-schedule-prototype) — 變體 C：搜尋 + 標籤式彈窗。
// 頂部搜尋框即時篩選機台代碼／zone 名稱，下方永遠平鋪列表（不摺疊），
// 已選機台用可移除的標籤呈現在搜尋框上方。
import { computed, ref } from "vue";

import { formatMachineSummary } from "./formatMachineSummary.prototype";

interface ZoneGroup {
  code: string;
  name: string;
  machines: string[];
}

const props = defineProps<{ zoneGroups: ZoneGroup[] }>();
const selected = defineModel<string[]>("selected", { required: true });
const showModal = defineModel<boolean>("open", { required: true });

const keyword = ref("");

const selectedSet = computed(() => new Set(selected.value));

const filteredGroups = computed(() => {
  const query = keyword.value.trim().toUpperCase();
  if (!query) return props.zoneGroups;

  return props.zoneGroups
    .map((zone) => {
      const zoneMatches = zone.name.toUpperCase().includes(query);
      const machines = zoneMatches
        ? zone.machines
        : zone.machines.filter((machine) => machine.toUpperCase().includes(query));
      return { ...zone, machines };
    })
    .filter((zone) => zone.machines.length > 0);
});

function toggleMachine(code: string) {
  selected.value = selectedSet.value.has(code)
    ? selected.value.filter((item) => item !== code)
    : [...selected.value, code];
}

function removeMachine(code: string) {
  selected.value = selected.value.filter((item) => item !== code);
}

function clearAll() {
  selected.value = [];
}

const summaryText = computed(() => formatMachineSummary(selected.value));
</script>

<template>
  <BModal v-model="showModal" title="選機台（原型 C：搜尋標籤）" size="lg" hide-footer>
    <div class="chip-tray">
      <span v-for="code in selected" :key="code" class="chip">
        {{ code }}
        <button type="button" class="chip-remove" @click="removeMachine(code)">×</button>
      </span>
      <button v-if="selected.length" type="button" class="clear-all" @click="clearAll">
        清空全部
      </button>
      <span v-if="!selected.length" class="empty-hint">尚未選擇機台</span>
    </div>

    <BFormInput
      v-model="keyword"
      size="sm"
      placeholder="搜尋機台代碼或 zone 名稱，例如 A01 或 打頭"
      class="search-input"
    />

    <div class="results">
      <div v-for="zone in filteredGroups" :key="zone.code" class="zone-section">
        <div class="zone-title">{{ zone.name }}</div>
        <div class="checkbox-grid">
          <BFormCheckbox
            v-for="machine in zone.machines"
            :key="machine"
            :model-value="selectedSet.has(machine)"
            @update:model-value="toggleMachine(machine)"
          >
            {{ machine }}
          </BFormCheckbox>
        </div>
      </div>
      <p v-if="!filteredGroups.length" class="no-result">找不到符合的機台或 zone</p>
    </div>

    <p class="summary-line">已選 {{ selected.length }} 台：{{ summaryText }}</p>

    <div class="footer-actions">
      <BButton variant="primary" @click="showModal = false">完成選擇</BButton>
    </div>
  </BModal>
</template>

<style scoped>
.chip-tray {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  margin-bottom: 10px;
  min-height: 28px;
}
.chip {
  background: #dbeafe;
  color: #1e3a8a;
  border-radius: 999px;
  padding: 2px 8px;
  font-size: 12px;
  display: inline-flex;
  align-items: center;
  gap: 4px;
}
.chip-remove {
  border: none;
  background: none;
  color: #1e3a8a;
  cursor: pointer;
  font-size: 14px;
  line-height: 1;
}
.clear-all {
  border: none;
  background: none;
  color: #d97706;
  font-size: 12px;
  cursor: pointer;
  text-decoration: underline;
}
.empty-hint {
  font-size: 12px;
  color: #94a3b8;
}
.search-input {
  margin-bottom: 12px;
}
.results {
  max-height: 360px;
  overflow-y: auto;
}
.zone-section {
  margin-bottom: 10px;
}
.zone-title {
  font-size: 12px;
  font-weight: 700;
  color: #64748b;
  margin-bottom: 4px;
}
.checkbox-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
  gap: 4px;
}
.no-result {
  font-size: 13px;
  color: #94a3b8;
  text-align: center;
  padding: 24px 0;
}
.summary-line {
  margin-top: 10px;
  font-size: 13px;
  color: #475569;
}
.footer-actions {
  margin-top: 8px;
  text-align: right;
}
</style>
```

## File: src/views/staff-schedule/components/prototype/PrototypeVariantSwitcher.prototype.vue
```vue
<script setup lang="ts">
// PROTOTYPE (throwaway/staff-schedule-prototype)：三個「選機台」彈窗變體的切換列。
// 只在原型驗證期間掛在頁面上，拍板後這個檔案跟著整包原型一起丟掉。
import { onMounted, onUnmounted } from "vue";
import { useRoute, useRouter } from "vue-router";

const props = defineProps<{
  variants: Array<{ key: string; label: string }>;
}>();

const route = useRoute();
const router = useRouter();

const currentKey = () =>
  typeof route.query.variant === "string" ? route.query.variant : props.variants[0].key;

function setVariant(key: string) {
  router.replace({ query: { ...route.query, variant: key } });
}

function cycle(delta: number) {
  const keys = props.variants.map((variant) => variant.key);
  const index = keys.indexOf(currentKey());
  const nextIndex = (index + delta + keys.length) % keys.length;
  setVariant(keys[nextIndex]);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  return target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable;
}

function handleKeydown(event: KeyboardEvent) {
  if (isEditableTarget(event.target)) return;
  if (event.key === "ArrowLeft") cycle(-1);
  if (event.key === "ArrowRight") cycle(1);
}

onMounted(() => window.addEventListener("keydown", handleKeydown));
onUnmounted(() => window.removeEventListener("keydown", handleKeydown));
</script>

<template>
  <div class="prototype-switcher">
    <button type="button" class="arrow" @click="cycle(-1)">←</button>
    <span class="label">
      {{ currentKey() }}
      <template v-if="variants.find((v) => v.key === currentKey())?.label">
        （{{ variants.find((v) => v.key === currentKey())?.label }}）
      </template>
    </span>
    <button type="button" class="arrow" @click="cycle(1)">→</button>
  </div>
</template>

<style scoped>
.prototype-switcher {
  position: fixed;
  bottom: 16px;
  left: 50%;
  transform: translateX(-50%);
  display: flex;
  align-items: center;
  gap: 8px;
  background: #111827;
  color: #fff;
  padding: 6px 14px;
  border-radius: 999px;
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.35);
  font-size: 13px;
  z-index: 2000;
}
.arrow {
  background: rgba(255, 255, 255, 0.15);
  border: none;
  color: #fff;
  width: 24px;
  height: 24px;
  border-radius: 50%;
  cursor: pointer;
  line-height: 1;
}
.arrow:hover {
  background: rgba(255, 255, 255, 0.3);
}
.label {
  font-weight: 600;
  white-space: nowrap;
}
</style>
```

## File: src/views/staff-schedule/composables/useHeadingBatchForm.test.ts
```typescript
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp, effectScope, ref } from "vue";

import { useHeadingBatchForm } from "./useHeadingBatchForm";
import type { DailyScheduleRecord, Role, Zone } from "./useHeadingScheduleForm";

type EnrichedRow = DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string };

const DAILY_SCHEDULES_ENDPOINT = "/mes/staff-schedule/daily-schedules";
const DAILY_SCHEDULES_BATCH_ENDPOINT = "/mes/staff-schedule/daily-schedules/batch";

const server = setupServer(
  http.get(DAILY_SCHEDULES_ENDPOINT, () => HttpResponse.json({ data: [] }))
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function setupBatchForm({
  activeZone,
  machines,
  roles = ref<Role[]>([{ id: 1, title: "作業員" }]),
  onBatchCreated,
}: {
  activeZone: ReturnType<typeof ref<Zone | undefined>>;
  machines: ReturnType<typeof ref<string[]>>;
  roles?: ReturnType<typeof ref<Role[]>>;
  onBatchCreated?: (rows: EnrichedRow[]) => void;
}) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const app = createApp({});
  app.use(VueQueryPlugin, { queryClient });

  let form: ReturnType<typeof useHeadingBatchForm>;
  app.runWithContext(() => {
    effectScope(true).run(() => {
      form = useHeadingBatchForm({ activeZone, machines, roles }, { onBatchCreated });
    });
  });
  return form!;
}

describe("useHeadingBatchForm - 打頭課批量新增業務流程", () => {
  it("尚未選擇任何人員時，不可送出批量新增", () => {
    const form = setupBatchForm({ activeZone: ref({ id: 10 } as Zone), machines: ref(["E101", "E102"]) });

    form.batchRow.value.roleId = 1;
    form.batchRow.value.rangeStart = "E101";
    form.batchRow.value.rangeEnd = "E102";
    form.batchRow.value.shiftType = "日班";
    form.batchRow.value.workStart = "07:30";
    form.batchRow.value.workEnd = "16:00";

    expect(form.canSubmitBatch.value).toBe(false);
  });

  it("送出成功後，應把整批結果交給呼叫端，並只清空人員選擇、保留共用設定供連續加入下一批", async () => {
    server.use(
      http.post(DAILY_SCHEDULES_BATCH_ENDPOINT, async ({ request }) => {
        const body = (await request.json()) as { user_ids: number[]; zone_id: number };
        expect(body.user_ids).toEqual([101, 102]);
        expect(body.zone_id).toBe(10);

        return HttpResponse.json(
          {
            data: [
              { id: 1, user_id: 101 },
              { id: 2, user_id: 102 },
            ],
            warnings: [],
          },
          { status: 201 }
        );
      })
    );

    const createdRows: EnrichedRow[] = [];
    const form = setupBatchForm({
      activeZone: ref({ id: 10 } as Zone),
      machines: ref(["E101", "E102"]),
      onBatchCreated: (rows) => createdRows.push(...rows),
    });

    form.batchRow.value.roleId = 1;
    form.batchRow.value.rangeStart = "E101";
    form.batchRow.value.rangeEnd = "E102";
    form.batchRow.value.shiftType = "日班";
    form.batchRow.value.workStart = "07:30";
    form.batchRow.value.workEnd = "16:00";
    form.selectedEmployees.value = [
      { id: 101, code: "A1", name: "甲" },
      { id: 102, code: "A2", name: "乙" },
    ];

    expect(form.canSubmitBatch.value).toBe(true);
    form.submitBatch();

    await vi.waitFor(() => {
      expect(form.batchMutation.isSuccess.value).toBe(true);
    });

    expect(createdRows).toHaveLength(2);
    expect(form.selectedEmployees.value).toEqual([]);
    expect(form.batchRow.value.shiftType).toBe("日班");
    expect(form.batchRow.value.rangeStart).toBe("E101");
  });

  it("送出成功後，每一筆結果應依 selectedEmployees 順序對應併入 employeeLabel／roleTitle，並依各自後端回傳的 taskTags 組出 taskTagLabel", async () => {
    server.use(
      http.post(DAILY_SCHEDULES_BATCH_ENDPOINT, () =>
        HttpResponse.json(
          {
            data: [
              { id: 1, user_id: 101, taskTags: [{ id: 2, name: "機動支援" }] },
              { id: 2, user_id: 102, taskTags: [] },
            ],
            warnings: [],
          },
          { status: 201 }
        )
      )
    );

    const createdRows: EnrichedRow[] = [];
    const form = setupBatchForm({
      activeZone: ref({ id: 10 } as Zone),
      machines: ref(["E101", "E102"]),
      roles: ref<Role[]>([{ id: 1, title: "作業員" }, { id: 2, title: "組長" }]),
      onBatchCreated: (rows) => createdRows.push(...rows),
    });

    form.batchRow.value.roleId = 2;
    form.batchRow.value.rangeStart = "E101";
    form.batchRow.value.rangeEnd = "E102";
    form.batchRow.value.shiftType = "日班";
    form.batchRow.value.workStart = "07:30";
    form.batchRow.value.workEnd = "16:00";
    form.batchRow.value.taskTagIds = [2];
    form.selectedEmployees.value = [
      { id: 101, code: "A1", name: "甲" },
      { id: 102, code: "A2", name: "乙" },
    ];

    form.submitBatch();

    await vi.waitFor(() => {
      expect(form.batchMutation.isSuccess.value).toBe(true);
    });

    expect(createdRows[0].employeeLabel).toBe("A1 甲");
    expect(createdRows[1].employeeLabel).toBe("A2 乙");
    expect(createdRows[0].roleTitle).toBe("組長");
    expect(createdRows[1].roleTitle).toBe("組長");
    expect(createdRows[0].taskTagLabel).toBe("機動支援");
    expect(createdRows[1].taskTagLabel).toBe("");
  });
});
```

## File: src/views/staff-schedule/composables/useHeadingScheduleForm.test.ts
```typescript
import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { createApp, effectScope, ref } from "vue";

import { useHeadingScheduleForm } from "./useHeadingScheduleForm";

const ZONES_ENDPOINT = "/mes/staff-schedule/zones";
const ROLES_ENDPOINT = "/mes/staff-schedule/roles";
const SHIFT_PRESETS_ENDPOINT = "/mes/staff-schedule/shift-presets";
const DAILY_SCHEDULES_ENDPOINT = "/mes/staff-schedule/daily-schedules";

const server = setupServer(
  http.get(ZONES_ENDPOINT, () =>
    HttpResponse.json({
      data: [
        { id: 1, code: "E1", name: "E1 區", machine_range_text: "E101~E103", machine_count: 3 },
      ],
    })
  ),
  http.get(ROLES_ENDPOINT, () =>
    HttpResponse.json({ data: [{ id: 1, title: "作業員" }, { id: 2, title: "組長" }] })
  ),
  http.get(SHIFT_PRESETS_ENDPOINT, () => HttpResponse.json({ data: [] }))
);

beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
afterEach(() => server.resetHandlers());
afterAll(() => server.close());

function setupHeadingForm(departmentId = ref(1)) {
  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  const app = createApp({});
  app.use(VueQueryPlugin, { queryClient });

  let form: ReturnType<typeof useHeadingScheduleForm>;
  app.runWithContext(() => {
    effectScope(true).run(() => {
      form = useHeadingScheduleForm(departmentId);
    });
  });
  return form!;
}

describe("useHeadingScheduleForm - 打頭課專屬設定帶入共用排班列", () => {
  it("Zone 清單載入後，機台範圍預設帶入打頭課 Zone 展開後的機台代碼", async () => {
    const form = setupHeadingForm();

    await vi.waitFor(() => {
      expect(form.zones.value.length).toBeGreaterThan(0);
    });

    expect(form.activeZoneCode.value).toBe("E1");
    expect(form.row.value.rangeStart).toBe("E101");
    expect(form.row.value.rangeEnd).toBe("E103");
  });

  it("送出時，選取的任務標籤（此課專屬清單）應正確帶入請求", async () => {
    server.use(
      http.post(DAILY_SCHEDULES_ENDPOINT, async ({ request }) => {
        const body = (await request.json()) as { task_tag_ids: number[] };
        expect(body.task_tag_ids).toEqual([2]);
        return HttpResponse.json({ data: { id: 1 } }, { status: 201 });
      })
    );

    const form = setupHeadingForm();

    await vi.waitFor(() => {
      expect(form.activeZone.value).toBeTruthy();
    });

    form.row.value.userId = 101;
    form.row.value.roleId = 1;
    form.row.value.shiftType = "日班";
    form.row.value.workStart = "07:30";
    form.row.value.workEnd = "16:00";
    form.row.value.taskTagIds = [2];

    expect(form.canSubmitRow.value).toBe(true);
    form.submitRow();

    await vi.waitFor(() => {
      expect(form.createMutation.isSuccess.value).toBe(true);
    });
  });

  it("送出成功後，結果清單應併入 employeeLabel／roleTitle／後端回傳的任務標籤名稱", async () => {
    server.use(
      http.post(DAILY_SCHEDULES_ENDPOINT, () =>
        HttpResponse.json(
          {
            data: {
              id: 1,
              zone_snapshot: "E1 區",
              machine_range_snapshot: "E101~E103",
              taskTags: [{ id: 2, name: "機動支援" }],
            },
          },
          { status: 201 }
        )
      )
    );

    const form = setupHeadingForm();

    await vi.waitFor(() => {
      expect(form.activeZone.value).toBeTruthy();
      expect(form.roles.value.length).toBeGreaterThan(0);
    });

    form.selectEmployee({ id: 101, code: "A1", name: "甲" });
    form.row.value.roleId = 2;
    form.row.value.shiftType = "日班";
    form.row.value.workStart = "07:30";
    form.row.value.workEnd = "16:00";
    form.row.value.taskTagIds = [2];

    expect(form.canSubmitRow.value).toBe(true);
    form.submitRow();

    await vi.waitFor(() => {
      expect(form.createMutation.isSuccess.value).toBe(true);
    });

    expect(form.submittedRows.value).toHaveLength(1);
    expect(form.submittedRows.value[0].employeeLabel).toBe("A1 甲");
    expect(form.submittedRows.value[0].roleTitle).toBe("組長");
    expect(form.submittedRows.value[0].taskTagLabel).toBe("機動支援");
  });
});
```

## File: src/views/staff-schedule/lib/machineRange.test.ts
```typescript
import { describe, expect, it } from "vitest";

import { buildMachineRangeText, expandMachineRangeText } from "./machineRange";

describe("expandMachineRangeText - 展開 Zone 機台範圍供下拉選擇器使用", () => {
  it("展開單一區段的機台範圍為完整機台代碼清單", () => {
    expect(expandMachineRangeText("AK01~AK05")).toEqual(["AK01", "AK02", "AK03", "AK04", "AK05"]);
  });

  it("展開多個逗號區段並串接", () => {
    expect(expandMachineRangeText("AK01~AK03, BK01~BK02")).toEqual([
      "AK01",
      "AK02",
      "AK03",
      "BK01",
      "BK02",
    ]);
  });

  it("空字串回傳空陣列", () => {
    expect(expandMachineRangeText("")).toEqual([]);
  });
});

describe("buildMachineRangeText - 組合使用者選取的起訖機台為範圍字串", () => {
  const machines = expandMachineRangeText("AK01~AK05");

  it("起訖不同時組成範圍字串", () => {
    expect(buildMachineRangeText(machines, "AK01", "AK03")).toBe("AK01~AK03");
  });

  it("起訖寫反時自動排序，不視為錯誤", () => {
    expect(buildMachineRangeText(machines, "AK03", "AK01")).toBe("AK01~AK03");
  });

  it("起訖相同時只回傳單一代碼", () => {
    expect(buildMachineRangeText(machines, "AK02", "AK02")).toBe("AK02");
  });
});
```

## File: src/views/staff-schedule/components/MachineRangeSelect.vue
```vue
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
```

## File: src/views/staff-schedule/composables/useHeadingBatchForm.ts
```typescript
import dayjs from "dayjs";
import type { Ref } from "vue";
import { computed, ref, unref, watch } from "vue";

import { buildMachineRangeText } from "../lib/machineRange";
import { guessWorkEndNextDay } from "../lib/shiftHours";
import { useCreateDailyScheduleBatchMutation } from "./useCreateDailyScheduleBatchMutation";
import { useDailySchedulesQuery } from "./useDailySchedulesQuery";
import type { DailyScheduleRecord, Role, Zone } from "./useHeadingScheduleForm";
import { formatTaskTagLabel } from "./useHeadingScheduleForm";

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

interface UseHeadingBatchFormDeps {
  activeZone: Ref<Zone | undefined>;
  machines: Ref<string[]>;
  roles: Ref<Role[]>;
}

type EnrichedRow = DailyScheduleRecord & { employeeLabel: string; roleTitle: string; taskTagLabel: string };

interface UseHeadingBatchFormOptions {
  onBatchCreated?: (rows: EnrichedRow[]) => void;
}

// 打頭課批量新增業務流程（issue #26，套用 issue #23 已驗證的共用元件）：共用機台範圍／班別／加班／
// 任務標籤設定，多選人員一次送出多筆。activeZone／machines／roles 由 useHeadingScheduleForm 提供
// （同一頁面共用同一組 Zone 狀態）；onBatchCreated 由呼叫端（view）決定新增結果要併入哪個共用列表顯示。
export function useHeadingBatchForm(
  { activeZone, machines, roles }: UseHeadingBatchFormDeps,
  { onBatchCreated }: UseHeadingBatchFormOptions = {}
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
    submitBatch,
  };
}
```

## File: src/views/staff-schedule/composables/useHeadingScheduleForm.ts
```typescript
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

  // 跨日與否是明確欄位（work_end_next_day，issue #39），不再用 work_end < work_start 反推；
  // 套用班別時已帶入正確值，這裡只給畫面呈現「跨日班別」提示用。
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
    submitRow,
  };
}
```

## File: src/views/staff-schedule/lib/machineRange.ts
```typescript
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
```

