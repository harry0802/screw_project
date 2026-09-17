# 討論內容

# 討論：useMachineContext 拆重複 useWorkingQuery 呼叫

相關檔案：
- `work/src/modules/working/composables/useMachineContext.ts`
- `work/src/modules/working/composables/useWorkingQuery.ts`
- `work/src/modules/working/composables/useWorkingFlow.ts`
- `work/.claude/rules/composable-design-patterns.md`

facts：只有 1 個呼叫點（`work/src/modules/working/composables/useWorkingFlow.ts:47`），0 測試。呼叫端本來就有 `workings`（已解構），但沒解構 `allMachines`。

❓ Q1 - 參數傳遞型式：`useMachineContext` 改吃 `workings`/`allMachines` 兩個參數，要用具名 options 物件（`useMachineContext({ workings, allMachines })`，符合 `composable-design-patterns.md` IoC 慣例）還是位置參數（`useMachineContext(workings, allMachines)`）？

➡️ options 物件。兩個都是同型別（陣列/ref），位置參數容易傳反且未來要加第三個參數不用動呼叫端。

---

❓ Q2 - 參數型別：`workings`/`allMachines` 在 `useWorkingQuery()` 內部分別是 `shallowRef`／`computed`。`useMachineContext` 收參數時型別要寫死成 `ShallowRef<Working[]>`/`ComputedRef<Machine[]>`，還是放寬成 `MaybeRefOrGetter<Working[]>` 之類更通用的型別（換資料來源時呼叫端不用管內部細節）？

➡️ 放寬用 `Ref<Working[]>`（Vue `Ref` 型別可以同時吃 `shallowRef`/`computed` 回傳的 `ComputedRef`，兩者都是 `Ref` 的子型別），不用到 `MaybeRefOrGetter`——目前只有一個呼叫點，不需要為了假設中的彈性多繞一層 `toValue()` 轉換。

---

❓ Q3 - 只剩 1 個呼叫點、0 測試，值得為此重構嗎：這個候選的價值是「以後如果多一個呼叫點，不會被 cache key 隱性共用坑」＋「函數簽章自己說明依賴，不用跳模組」，不是修一個現在正在發生的 bug。要照做，還是先跳過、留著等真的出現第二個呼叫點再動？

➡️ 照做。signature 講清楚依賴這件事，成本很低（1 呼叫點、改動範圍小），跟 `useUserStore` 撞名是同一類「早晚要付的債，現在最便宜」。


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
- Only files matching these patterns are included: src/modules/working/composables/useMachineContext.ts, src/modules/working/composables/useWorkingQuery.ts, src/modules/working/composables/useWorkingFlow.ts
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
src/
  modules/
    working/
      composables/
        useMachineContext.ts
        useWorkingFlow.ts
        useWorkingQuery.ts
```

# Files

## File: src/modules/working/composables/useMachineContext.ts
```typescript
import { useQuery, useQueryClient } from "@tanstack/vue-query";

import type { components } from "@/api/types.generated";
import { useAppToast } from "@/modules/core/composables/useAppToast";
import { useAppI18n } from "@/modules/core/lib/i18n";
import { logError } from "@/modules/core/lib/monitoring";

import { workingQueryKeys } from "../lib/queryKeys";
import type { MachineItem } from "../lib/types";
import { fetchWorkingAreas, updateWork } from "../services/workingApi";
import { useWorkingQuery } from "./useWorkingQuery";

type WorkingArea = components["schemas"]["WorkingArea"];

const HTTP_STATUS = {
  INTERNAL_SERVER_ERROR: 500,
} as const;

export function useMachineContext() {
  const { t } = useAppI18n();
  const { notify } = useAppToast();
  const queryClient = useQueryClient();
  const machineStore = useMachineStore();
  const { allMachines, workings } = useWorkingQuery();

  const machineArea = ref<string | null>(null);
  const machine = ref<string | null>(null);

  const showToast = (bodyKey: string, isDynamicCode?: number): void => {
    const body = isDynamicCode
      ? t("common.msg.apiError", { code: isDynamicCode })
      : t(bodyKey as Parameters<typeof t>[0]);
    notify(t("common.msg.systemMsg"), body, "error");
  };

  function handleApiError(error: unknown): void {
    const axiosError = error as { response?: { status: number } };
    if (!axiosError.response) {
      showToast("working.toast.networkError");
      logError(error);
      return;
    }
    const { status } = axiosError.response;
    const errorHandlers: Record<number, () => void> = {
      [HTTP_STATUS.INTERNAL_SERVER_ERROR]: () => showToast("common.msg.systemError"),
    };
    (errorHandlers[status] ?? (() => showToast("common.msg.apiError", status)))();
    logError(error);
  }

  const machineAreas = computed<string[]>(() => [
    ...new Set(allMachines.value.map((m) => m.ta_eci001)),
  ]);

  const machines = computed(() =>
    machineArea.value
      ? allMachines.value.filter((m) => m.ta_eci001 === machineArea.value)
      : allMachines.value
  );

  //! 全域機台佔用查詢（跨使用者），與 usePrepareEntry 的 occupiedMachines 同一資料來源
  const { data: workingAreasData } = useQuery({
    queryKey: workingQueryKeys.workingAreas(),
    queryFn: () => fetchWorkingAreas().then((r) => (r.data.data as WorkingArea[]) ?? []),
    refetchInterval: 30_000,
  });

  //! 系統全域機台佔用檢查（跨 session/使用者），僅檢查當前使用者的 workings 會漏掉其他人正在使用的設備
  const globallyOccupiedMachines = computed<Set<string>>(() => {
    const set = new Set<string>();
    for (const area of workingAreasData.value ?? []) {
      for (const w of area.works ?? []) {
        if (w.work_machine) set.add(w.work_machine);
      }
    }
    return set;
  });

  const machinesWithOccupied = computed<MachineItem[]>(() =>
    machines.value.map((m) => {
      const occupiedBy =
        workings.value.find((w) => w.work_machine === m.eci01)?.users?.[0]?.name ?? null;
      return {
        code: m.eci01,
        occupied: occupiedBy !== null || globallyOccupiedMachines.value.has(m.eci01),
        occupied_by: occupiedBy,
      };
    })
  );

  function changeMachineArea(area: string): void {
    machineArea.value = area;
  }

  async function changeMachine(newMachine: string): Promise<void> {
    const working = workings.value.find((w) => w.work_machine === machine.value);
    if (!working) return;
    try {
      await updateWork(working.work_id, { machine: newMachine });
      syncMachine(newMachine);
      await queryClient.invalidateQueries({ queryKey: workingQueryKeys.all });
      notify(t("common.msg.systemMsg"), t("working.toast.machineChanged"), "info");
    } catch (error) {
      handleApiError(error);
    }
  }

  function syncMachine(id: string): void {
    machine.value = id;
    machineStore.setMachineId(id);
    const match = allMachines.value.find((m) => m.eci01 === id);
    if (match) machineArea.value = match.ta_eci001;
  }

  //! 不可用 !machineArea.value 擋：切換 active tab 時 syncMachine 會先同步設定 machine，
  //! 但當下 allMachines 還是舊 task 的資料（machinesQuery 依新 taskId 還在 refetch），
  //! 若這裡卡「已有值就不重算」，等新 allMachines 進來也不會再補上正確區域，要按第二次才會生效
  watchEffect(() => {
    if (!allMachines.value.length) return;
    if (!machine.value) machine.value = machineStore.machineId;
    const match = allMachines.value.find((m) => m.eci01 === machine.value);
    if (match) machineArea.value = match.ta_eci001;
  });

  return {
    machineArea,
    machine,
    machineAreas,
    machines,
    machinesWithOccupied,
    changeMachineArea,
    changeMachine,
    syncMachine,
  };
}
```

## File: src/modules/working/composables/useWorkingQuery.ts
```typescript
import { useQuery } from "@tanstack/vue-query";

import { setOperationTag } from "@/modules/core/lib/monitoring";
import { MACHINE_FILTER_MAP } from "@/modules/shared/lib/stationRegistry";
import { resolveUnitWeight } from "@/modules/shared/utils/resolveUnitWeight";

import { workingQueryKeys } from "../lib/queryKeys";
import type {
  Machine,
  Prepare,
  PrepareWork,
  Task,
  Work,
  Working,
  WorkLog,
  WorkLogDisplay,
} from "../lib/types";
import type { WorkPersonal } from "../lib/types";
import {
  fetchMachines,
  fetchMachinesByCodes,
  fetchPrepare,
  fetchTask,
  fetchWorkingsBySchedule,
  fetchWorkingsByUser,
  fetchWorkLogs,
  fetchWorksByTask,
} from "../services/workingApi";

// --- 純工具函數（無副作用） ---

/** 依作業代號回傳設備類別過濾字串 */
function getMachineFilter(operationNumber: string): string | undefined {
  return MACHINE_FILTER_MAP[operationNumber];
}

/**
 * 批次以人員 id 查詢跨排程進站紀錄（userWorkingsQuery 的資料層）。
 * 抽成獨立匯出函數，讓 usePersonnelManagement 換班後能用同一份邏輯主動 fetchQuery
 * 換班會讓這條 query 的 key（依人員 id 組成）改變，見 docs/adr/0005。
 */
export function fetchUserWorkingsBatch(
  userIds: (string | number)[],
  signal?: AbortSignal
): Promise<Working[]> {
  return Promise.all(
    userIds.map((id) =>
      fetchWorkingsByUser(id, { signal }).then((r) => (r.data.data as Working[]) ?? [])
    )
  ).then((results) => results.flat());
}

/** 正規化 work log 的人員欄位：可能為 string、JSON 陣列字串（如 '["A","B"]'）或實際陣列 */
function normalizeWorkLogUsers(rawUsers: string | string[] | null): string[] {
  if (!rawUsers) return [];
  if (Array.isArray(rawUsers)) return rawUsers.map(String);
  if (!rawUsers.startsWith("[")) return [rawUsers];

  try {
    const parsed = JSON.parse(rawUsers);
    return Array.isArray(parsed) ? parsed.map(String) : [rawUsers];
  } catch {
    return [rawUsers];
  }
}

/** 純函數：將重工資訊從 prepare.tasks 合併至 working 資料 */
// ⚠️ 已知限制（暫不處理，待重工獨立表重新設計時一併檢視）：
// /work/working 後端會排除「所有 work 皆已 end_time」的 task，即使 task.status='P'，
// 導致此處 mergeRework 找不到對應 work、無法顯示預計重工數量/重量。
// A01 站目前不會重工（已與品管確認），其他站別行為未確認。
//! OpenAPI schema 沒有把 planned_rework_weight/qty 列在 prepare.tasks[].works[] 底下，
//! 但後端實際上會回傳這兩個欄位（mergeRework 依賴它們算預計重工量）——schema 過時，不是欄位不存在
type ReworkPrepareWork = PrepareWork & {
  planned_rework_weight?: string | null;
  planned_rework_qty?: string | null;
};

function mergeRework(rawWorkings: Working[], prepare: Prepare, taskId: number | null): Working[] {
  const workings = rawWorkings.map((w) => ({ ...w }));

  const prepareTask = prepare.tasks?.find((t) => String(t.id) === String(taskId));
  // 與 PrepareMainTable.vue 的 getReworkStatus 採同一規則：取最後一筆 REWORK 紀錄（可能有多輪重工）
  const reworkWorks =
    prepareTask?.works?.filter(
      (w): w is ReworkPrepareWork & { work_type: "REWORK" } => w.work_type === "REWORK"
    ) ?? [];

  const reworkWork = reworkWorks[reworkWorks.length - 1];
  if (!reworkWork) return workings;

  const target = workings.find((w) => String(w.work_id) === String(reworkWork.id));
  if (!target) return workings;

  target.work_type = reworkWork.work_type;
  // rework_station_type 在 schema 中僅型別為 string，實際值與 Working 的列舉字面量一致
  target.rework_station_type = reworkWork.rework_station_type as Working["rework_station_type"];
  target.planned_rework_weight = reworkWork.planned_rework_weight ?? null;
  target.planned_rework_qty = reworkWork.planned_rework_qty ?? null;
  target.rework_from_work_id = reworkWork.rework_from_work_id;

  return workings;
}

// --- Composable ---

/**
 * 封裝 working 頁面所有 server state 查詢
 * //* 依 scheduleId → prepare → workingsBySchedule 的依賴鏈串接
 * //* taskId 變化時自動觸發 task / works / workLogs 重新查詢
 */
export function useWorkingQuery() {
  const scheduleStore = useScheduleStore();
  const taskStore = useTaskStore();
  const machineStore = useMachineStore();

  // --- 1. Prepare ---
  const scheduleId = computed(() => scheduleStore.scheduleId!);
  const prepareEnabled = computed(() => !!scheduleStore.scheduleId);

  const prepareQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.prepare(scheduleId.value)),
    queryFn: () => fetchPrepare(scheduleId.value).then((r) => r.data.data as Prepare),
    enabled: prepareEnabled,
  });

  const prepare = computed(() => prepareQuery.data.value ?? ({} as Prepare));

  //* 將目前作業別寫入 Sentry tag，方便依站別（A01/B01...）篩選錯誤事件
  watch(
    () => prepare.value.operation_number,
    (operationNumber) => setOperationTag(operationNumber ?? null),
    { immediate: true }
  );

  // --- 2. Workings by schedule（進站清單 + users） ---
  const workingsByScheduleEnabled = computed(() => !!prepareQuery.data.value?.id);

  //! scheduleId 一律讀 scheduleStore，不要讀 prepare.value.id——
  //! prepare.value.id 只是 prepareQuery 資料落地後的回顯，若 prepareQuery 被清空就會跟著變成
  //! undefined（見 handleSubmit 送出後 schedules.id:undefined 500）；scheduleStore.scheduleId
  //! 才是全程穩定、不受其他 query 影響的來源
  const workingsByScheduleQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.workingsBySchedule(scheduleStore.scheduleId ?? 0)),
    queryFn: () =>
      fetchWorkingsBySchedule(scheduleStore.scheduleId).then(
        (r) => (r.data.data as Working[]) ?? []
      ),
    enabled: workingsByScheduleEnabled,
  });

  //! 這個裝置目前鎖定機台對應的 work——工作（拆單+機台）才是穩定的錨點，人會流動、
  //! 同一人可能同時掛在好幾個拆單/機台上，所有「這個工作站自己的資料」都要從這裡取，
  //! 不能用 user_id 去跨 work/跨 schedule 撈，撈了會把不同工作站的人混在一起
  const currentWorking = computed<Working | null>(
    () =>
      (workingsByScheduleQuery.data.value ?? []).find(
        (w) => w.work_machine === machineStore.machineId
      ) ?? null
  );

  //! users 只回傳「目前這個工作站自己的人」，不是整個 schedule 攤平去重——
  //! 攤平合併會讓畫面把不同拆單/機台的人混在一起，移除人員、換班等操作也會分不清
  //! 「陳志龍」這張卡片背後對應的到底是哪一個工作站的哪一筆紀錄
  const users = computed(() => (currentWorking.value?.users ?? []) as WorkPersonal[]);
  //! 這個工作站可能是共工（好幾個人一起做），跨工單清單不能只挑其中一個人代表——
  //! 每個人各自的其他工單都要查，不然共工另一個人的跨工單資料會整個消失
  const currentUserIds = computed(() => [...new Set(users.value.map((u) => u.user_id))]);
  const hasWorkings = computed(() => (workingsByScheduleQuery.data.value?.length ?? 0) > 0);

  // --- 3. User workings（備用查詢，供 handleSwitchUser 快取預寫使用） ---
  const userWorkingsEnabled = computed(() => currentUserIds.value.length > 0);

  const userWorkingsQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.userWorkings(currentUserIds.value.join(","))),
    queryFn: ({ signal }) => fetchUserWorkingsBatch(currentUserIds.value, signal),
    enabled: userWorkingsEnabled,
  });

  //! 與 main branch 保持一致：workings 來自 userWorkingsQuery（依使用者），
  //* 不限 schedule，讓操作員可看到跨排程的所有進站紀錄
  //* work_personals JOIN 會讓同一筆 work 出現多次（每位人員一筆），依 work_id 去重再排序
  //! shallowRef：大型唯讀陣列改整包替換，避免深層響應式代理開銷
  const workings = shallowRef<Working[]>([]);
  watchEffect(() => {
    const seen = new Set<string | number | null>();
    const raw = [...(userWorkingsQuery.data.value ?? [])]
      .sort((a, b) => a.work_machine.localeCompare(b.work_machine))
      .filter((w) => {
        if (seen.has(w.work_id)) return false;
        seen.add(w.work_id);
        return true;
      });
    workings.value = prepareQuery.data.value
      ? mergeRework(raw, prepareQuery.data.value, taskStore.taskId)
      : raw;
  });

  // --- 4. Task / Works（依 taskId，進站確認後才啟用） ---
  const taskId = computed(() => taskStore.taskId!);
  const taskEnabled = computed(() => !!taskStore.taskId && hasWorkings.value);

  const taskQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.task(taskId.value)),
    queryFn: () => fetchTask(taskId.value).then((r) => r.data.data as Task),
    enabled: taskEnabled,
  });

  const worksQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.works(taskId.value)),
    queryFn: () => fetchWorksByTask(taskId.value).then((r) => (r.data.data as Work[]) ?? []),
    enabled: taskEnabled,
  });

  const task = computed(() => taskQuery.data.value ?? ({} as Task));
  const taskWorks = computed(() => worksQuery.data.value ?? []);

  // --- 5. Machines（依 prepare.operation_number） ---
  const machineTypeFilter = computed(
    () => getMachineFilter(prepareQuery.data.value?.operation_number ?? "") ?? ""
  );
  const machinesEnabled = computed(
    () => !!machineTypeFilter.value && !!prepareQuery.data.value?.id
  );

  const machinesQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.machines(machineTypeFilter.value)),
    queryFn: () => fetchMachines(machineTypeFilter.value),
    enabled: machinesEnabled,
  });

  //* 已進站設備可能不在 machineTypeFilter 範圍內（如跨區重工站點），需另外補抓其區域資訊
  //! 只能取「目前這個 task」自己的機台：workings 是跨排程清單（供 ActiveWorkingTabs 用），
  //! 若不篩 task_id，操作員手上其他站的機台會混進 allMachines，讓換機台選單能選到不相關的站
  const activeMachineCodes = computed(() => [
    ...new Set(
      workings.value
        .filter((w) => String(w.task_id) === String(taskStore.taskId))
        .map((w) => w.work_machine)
        .filter(Boolean)
    ),
  ]);
  const activeMachinesEnabled = computed(() => activeMachineCodes.value.length > 0);

  const activeMachinesQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.activeMachines(activeMachineCodes.value)),
    queryFn: () => fetchMachinesByCodes(activeMachineCodes.value.join(";")),
    enabled: activeMachinesEnabled,
  });

  const allMachines = computed<Machine[]>(() => {
    const merged = new Map<string, Machine>();
    for (const m of machinesQuery.data.value ?? []) merged.set(m.eci01, m);
    for (const m of activeMachinesQuery.data.value ?? []) merged.set(m.eci01, m);
    return [...merged.values()];
  });

  // --- 6. Work logs ---
  const workLogsQuery = useQuery({
    queryKey: computed(() => workingQueryKeys.workLogs(taskId.value)),
    queryFn: () => fetchWorkLogs(taskId.value).then((r) => (r.data.data as WorkLog[]) ?? []),
    enabled: taskEnabled,
  });

  const workLogs = computed(() => workLogsQuery.data.value ?? []);

  //* WorkLogTable 顯示用轉換，從 useWorkingFlow 上推至此（大型陣列轉換集中於資料層）
  //* 單重優先取這筆報工當下實際填寫的值（works.unit_weight，修復日之後才開始有資料）；
  //* 只有它是 null（修復日之前的舊資料）才 fallback 顯示 schedules.cold_heading_unit_weight
  //* （打頭工序計畫單位重，同拆單底下每筆報工共用同一個值，非逐筆值）
  //! 刻意不在畫面上標示這個值究竟來自逐筆記錄還是排程 fallback——現場操作員回報這種資料來源
  //! 細節只會造成混淆，不是他們需要的資訊（見 issue #66 事後調整）
  const workLogsDisplay = computed<WorkLogDisplay[]>(() =>
    workLogs.value.map((log) => ({
      startTime: String(log.start_time ?? ""),
      endTime: String(log.end_time ?? ""),
      users: normalizeWorkLogUsers(log.user_name),
      startQty: Number(log.start_quantity ?? 0),
      endQty: Number(log.end_quantity ?? 0),
      weight: Number(log.gross_production_weight ?? 0),
      unitWeight: resolveUnitWeight(
        log.unit_weight ?? null,
        prepare.value.cold_heading_unit_weight ?? null
      ),
    }))
  );

  // --- Loading 狀態 ---
  const isLoading = computed(
    () =>
      prepareQuery.isFetching.value ||
      workingsByScheduleQuery.isFetching.value ||
      userWorkingsQuery.isFetching.value ||
      taskQuery.isFetching.value
  );

  return {
    prepare,
    workings,
    users,
    currentWorking,
    task,
    taskWorks,
    allMachines,
    workLogs,
    workLogsDisplay,
    hasWorkings,
    isLoading,
    machineTypeFilter,
    //* 暴露 query 物件供需要手動 invalidate 的場景使用
    prepareQuery,
    workingsByScheduleQuery,
    userWorkingsQuery,
    taskQuery,
    worksQuery,
    machinesQuery,
    workLogsQuery,
  };
}
```

## File: src/modules/working/composables/useWorkingFlow.ts
```typescript
import { useQueryClient } from "@tanstack/vue-query";

import { useAppToast } from "@/modules/core/composables/useAppToast";
import { useAppI18n } from "@/modules/core/lib/i18n";
import { logError, recordScan } from "@/modules/core/lib/monitoring";
import { prepareKeys } from "@/modules/prepare";

import { workingQueryKeys } from "../lib/queryKeys";
import type { ScheduleStatusValue, Working, WorkingStatusType, WorkPersonal } from "../lib/types";
import { REWORK_STATION, WORK_TYPE } from "../lib/types";
import { createWorkPersonal, deleteWork } from "../services/workingApi";
import { useMachineContext } from "./useMachineContext";
import { usePersonnelManagement } from "./usePersonnelManagement";
import { SCAN_TARGET, useScanner } from "./useScanner";
import { useWorkingQuery } from "./useWorkingQuery";

//! =============== 常數字典 ===============

const WORKING_STATUS = Object.freeze({
  SAME_STATION: "SAME_STATION",
  DIFF_STATION_TARGET: "DIFF_STATION_TARGET",
  DIFF_STATION_SOURCE: "DIFF_STATION_SOURCE",
  NONE: "NONE",
} satisfies Record<string, WorkingStatusType>);

export function useWorkingFlow() {
  //! =============== 1. 外部依賴 ===============
  const { t } = useAppI18n();
  const router = useRouter();
  const { notify } = useAppToast();
  const scheduleStore = useScheduleStore();
  const taskStore = useTaskStore();
  const prepareHandoffStore = usePrepareHandoffStore();
  const queryClient = useQueryClient();

  //! =============== 2. Server state ===============
  const { prepare, workings, users, task, taskWorks, workLogsDisplay, hasWorkings, isLoading } =
    useWorkingQuery();

  //! =============== 3. Scanner（主頁面：人員 + 換班） ===============
  const scanner = useScanner();

  //! =============== 4. 員工管理 ===============
  const personnel = usePersonnelManagement();

  //! =============== 5. 設備選擇 ===============
  const machineCtx = useMachineContext();

  //! =============== 6. Client / UI state ===============
  const isRemovingWorking = ref(false);
  const modal = ref(false);
  const scheduleStatus = ref<ScheduleStatusValue | null>(null);
  //! 掃描到的新人員在多筆已進站工單間待選加入目標，選好才真的呼叫 API 綁定
  const pendingNewUser = ref<WorkPersonal | null>(null);
  const isAddingUser = ref(false);

  //! =============== 7. Computed ===============

  const currentWorking = computed<Working | undefined>(() =>
    workings.value.find((w) => w.work_machine === machineCtx.machine.value)
  );

  const workingStatus = computed<WorkingStatusType>(() => {
    const working = currentWorking.value;
    if (!working) return WORKING_STATUS.NONE;

    if (working.work_type === WORK_TYPE.REWORK) {
      if (working.rework_station_type === REWORK_STATION.SAME) return WORKING_STATUS.SAME_STATION;
      if (working.rework_station_type === REWORK_STATION.DIFFERENT)
        return WORKING_STATUS.DIFF_STATION_TARGET;
    }

    const isSource = workings.value.some(
      (w) =>
        w.work_type === WORK_TYPE.REWORK &&
        w.rework_station_type === REWORK_STATION.DIFFERENT &&
        String(w.rework_from_work_id) === String(working.work_id)
    );

    return isSource ? WORKING_STATUS.DIFF_STATION_SOURCE : WORKING_STATUS.NONE;
  });

  const isRework = computed<boolean>(
    () =>
      workingStatus.value === WORKING_STATUS.SAME_STATION ||
      workingStatus.value === WORKING_STATUS.DIFF_STATION_TARGET
  );

  const reworkWeight = computed<string>(() => {
    const raw = currentWorking.value?.planned_rework_weight;
    if (raw == null) return "--";
    const val = Math.ceil(Number(raw) * 100) / 100;
    return val.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  });

  const reworkQty = computed<string>(() => {
    const raw = currentWorking.value?.planned_rework_qty;
    if (raw == null) return "--";
    return Number(raw).toLocaleString();
  });

  const work = computed(() => taskWorks.value[0] ?? ({} as (typeof taskWorks.value)[0]));

  function calcPendingWeight(isPrecisionMode: boolean): string {
    if (isRework.value) return reworkWeight.value;
    if (task.value.task_no) {
      return Number(
        (Number(task.value.assigned_weight ?? 0) - Number(task.value.NET_WEIGHT_SUM ?? 0)).toFixed(
          3
        )
      ).toLocaleString();
    }
    const base = Number(
      (isPrecisionMode ? prepare.value.sfa05 : prepare.value.p_net_weight_sum) ?? 0
    );
    return Number((base - Number(prepare.value.net_weight_sum ?? 0)).toFixed(3)).toLocaleString();
  }

  function calcPendingQty(isPrecisionMode: boolean): string {
    if (isRework.value) return reworkQty.value;
    if (task.value.task_no) {
      return (
        Number(task.value.quantity_assigned ?? 0) - Number(task.value.ok_qty_sum ?? 0)
      ).toLocaleString();
    }
    const base = Number(
      (isPrecisionMode ? prepare.value.ta_sfb014 : prepare.value.p_ok_qty_sum) ?? 0
    );
    return (base - Number(prepare.value.ok_qty_sum ?? 0)).toLocaleString();
  }

  const pendingWeightDisplay = computed<string>(() =>
    isLoading.value ? "--" : calcPendingWeight(prepare.value.operation_number === "A01")
  );
  const pendingQtyDisplay = computed<string>(() =>
    isLoading.value ? "--" : calcPendingQty(prepare.value.operation_number === "A01")
  );

  const targetWeightField = computed(() => {
    if (task.value.task_no) {
      return { label: t("working.label.assignedWeight"), value: task.value.assigned_weight ?? 0 };
    }
    const v =
      prepare.value.operation_number === "A01"
        ? prepare.value.sfa05
        : prepare.value.p_net_weight_sum;
    return { label: t("working.label.targetWeight"), value: Number(v).toLocaleString() };
  });

  const targetQtyField = computed(() => {
    if (task.value.task_no) {
      return {
        label: t("working.label.assignedQty"),
        value: Number(task.value.quantity_assigned ?? 0).toLocaleString(),
      };
    }
    const v =
      prepare.value.operation_number === "A01"
        ? prepare.value.ta_sfb014
        : prepare.value.p_ok_qty_sum;
    return { label: t("working.label.targetQty"), value: Number(v).toLocaleString() };
  });

  const workOrderLabel = computed(() =>
    String(prepare.value.sfb01 ?? prepare.value.ta_sfb001 ?? "")
  );

  //! 新增人員待選清單：列出目前所有已進站工單，標記此人是否已在該工單、
  //! 以及是否為目前作用中設備（作為預設勾選項），交給 Modal 呈現與初始化選取狀態
  const pendingNewUserWorkOptions = computed(() =>
    workings.value.map((w) => ({
      value: w.work_id,
      label: `${w.work_machine}（${w.ta_sfb001}${w.task_no ? `-${w.task_no}` : ""}）`,
      alreadyIn: (w.users ?? []).some((u) => u.code === pendingNewUser.value?.code),
      isActive: w.work_machine === machineCtx.machine.value,
    }))
  );

  //! 交換班待選工單清單：跟新增人員一樣，讓操作員自己選要把接班人員換到哪幾張已進站工單，
  //! 不能自動只換目前作用中設備，避免現場想同時平衡多張工單人力時做不到
  const switchWorkOrderOptions = computed(() =>
    workings.value.map((w) => ({
      value: w.work_id,
      label: `${w.work_machine}（${w.ta_sfb001}${w.task_no ? `-${w.task_no}` : ""}）`,
      machine: w.work_machine ?? "",
      isActive: w.work_machine === machineCtx.machine.value,
    }))
  );

  //! =============== 8. Side effects ===============

  onMounted(() => {
    queryClient.invalidateQueries({ queryKey: ["working", "prepare"] });
    queryClient.invalidateQueries({ queryKey: ["working", "workings-by-schedule"] });
    queryClient.invalidateQueries({ queryKey: ["working", "user-workings"] });
    queryClient.invalidateQueries({ queryKey: ["working", "works"] });

    if (import.meta.env.DEV) {
      //! 用真的 input + keyup Enter 事件模擬掃描槍，不直接呼叫 inputParse()——
      //! 直接呼叫會繞過 Working.vue 的 handleHiddenInputEnter（負責掃描結束後關閉
      //! overlay 等 view 層收尾邏輯），導致 devtools 模擬出來的行為跟真的掃描槍不一致
      (window as unknown as Record<string, unknown>).__devScan = (code: string) => {
        const input = scanner.inputRawRef.value;
        if (!input) return;
        scanner.qrcodeScanStatus.value = SCAN_TARGET.INPUT_RAW;
        input.focus();
        input.value = code;
        input.dispatchEvent(new Event("input"));
        input.dispatchEvent(new KeyboardEvent("keyup", { key: "Enter", bubbles: true }));
      };
    }
  });

  const loadingStore = useLoadingStore();

  // 有 scheduleId 但 workings 是空時也持續顯示 overlay，
  // 確保 redirect 到 /prepare 的過程不露出空白 working 頁面
  watchEffect(() => {
    const shouldShow = isLoading.value || (!!scheduleStore.scheduleId && !hasWorkings.value);
    if (shouldShow) loadingStore.show("working-queries");
    else loadingStore.hide("working-queries");
  });

  onUnmounted(() => {
    loadingStore.hide("working-queries");
    if (import.meta.env.DEV) {
      delete (window as unknown as Record<string, unknown>).__devScan;
    }
  });

  watchEffect(() => {
    if (!scheduleStore.scheduleId) router.replace("/prepare");
  });

  watchEffect(() => {
    if (isLoading.value || personnel.isSwitchingUser.value || isRemovingWorking.value) return;
    if (!hasWorkings.value) router.push("/prepare");
  });

  //! =============== 9. 工具函數 ===============

  function handleApiError(error: unknown): void {
    const axiosError = error as { response?: { status: number } };
    if (axiosError.response) {
      switch (axiosError.response.status) {
        case 404:
          notify(t("common.msg.systemMsg"), t("working.toast.noEmployee"), "error");
          break;
        case 401:
          notify(t("common.msg.systemMsg"), t("working.toast.unauthorized"), "error");
          break;
        case 500:
          notify(t("common.msg.systemMsg"), t("common.msg.systemError"), "error");
          break;
        default:
          notify(
            t("common.msg.systemMsg"),
            t("common.msg.apiError", { code: axiosError.response.status }),
            "error"
          );
      }
    } else {
      notify(t("common.msg.systemMsg"), t("working.toast.networkError"), "error");
    }
    logError(error);
  }

  //! =============== 10. Modal 控制 ===============

  function showModal(status: ScheduleStatusValue): void {
    scheduleStatus.value = status;
    modal.value = true;
  }

  function resetModal(): void {
    modal.value = false;
  }

  //! =============== 11. 核心業務方法 ===============

  function newWork(): void {
    prepareHandoffStore.setHandoffUsers(users.value);
    router.push("/prepare");
  }

  // TODO 死碼：未從 useWorkingFlow 回傳、任何 .vue 都沒有 import。觸發條件 SCAN_TARGET.SWITCH
  // 沒有任何地方會被設值，現行換班入口已完全由 SwitchShiftModal 自己的掃描解析取代。
  // 舊式 QR 掃描換班（SCAN_TARGET.SWITCH）
  async function handleSwitchUser(): Promise<void> {
    const rawInput = scanner.inputRaw.value ?? "";
    scanner.inputRaw.value = null;
    scanner.releaseFocus();

    try {
      const user = await personnel.getUserByQrCode(rawInput);
      if (!user) return;

      if (!workings.value.length) {
        notify(t("common.msg.systemMsg"), t("working.toast.noWork"), "info");
        return;
      }

      const firstMachine = await personnel.swapAllWorkings(String(user.id), [...workings.value]);
      if (firstMachine === null) return;

      machineCtx.syncMachine(firstMachine);
      scanner.qrcodeAlert.value = false;
      scanner.qrcodeScan.value = false;
      notify(t("common.msg.systemMsg"), t("working.toast.switchSuccess"), "success");
    } catch (error) {
      handleApiError(error);
    }
  }

  // 新版 SwitchShiftModal 換班（Working.vue 呼叫）
  async function performSwitchUsers(
    incomingUsers: WorkPersonal[],
    workIds: (string | number)[]
  ): Promise<void> {
    const firstMachine = await personnel.performSwitchUsers(incomingUsers, workIds);
    if (firstMachine) machineCtx.syncMachine(firstMachine);
  }

  async function inputParse(): Promise<void> {
    recordScan(scanner.inputRaw.value ?? "");

    switch (scanner.qrcodeScanStatus.value) {
      case SCAN_TARGET.INPUT_RAW: {
        try {
          const user = await personnel.getUserByQrCode(scanner.inputRaw.value ?? "");
          if (!user) {
            scanner.inputRaw.value = null;
            return;
          }

          const activeWorking = workings.value.find(
            (w) => w.work_machine === machineCtx.machine.value
          );

          if (!activeWorking) {
            notify(t("common.msg.systemMsg"), t("working.toast.noActiveWork"), "error");
            return;
          }

          //* 只有一筆已進站工單、且此人尚未加入時，沿用舊行為直接綁定，不需要跳出選擇畫面
          if (workings.value.length <= 1) {
            const alreadyIn = users.value.some((u) => u.code === user.code);
            if (!alreadyIn) {
              await createWorkPersonal(user.id, activeWorking.work_id, "Y");
              await queryClient.invalidateQueries({ queryKey: workingQueryKeys.all });
              return;
            }
          }

          //* 其餘情況（單工單但已重複／多工單）：一律跳出待選清單讓操作員自己勾選要加入哪幾張工單；
          //* 此人若已在當下所有工單裡，清單元件本身的 alreadyIn disabled 邏輯會讓整張清單唯讀
          pendingNewUser.value = user;
        } catch (error) {
          handleApiError(error);
        } finally {
          scanner.inputRaw.value = null;
        }
        break;
      }

      // TODO 死碼：qrcodeScanStatus 沒有任何地方會被設成 SCAN_TARGET.SWITCH，這個分支進不去
      case SCAN_TARGET.SWITCH:
        await handleSwitchUser();
        break;
    }
  }

  async function confirmAddPendingUser(workIds: (string | number)[]): Promise<void> {
    if (!pendingNewUser.value || !workIds.length) return;
    isAddingUser.value = true;
    try {
      await personnel.addUserToWorkings(pendingNewUser.value.id, workIds);
      notify(t("common.msg.systemMsg"), t("working.toast.addUserSuccess"), "success");
      pendingNewUser.value = null;
    } catch (error) {
      handleApiError(error);
    } finally {
      isAddingUser.value = false;
    }
  }

  function cancelAddPendingUser(): void {
    pendingNewUser.value = null;
  }

  async function removeWorking(
    workId: string,
    reason: string | null,
    reasonNote: string | null
  ): Promise<void> {
    isRemovingWorking.value = true;
    try {
      const presentUserIds = users.value.map((user) => user.user_id);
      await deleteWork(workId, reason, reasonNote, presentUserIds);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: workingQueryKeys.all }),
        queryClient.invalidateQueries({ queryKey: prepareKeys.all }),
      ]);
      notify(t("common.msg.systemMsg"), t("working.toast.removeSuccess"), "info");
    } catch (error) {
      handleApiError(error);
    } finally {
      isRemovingWorking.value = false;
    }
  }

  function enterWorking(
    scheduleId: string | number | null,
    taskId?: string | number,
    workMachine: string | null = null
  ): void {
    if (scheduleId) scheduleStore.setScheduleId(scheduleId);
    if (taskId) taskStore.setTaskId(taskId);
    if (workMachine) machineCtx.syncMachine(workMachine);
    router.replace({ path: "/working" });
  }

  //! =============== 12. Return ===============
  return {
    // Server state
    prepare,
    workings,
    users,
    task,
    work,
    isLoading,
    currentWorking,
    // Machine（從 machineCtx 展開）
    machineAreas: machineCtx.machineAreas,
    machineArea: machineCtx.machineArea,
    machinesWithOccupied: machineCtx.machinesWithOccupied,
    machine: machineCtx.machine,
    changeMachineArea: machineCtx.changeMachineArea,
    changeMachine: machineCtx.changeMachine,
    // Scanner（主頁面）
    inputRaw: scanner.inputRaw,
    inputRawRef: scanner.inputRawRef,
    qrcodeScan: scanner.qrcodeScan,
    qrcodeAlert: scanner.qrcodeAlert,
    startQrcodeScan: scanner.startQrcodeScan,
    closeQrcodeScan: scanner.closeQrcodeScan,
    // Modal 控制
    modal,
    scheduleStatus,
    showModal,
    resetModal,
    // Display computed
    workLogsDisplay,
    workOrderLabel,
    pendingWeightDisplay,
    pendingQtyDisplay,
    targetWeightField,
    targetQtyField,
    // Working 狀態
    workingStatus,
    isRework,
    // 新增人員：待選加入工單
    pendingNewUser,
    pendingNewUserWorkOptions,
    isAddingUser,
    // 交換班：待選工單
    switchWorkOrderOptions,
    //* 換班序列進度（第 N/M 筆），操作員選超過個位數筆時避免誤以為卡住（見 SwitchShiftModal.vue）
    switchProgress: personnel.switchProgress,
    // Methods
    newWork,
    inputParse,
    removeUserById: personnel.removeUserById,
    fetchOtherWorkstations: personnel.fetchOtherWorkstations,
    getUserByQrCode: personnel.getUserByQrCode,
    performSwitchUsers,
    confirmAddPendingUser,
    cancelAddPendingUser,
    enterWorking,
    removeWorking,
  };
}
```

