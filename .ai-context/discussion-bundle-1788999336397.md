# 討論內容

相關檔案：
- work/src/modules/working/composables/useWorkingFlow.ts
- work/src/modules/working/composables/useWorkingFlow.test.ts
- work/src/modules/working/composables/useWorkingQuery.ts
- work/src/modules/working/services/workingApi.js
- work/src/stores/user.js
- laravel/app/Http/Controllers/Api/Work/WorkController.php
- laravel/app/Http/Controllers/Api/Work/WorkAmendmentController.php
- laravel/app/Models/WorkDeleteLog.php
- laravel/app/Models/WorkDeleteLogUser.php
- laravel/database/migrations/2026_09_09_000001_drop_user_id_from_work_delete_logs_table.php
- laravel/database/migrations/2026_09_09_000002_create_work_delete_log_users_table.php
- mes/src/views/maintain/WorkStatus.vue
- mes/CONTEXT.md

修好了，根因跟你回報的完全對上：removeWorking() 送 present_user_ids 時讀的是 useUserStore().users，這個 store 只有在切到 /prepare 開新工單時才會被賦值，跟「現在這個工站實際在場的人」根本不是同一份資料——所以 reason 正常寫進 work_delete_logs，但子表 work_delete_log_users 幾乎收不到東西（userStore 平時是空的）。

改法：改讀 useWorkingQuery 的 users（工站自己真正在場的人），並用 user_id（真實員工 id）而非 id（進站記錄本身的 id，語意上不能拿去 join 員工表）。順手修正 3 個對應測試（舊測試斷言的其實是舊 bug 的行為，不是正確意圖）。

錯：work/src/modules/working/composables/useWorkingFlow.ts 第 398 行
- userStore.users.map((user) => user.id)
對：
+ users.value.map((user) => user.user_id)

已 commit 到 main（0b841b6），417 個測試、typecheck、lint 全過。

另外提醒一件事：上一輪查證時我還發現 work_delete_logs 這張表的 Oracle sequence 目前跟現有資料的 max id 對不齊（sequence 停在 131，但資料已經到 1627），下一筆插入撞到既有 id 的話會直接失敗、整個中斷任務操作 rollback。這個跟你現在回報的問題是兩個獨立根因，還沒修。要我現在一起處理嗎？

---

❯ 所以問題在哪

一句話總結：

work/（現場）中斷任務時，要送「在場人員名單」給後端記錄連坐名單，但程式碼寫錯資料來源——讀到一個平常是空的、不相關的 store（useUserStore），沒讀「這個工站現在真正有誰在」的正確資料。結果：刪除原因正常記錄，但在場名單子表幾乎永遠是空的。

檔案：work/src/modules/working/composables/useWorkingFlow.ts 第 398 行
錯：userStore.users.map((user) => user.id)
對：users.value.map((user) => user.user_id)

已修好、已 commit（0b841b6），測試全過。

---

❯ 那 發現的問題呢

另一個是資料庫層級的、還沒修：

work_delete_logs 表的 Oracle sequence（自動編號器）跟實際資料對不齊。

- Sequence 記到 131（下一筆會給 132）
- 但資料表現有紀錄的 id 一路排到 1627，131~1627 之間有 220 筆舊資料佔用
- 下次插入若剛好撞到已存在的 id → 違反 unique constraint → insert 失敗 → 整個中斷任務 transaction rollback（Work 也刪不掉）

肇因：9-09 那次 migration（拆 user_id、建 work_delete_log_users）動到這張表的 DDL，把 sequence 重置到低位數，沒有對齊既有 max(id)。

只有 work_delete_logs 這張表壞掉，work_delete_log_users／work_amendments 的 sequence 正常。

修法：把 sequence 往前跳到 1628 以上，純 DDL，不動既有資料。要我現在修嗎？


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
- Only files matching these patterns are included: src/modules/working/composables/useWorkingFlow.ts, src/modules/working/composables/useWorkingFlow.test.ts, src/modules/working/composables/useWorkingQuery.ts, src/modules/working/services/workingApi.js, src/stores/user.js
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
src/
  modules/
    working/
      composables/
        useWorkingFlow.test.ts
        useWorkingFlow.ts
        useWorkingQuery.ts
      services/
        workingApi.js
  stores/
    user.js
```

# Files

## File: src/modules/working/services/workingApi.js
```javascript
import axios from "axios";

//! =============== 1. 查詢類 API ===============
//* 對應 GET 請求，不修改任何資料

/**
 * @function fetchPrepare
 * @description 取得工單（schedule）詳情
 * @param {number} scheduleId - 工單 id
 * @returns {Promise} 工單資料
 */
export function fetchPrepare(scheduleId) {
  return axios.get(`/work/prepare/${scheduleId}`);
}

/**
 * @function fetchWorkingsBySchedule
 * @description 取得指定工單的進站資料
 * @param {number} scheduleId - 工單 id
 * @returns {Promise} 進站清單
 */
export function fetchWorkingsBySchedule(scheduleId) {
  return axios.get("/work/working", {
    params: { filter: `schedules.id:${scheduleId}` },
  });
}

/**
 * @function fetchWorkingsByUser
 * @description 取得指定員工目前所有進站資料，依設備代號排序
 * @param {string|number} userId - 員工 id
 * @returns {Promise} 進站清單
 */
export function fetchWorkingsByUser(userId, { signal } = {}) {
  return axios.get("/work/working", {
    params: {
      filter: `work_personals.user_id:${userId}`,
      sort: "work_machine",
    },
    signal,
  });
}

/**
 * @function fetchTask
 * @description 取得拆單詳情
 * @param {number} taskId - 拆單 id
 * @returns {Promise} 拆單資料
 */
export function fetchTask(taskId) {
  return axios.get(`/work/task/${taskId}`);
}

/**
 * @function fetchWorksByTask
 * @description 取得指定拆單的工作紀錄
 * @param {number} taskId - 拆單 id
 * @returns {Promise} 工作紀錄清單
 */
export function fetchWorksByTask(taskId) {
  return axios.get("/work/work", {
    params: { filter: `works.task_id:${taskId}` },
  });
}

/**
 * @function fetchWorkLogs
 * @description 取得指定拆單的生產記錄，依進站時間排序
 * @param {number} taskId - 拆單 id
 * @returns {Promise} 生產記錄清單
 */
export function fetchWorkLogs(taskId) {
  return axios.get("/work/work-log", {
    params: {
      filter: `works.task_id:${taskId}`,
      sort: "start_time",
    },
  });
}

//! fetchMachines / fetchMachinesByCodes 已搬到 shared/services/machineApi（含機台次分區覆寫），此處純轉出維持既有 import 路徑
export { fetchMachines, fetchMachinesByCodes } from "@/modules/shared/services/machineApi";

/**
 * @function fetchWorkingAreas
 * @description 查詢目前進行中工作，依機台所屬區域分組（用於跨使用者的全域機台佔用檢查）
 * @returns {Promise} WorkingArea 陣列，含 area 名稱與 works 清單
 */
export function fetchWorkingAreas() {
  return axios.get("/work/working-area");
}

/**
 * @function fetchUserByQrCode
 * @description 以員工 QRCode 驗證員工身份
 * @param {string} userCode - 員工代號（從 QRCode 解析出的明碼）
 * @returns {Promise} 員工資料 { id, code, name, ... }
 */
export function fetchUserByQrCode(userCode) {
  return axios.post("/work/qrcode", { user_code: userCode });
}

/**
 * @function fetchAvailableHeatNo
 * @description 查詢工單對應的可用爐號（TipTop API）
 * @param {string} workOrderNo - 目前工單號碼（機台正在生產的工單，非精抽工單）
 * @returns {Promise} 含 heat_no 的爐號資料
 */
export function fetchAvailableHeatNo(workOrderNo) {
  return axios.get("/tiptop/available-heat-no", {
    params: { "work-order-no": workOrderNo },
  });
}

//! =============== 2. 寫入類 API ===============
//* 對應 POST / PATCH / DELETE 請求，會修改資料庫狀態

/**
 * @function createWork
 * @description 建立工作紀錄（進站），關聯拆單與設備
 * @param {string|number} taskId - 拆單 id
 * @param {string} machine - 設備代號（eci01）
 * @returns {Promise} 新建的 work 資料，含 id 供後續綁定人員使用
 */
export function createWork(taskId, machine) {
  return axios.post("/work/work", { task_id: taskId, machine });
}

/**
 * @function createWorkPersonal
 * @description 綁定生產人員至工作紀錄
 * @param {string|number} userId - 員工 id
 * @param {string|number} workId - 工作紀錄 id（由 createWork 回傳）
 * @param {string} [startTime] - 傳 "Y" 表示立即記錄進站時間
 * @returns {Promise}
 */
export function createWorkPersonal(userId, workId, startTime) {
  const payload = { user_id: userId, work_id: workId };
  if (startTime) payload.start_time = startTime;
  return axios.post("/work/work-personal", payload);
}

/**
 * @function updateWork
 * @description 更新工作紀錄（含生產資料、設備變更、出站時間等）
 * @param {string|number} workId - 工作紀錄 id
 * @param {object} data - 要更新的欄位
 * @returns {Promise}
 */
export function updateWork(workId, data) {
  return axios.patch(`/work/work/${workId}`, data);
}

//! updateWorkPersonal 已搬到 shared/services/workPersonalApi（working / prepare 共用），此處純轉出維持既有 import 路徑
export { updateWorkPersonal } from "@/modules/shared/services/workPersonalApi";

/**
 * @function updateSchedule
 * @description 更新工單資料（如單位重）
 * @param {number} scheduleId - 工單 id
 * @param {object} data - 要更新的欄位
 * @returns {Promise}
 */
export function updateSchedule(scheduleId, data) {
  return axios.patch(`/work/schedule/${scheduleId}`, data);
}

/**
 * @function updateTask
 * @description 更新拆單狀態
 * @param {string|number} taskId - 拆單 id
 * @param {string} status - 目標狀態（"P" 生產中 / "Y" 完工 / "I" 中斷）
 * @returns {Promise}
 */
export function updateTask(taskId, status) {
  return axios.patch(`/work/task/${taskId}`, { status });
}

/**
 * @function deleteWork
 * @description 刪除工作紀錄（中斷任務／換班共用）。有 reason 才會留痕，換班呼叫時
 *   reason/reasonNote/presentUserIds 一律不帶（見 laravel ADR-0006）。
 * @param {string|number} workId - 工作紀錄 id
 * @param {string|null} reason
 * @param {string|null} reasonNote
 * @param {(string|number)[]} [presentUserIds] - 中斷任務當下在場的 QR 人員 id，供連坐名單留痕
 * @returns {Promise}
 */
export function deleteWork(workId, reason, reasonNote, presentUserIds) {
  return axios.delete(`/work/work/${workId}`, {
    data: { reason, reason_note: reasonNote, present_user_ids: presentUserIds },
  });
}

/**
 * @function shiftChange
 * @description 換班：後端單一 Transaction 完成刪舊工單、關閉出站人員、建新工單、
 *   綁定進站人員（見 laravel ADR-0006 後續票），取代舊的四支 API 序列呼叫。
 * @param {string|number} workId - 要換班的來源工作紀錄 id
 * @param {(string|number)[]} outgoingWorkPersonalIds - 出站人員的 work_personal id
 * @param {(string|number)[]} incomingUserIds - 進站人員的員工 id
 * @returns {Promise} 新建的 work 資料
 */
export function shiftChange(workId, outgoingWorkPersonalIds, incomingUserIds) {
  return axios.post(`/work/work/${workId}/shift-change`, {
    outgoing_work_personal_ids: outgoingWorkPersonalIds,
    incoming_user_ids: incomingUserIds,
  });
}

/**
 * @function deleteWorkPersonal
 * @description 硬刪除人員工作紀錄（允許同一人重新進站）
 * @param {string|number} id - work-personal id
 * @returns {Promise}
 */
export function deleteWorkPersonal(id) {
  console.log("🚀 ~ deleteWorkPersonal ~ id:", id);
  return axios.delete(`/work/work-personal/${id}`);
}
```

## File: src/stores/user.js
```javascript
import { ref } from "vue";
import { defineStore } from "pinia";

import * as Sentry from "@sentry/vue";

export const useUserStore = defineStore("user", () => {
  // 狀態的預設值
  const users = ref([]);
  // 狀態資料更新
  function setUsers(value) {
    users.value = value;

    const lastUser = value[value.length - 1];
    Sentry.setUser(
      lastUser ? { id: lastUser.id, username: lastUser.name, code: lastUser.code } : null
    );
  }

  return { users, setUsers };
});
```

## File: src/modules/working/composables/useWorkingFlow.test.ts
```typescript
import { createMemoryHistory, createRouter } from "vue-router";

import { QueryClient, VueQueryPlugin } from "@tanstack/vue-query";
import { http, HttpResponse } from "msw";
import { setupServer } from "msw/node";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";

//! useWorkingFlow 只用 prepareKeys.all 這個 query key，直接 mock 掉整個模組——
//! 真的 import "@/modules/prepare" 會連帶載入該模組所有 .vue 元件（含 unplugin-icons 圖示），
//! vitest 沒有配置圖示解析 plugin，會直接炸掉
vi.mock("@/modules/prepare", () => ({
  prepareKeys: { all: ["prepare"] },
}));

import { SCAN_TARGET } from "./useScanner";
import { useWorkingFlow } from "./useWorkingFlow";

const USER_A = { id: 801, user_id: 701, code: "T0001", name: "陳冠霖" };
const USER_D = { id: 802, user_id: 702, code: "T0002", name: "林志翰" };
const USER_F = { id: 803, user_id: 703, code: "T0003", name: "多多" };
const USER_G = { id: 804, user_id: 704, code: "T0004", name: "梁昶瑞" };

const M01 = { work_id: 5001, task_id: 9101, work_machine: "M01", ta_sfb001: "BATCH-M01" };
const M02 = { work_id: 5002, task_id: 9102, work_machine: "M02", ta_sfb001: "BATCH-M02" };

const SCHEDULE_ID = 300;

/** 依 QRCode 掃到的員工代碼查真人資料，對應後端 /work/qrcode */
function qrcodeHandler(directory: { code: string; id: number; name: string }[]) {
  return http.post("/work/qrcode", async ({ request }) => {
    const body = (await request.json()) as { user_code: string };
    const code = body.user_code.replace(/^user_code=/, "");
    const user = directory.find((u) => u.code === code);
    if (!user) return HttpResponse.json({ message: "not found" }, { status: 404 });
    return HttpResponse.json({ data: user });
  });
}

/** 掃描槍模擬：進 INPUT_RAW 模式、把條碼塞進 inputRaw，再觸發 inputParse */
async function scan(wf: ReturnType<typeof useWorkingFlow>, code: string) {
  wf.startQrcodeScan(SCAN_TARGET.INPUT_RAW);
  wf.inputRaw.value = `user_code=${code}`;
  await wf.inputParse();
}

//! 單一已進站工單情境的預設 working 清單：schedule 範疇與使用者範疇都只有 M01 一張，
//! 需要跨排程資料（多工單情境）的測試另外用 server.use 覆寫 /work/working
function commonHandlers(scheduleUsers: unknown[]) {
  return [
    http.get(`/work/prepare/${SCHEDULE_ID}`, () =>
      HttpResponse.json({ data: { id: SCHEDULE_ID } })
    ),

    http.get("/work/working", ({ request }) => {
      const filter = new URL(request.url).searchParams.get("filter") ?? "";
      if (filter.includes(`schedules.id:${SCHEDULE_ID}`)) {
        return HttpResponse.json({ data: [{ ...M01, users: scheduleUsers }] });
      }
      if (filter.includes(`work_personals.user_id:${USER_A.user_id}`)) {
        return HttpResponse.json({ data: [{ ...M01, users: scheduleUsers }] });
      }
      return HttpResponse.json({ data: [] });
    }),

    http.get("/work/task/:id", () => HttpResponse.json({ data: {} })),
    http.get("/work/work", () => HttpResponse.json({ data: [] })),
    http.get("/work/work-log", () => HttpResponse.json({ data: [] })),
    http.get("/work/working-area", () => HttpResponse.json({ data: [] })),
    http.get("/tiptop/eci-file", () =>
      HttpResponse.json({ data: [{ eci01: "M01", ta_eci001: "AREA1" }] })
    ),
  ];
}

async function setupWorkingFlow() {
  const pinia = createPinia();
  setActivePinia(pinia);
  useScheduleStore().setScheduleId(SCHEDULE_ID);
  useTaskStore().setTaskId(M01.task_id);
  useMachineStore().setMachineId(M01.work_machine);

  const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: "/prepare", component: { template: "<div />" } }],
  });

  let wf!: ReturnType<typeof useWorkingFlow>;
  const app = createApp({
    setup() {
      wf = useWorkingFlow();
      return () => null;
    },
  });
  app.use(pinia);
  app.use(router);
  app.use(VueQueryPlugin, { queryClient });
  app.mount(document.createElement("div"));

  // 待機台、目前工站人員都到位才算「進站頁面初始化完成」
  await vi.waitFor(() => {
    expect(wf.machine.value).toBe(M01.work_machine);
    expect(wf.workings.value.length).toBeGreaterThan(0);
  });

  return wf;
}

describe("useWorkingFlow - 單一已進站工單：掃描新增人員", () => {
  const server = setupServer(
    ...commonHandlers([USER_A]),
    qrcodeHandler([USER_A, USER_D]),
    http.post("/work/work-personal", () => HttpResponse.json({ data: { data: {} } }))
  );

  beforeAll(() => server.listen({ onUnhandledRequest: "error" }));
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  it("掃描全新的人，只有一張已進站工單時應直接綁定，不跳出待選清單", async () => {
    // Arrange：M01 只有陳冠霖一人，唯一一張已進站工單
    const createCalls: { user_id: number; work_id: number }[] = [];
    server.use(
      http.post("/work/work-personal", async ({ request }) => {
        createCalls.push((await request.json()) as { user_id: number; work_id: number });
        return HttpResponse.json({ data: { data: {} } });
      })
    );
    const wf = await setupWorkingFlow();

    // Act：掃描林志翰（全新的人，還沒在任何工站）
    await scan(wf, USER_D.code);

    // Assert：直接呼叫綁定 API，不會跳出待選清單
    expect(wf.pendingNewUser.value).toBeNull();
    expect(createCalls).toEqual([{ user_id: USER_D.id, work_id: M01.work_id, start_time: "Y" }]);
  });

  it("掃描已經在這張工單的人，應跳出待選清單讓操作員確認，而不是顯示「已存在」後就沒有下一步", async () => {
    // Arrange：M01 只有陳冠霖一人，再刷一次陳冠霖自己
    const wf = await setupWorkingFlow();

    // Act
    await scan(wf, USER_A.code);

    // Assert：不是死路（pendingNewUser 有值代表跳出待選清單），且該工單被標記為已加入
    expect(wf.pendingNewUser.value?.code).toBe(USER_A.code);
    expect(wf.pendingNewUserWorkOptions.value).toEqual([
      expect.objectContaining({ label: expect.stringContaining("M01"), alreadyIn: true }),
    ]);
  });
});

describe("useWorkingFlow - 多筆已進站工單：掃描新增人員需要選要加入哪幾張", () => {
  const scheduleUsers = [USER_A];

  function backend() {
    return setupServer(
      ...commonHandlers(scheduleUsers),
      qrcodeHandler([USER_A, USER_F, USER_G]),
      http.post("/work/work-personal", () => HttpResponse.json({ data: { data: {} } }))
    );
  }

  let server: ReturnType<typeof backend>;
  beforeAll(() => {
    server = backend();
    server.listen({ onUnhandledRequest: "error" });
  });
  afterEach(() => server.resetHandlers());
  afterAll(() => server.close());

  //! 陳冠霖同時掛在 M01（目前工站）與 M02（另一張工單）；多多只在 M02 上
  function seedMultiWorking() {
    server.use(
      http.get("/work/working", ({ request }) => {
        const filter = new URL(request.url).searchParams.get("filter") ?? "";
        if (filter.includes(`schedules.id:${SCHEDULE_ID}`)) {
          return HttpResponse.json({ data: [{ ...M01, users: [USER_A] }] });
        }
        if (filter.includes(`work_personals.user_id:${USER_A.user_id}`)) {
          return HttpResponse.json({
            data: [
              { ...M01, users: [USER_A] },
              { ...M02, users: [USER_A, USER_F] },
            ],
          });
        }
        return HttpResponse.json({ data: [] });
      })
    );
  }

  it("掃描全新的人，應跳出待選清單，兩張已進站工單都可勾選加入", async () => {
    // Arrange
    seedMultiWorking();
    const wf = await setupWorkingFlow();

    // Act：掃描梁昶瑞（全新的人，不在 M01 也不在 M02）
    await scan(wf, USER_G.code);

    // Assert
    expect(wf.pendingNewUser.value?.code).toBe(USER_G.code);
    expect(wf.pendingNewUserWorkOptions.value.map((o) => o.alreadyIn)).toEqual([false, false]);
  });

  it("掃描只在其中一張工單的人（部分重複），該工單應鎖住顯示已加入，另一張仍可勾選", async () => {
    // Arrange
    seedMultiWorking();
    const wf = await setupWorkingFlow();

    // Act：掃描多多（已在 M02，還沒在 M01）
    await scan(wf, USER_F.code);

    // Assert：不是死路，且只有 M02 被標記已加入
    expect(wf.pendingNewUser.value?.code).toBe(USER_F.code);
    const options = wf.pendingNewUserWorkOptions.value;
    expect(options.find((o) => o.label.includes("M01"))?.alreadyIn).toBe(false);
    expect(options.find((o) => o.label.includes("M02"))?.alreadyIn).toBe(true);
  });

  it("掃描已經在所有已進站工單的人（完全重複），應跳出待選清單但全部鎖住，而不是卡死不動", async () => {
    // Arrange
    seedMultiWorking();
    const createCalls: unknown[] = [];
    server.use(
      http.post("/work/work-personal", async ({ request }) => {
        createCalls.push(await request.json());
        return HttpResponse.json({ data: { data: {} } });
      })
    );
    const wf = await setupWorkingFlow();

    // Act：掃描陳冠霖自己（已同時在 M01、M02）
    await scan(wf, USER_A.code);

    // Assert：這是本次修改的核心行為——完全重複時仍然跳出待選清單（不是死路 toast），
    // 只是清單裡每一項都標記已加入；且不會再默默呼叫綁定 API 造成重複紀錄
    expect(wf.pendingNewUser.value?.code).toBe(USER_A.code);
    expect(wf.pendingNewUserWorkOptions.value.every((o) => o.alreadyIn)).toBe(true);
    expect(createCalls).toEqual([]);
  });
});

describe("useWorkingFlow - removeWorking：移除工單原因與 reason_note 傳遞", () => {
  let scheduleUsers: (typeof USER_A)[] = [USER_A];
  let deleteCalls: {
    workId: string;
    body: { reason: string | null; reason_note: string | null; present_user_ids?: number[] };
  }[];
  let patchTaskCalls: { taskId: string; body: { status: string } }[];
  let workingRemoved: boolean;

  function backend() {
    workingRemoved = false;
    return setupServer(
      http.get(`/work/prepare/${SCHEDULE_ID}`, () =>
        HttpResponse.json({ data: { id: SCHEDULE_ID } })
      ),

      http.get("/work/working", ({ request }) => {
        const filter = new URL(request.url).searchParams.get("filter") ?? "";
        const data = workingRemoved ? [] : [{ ...M01, users: scheduleUsers }];
        if (filter.includes(`schedules.id:${SCHEDULE_ID}`)) return HttpResponse.json({ data });
        if (filter.includes(`work_personals.user_id:${USER_A.user_id}`)) {
          return HttpResponse.json({ data });
        }
        return HttpResponse.json({ data: [] });
      }),

      http.get("/work/task/:id", () => HttpResponse.json({ data: {} })),
      http.get("/work/work", () => HttpResponse.json({ data: [] })),
      http.get("/work/work-log", () => HttpResponse.json({ data: [] })),
      http.get("/work/working-area", () => HttpResponse.json({ data: [] })),
      http.get("/tiptop/eci-file", () =>
        HttpResponse.json({ data: [{ eci01: "M01", ta_eci001: "AREA1" }] })
      ),

      http.delete("/work/work/:id", async ({ params, request }) => {
        deleteCalls.push({
          workId: String(params.id),
          body: (await request.json()) as {
            reason: string | null;
            reason_note: string | null;
            present_user_ids?: number[];
          },
        });
        workingRemoved = true;
        return HttpResponse.json({ data: {} });
      }),

      http.patch("/work/task/:id", async ({ params, request }) => {
        patchTaskCalls.push({
          taskId: String(params.id),
          body: (await request.json()) as { status: string },
        });
        return HttpResponse.json({ data: {} });
      }),

      http.delete("/work/work-personal/:id", () => HttpResponse.json({ data: {} }))
    );
  }

  let server: ReturnType<typeof backend>;
  beforeAll(() => {
    server = backend();
    server.listen({ onUnhandledRequest: "error" });
  });
  afterEach(() => {
    server.resetHandlers();
    deleteCalls = [];
    patchTaskCalls = [];
    workingRemoved = false;
    scheduleUsers = [USER_A];
  });
  afterAll(() => server.close());

  it("選擇固定原因（非「其他」）時，reason_note 應送 null，在場人員 id 一併送出", async () => {
    // Arrange：連坐名單送的是真實員工 id（work_personal.user_id），不是進站記錄本身的 id
    deleteCalls = [];
    const wf = await setupWorkingFlow();

    // Act
    await wf.removeWorking(String(M01.work_id), "wrong_scan", null);

    // Assert
    expect(deleteCalls).toEqual([
      {
        workId: String(M01.work_id),
        body: { reason: "wrong_scan", reason_note: null, present_user_ids: [USER_A.user_id] },
      },
    ]);
  });

  it("選擇「其他」原因時，操作員填的自訂文字應原封不動送到 reason_note", async () => {
    // Arrange
    deleteCalls = [];
    const wf = await setupWorkingFlow();

    // Act
    await wf.removeWorking(String(M01.work_id), "other", "投錯機台，人工作廢");

    // Assert
    expect(deleteCalls).toEqual([
      {
        workId: String(M01.work_id),
        body: {
          reason: "other",
          reason_note: "投錯機台，人工作廢",
          present_user_ids: [USER_A.user_id],
        },
      },
    ]);
  });

  it("在場人員名單為空時，仍正常送出刪除請求（不擋現場中斷任務）", async () => {
    // Arrange：正常進站後，唯一在場人員（陳冠霖）先出站離開，工站當下無人
    deleteCalls = [];
    const wf = await setupWorkingFlow();
    scheduleUsers = [];
    await wf.removeUserById([USER_A.id]);
    await vi.waitFor(() => {
      expect(wf.users.value.length).toBe(0);
    });

    // Act
    await wf.removeWorking(String(M01.work_id), "wrong_scan", null);

    // Assert
    expect(deleteCalls).toEqual([
      {
        workId: String(M01.work_id),
        body: { reason: "wrong_scan", reason_note: null, present_user_ids: [] },
      },
    ]);
  });

  it("移除工單後，工單清單刷新應不再看到已移除的工站", async () => {
    // Arrange：任務狀態改為由後端在同一個 transaction 內原子更新（見 laravel ADR-0006），
    // 前端不再另外呼叫 PATCH /work/task/:id
    deleteCalls = [];
    patchTaskCalls = [];
    const wf = await setupWorkingFlow();

    // Act
    await wf.removeWorking(String(M01.work_id), "wrong_scan", null);

    // Assert
    expect(patchTaskCalls).toEqual([]);

    // Assert：invalidateQueries 觸發的 refetch 落地後，清單應反映最新（已移除）狀態，
    // 不是卡在 resetQueries 曾經造成的 undefined 空窗，也不是停留在移除前的舊快取
    await vi.waitFor(() => {
      expect(wf.workings.value.find((w) => w.work_machine === M01.work_machine)).toBeUndefined();
    });
  });
});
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
  const userStore = useUserStore();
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
    userStore.setUsers(users.value);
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

## File: src/modules/working/composables/useWorkingQuery.ts
```typescript
import { useQuery } from "@tanstack/vue-query";

import { setOperationTag } from "@/modules/core/lib/monitoring";
import { MACHINE_FILTER_MAP } from "@/modules/shared/lib/stationRegistry";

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
      unitWeight: log.unit_weight ?? prepare.value.cold_heading_unit_weight ?? null,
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
- Only files matching these patterns are included: app/Http/Controllers/Api/Work/WorkController.php, app/Http/Controllers/Api/Work/WorkAmendmentController.php, app/Models/WorkDeleteLog.php, app/Models/WorkDeleteLogUser.php, database/migrations/2026_09_09_000001_drop_user_id_from_work_delete_logs_table.php, database/migrations/2026_09_09_000002_create_work_delete_log_users_table.php
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
app/
  Http/
    Controllers/
      Api/
        Work/
          WorkAmendmentController.php
          WorkController.php
  Models/
    WorkDeleteLog.php
    WorkDeleteLogUser.php
database/
  migrations/
    2026_09_09_000001_drop_user_id_from_work_delete_logs_table.php
    2026_09_09_000002_create_work_delete_log_users_table.php
```

# Files

## File: app/Models/WorkDeleteLog.php
```php
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

/**
 * ADR-0006：只限這張表跟 WorkDeleteLogUser 引入 Eloquent，供稽核報表
 * with('users') 預載查詢。專案其餘 webapp 資料表一律走 DB::table()，
 * 不代表要跟進遷移。
 */
class WorkDeleteLog extends Model
{
    protected $connection = 'webapp';

    protected $table = 'work_delete_logs';

    public $timestamps = false;

    protected $fillable = [
        'work_id',
        'task_id',
        'schedule_id',
        'work_order_id',
        'batch_no',
        'machine',
        'reason',
        'reason_note',
        'deleted_at',
    ];

    public function users(): HasMany
    {
        return $this->hasMany(WorkDeleteLogUser::class);
    }
}
```

## File: app/Models/WorkDeleteLogUser.php
```php
<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class WorkDeleteLogUser extends Model
{
    protected $connection = 'webapp';

    protected $table = 'work_delete_log_users';

    const UPDATED_AT = null;

    protected $fillable = [
        'work_delete_log_id',
        'user_id',
        'created_at',
    ];

    public function workDeleteLog(): BelongsTo
    {
        return $this->belongsTo(WorkDeleteLog::class);
    }
}
```

## File: database/migrations/2026_09_09_000001_drop_user_id_from_work_delete_logs_table.php
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * ADR-0006：連坐名單改記 work_delete_log_users（一對多），這個單一欄位
     * 語意上不再成立（現場可能同時多人在場，不是單一操作者）。
     */
    public function up(): void
    {
        Schema::connection('webapp')->table('work_delete_logs', function (Blueprint $table) {
            $table->dropIndex(['user_id', 'deleted_at']);
            $table->dropColumn('user_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::connection('webapp')->table('work_delete_logs', function (Blueprint $table) {
            $table->unsignedBigInteger('user_id')->nullable()->after('machine');
        });

        Schema::connection('webapp')->table('work_delete_logs', function (Blueprint $table) {
            $table->index(['user_id', 'deleted_at']);
        });
    }
};
```

## File: database/migrations/2026_09_09_000002_create_work_delete_log_users_table.php
```php
<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     *
     * ADR-0006：中斷任務要記錄「當下全體在場 QR 人員」，不是單一操作者
     * （現場懲處是機台掛了誰就連坐）。一筆 work_delete_logs 對多筆此表。
     * 不建 DB 層外鍵，比照 work_delete_logs 自己的既有慣例。
     */
    public function up(): void
    {
        Schema::connection('webapp')->create('work_delete_log_users', function (Blueprint $table) {
            $table->id();
            $table->unsignedBigInteger('work_delete_log_id');
            $table->unsignedBigInteger('user_id');
            $table->timestamp('created_at')->nullable();

            $table->index('work_delete_log_id');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::connection('webapp')->dropIfExists('work_delete_log_users');
    }
};
```

## File: app/Http/Controllers/Api/Work/WorkAmendmentController.php
```php
<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

use App\Http\Controllers\Api\Tiptop\AvailableHeatNoController;
use Carbon\Carbon;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\DB;

class WorkAmendmentController extends Controller
{
    private const TARGET_TYPE_WORK = 'work';
    private const TARGET_TYPE_WORK_PERSONAL = 'work_personal';

    private const ACTION_BACKFILL = 'backfill';
    private const ACTION_TIME_RANGE_EDIT = 'time_range_edit';
    private const ACTION_FINE_DRAWN_EDIT = 'fine_drawn_edit';
    private const ACTION_DELETE = 'delete';

    /**
     * 前端 multiselect 的爐號選項來自 available-heat-no，但那只是 UI 限制——直接呼叫
     * 這支 API 的人可以送任意字串，前端驗證形同虛設。這裡用 task_id 反查該拆單自己
     * 的工單號碼（schedules.work_order_id，即 sfb01），跟 AvailableHeatNoController
     * 同一套查詢邏輯重新比對一次，比對不分大小寫，任何一個爐號不在合法清單內就 422。
     */
    private function assertFineDrawnHeatNosValid(int $taskId, array $heatNos): void
    {
        $workOrderNo = DB::connection('webapp')
            ->table('tasks')
            ->join('schedules', 'schedules.id', '=', 'tasks.schedule_id')
            ->where('tasks.id', $taskId)
            ->value('schedules.work_order_id');

        $validHeatNos = AvailableHeatNoController::query($workOrderNo)
            ->get()
            ->pluck('heat_no')
            ->map(fn ($heatNo) => strtoupper($heatNo))
            ->all();

        foreach ($heatNos as $heatNo) {
            if (! in_array(strtoupper($heatNo), $validHeatNos, true)) {
                abort(422, "爐號 {$heatNo} 不屬於這筆工單（{$workOrderNo}）的合法清單");
            }
        }
    }

    /**
     * 補報工：針對已結束但漏報的生產區間，手動建立一筆完整報工資料（work + work_personals），
     * 純寫歷史資料、不開新 Work，並記錄一筆 work_amendments（action=backfill）。
     */
    public function backfill(Request $request)
    {
        $validated = $request->validate([
            'task_id' => 'required|integer|exists:webapp.tasks,id',
            'start_time' => 'required|date',
            'end_time' => 'required|date|after:start_time',
            'machine' => 'nullable|string',
            'start_quantity' => 'nullable|integer',
            'end_quantity' => 'nullable|integer',
            'ok_quantity' => 'nullable|integer',
            'gross_production_weight' => 'nullable|numeric',
            'large_drum' => 'nullable|integer',
            'medium_drum' => 'nullable|integer',
            'small_drum' => 'nullable|integer',
            'personnel' => 'required|array|min:1',
            'personnel.*.user_id' => 'required|integer|exists:webapp.users,id',
            'personnel.*.start_time' => 'nullable|date',
            'personnel.*.end_time' => 'nullable|date',
            'fine_drawn_work_orders' => 'nullable|array',
            'fine_drawn_work_orders.*' => 'string',
            'fine_drawn_heat_nos' => 'nullable|array',
            'fine_drawn_heat_nos.*' => 'string',
        ]);

        foreach ($validated['personnel'] as $person) {
            if (! empty($person['start_time']) && ! empty($person['end_time'])
                && Carbon::parse($person['end_time'])->lte(Carbon::parse($person['start_time']))) {
                abort(422, 'personnel 的 end_time 須晚於 start_time');
            }
        }

        if (Carbon::parse($validated['end_time'])->gt(now())) {
            abort(422, 'end_time 不得晚於現在時間');
        }

        $inProgressWork = DB::connection('webapp')
            ->table('works')
            ->where('task_id', $validated['task_id'])
            ->whereNull('end_time')
            ->first();

        if ($inProgressWork && Carbon::parse($validated['end_time'])->gt(Carbon::parse($inProgressWork->start_time))) {
            abort(422, 'end_time 不得晚於同一 Task 進行中 Work 的 start_time');
        }

        if (! empty($validated['fine_drawn_heat_nos'])) {
            $this->assertFineDrawnHeatNosValid($validated['task_id'], $validated['fine_drawn_heat_nos']);
        }

        $workId = null;

        DB::connection('webapp')->transaction(function () use ($validated, &$workId) {
            $workId = DB::connection('webapp')->table('works')->insertGetId([
                'task_id' => $validated['task_id'],
                'start_time' => $validated['start_time'],
                'end_time' => $validated['end_time'],
                'machine' => $validated['machine'] ?? null,
                'start_quantity' => $validated['start_quantity'] ?? null,
                'end_quantity' => $validated['end_quantity'] ?? null,
                'ok_quantity' => $validated['ok_quantity'] ?? null,
                'gross_production_weight' => $validated['gross_production_weight'] ?? null,
                'large_drum' => $validated['large_drum'] ?? null,
                'medium_drum' => $validated['medium_drum'] ?? null,
                'small_drum' => $validated['small_drum'] ?? null,
                'fine_drawn_work_orders' => isset($validated['fine_drawn_work_orders'])
                    ? json_encode($validated['fine_drawn_work_orders'])
                    : null,
                'fine_drawn_heat_nos' => isset($validated['fine_drawn_heat_nos'])
                    ? json_encode($validated['fine_drawn_heat_nos'])
                    : null,
                'created_by' => auth()->id(),
                'created_at' => now(),
            ]);

            foreach ($validated['personnel'] as $person) {
                DB::connection('webapp')->table('work_personals')->insert([
                    'work_id' => $workId,
                    'user_id' => $person['user_id'],
                    'start_time' => $person['start_time'] ?? $validated['start_time'],
                    'end_time' => $person['end_time'] ?? $validated['end_time'],
                    'created_at' => now(),
                ]);
            }

            DB::connection('webapp')->table('work_amendments')->insert([
                'action' => self::ACTION_BACKFILL,
                'target_type' => self::TARGET_TYPE_WORK,
                'target_id' => $workId,
                'field' => null,
                'old_value' => null,
                'new_value' => json_encode($validated),
                'user_id' => auth()->id(),
                'created_at' => now(),
            ]);
        });

        return $this->showWork($workId);
    }

    /**
     * mes/ 後台手動刪除（真登入，見 ADR-0006）：記一筆 work_amendments（action=delete），
     * old_value 存刪除前快照、new_value 沒有值可言、field 為整列刪除不是單欄位異動。
     * `FOR UPDATE NOWAIT` 鎖來源 Work：跟 WorkController::shiftChange() 同一套雙重提交防呆，
     * 撞鎖轉 409，不讓兩個併發的刪除請求都插入 amendment 造成重複稽核紀錄。
     */
    public function deleteWork(string $work)
    {
        try {
            DB::connection('webapp')->transaction(function () use ($work) {
                $locked = DB::connection('webapp')
                    ->select('SELECT id FROM works WHERE id = ? FOR UPDATE NOWAIT', [$work]);

                if (! $locked) {
                    abort(404);
                }

                $snapshot = DB::connection('webapp')
                    ->table('works')
                    ->leftJoin('tasks', 'works.task_id', '=', 'tasks.id')
                    ->leftJoin('schedules', 'tasks.schedule_id', '=', 'schedules.id')
                    ->leftJoin('hr_tw.sfb_file', 'schedules.work_order_id', '=', 'sfb_file.sfb01')
                    ->where('works.id', $work)
                    ->select([
                        'works.machine',
                        'tasks.id as task_id',
                        'sfb_file.ta_sfb001 as batch_no',
                        'schedules.id as schedule_id',
                        'schedules.work_order_id',
                    ])
                    ->first();

                DB::connection('webapp')->table('work_amendments')->insert([
                    'action' => self::ACTION_DELETE,
                    'target_type' => self::TARGET_TYPE_WORK,
                    'target_id' => $work,
                    'field' => null,
                    'old_value' => json_encode([
                        'machine' => $snapshot->machine ?? null,
                        'task_id' => $snapshot->task_id ?? null,
                        'schedule_id' => $snapshot->schedule_id ?? null,
                        'work_order_id' => $snapshot->work_order_id ?? null,
                        'batch_no' => $snapshot->batch_no ?? null,
                    ]),
                    'new_value' => null,
                    'user_id' => auth()->id(),
                    'created_at' => now(),
                ]);

                DB::connection('webapp')->table('works')->where('id', $work)->delete();
            });
        } catch (QueryException $e) {
            //! 同 WorkController::shiftChange()：yajra/laravel-oci8 撞 NOWAIT 鎖時
            //! 實測看到的是 ORA-01002（fetch out of sequence），不是穩定的 ORA-00054
            if (str_contains($e->getMessage(), 'ORA-00054') || str_contains($e->getMessage(), 'ORA-01002')) {
                abort(409, '這筆 Work 正在被另一個請求處理中，請稍後再試');
            }

            throw $e;
        }
    }

    /**
     * 改報工時間範圍（Work 層級）：修改指定 work 的 start_time/end_time；進行中（end_time 為 NULL）的
     * Work 一律拒絕；每個實際變更的欄位各記錄一筆 work_amendments（target_type=work）。
     */
    public function updateWorkTime(Request $request, string $work)
    {
        $validated = $request->validate([
            'start_time' => 'nullable|date',
            'end_time' => 'nullable|date',
        ]);

        if (! $request->filled('start_time') && ! $request->filled('end_time')) {
            abort(422, 'start_time、end_time 至少需提供一項');
        }

        $existingWork = DB::connection('webapp')->table('works')->where('id', $work)->first();

        if (! $existingWork) {
            abort(404);
        }

        if (is_null($existingWork->end_time)) {
            abort(422, '進行中的報工無法修改時間');
        }

        $changes = $this->collectTimeChanges($existingWork, $validated);
        $this->assertChronological($existingWork, $changes);

        DB::connection('webapp')->transaction(function () use ($changes, $work) {
            $this->recordAmendments(self::ACTION_TIME_RANGE_EDIT, self::TARGET_TYPE_WORK, $work, $changes);

            if (! empty($changes)) {
                DB::connection('webapp')
                    ->table('works')
                    ->where('id', $work)
                    ->update($this->changesToUpdatePayload($changes));
            }
        });

        return $this->showWork($work);
    }

    /**
     * 精抽工單/爐號事後編輯（Work 層級）：修改指定 work 的 fine_drawn_work_orders/fine_drawn_heat_nos；
     * 進行中（end_time 為 NULL）的 Work 一律拒絕；爐號沿用 backfill 的合法性驗證；每個實際
     * 變更的欄位各記錄一筆 work_amendments（action=fine_drawn_edit，target_type=work）。
     */
    public function updateFineDrawn(Request $request, string $work)
    {
        $validated = $request->validate([
            'fine_drawn_work_orders' => 'nullable|array',
            'fine_drawn_work_orders.*' => 'string',
            'fine_drawn_heat_nos' => 'nullable|array',
            'fine_drawn_heat_nos.*' => 'string',
        ]);

        $existingWork = DB::connection('webapp')->table('works')->where('id', $work)->first();

        if (! $existingWork) {
            abort(404);
        }

        if (is_null($existingWork->end_time)) {
            abort(422, '進行中的報工無法修改時間');
        }

        if (! empty($validated['fine_drawn_heat_nos'])) {
            if (is_null($existingWork->task_id)) {
                abort(422, '這筆報工沒有關聯的 Task，無法驗證精抽爐號合法性');
            }

            $this->assertFineDrawnHeatNosValid((int) $existingWork->task_id, $validated['fine_drawn_heat_nos']);
        }

        $changes = $this->collectFineDrawnChanges($existingWork, $validated);

        DB::connection('webapp')->transaction(function () use ($changes, $work) {
            $this->recordAmendments(self::ACTION_FINE_DRAWN_EDIT, self::TARGET_TYPE_WORK, $work, $changes);

            if (! empty($changes)) {
                DB::connection('webapp')
                    ->table('works')
                    ->where('id', $work)
                    ->update($this->changesToUpdatePayload($changes));
            }
        });

        return $this->showWork($work);
    }

    /**
     * 改報工時間範圍（人員層級）：修改指定 work_personal 的 start_time/end_time；業務規則檢查該
     * work_personal 所屬 work 的 end_time 是否已結案（需 join works）；進行中一律拒絕；每個實際
     * 變更的欄位各記錄一筆 work_amendments（target_type=work_personal）。
     */
    public function updateWorkPersonalTime(Request $request, string $work_personal)
    {
        $validated = $request->validate([
            'start_time' => 'nullable|date',
            'end_time' => 'nullable|date',
        ]);

        if (! $request->filled('start_time') && ! $request->filled('end_time')) {
            abort(422, 'start_time、end_time 至少需提供一項');
        }

        $existingWorkPersonal = DB::connection('webapp')
            ->table('work_personals')
            ->join('works', 'work_personals.work_id', '=', 'works.id')
            ->where('work_personals.id', $work_personal)
            ->select('work_personals.*', 'works.end_time as work_end_time')
            ->first();

        if (! $existingWorkPersonal) {
            abort(404);
        }

        if (is_null($existingWorkPersonal->work_end_time)) {
            abort(422, '所屬報工仍在進行中，無法修改人員時間');
        }

        $changes = $this->collectTimeChanges($existingWorkPersonal, $validated);
        $this->assertChronological($existingWorkPersonal, $changes);

        DB::connection('webapp')->transaction(function () use ($changes, $work_personal) {
            $this->recordAmendments(self::ACTION_TIME_RANGE_EDIT, self::TARGET_TYPE_WORK_PERSONAL, $work_personal, $changes);

            if (! empty($changes)) {
                DB::connection('webapp')
                    ->table('work_personals')
                    ->where('id', $work_personal)
                    ->update($this->changesToUpdatePayload($changes));
            }
        });

        return [
            'data' => DB::connection('webapp')
                ->table('work_personals')
                ->where('id', $work_personal)
                ->first(),
        ];
    }

    /**
     * 比對 start_time/end_time 請求值與現有紀錄，只回傳實際有變動的欄位。
     */
    private function collectTimeChanges(object $existing, array $validated): array
    {
        $changes = [];

        foreach (['start_time', 'end_time'] as $field) {
            if (! array_key_exists($field, $validated) || is_null($validated[$field])) {
                continue;
            }

            $newValue = $validated[$field];
            $oldValue = $existing->$field;

            if (is_null($oldValue) || ! Carbon::parse($newValue)->eq(Carbon::parse($oldValue))) {
                $changes[$field] = ['old' => $oldValue, 'new' => $newValue];
            }
        }

        return $changes;
    }

    /**
     * 合併變更後的 start_time/end_time 若形成 end <= start 的倒置區間，拒絕更新。
     */
    private function assertChronological(object $existing, array $changes): void
    {
        $startTime = $changes['start_time']['new'] ?? $existing->start_time;
        $endTime = $changes['end_time']['new'] ?? $existing->end_time;

        if ($startTime && $endTime && Carbon::parse($endTime)->lte(Carbon::parse($startTime))) {
            abort(422, 'end_time 須晚於 start_time');
        }
    }

    /**
     * 比對 fine_drawn_work_orders/fine_drawn_heat_nos 請求值與現有 JSON 字串，只回傳實際有變動的欄位。
     */
    private function collectFineDrawnChanges(object $existing, array $validated): array
    {
        $changes = [];

        foreach (['fine_drawn_work_orders', 'fine_drawn_heat_nos'] as $field) {
            if (! array_key_exists($field, $validated)) {
                continue;
            }

            $newValue = is_null($validated[$field]) ? null : json_encode($validated[$field]);
            $oldValue = $existing->$field;

            if ($newValue !== $oldValue) {
                $changes[$field] = ['old' => $oldValue, 'new' => $newValue];
            }
        }

        return $changes;
    }

    private function recordAmendments(string $action, string $targetType, string $targetId, array $changes): void
    {
        foreach ($changes as $field => $change) {
            DB::connection('webapp')->table('work_amendments')->insert([
                'action' => $action,
                'target_type' => $targetType,
                'target_id' => $targetId,
                'field' => $field,
                'old_value' => $change['old'],
                'new_value' => $change['new'],
                'user_id' => auth()->id(),
                'created_at' => now(),
            ]);
        }
    }

    private function changesToUpdatePayload(array $changes): array
    {
        $payload = array_map(fn ($change) => $change['new'], $changes);
        $payload['updated_at'] = now();

        return $payload;
    }

    private function showWork(string $workId)
    {
        $work = DB::connection('webapp')->table('works')->where('id', $workId)->first();

        $personnel = DB::connection('webapp')
            ->table('work_personals')
            ->select('work_personals.*', 'users.code', 'users.name')
            ->leftJoin('users', 'work_personals.user_id', '=', 'users.id')
            ->where('work_id', $workId)
            ->get();

        $work->work_personals = $personnel;

        return [
            'data' => $work,
        ];
    }
}
```

## File: app/Http/Controllers/Api/Work/WorkController.php
```php
<?php

namespace App\Http\Controllers\Api\Work;

use App\Http\Controllers\Controller;
use Illuminate\Http\Request;

use App\Models\WorkDeleteLog;
use Illuminate\Database\QueryException;
use Illuminate\Support\Str;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

use Illuminate\Support\Facades\Log;

class WorkController extends Controller
{
    private const DELETE_REASONS = [
        'equipmentFailure',
        'lackOfMold',
        'lackOfMaterial',
        'adjustMold',
        'noOrders',
        'sample',
        'waitRolling',
        'firstSample',
        'triangular',
        'other',
    ];

    private const TASK_STATUS_INTERRUPTED = 'I';

    /**
     * Display a listing of the resource.
     */
    public function index()
    {
        $query = DB::connection('webapp')
            ->table('works')
            ->leftJoin('tasks', 'works.task_id', '=', 'tasks.id')
            ->when(request()->filled('filter'), function ($query) {
                $filters = explode(',', request('filter'));

                foreach ($filters as $filter) {
                    [$field, $value] = explode(':', $filter);

                    $query->where($field, $value);
                }

                return $query;
            })
            ->when(request()->filled('sort'), function ($query) {
                $sorts = explode(',', request('sort'));

                foreach ($sorts as $sortColumn) {
                    $sortDirection = Str::startsWith($sortColumn, '-') ? 'DESC' : 'ASC';
                    $sortColumn = ltrim($sortColumn, '-');

                    $query->orderBy($sortColumn, $sortDirection);
                }

                return $query;
            })
            ->get();

        foreach ($query as $item) {
            $item->fine_drawn_work_orders = $item->fine_drawn_work_orders ? json_decode($item->fine_drawn_work_orders) : null;
            $item->fine_drawn_heat_nos = $item->fine_drawn_heat_nos ? json_decode($item->fine_drawn_heat_nos) : null;
        }

        return [
            'data' => $query
        ];
    }

    /**
     * Store a newly created resource in storage.
     */
    public function store(Request $request)
    {
        $all = $request->all();

        $all['created_at'] = date('Y-m-d H:i:s');
        $all['start_time'] = date('Y-m-d H:i:s');

        $id = DB::connection('webapp')
            ->table('works')
            ->insertGetId($all);

        return $this->show($id);
    }

    /**
     * Display the specified resource.
     */
    public function show(string $id)
    {
        $query = DB::connection('webapp')
            ->table('works')
            ->where('works.id', $id)
            ->first();

        $query->fine_drawn_work_orders = $query->fine_drawn_work_orders ? json_decode($query->fine_drawn_work_orders) : null;
        $query->fine_drawn_heat_nos = $query->fine_drawn_heat_nos ? json_decode($query->fine_drawn_heat_nos) : null;

        return [
            'data' => $query
        ];
    }

    /**
     * Update the specified resource in storage.
     */
    public function update(Request $request, string $id)
    {
        $all = $request->all();

        $all['updated_at'] = date('Y-m-d H:i:s');

        if ($request->has('end_time') && $all['end_time'] === 'Y') {
            $all['end_time'] = date('Y-m-d H:i:s');
        }
        
        DB::connection('webapp')
            ->table('works')
            ->where('works.id', $id)
            ->update($all);

        return $this->show($id);
    }

    /**
     * Remove the specified resource from storage.
     */
    /**
     * 換班（無 reason）完全不寫 work_delete_logs，靠後端 Transaction 保證一致性，
     * 不依賴前端補償（ADR-0006）。有 reason 才是中斷任務，才需要留痕。
     * `FOR UPDATE NOWAIT` 鎖來源 Work：同一筆 Work 被兩個分頁同時觸發中斷任務，
     * 沒鎖時第二個請求會在第一個已 commit 刪除後才查 snapshot，撈到空快照
     * 卻仍照樣寫入一筆 work_delete_logs（現場實測踩到，見 issue #68 後續追蹤）。
     */
    public function destroy(Request $request, string $id)
    {
        $request->validate([
            'reason' => ['nullable', Rule::in(self::DELETE_REASONS)],
            'reason_note' => ['required_if:reason,other', 'nullable', 'string', 'max:255'],
            'present_user_ids' => ['nullable', 'array'],
            'present_user_ids.*' => ['integer'],
        ]);

        try {
            DB::connection('webapp')->transaction(function () use ($request, $id) {
                $locked = DB::connection('webapp')
                    ->select('SELECT id FROM works WHERE id = ? FOR UPDATE NOWAIT', [$id]);

                if (! $locked) {
                    abort(404);
                }

                $snapshot = DB::connection('webapp')
                    ->table('works')
                    ->leftJoin('tasks', 'works.task_id', '=', 'tasks.id')
                    ->leftJoin('schedules', 'tasks.schedule_id', '=', 'schedules.id')
                    ->leftJoin('hr_tw.sfb_file', 'schedules.work_order_id', '=', 'sfb_file.sfb01')
                    ->where('works.id', $id)
                    ->select([
                        'works.machine',
                        'tasks.id as task_id',
                        'sfb_file.ta_sfb001 as batch_no',
                        'schedules.id as schedule_id',
                        'schedules.work_order_id',
                    ])
                    ->first();

                // filled()，非 has()：空字串視同無 reason，避免換班誤觸留痕
                if ($request->filled('reason')) {
                    $log = WorkDeleteLog::create([
                        'work_id' => $id,
                        'task_id' => $snapshot->task_id ?? null,
                        'schedule_id' => $snapshot->schedule_id ?? null,
                        'work_order_id' => $snapshot->work_order_id ?? null,
                        'batch_no' => $snapshot->batch_no ?? null,
                        'machine' => $snapshot->machine ?? null,
                        'reason' => $request->input('reason'),
                        'reason_note' => $request->input('reason_note'),
                        'deleted_at' => date('Y-m-d H:i:s'),
                    ]);

                    // 連坐名單：現場懲處看機台掛了誰就一起連坐，名單可為空，不擋刪除操作
                    $log->users()->createMany(
                        array_map(
                            fn ($userId) => ['user_id' => $userId, 'created_at' => now()],
                            $request->input('present_user_ids', [])
                        )
                    );

                    if ($snapshot->task_id ?? null) {
                        DB::connection('webapp')
                            ->table('tasks')
                            ->where('id', $snapshot->task_id)
                            ->update(['status' => self::TASK_STATUS_INTERRUPTED]);
                    }
                }

                DB::connection('webapp')
                    ->table('works')
                    ->where('works.id', $id)
                    ->delete();
            });
        } catch (QueryException $e) {
            //! 同 shiftChange()：yajra/laravel-oci8 撞 NOWAIT 鎖時實測看到的是
            //! ORA-01002（fetch out of sequence），不是穩定的 ORA-00054
            if (str_contains($e->getMessage(), 'ORA-00054') || str_contains($e->getMessage(), 'ORA-01002')) {
                abort(409, '這筆 Work 正在被另一個請求處理中，請稍後再試');
            }

            throw $e;
        }
    }

    /**
     * 換班：刪舊 Work＋建新 Work＋關閉出站人員＋綁定進站人員，單一 Transaction 完成
     * （取代原本前端四支獨立 API 呼叫，見 laravel ADR-0006 後續票）。
     * `FOR UPDATE NOWAIT` 鎖來源 Work：同一筆 Work 同時被兩個換班請求搶，
     * 第二個立刻拿到 ORA-00054 轉 409，不讓 PHP-FPM worker 卡著空等鎖。
     */
    public function shiftChange(Request $request, string $id)
    {
        $validated = $request->validate([
            'outgoing_work_personal_ids' => ['nullable', 'array'],
            'outgoing_work_personal_ids.*' => ['integer'],
            'incoming_user_ids' => ['nullable', 'array'],
            'incoming_user_ids.*' => ['integer'],
        ]);

        $outgoingIds = $validated['outgoing_work_personal_ids'] ?? [];
        $incomingUserIds = $validated['incoming_user_ids'] ?? [];

        try {
            // Orchestrator：驗證→鎖→搬舊資料→寫新資料，依序線性執行、無分支迴圈，
            // 圈複雜度低，故不強拆成每個只呼叫一次的私有方法（見 core-coding-style.md
            // 「函數複雜度」的 orchestrator 例外）；Guard Clause 前置條件仍拆出獨立方法。
            $newWorkId = DB::connection('webapp')->transaction(function () use ($id, $outgoingIds, $incomingUserIds) {
                $oldWork = $this->lockWorkForShiftChange($id);
                $this->assertOutgoingIdsBelongToWork($outgoingIds, $id);

                if (! empty($outgoingIds)) {
                    DB::connection('webapp')
                        ->table('work_personals')
                        ->whereIn('id', $outgoingIds)
                        ->update(['end_time' => now(), 'updated_at' => now()]);
                }

                DB::connection('webapp')->table('works')->where('id', $id)->delete();

                $newWorkId = DB::connection('webapp')->table('works')->insertGetId([
                    'task_id' => $oldWork->task_id,
                    'machine' => $oldWork->machine,
                    'start_time' => now(),
                    'created_at' => now(),
                ]);

                foreach ($incomingUserIds as $userId) {
                    DB::connection('webapp')->table('work_personals')->insert([
                        'work_id' => $newWorkId,
                        'user_id' => $userId,
                        'start_time' => now(),
                        'created_at' => now(),
                    ]);
                }

                return $newWorkId;
            });
        } catch (QueryException $e) {
            //! yajra/laravel-oci8 對 NOWAIT 撞鎖不是穩定回 ORA-00054，
            //! 實測透過這個驅動的 fetch cycle 會冒出 ORA-01002（fetch out of sequence）
            //! 才是這裡真正看到的訊息，兩種都要接住
            if (str_contains($e->getMessage(), 'ORA-00054') || str_contains($e->getMessage(), 'ORA-01002')) {
                abort(409, '這筆 Work 正在被另一個換班請求處理中，請稍後再試');
            }

            throw $e;
        }

        return $this->show($newWorkId);
    }

    private function lockWorkForShiftChange(string $id): object
    {
        $oldWork = DB::connection('webapp')
            ->select('SELECT * FROM works WHERE id = ? FOR UPDATE NOWAIT', [$id]);
        $oldWork = $oldWork[0] ?? null;

        if (! $oldWork) {
            abort(404, '換班的來源 Work 不存在或已被其他請求處理完畢');
        }

        return $oldWork;
    }

    // 防呆：outgoing 名單必須真的屬於這筆 Work，避免前端拿到過期快照
    // 誤把別筆 Work 的人員關閉出站
    private function assertOutgoingIdsBelongToWork(array $outgoingIds, string $id): void
    {
        $mismatched = DB::connection('webapp')
            ->table('work_personals')
            ->whereIn('id', $outgoingIds)
            ->where('work_id', '!=', $id)
            ->exists();

        if ($mismatched) {
            abort(422, 'outgoing_work_personal_ids 含有不屬於這筆 Work 的人員');
        }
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
- Only files matching these patterns are included: src/views/maintain/WorkStatus.vue, CONTEXT.md
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
src/
  views/
    maintain/
      WorkStatus.vue
CONTEXT.md
```

# Files

## File: CONTEXT.md
```markdown
# MES / 生產現場管理網域

生管、現場廠務用來查詢工單製程進度、編輯已建立報工紀錄的後台網域。與 `work/`（現場報工系統）共用同一組後端資料表（Work／Task），`work/CONTEXT.md` 是這兩個 context 共同語彙的來源，本檔案只補充 `mes/` 這邊新增或延伸的概念，不重複定義已存在的詞。

## Language

**已結案 (Closed)**:
`end_time` 有值的 Work，即 `work/CONTEXT.md` 定義的「報工記錄」。與「進行中」（`end_time IS NULL`）互斥。事後修改型操作（時間區間修正、精抽工單/爐號編輯）一律只能對已結案的 Work 生效，進行中的 Work 拒絕修改——這條規則先在 `updateWorkTime` 成立，後續新增的事後編輯功能延用同一條件。
_Avoid_: 完工（Task 層級的終態語意，跟 Work 的已結案是不同層級的概念，見 `work/CONTEXT.md` 的 Work 定義）

**精抽工單 (Fine-Drawn Work Order)**:
A01（打頭）站專屬欄位（`fine_drawn_work_orders`），紀錄這筆 Work 用到的精抽站 ERP 工單號碼，可複選。資料來源是 ERP `SFB_FILE`，透過 `/tiptop/work-order-autocomplete` 關鍵字查詢，不是自由輸入。

**精抽爐號 (Fine-Drawn Heat No)**:
A01 站專屬欄位（`fine_drawn_heat_nos`），紀錄這筆 Work 用到的原料爐號，可複選。合法值綁定「這張工單」（`schedules.work_order_id`），必須通過 `/tiptop/available-heat-no` 查詢到的清單比對（不分大小寫）才能送出，後端 `assertFineDrawnHeatNosValid` 是唯一事實來源，前端 multiselect 選項只是輔助，不能取代這道驗證。

**後台手動刪除 (Backoffice Manual Delete)**:
`WorkStatus.vue` 的刪除操作，打 `DELETE /work/work-amendment/work/{work}`（`WorkAmendmentController::deleteWork()`），非 `work/` 現場中斷任務／換班共用的 `DELETE /work/work/{id}`。寫入 `work_amendments` 一筆（`action=delete`，`old_value` 為刪除前快照，`new_value=null`），走既有 `auth:sanctum` 保護，不留刪除原因欄位。與 `work/CONTEXT.md`「中斷任務」詞條的 `work_delete_logs`／連坐名單子表是兩張不同稽核表，服務不同呼叫者。
```

## File: src/views/maintain/WorkStatus.vue
```vue
<script setup>
import axios from "axios";
import { useToast } from "bootstrap-vue-next";
import { computed, inject, nextTick, onMounted, onUnmounted, ref } from "vue";
import Multiselect from "vue-multiselect";

import { useResizableColumns } from "@/components/useResizableColumns";

import { findInProgressWork, findLastCompletedWork, parseJsonField } from "./useBackfillDefaults";
import { buildBackfillSchema, buildTimeEditSchema } from "./useBackfillSchema";

const { create } = useToast();
const $dayjs = inject("$dayjs");

const STATUS_OPTIONS = [
  { value: null, text: "未生產" },
  { value: "P", text: "生產中（進站未出站）" },
  { value: "I", text: "已中斷（已生產但未完工）" },
  { value: "Y", text: "已完工" },
];

// pill 樣式空間有限，主表格狀態欄用短版文字（拿掉括號內說明），選單仍是同一組
// 語意，只是顯示文字改短，避免關閉狀態下 <select> 顯示長文字被裁切、蓋到箭頭圖示
const STATUS_OPTIONS_SHORT = STATUS_OPTIONS.map(({ value, text }) => ({
  value,
  text: text.replace(/（.*）$/, ""),
}));

const searchKeyword = ref(null);
const resources = ref({
  items: [],
});
const machinesCache = ref({});

// 不同作業編號的工作紀錄表欄位組合不同（WORK_FIELDS_BY_OPERATION），排列不該互相覆蓋，
// 故 useResizableColumns 的 tableKey 併入 operation_number；同作業編號的工作紀錄表
// （含同批次多個拆單分組出的多個小表格）共用同一個 composable instance，用 Map 快取避免重複建立
const workColumnsCache = new Map();

const BACKFILL_FIELD_LABELS = {
  start_quantity: "起始數量",
  end_quantity: "終止數量",
  ok_quantity: "生產數量",
  gross_production_weight: "生產毛重 KG",
  small_drum: "小桶 10KG",
  medium_drum: "中桶 53KG",
  large_drum: "大桶 79KG",
};

// 依作業編號決定補報工 Modal 顯示哪些生產欄位，沿用 onWorkDetailsChange 對各站別欄位的分組方式：
// A01 用起訖數量算生產數量；B01/C01/E01/F01 站沒有起訖數量欄位，生產數量直接輸入。
// 未知站別一律用「無起訖數量」這個較保守的欄位集合，避免顯示跟該站無關的欄位
const BACKFILL_FIELDS_WITH_START_END_QUANTITY = [
  "start_quantity",
  "end_quantity",
  "gross_production_weight",
  "small_drum",
  "medium_drum",
  "large_drum",
  "machine",
];
const BACKFILL_FIELDS_WITH_OK_QUANTITY = [
  "ok_quantity",
  "gross_production_weight",
  "small_drum",
  "medium_drum",
  "large_drum",
  "machine",
];
const BACKFILL_FIELDS_BY_OPERATION = {
  A01: BACKFILL_FIELDS_WITH_START_END_QUANTITY,
  B01: BACKFILL_FIELDS_WITH_OK_QUANTITY,
  C01: BACKFILL_FIELDS_WITH_OK_QUANTITY,
  E01: BACKFILL_FIELDS_WITH_OK_QUANTITY,
  F01: BACKFILL_FIELDS_WITH_OK_QUANTITY,
};
const DEFAULT_BACKFILL_FIELDS = BACKFILL_FIELDS_WITH_OK_QUANTITY;

function defaultBackfillForm() {
  return {
    start_time: null,
    end_time: null,
    machineObject: null,
    start_quantity: null,
    end_quantity: null,
    ok_quantity: null,
    gross_production_weight: null,
    small_drum: null,
    medium_drum: null,
    large_drum: null,
    fine_drawn_work_orders: [],
    fine_drawn_heat_nos: [],
  };
}

const backfillModal = ref({
  show: false,
  taskId: null,
  scheduleId: null,
  sfb01: null,
  operationNumber: null,
  inProgressStartTime: null,
  machines: [],
  heatNoOptions: [],
  form: defaultBackfillForm(),
  personnel: [],
  personnelKeyword: null,
  personnelOptions: [],
  errorMessage: null,
});

const BACKFILL_FIELD_UNITS = {
  start_quantity: "PCS",
  end_quantity: "PCS",
  ok_quantity: "PCS",
  gross_production_weight: "KG",
  small_drum: "桶",
  medium_drum: "桶",
  large_drum: "桶",
};

const backfillFieldKeys = computed(
  () => BACKFILL_FIELDS_BY_OPERATION[backfillModal.value.operationNumber] ?? DEFAULT_BACKFILL_FIELDS
);
const backfillNumericFields = computed(() =>
  backfillFieldKeys.value
    .filter((key) => key !== "machine")
    .map((key) => ({ key, label: BACKFILL_FIELD_LABELS[key], unit: BACKFILL_FIELD_UNITS[key] }))
);

// 進站/出站時間原本是兩個互不相關的欄位，看不出這次補報的是多長的工作時段；
// 即時算出時長讓現場人員送出前就能發現「出站時間打錯成隔天」之類的手誤，
// 不用等後端 zod 驗證噴錯才知道
const backfillDurationMinutes = computed(() => {
  const { start_time, end_time } = backfillModal.value.form;
  if (!start_time || !end_time) return null;
  return $dayjs(end_time).diff($dayjs(start_time), "minute");
});
// 超過 24 小時直接顯示「537 小時」不直覺，得心算除以 24 才知道是幾天；
// 改成天數 + 小時，讓補登跨日、跨週資料時一眼看出區間長度是否合理
const backfillDurationText = computed(() => {
  const minutes = backfillDurationMinutes.value;
  if (minutes === null) return "請填寫進站與出站時間";
  if (minutes < 0) return "出站時間早於進站時間";

  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const mins = minutes % 60;

  const parts = [];
  if (days > 0) parts.push(`${days} 天`);
  if (hours > 0) parts.push(`${hours} 小時`);
  if (mins > 0 || parts.length === 0) parts.push(`${mins} 分`);
  return `共 ${parts.join(" ")}`;
});
const backfillDurationInvalid = computed(
  () => backfillDurationMinutes.value !== null && backfillDurationMinutes.value < 0
);

// 欄位拖曳排序原本只有表頭（th）是 drop target，滑鼠稍微移進資料列（td）範圍就會
// 失去「正在拖到這一欄」的判定，體驗不好。這裡把每個欄位的 dropTargetHandlersFor
// 疊加進該欄所有 td 的 tdAttr，讓整欄（表頭 + 資料列）都能接住拖曳、放開就換位置；
// 原生 HTML5 drag 事件只在「有元素正被拖曳」時才觸發，不會跟 td 內原本的點擊／
// 輸入框互動衝突（draggable 屬性只掛在表頭，td 本身不能發起拖曳）
// tdAttr 只能給「靜態物件」，不能給函式：bootstrap-vue-next 內部 computedFields 會執行
// `{ ...getDataLabelAttr(props, label), ...f.tdAttr }`，如果 f.tdAttr 是函式，物件展開
// 語法對函式沒有作用（函式沒有自己的可列舉屬性），會把我們的函式整個丟掉、只留下空殼，
// 導致 tdAttr 完全沒生效。drop target 的 key 在編譯當下就已知（不需要每列的資料），
// 所以直接算成靜態物件即可；dragOverKey 的讀取寫在 map() 內、不是包在回傳的函式裡，
// 這樣它才會被 mainBodyFields 這個 computed 追蹤到，拖曳中 dragOverKey 變動才會重新算
function withDropTargetTdAttr(columns) {
  return computed(() =>
    columns.fields.value.map((field) => ({
      ...field,
      tdAttr: {
        ...columns.dropTargetHandlersFor(field.key),
        class: columns.dragOverKey.value === field.key ? "drop-target-cell" : undefined,
      },
    }))
  );
}

const DEFAULT_MAIN_FIELDS = [
  { key: "step", label: "工序", sortable: true, width: 90 },
  { key: "functions", label: "操作", width: 90 },
  { key: "operation", label: "作業編號", sortable: true, width: 160 },
  { key: "status", label: "狀態", sortable: true, width: 210 },
  { key: "ta_sfb001", label: "批號", sortable: true, width: 110 },
  { key: "sfb01", label: "工單號碼", sortable: true, width: 130 },
  { key: "sfb05", label: "產品編號", sortable: true, width: 145 },
  {
    key: "cold_heading_unit_weight",
    label: "單位重 g",
    tdClass: "text-end",
    sortable: true,
    width: 120,
  },
  {
    key: "sfb08",
    label: "生產重量 KG",
    tdClass: "text-end",
    sortable: true,
    width: 150,
  },
  {
    key: "ta_sfb014",
    label: "生產數量 PCS",
    tdClass: "text-end",
    sortable: true,
    width: 150,
  },
  { key: "summary", label: "累計統計", width: 260 },
];

const {
  fields,
  draggedKey: mainDraggedKey,
  dragOverKey: mainDragOverKey,
  dragOverSide: mainDragOverSide,
  resetColumns: resetMainColumns,
  dragHandleHandlersFor: mainDragHandleHandlersFor,
  dropTargetHandlersFor: mainDropTargetHandlersFor,
  startResize: startMainResize,
} = useResizableColumns("main", DEFAULT_MAIN_FIELDS);
const mainBodyFields = withDropTargetTdAttr({
  fields,
  dragOverKey: mainDragOverKey,
  dropTargetHandlersFor: mainDropTargetHandlersFor,
});

// 接管排序圖示：BTable 預設圖示是排在欄名文字後面的另一個元素，欄名一長或欄被拖窄
// 就會把圖示擠到看不到或跳行。改用 no-sortable-icon 關掉預設圖示，改在 #head() 裡
// 自己畫一個絕對定位的小箭頭疊在右側，不佔用 flex 版面內的任何空間
const mainSortBy = ref([]);
function mainSortOrderFor(key) {
  return mainSortBy.value?.find((sort) => sort.key === key)?.order;
}

// 依作業編號決定工作紀錄表要顯示哪些生產欄位：A01 多了精抽工單/爐號 + 起訖數量，
// 其餘站別（B01/C01/E01/F01/未知站別）只需生產數量，不需要起訖數量。
// 「拆單」欄不在這裡：同批次多筆拆單時工作紀錄會依拆單分組顯示（見 workGroupsFor），
// 每組自己有標題寫拆單號碼，欄位裡再重複一次是雜訊
// 寬度依實際內容校準，不是隨手給的整數：.th-content 的拖曳把手＋排序/resize
// 留白（padding-right 22px）固定佔掉表頭約 56px，欄寬只算裝得下欄名文字還不夠，
// 這個開銷也要算進去；原本 seq/start_time/end_time/生產毛重/小中大桶/起訖數量
// 這幾欄的欄名或內容（尤其 datetime-local 原生控制項最窄也要 ~180px 才不會
// 內部裁切）都比原本設定的寬度長，預設狀態下表頭文字會被 ellipsis 默默截斷、
// 使用者要 hover title 才看得到完整內容
const WORK_FIELDS_PREFIX = [
  { key: "seq", label: "#", width: 70, lockedVisible: true },
  { key: "functions", label: "功能", width: 100, lockedVisible: true },
  { key: "start_time", label: "進站時間", width: 190, workSortable: true },
  { key: "end_time", label: "出站時間", width: 190, workSortable: true },
];
const WORK_FIELDS_QUANTITY = [
  { key: "gross_production_weight", label: "生產毛重 KG", tdClass: "text-end", width: 150 },
  { key: "small_drum", label: "小桶 10KG", tdClass: "text-end", width: 140 },
  { key: "medium_drum", label: "中桶 53KG", tdClass: "text-end", width: 140 },
  { key: "large_drum", label: "大桶 79KG", tdClass: "text-end", width: 140 },
];
const WORK_FIELDS_SUFFIX = [
  { key: "machine", label: "機器", width: 220 },
  { key: "personnel", label: "人員", width: 90 },
];
const WORK_FIELDS_BY_OPERATION = {
  A01: [
    ...WORK_FIELDS_PREFIX,
    { key: "fine_drawn_work_orders", label: "精抽工單", width: 160 },
    { key: "fine_drawn_heat_nos", label: "精抽爐號", width: 160 },
    ...WORK_FIELDS_QUANTITY,
    { key: "start_quantity", label: "起始數量", tdClass: "text-end", width: 120 },
    { key: "end_quantity", label: "終止數量", tdClass: "text-end", width: 120 },
    { key: "ok_quantity", label: "生產數量", tdClass: "text-end", width: 120 },
    ...WORK_FIELDS_SUFFIX,
  ],
};
const DEFAULT_WORK_FIELDS = [
  ...WORK_FIELDS_PREFIX,
  ...WORK_FIELDS_QUANTITY,
  { key: "ok_quantity", label: "生產數量", tdClass: "text-end", width: 120 },
  ...WORK_FIELDS_SUFFIX,
];

function workDefaultFieldsFor(operationNumber) {
  return WORK_FIELDS_BY_OPERATION[operationNumber] ?? DEFAULT_WORK_FIELDS;
}

function workColumnsFor(schedule) {
  const tableKey = `work-${schedule.operation_number ?? "default"}`;

  if (!workColumnsCache.has(tableKey)) {
    const columns = useResizableColumns(tableKey, workDefaultFieldsFor(schedule.operation_number));
    workColumnsCache.set(tableKey, {
      ...columns,
      bodyFields: withDropTargetTdAttr({
        fields: columns.visibleFields,
        dragOverKey: columns.dragOverKey,
        dropTargetHandlersFor: columns.dropTargetHandlersFor,
      }),
    });
  }

  return workColumnsCache.get(tableKey);
}

function worksFor(schedule) {
  return (schedule.tasks ?? []).flatMap((task) => task.works);
}

// 工作紀錄表格「進站/出站時間」排序純本地 state：不進 useResizableColumns、不寫
// localStorage。用 Map 依 schedule.id → 拆單 groupKey（同 workGroupsFor 分組）快取排序
// 狀態，收合明細時整包清掉（見 toggleSchedule），確保「換一個拆單再展開回來」排序重置
const workSortCache = new Map();

function workSortStateFor(schedule, group) {
  const groupKey = group.task?.id ?? "flat";
  if (!workSortCache.has(schedule.id)) workSortCache.set(schedule.id, new Map());

  const scheduleCache = workSortCache.get(schedule.id);
  if (!scheduleCache.has(groupKey)) scheduleCache.set(groupKey, ref({ key: null, order: null }));

  return scheduleCache.get(groupKey);
}

function workSortOrderFor(schedule, group, key) {
  const state = workSortStateFor(schedule, group).value;
  return state.key === key ? state.order : undefined;
}

function toggleWorkSort(schedule, group, key) {
  const stateRef = workSortStateFor(schedule, group);
  const current = stateRef.value;

  if (current.key !== key) {
    stateRef.value = { key, order: "asc" };
  } else if (current.order === "asc") {
    stateRef.value = { key, order: "desc" };
  } else {
    stateRef.value = { key: null, order: null };
  }
}

function sortedWorksFor(schedule, group) {
  const state = workSortStateFor(schedule, group).value;
  if (!state.key) return group.works;

  const sorted = [...group.works].sort(
    (a, b) => $dayjs(a[state.key] ?? 0).valueOf() - $dayjs(b[state.key] ?? 0).valueOf()
  );
  return state.order === "desc" ? sorted.reverse() : sorted;
}

// 同批次只有 1 筆拆單時，工作紀錄照舊顯示成一個表格；有多筆拆單時，機台／
// 人員都是各自獨立的，攤成一個表格會把不同機台的紀錄混在一起、很難看出
// 「這幾筆是同一台機器做的」，改成每個拆單各自一個小表格、各自標題
function workGroupsFor(schedule) {
  const tasks = schedule.tasks ?? [];

  if (tasks.length <= 1) {
    return [{ task: null, works: worksFor(schedule) }];
  }

  return tasks.map((task) => ({ task, works: task.works ?? [] }));
}

// BTable 幫展開的明細內容另外包一個 row-details 列，也會呼叫這個函式（type
// 是 "row-details"）；如果不排除，整塊明細面板的 td 會跟著套上選取列的藍色，
// 導致整個展開區域看起來都是藍的，反而讓「這才是選取列」的訊號被稀釋
function scheduleRowClass(item, type) {
  if (type === "row-details") return "";
  return item?._showDetails ? "schedule-row-active" : "";
}

// 新增／修改工作紀錄後短暫上色，方便從一長串紀錄裡認出剛剛動到的是哪一筆。
// 直接把 class 名稱寫在 work 物件自己的 _rowClass 上（而不是另外拿一個 id
// Set 去跟 item.id 互相比對）：refreshSchedule 每次都會整包換掉新的 schedule／
// task／work 物件，用 id 比對容易因為「該找的物件到底是不是這次渲染用的那個」
// 出現時序落差而失效，直接改物件本身的屬性最不會出錯，Vue 的 reactive 也一定
// 追蹤得到。transition 刻意不掛在 td 本身（那樣 hover 變色也會一起被套上淡入
// 淡出），改成只在「真的要淡出」的那 0.8 秒另外掛 .work-row-fading 帶
// transition，跟拿掉 .work-row-highlight 同一個 tick 觸發，動畫完就把
// fading 也拿掉，全程 hover 完全沒有 transition 屬性可用
const highlightTimers = new Map();

// 補報工送出前先記一份「這個拆單目前有哪些 work id」的快照，送出成功、
// refreshSchedule 抓回最新資料後再記一次，兩份集合的差集就是剛剛新增的那筆——
// 不依賴後端 POST 回應裡有沒有正確帶 id（萬一回應格式跟預期的不一樣，直接
// 信任它會找不到人，用前後快照比對永遠找得到，不會受回應格式影響）
function collectWorkIds(scheduleId) {
  const schedule = resources.value.items.find((item) => item.id === scheduleId);
  const ids = new Set();
  for (const task of schedule?.tasks ?? []) {
    for (const work of task.works ?? []) {
      ids.add(work.id);
    }
  }
  return ids;
}

// task_id 在拆單只有 1 筆時被攤平成單一表格（見 workGroupsFor），要跨全部
// schedule／task 找，才保證新增／修改後一定能定位到剛剛動到的那個新物件。
// 用「換掉陣列裡那個 index 的物件」而不是直接改物件屬性——後者理論上 Vue 3
// 的 Proxy 深層響應式也追蹤得到，但巢狀 BTable（:items 是每次 render 呼叫
// workGroupsFor() 重新組出來的陣列）多一層不確定性，直接對 task.works 這個
// reactive 陣列做 index 賦值是最沒有疑慮、一定會觸發更新的寫法
function setWorkRowClass(scheduleId, workId, rowClass) {
  const schedule = resources.value.items.find((item) => item.id === scheduleId);
  for (const task of schedule?.tasks ?? []) {
    const index = (task.works ?? []).findIndex((w) => w.id === workId);
    if (index !== -1) {
      task.works[index] = { ...task.works[index], _rowClass: rowClass };
      return;
    }
  }
}

function highlightWork(scheduleId, workId, durationMs) {
  if (!workId) return;

  clearTimeout(highlightTimers.get(workId));
  setWorkRowClass(scheduleId, workId, "work-row-highlight");

  highlightTimers.set(
    workId,
    setTimeout(() => {
      setWorkRowClass(scheduleId, workId, "work-row-fading");

      setTimeout(() => {
        setWorkRowClass(scheduleId, workId, "");
      }, 800);

      highlightTimers.delete(workId);
    }, durationMs)
  );
}

// 補報工新增後：先把畫面捲到那一列，捲完才開始算 3 秒高亮的倒數計時，兩件事
// 不能同時開始跑。原本是「呼叫 highlightWork 的同時另外用 smooth 捲動」，
// smooth 捲動距離長的時候本身就要跑上一段時間，倒數計時卻已經在背景默默算
// 完了——使用者捲到看得到那一列時，3 秒早就過完、動畫已經淡出，才會覺得
// 「完全沒看到動畫」。改成 behavior: "auto"（瞬間捲動，不佔時間），捲完（同一個
// nextTick 內）才呼叫 highlightWork 開始計時，確保 3 秒是使用者「看得到那一列」
// 之後才開始算的 3 秒
function scrollAndHighlightNewWork(scheduleId, workId, durationMs) {
  if (!workId) return;

  nextTick(() => {
    document
      .querySelector(`[data-work-id="${workId}"]`)
      ?.scrollIntoView({ behavior: "auto", block: "center" });

    highlightWork(scheduleId, workId, durationMs);
  });
}

function workRowClass(item, type) {
  if (type === "row-details") return "";
  return item?._rowClass ?? "";
}

function workRowAttrs(item, type) {
  if (type === "row-details" || !item?.id) return {};
  return { "data-work-id": item.id };
}

function workPersonnelText(work) {
  return (work.work_personals ?? []).map((person) => person.user_name).join("、") || "—";
}

// 精抽工單／爐號後端存的是 JSON 字串（如 '[""]'、'["A123"]'），表格欄位若沒有
// 自訂 #cell 模板會直接落到 fallback `{{ value }}`，把原始 JSON 字串整包印出來
// （使用者反映的「[""]」就是這個）。這裡重用補報工表單同一套 parseJsonField
// 解析成陣列，濾掉空字串後用頓號串接，全空則顯示 —，跟其他欄位的空值樣式一致
function formatFineDrawnList(rawField) {
  const items = parseJsonField(rawField).filter(Boolean);
  return items.length ? items.join("、") : "—";
}

// 同一批次拆單數大於 1 時，才需要顏色區分「拆單狀態」「工作紀錄」兩個表格
// 分別屬於哪個拆單；只有 1 個拆單時全部同色，加色反而是雜訊。
// 兩個表格都要套用同一套顏色，同一個拆單在兩邊看起來才是同一色，能對得起來
const TASK_BAND_CLASSES = [
  "task-band-a",
  "task-band-b",
  "task-band-c",
  "task-band-d",
  "task-band-e",
];

function taskBandClassById(schedule, taskId) {
  const tasks = schedule.tasks ?? [];
  if (tasks.length <= 1) return "";

  const index = tasks.findIndex((task) => task.id === taskId);
  return index === -1 ? "" : TASK_BAND_CLASSES[index % TASK_BAND_CLASSES.length];
}

// 拆單狀態已經合併進工作紀錄卡片標頭（不再是獨立表格），只有 1 筆拆單時
// workGroupsFor 回傳的 group.task 是 null（維持攤平顯示的邏輯不變），這種情況
// 標頭還是要能編輯狀態／開補報工，所以統一用這個函式取代唯一那筆 task
function taskForGroup(schedule, group) {
  return group.task ?? schedule.tasks[0];
}

// 工作紀錄卡片標頭右側「完成」數字：加總這個拆單底下所有工作紀錄的生產數量
// （ok_quantity 是各站別統一的「生產數量」欄位，A01 由起訖數量算出，其餘站別直接輸入）
function taskDoneQuantity(task) {
  return (task.works ?? []).reduce((sum, work) => sum + (Number(work.ok_quantity) || 0), 0);
}

// 卡片標頭機台資訊：機台是掛在工作紀錄（work）身上而不是拆單（task）身上，
// 取這個拆單第一筆工作紀錄用的機台代號，換成 machinesFor 查到的全名顯示
// （查不到就退回顯示代號本身，例如機台快取還沒載入時）
function taskMachineLabel(schedule, group) {
  const eci01 = group.works?.[0]?.machine;
  if (!eci01) return null;
  const machine = machinesFor(schedule).find((m) => m.eci01 === eci01);
  return machine?.fullname ?? eci01;
}

// 狀態欄 pill 樣式（色條＋淡底）用的 modifier class，對應 statusClass 同一組語意，
// 套色交給 CSS 的 .status-pill--* 規則（沿用票 01 的狀態色 token）
const statusPillModifier = (val) => {
  switch (val) {
    case "P":
      return "status-pill--production";
    case "I":
      return "status-pill--interrupted";
    case "Y":
      return "status-pill--completed";
    default:
      return "status-pill--none";
  }
};

// 統計卡片暫時關閉（使用者要求先收起來，目前用不到）。程式碼保留，之後要
// 恢復顯示的話把這個常數改回 true 即可，不用重寫
const SHOW_STATS_CARDS = false;

// 統計卡片：範圍限縮到目前查詢到的這張工單，數字來自 resources.items 底下
// 所有 schedule 的所有 task，隨 getPrepare/refreshSchedule 更新自動反應
const STATS_CARDS = [
  { key: "total", label: "Total", colorVar: null, rgbVar: null },
  {
    key: "none",
    label: "未生產",
    colorVar: "--color-status-none",
    rgbVar: "--color-status-none-rgb",
  },
  {
    key: "P",
    label: "生產中",
    colorVar: "--color-status-production",
    rgbVar: "--color-status-production-rgb",
  },
  {
    key: "I",
    label: "已中斷",
    colorVar: "--color-status-interrupted",
    rgbVar: "--color-status-interrupted-rgb",
  },
  {
    key: "Y",
    label: "已完工",
    colorVar: "--color-status-completed",
    rgbVar: "--color-status-completed-rgb",
  },
];

const taskStatusStats = computed(() => {
  const tasks = resources.value.items.flatMap((schedule) => schedule.tasks ?? []);
  const counts = { total: tasks.length, none: 0, P: 0, I: 0, Y: 0 };
  tasks.forEach((task) => {
    const key = task.status ?? "none";
    if (key in counts) counts[key]++;
  });
  return counts;
});

// 把拆單號碼/批號往下複製到每個 work，讓「工作紀錄」表格不需要再巢狀查 task
// 就能顯示自己屬於哪個拆單
function attachWorkMeta(schedule) {
  schedule.tasks.forEach((task) => {
    task.works.forEach((work) => {
      work.task_no = task.task_no;
      work.ta_sfb001 = task.ta_sfb001;
      work.task_id = task.id;
    });
  });
}

// 用 BTable 內建的 item._showDetails／#row-details 機制把明細直接展開在該列底下，
// 避免另闢一塊區域讓多個展開的明細卡片在頁面下方到處跑
function toggleSchedule(item) {
  item._showDetails = !item._showDetails;

  if (item._showDetails) {
    ensureMachines(item.operation_number).then(() => attachWorkMeta(item));
  } else {
    workSortCache.delete(item.id);
  }
}

function patchSchedule(item) {
  axios
    .patch(`/work/schedule/${item.schedule_id}`, {
      cold_heading_unit_weight: item.cold_heading_unit_weight,
    })
    .then(() => {
      toast("系統訊息", "更新完成");
    })
    .catch((error) => {
      console.log(error);
    });
}

function patchTask(item, scheduleId) {
  axios
    .patch(`/work/task/${item.id}`, {
      status: item.status,
    })
    .then(() => {
      toast("系統訊息", "更新完成");
      refreshSchedule(scheduleId);
    })
    .catch((error) => {
      console.log(error);
    });
}

function setWork(item, scheduleId) {
  axios
    .patch(`/work/work/${item.id}`, {
      gross_production_weight: item.gross_production_weight,
      large_drum: item.large_drum,
      medium_drum: item.medium_drum,
      small_drum: item.small_drum,
      start_quantity: item.start_quantity,
      end_quantity: item.end_quantity,
      ok_quantity: item.end_quantity - item.start_quantity,
      machine: item.machine,
    })
    .then(() => {
      toast("系統訊息", "更新完成");
      refreshSchedule(scheduleId).then(() => highlightWork(scheduleId, item.id, 2000));
    })
    .catch((error) => {
      console.log(error);
    });
}

function deleteWork(item, scheduleId) {
  if (!confirm("確定刪除？")) return;

  axios
    .delete(`/work/work-amendment/work/${item.id}`)
    .then(() => {
      toast("系統訊息", "已刪除");
      refreshSchedule(scheduleId);
    })
    .catch((error) => {
      console.log(error);
    });
}

function getPrepare() {
  axios
    .get("/work/prepare", {
      params: {
        filter: `keyword:${searchKeyword.value}`,
        sort: "schedules.step",
      },
    })
    .then((response) => {
      resources.value.items = response.data.data;
      resources.value.items.forEach(attachWorkMeta);
    })
    .catch((error) => {
      console.log(error);
    });
}

// 只重抓「單一批次」而非整包工單列表，換掉 resources.items 裡對應那一筆即可，
// 其餘列的資料與畫面完全不受影響；展開狀態要手動從舊物件搬到新物件上，
// 否則 BTable 會因為換了一個全新物件（沒有 _showDetails）而把明細收合
function refreshSchedule(scheduleId) {
  if (!scheduleId) return Promise.resolve();

  return axios
    .get(`/work/prepare/${scheduleId}`)
    .then((response) => {
      const updated = response.data.data;
      attachWorkMeta(updated);

      const index = resources.value.items.findIndex((item) => item.id === scheduleId);
      if (index !== -1) {
        updated._showDetails = resources.value.items[index]._showDetails;
        resources.value.items[index] = updated;
      }
    })
    .catch((error) => {
      console.log(error);
    });
}

// 同一站別的機台清單只抓一次並依作業編號快取，讓「多批次同時展開比對」時
// 不同批次若剛好同站別不會重複打 API；不同站別各自獨立快取互不覆蓋
function ensureMachines(operation) {
  if (!operation || machinesCache.value[operation]) return Promise.resolve();

  let filterTmp = null;

  switch (operation) {
    case "001": // 粗抽
      filterTmp = "M1";
      break;
    case "002": // 炖爐
      filterTmp = "M2";
      break;
    case "00E": // 生抽
    case "00D": // 精抽
      filterTmp = "M1;M4";
      break;
    case "A01": // 打頭
      filterTmp = "A;A1";
      break;
    case "B01": // 夾尾
      filterTmp = "B";
      break;
    case "C01": // 輾牙
      filterTmp = "C;C1";
      break;
    case "E01": // 割尾
      filterTmp = "E;E1";
      break;
    case "H01": // 滲碳熱處理
      filterTmp = "H01;H02";
      break;
  }

  return axios
    .get("/tiptop/eci-file", {
      params: {
        filter: `eci_file.eci03:${filterTmp}`,
        sort: "eci_file.eci01",
      },
    })
    .then((response) => {
      machinesCache.value[operation] = response.data.data;
    })
    .catch((error) => {
      console.log(error);
    });
}

function machinesFor(schedule) {
  return machinesCache.value[schedule.operation_number] ?? [];
}

// 工作紀錄表格的機台欄直接搬補報工 Modal 那顆 multiselect 過來用（見下面
// tableMachineOptionsFor／tableSelectedMachine），同一套依 ta_eci001 分區、
// 可收合、可打字搜尋的邏輯，只是資料來源從 backfillModal.value.machines
// 換成 machinesFor(schedule)（每個拆單各自對到自己批次的機台清單）。
// PATCH /work/work 吃的是 eci01 字串，所以 row.item.machine 還是存字串，
// 只在要餵給 multiselect（需要物件＋track-by）跟收到選取結果時做轉換
function setTableMachine(item, schedule, eci01) {
  item.machine = eci01;
  setWork(item, schedule.id);
}

function tableMachineOptionsFor(schedule) {
  return groupMachinesByZone(machinesFor(schedule));
}

function tableSelectedMachine(schedule, eci01) {
  if (!eci01) return null;
  const machine = machinesFor(schedule).find((m) => m.eci01 === eci01);
  return { ...(machine ?? {}), eci01, displayLabel: eci01 };
}

// 補報工機台清單依 ta_eci001（工作區域代號，如 A01/B01）分組並可收合。
// 後端 EciFileController 已經 whereNotNull('ta_eci001') 篩過，回傳的機台
// 保證都有區域代號，不用再另外處理「沒有分區」的情況。
// vue-multiselect 原生 group-values 分組在整組收合成 0 筆時，內部
// flattenOptions 會連標題一起丟掉（見 library 原始碼），沒辦法留著標題
// 讓使用者展開；所以改成自己把選項攤平成一份陣列：每區先塞一個不可選的
// 標題列（$isDisabled 讓 library 原生選取/鍵盤導覽自動跳過這列），收合時
// 就不塞該區的機台列。正在打字搜尋時忽略收合狀態、全部攤開，避免收合把
// 應該要找到的機台藏起來。
// 選項顯示只留 eci01（機器編號本身），不接 eci06（機器說明）——tiptop 那邊
// 部分機台的說明欄位是殘留的雜訊數字（例如「A01 1576」），不是有意義的
// 說明文字，直接不顯示比逐筆判斷「這個說明是不是雜訊」更可靠
// 這兩個 ref 是全頁共用的（補報工 Modal + 工作紀錄表格每一列各自的機台
// multiselect 都讀同一份），expandedMachineZones 共用沒問題（展開哪個區域
// 是使用者的全域偏好）。但 machineSearchText 若殘留上一個 multiselect 關閉前
// 打的字，會讓下一個開啟的 multiselect 誤判自己「正在搜尋」而跳過收合邏輯，
// 表現像是「收合/展開壞掉、打不開關不掉」——每個 multiselect 的 @open/@close
// 都要把它清空，不能只靠 @search-change 更新
//
// 記的是「使用者主動展開過的區域」而不是「收合的區域」：機台清單依批次/站別
// 動態載入，一開始不知道有哪些 zone 可以預先塞進 Set 裡，只能反過來預設全部
// 收合（不在 Set 裡＝收合），使用者點開哪個 zone 才加進來，符合「預設都摺疊」
const expandedMachineZones = ref(new Set());
const machineSearchText = ref("");

function toggleMachineZone(zone) {
  const next = new Set(expandedMachineZones.value);
  if (next.has(zone)) {
    next.delete(zone);
  } else {
    next.add(zone);
  }
  expandedMachineZones.value = next;
}

// multiselect 開啟時，把目前已選機台所在的分區自動展開並捲動到該選項，避免
// 使用者要先手動展開、再從一長串機台裡自己找目前選的是哪一台。vue-multiselect
// 把選項清單的 <ul> id 設成 `listbox-${id}`、選取中的 <li> 加 class
// multiselect__option--selected（見 vue-multiselect 原始碼），靠這兩個現成
// 掛勾就不用自己維護每個選項的 DOM 參照。:use-teleport 會把清單搬到 <body>，
// 用 document.getElementById 不受影響
function expandZoneForSelection(zone) {
  if (!zone || expandedMachineZones.value.has(zone)) return;
  expandedMachineZones.value = new Set(expandedMachineZones.value).add(zone);
}

// :use-teleport 開啟時，vue-multiselect 自己內部會先把 ready 設 false、
// 再用它自己的 $nextTick 把 ready 轉回 true 才真的 render 選項清單（見
// vue-multiselect 原始碼 isOpen watcher），這顆 nextTick 排在我們展開分區
// 觸發的 nextTick「之後」，單一個 nextTick 查詢時清單還沒插入 DOM 會落空。
// 用 requestAnimationFrame 輪詢取代猜測要疊幾層 nextTick，上限
// MAX_SCROLL_RETRY_FRAMES 內找不到就放棄，不影響已選項目仍會展開的分區
const MAX_SCROLL_RETRY_FRAMES = 10;

// selected.scrollIntoView() 除了捲動選單本身這個 overflow:auto 容器，
// 還會連帶把外層整個頁面也捲過去（瀏覽器會捲動「所有」擋住可視範圍的
// 祖先，不只是最近的那個），改成直接算 .multiselect__content-wrapper
// 自己的 scrollTop，只動選單內部捲軸，不動頁面
function scrollToSelectedMachineOption(listId, attemptsLeft = MAX_SCROLL_RETRY_FRAMES) {
  const list = document.getElementById(`listbox-${listId}`);
  const selected = list?.querySelector(".multiselect__option--selected");
  const container = list?.closest(".multiselect__content-wrapper");

  if (selected && container) {
    const containerRect = container.getBoundingClientRect();
    const selectedRect = selected.getBoundingClientRect();
    container.scrollTop +=
      selectedRect.top - containerRect.top - container.clientHeight / 2 + selectedRect.height / 2;
    return;
  }

  if (attemptsLeft <= 0) return;
  requestAnimationFrame(() => scrollToSelectedMachineOption(listId, attemptsLeft - 1));
}

function openMachineSelect(listId, zone) {
  expandZoneForSelection(zone);
  scrollToSelectedMachineOption(listId);
}

function groupMachinesByZone(machines) {
  const groups = new Map();
  for (const machine of machines) {
    const zone = machine.ta_eci001;
    if (!groups.has(zone)) groups.set(zone, []);
    groups.get(zone).push({ ...machine, displayLabel: machine.eci01 });
  }
  const sortedZones = [...groups.keys()].sort((a, b) => a.localeCompare(b));

  const isSearching = machineSearchText.value.trim().length > 0;

  return sortedZones.flatMap((zone) => {
    const machinesInZone = groups.get(zone);
    const isCollapsed = !expandedMachineZones.value.has(zone);
    const header = {
      eci01: `__zone-${zone}`,
      displayLabel: zone,
      $isDisabled: true,
      isZoneHeader: true,
      zone,
      collapsed: isCollapsed,
      count: machinesInZone.length,
    };
    if (!isSearching && isCollapsed) return [header];
    return [header, ...machinesInZone];
  });
}

const backfillMachineOptions = computed(() => groupMachinesByZone(backfillModal.value.machines));

// A01 站的爐號合法清單綁定當下這張工單（schedule.sfb01），不像機台清單可以跨批次快取。
// heatNoRequestId 避免快速切換拆單時，較早那筆工單的回應晚到覆蓋掉當下已切換到的工單的清單
let heatNoRequestId = 0;

function fetchHeatNoOptions(schedule) {
  backfillModal.value.heatNoOptions = [];

  if (schedule.operation_number !== "A01" || !schedule.sfb01) return;

  const requestId = ++heatNoRequestId;

  axios
    .get("/tiptop/available-heat-no", { params: { "work-order-no": schedule.sfb01 } })
    .then((response) => {
      if (requestId !== heatNoRequestId) return;
      backfillModal.value.heatNoOptions = (response.data.data ?? []).map((item) => item.heat_no);
    })
    .catch((error) => {
      console.log(error);
    });
}

// 精抽工單清單來自 ERP（tiptop SFB_FILE 的 sfb01），不是使用者自由輸入——是 ERP
// 已存在的工單號碼，打錯字會對不到料。SFB_FILE 資料量大，不能一次全撈（會 500），
// 改用現成的 work-order-autocomplete 依關鍵字查詢，跟人員 autocomplete 同一種寫法
const fineDrawnWorkOrderOptions = ref([]);
let fineDrawnWorkOrderSearchTimer = null;

function searchFineDrawnWorkOrders(keyword) {
  clearTimeout(fineDrawnWorkOrderSearchTimer);

  fineDrawnWorkOrderSearchTimer = setTimeout(() => {
    axios
      .get("/tiptop/work-order-autocomplete", { params: { keyword: keyword || undefined } })
      .then((response) => {
        fineDrawnWorkOrderOptions.value = (response.data.data ?? []).map(
          (item) => item.work_order_no
        );
      })
      .catch((error) => {
        console.log(error);
      });
  }, 300);
}

function toBackendDateTime(value) {
  return value ? $dayjs(value).format("YYYY-MM-DD HH:mm:ss") : null;
}

function toDatetimeLocal(value) {
  return value ? $dayjs(value).format("YYYY-MM-DDTHH:mm") : null;
}

// 開啟時預帶起訖時間（銜接這個拆單上一筆已完成報工的 end_time，訖一律帶目前時
// 間）；A01 站別另外預帶上一筆的精抽工單／爐號。完全沒有已完成 work 時起訖時間
// 退回帶目前時間，精抽工單/爐號留空
function openBackfillModal(task, schedule) {
  backfillModal.value.show = true;
  backfillModal.value.taskId = task.id;
  backfillModal.value.scheduleId = schedule.id;
  backfillModal.value.sfb01 = schedule.sfb01;
  backfillModal.value.operationNumber = schedule.operation_number;
  backfillModal.value.machines = [...machinesFor(schedule)];
  expandedMachineZones.value = new Set();
  machineSearchText.value = "";
  backfillModal.value.inProgressStartTime = findInProgressWork(task.works)?.start_time ?? null;
  fetchHeatNoOptions(schedule);
  fineDrawnWorkOrderOptions.value = [];
  if (schedule.operation_number === "A01") searchFineDrawnWorkOrders(null);

  const lastCompletedWork = findLastCompletedWork(task.works);
  const now = new Date();
  const form = defaultBackfillForm();

  form.start_time = toDatetimeLocal(lastCompletedWork?.end_time ?? now);
  form.end_time = toDatetimeLocal(now);

  if (schedule.operation_number === "A01") {
    form.fine_drawn_work_orders = parseJsonField(lastCompletedWork?.fine_drawn_work_orders);
    form.fine_drawn_heat_nos = parseJsonField(lastCompletedWork?.fine_drawn_heat_nos);
  }

  backfillModal.value.form = form;
}

function resetBackfillModal() {
  backfillModal.value = {
    show: false,
    taskId: null,
    scheduleId: null,
    sfb01: null,
    operationNumber: null,
    inProgressStartTime: null,
    machines: [],
    heatNoOptions: [],
    form: defaultBackfillForm(),
    personnel: [],
    personnelKeyword: null,
    personnelOptions: [],
    errorMessage: null,
  };
  backfillSubmitAttempted.value = false;
}

let personnelSearchTimer = null;

function searchPersonnel() {
  clearTimeout(personnelSearchTimer);

  if (!backfillModal.value.personnelKeyword) {
    backfillModal.value.personnelOptions = [];
    return;
  }

  personnelSearchTimer = setTimeout(() => {
    axios
      .get("/work/personnel/search", { params: { keyword: backfillModal.value.personnelKeyword } })
      .then((response) => {
        backfillModal.value.personnelOptions = response.data.data;
      })
      .catch((error) => {
        console.log(error);
      });
  }, 300);
}

function addPersonnel(option) {
  if (backfillModal.value.personnel.some((person) => person.user_id === option.id)) return;

  backfillModal.value.personnel.push({
    user_id: option.id,
    code: option.code,
    name: option.name,
  });

  backfillModal.value.personnelKeyword = null;
  backfillModal.value.personnelOptions = [];
}

function removePersonnel(index) {
  backfillModal.value.personnel.splice(index, 1);
}

// 「已加入人員」頭像縮寫：取姓名最後兩碼（中文姓名通常姓在前、名在後，取
// 名字部分比取到「姓+名字第一碼」更容易辨認是誰），不需要後端另外提供欄位
function personnelInitials(name) {
  return (name ?? "").slice(-2);
}

// 爐號驗證比照 work（現場報工系統）useFineDrawnWorkOrder.ts 的 verifyAndAddWorkOrder：
// 一律送出前即時打 available-heat-no 用「這筆工單自己的 sfb01」重新查一次合法清單，
// 不信任 Modal 開啟當下快取的 heatNoOptions（避免中途過期），比對時不分大小寫
async function isFineDrawnHeatNosValid(heatNos) {
  if (!heatNos.length) return true;

  const response = await axios.get("/tiptop/available-heat-no", {
    params: { "work-order-no": backfillModal.value.sfb01 },
  });
  const validHeatNos = (response.data.data ?? []).map((item) => item.heat_no.toUpperCase());

  return heatNos.every((heatNo) => validHeatNos.includes(heatNo.toUpperCase()));
}

async function submitBackfill() {
  backfillModal.value.errorMessage = null;

  const form = backfillModal.value.form;
  const hasStartEndQuantity = backfillFieldKeys.value.includes("start_quantity");

  const schema = buildBackfillSchema({
    operationNumber: backfillModal.value.operationNumber,
    inProgressStartTime: backfillModal.value.inProgressStartTime,
  });
  const validation = schema.safeParse({
    machine: form.machineObject?.eci01 ?? "",
    start_time: form.start_time,
    end_time: form.end_time,
    personnel: backfillModal.value.personnel,
    fine_drawn_heat_nos: form.fine_drawn_heat_nos,
  });

  if (!validation.success) {
    backfillModal.value.errorMessage = validation.error.issues[0].message;
    return;
  }

  try {
    if (!(await isFineDrawnHeatNosValid(form.fine_drawn_heat_nos))) {
      backfillModal.value.errorMessage = "爐號不屬於這筆工單的合法清單，請重新選擇";
      return;
    }
  } catch (error) {
    backfillModal.value.errorMessage = "爐號驗證失敗，請稍後再試";
    console.log(error);
    return;
  }

  const payload = {
    task_id: backfillModal.value.taskId,
    start_time: toBackendDateTime(form.start_time),
    end_time: toBackendDateTime(form.end_time),
    machine: form.machineObject?.eci01 ?? null,
    gross_production_weight: form.gross_production_weight,
    small_drum: form.small_drum,
    medium_drum: form.medium_drum,
    large_drum: form.large_drum,
    start_quantity: hasStartEndQuantity ? form.start_quantity : null,
    end_quantity: hasStartEndQuantity ? form.end_quantity : null,
    ok_quantity: hasStartEndQuantity
      ? form.start_quantity !== null && form.end_quantity !== null
        ? form.end_quantity - form.start_quantity
        : null
      : form.ok_quantity,
    personnel: backfillModal.value.personnel.map((person) => ({
      user_id: person.user_id,
    })),
    fine_drawn_work_orders: form.fine_drawn_work_orders,
    fine_drawn_heat_nos: form.fine_drawn_heat_nos,
  };

  const scheduleId = backfillModal.value.scheduleId;
  const existingWorkIds = collectWorkIds(scheduleId);

  axios
    .post("/work/work-amendment/backfill", payload)
    .then(() => {
      backfillModal.value.show = false;
      toast("系統訊息", "補報工成功！");
      refreshSchedule(scheduleId).then(() => {
        const newWorkId = [...collectWorkIds(scheduleId)].find((id) => !existingWorkIds.has(id));
        scrollAndHighlightNewWork(scheduleId, newWorkId, 3000);
      });
    })
    .catch((error) => {
      backfillModal.value.errorMessage = error.response?.data?.message ?? "補報工失敗";
    });
}

// was-validated 一開啟表單就套用的話，所有選填欄位（機器、爐號、數量）也會
// 顯示綠勾，一片全綠反而讓人看不出真正該注意的地方。改成送出被擋下才套用，
// 貼近瀏覽器原生「先讓你填，填錯了才標紅」的行為。
// 原本這裡還會先跑一次 form.checkValidity()（靠 start_time/end_time 的原生
// required），沒過就直接 return——但沒有任何 .invalid-feedback 文字，使用者
// 只看到欄位框線變紅、完全不知道錯在哪。已經拿掉那兩個欄位的 required，統一
// 交給 submitBackfill 裡的 zod 驗證處理，任何錯誤都一定會寫進
// backfillModal.errorMessage、透過上面的 BAlert 顯示出訊息文字
const backfillSubmitAttempted = ref(false);

function handleBackfillOk(event) {
  event.preventDefault();
  backfillSubmitAttempted.value = true;

  submitBackfill();
}

// 表格內直接改「進站時間」「出站時間」，不再另開視窗：只剩這兩個欄位可改（人員
// 進出站時間跟著 Work 走、同進同退、不能個別修改），沒有必要為兩個欄位開一個
// Modal。zod 規則跟補報工共用同一套「不得晚於現在／不得晚於同拆單進行中報工的
// 進站時間」（見 buildTimeEditSchema），在送出前端就攔阻，鏡射後端已有的業務規則。
function updateWorkTime(work, task, scheduleId, field, rawValue) {
  const newValue = toDatetimeLocal(rawValue);
  const originalValue = toDatetimeLocal(work[field]);
  if (newValue === originalValue) return;

  const startTime = field === "start_time" ? newValue : toDatetimeLocal(work.start_time);
  const endTime = field === "end_time" ? newValue : toDatetimeLocal(work.end_time);

  const schema = buildTimeEditSchema({
    inProgressStartTime: findInProgressWork(task.works)?.start_time ?? null,
  });
  const validation = schema.safeParse({ start_time: startTime, end_time: endTime });

  if (!validation.success) {
    toast("系統訊息", validation.error.issues[0].message, "danger");
    return;
  }

  axios
    .patch(`/work/work-amendment/work/${work.id}`, {
      [field]: toBackendDateTime(newValue),
    })
    .then(() => {
      toast("系統訊息", "時間已更新！");
      refreshSchedule(scheduleId).then(() => highlightWork(scheduleId, work.id, 2000));
    })
    .catch((error) => {
      toast("系統訊息", error.response?.data?.message ?? "更新失敗", "danger");
    });
}

// A01 精抽爐號合法清單依工單號碼（schedule.sfb01）查詢，工作紀錄表格的精抽爐號欄行內編輯
// 跟 backfillModal.heatNoOptions 不是同一份——後者只服務 Modal 開啟當下那一張工單，
// 這裡要能同時服務畫面上多筆展開中的拆單各自查詢，故依 sfb01 分開快取
const tableHeatNoOptionsCache = ref({});

function ensureTableHeatNoOptions(schedule) {
  const sfb01 = schedule.sfb01;
  if (!sfb01 || tableHeatNoOptionsCache.value[sfb01]) return Promise.resolve();

  return axios
    .get("/tiptop/available-heat-no", { params: { "work-order-no": sfb01 } })
    .then((response) => {
      tableHeatNoOptionsCache.value[sfb01] = (response.data.data ?? []).map((item) => item.heat_no);
    })
    .catch((error) => {
      console.log(error);
    });
}

function tableHeatNoOptionsFor(schedule) {
  return tableHeatNoOptionsCache.value[schedule.sfb01] ?? [];
}

// 精抽工單/爐號行內編輯：每個 work × 欄位各自獨立的編輯狀態（是否編輯中／目前選取值／
// 送出中／錯誤訊息），用 Map 依 `${workId}:${field}` 快取 ref，比照 workSortCache／
// highlightTimers 同一種「Map 存 ref」寫法，未進入編輯狀態的儲存格不佔用任何 state
const fineDrawnEditCache = new Map();

function fineDrawnEditStateFor(workId, field) {
  const cacheKey = `${workId}:${field}`;
  if (!fineDrawnEditCache.has(cacheKey)) {
    fineDrawnEditCache.set(
      cacheKey,
      ref({ active: false, values: [], submitting: false, errorMessage: null })
    );
  }
  return fineDrawnEditCache.get(cacheKey);
}

function startFineDrawnEdit(work, schedule, field) {
  if (!work.end_time) return;

  fineDrawnEditStateFor(work.id, field).value = {
    active: true,
    values: parseJsonField(work[field]),
    submitting: false,
    errorMessage: null,
  };

  if (field === "fine_drawn_work_orders") {
    searchFineDrawnWorkOrders(null);
  } else {
    ensureTableHeatNoOptions(schedule);
  }
}

// vue-multiselect 的 @close 在 multiple + close-on-select:false 底下，只在使用者
// 真正點掉整個控制項（含 teleport 出去的下拉選單，library 內部已處理）才會觸發，
// 點選單裡的選項本身不會觸發——這正好是「點擊編輯區塊外部（含切到別欄）視為隱含
// 確認」要的訊號，不用另外寫 document click 監聽器去猜測「有沒有點在外面」。
// 確認按鈕呼叫同一支函式，靠 submitting 旗標擋掉兩邊幾乎同時觸發時的重複送出。
// 值沒變就不多打一次 PATCH，跟 updateWorkTime 同一套「無變化直接跳過」邏輯
function confirmFineDrawnEdit(work, schedule, field) {
  const stateRef = fineDrawnEditStateFor(work.id, field);
  const state = stateRef.value;

  if (!state.active || state.submitting) return;

  const originalValues = parseJsonField(work[field]);
  if (JSON.stringify(state.values) === JSON.stringify(originalValues)) {
    stateRef.value = { ...state, active: false };
    return;
  }

  stateRef.value = { ...state, submitting: true, errorMessage: null };

  axios
    .patch(`/work/work-amendment/work/${work.id}/fine-drawn`, {
      [field]: state.values,
    })
    .then(() => {
      stateRef.value = { active: false, values: [], submitting: false, errorMessage: null };
      toast("系統訊息", "更新完成");
      refreshSchedule(schedule.id).then(() => highlightWork(schedule.id, work.id, 2000));
    })
    .catch((error) => {
      stateRef.value = {
        ...stateRef.value,
        submitting: false,
        // Laravel abort(404) 預設回傳 message:""（空字串，不是 null/undefined），
        // ?? 對空字串不會 fallback，會顯示一則沒有文字的空白 alert，改用 || 讓空字串
        // 也一併 fallback 成通用訊息
        errorMessage: error.response?.data?.message || "更新失敗",
      };
    });
}

// 取消：直接把編輯狀態關掉、不打 PATCH。放在 confirmFineDrawnEdit 之前呼叫時能安全
// 擋掉後續 @close（multiselect 的 outside-click 偵測掛在 document、click 事件冒泡到
// document 前一定先跑完按鈕自己的 @click），active 已經是 false，confirmFineDrawnEdit
// 開頭的 guard 會直接 return，不會把使用者剛剛想放棄的變更存進去
function cancelFineDrawnEdit(work, field) {
  const stateRef = fineDrawnEditStateFor(work.id, field);
  if (!stateRef.value.active) return;
  stateRef.value = { active: false, values: [], submitting: false, errorMessage: null };
}

// @close 只在使用者真正把焦點放進 multiselect 本體（isOpen 曾經變 true）才會觸發；
// 如果使用者點鉛筆進入編輯模式後只是看一眼、從未點進 multiselect 就點去別處，
// isOpen 從沒變過 true，@close 永遠不會發生，儲存格會卡在編輯狀態出不來。改成額外
// 在 document 層級監聽 mousedown（比 click 更早，抓最原始的點擊目標），逐一檢查每個
// 「編輯中」的欄位：點擊目標若不在該欄位的編輯區塊容器內、也不在其 teleport 出去的
// 下拉選單內，才視為外部點擊、呼叫 confirmFineDrawnEdit。下拉選單選項本身雖然都是
// @mousedown.prevent（避免搶走 input 焦點），但 preventDefault 不影響事件冒泡，
// 所以還是得靠 DOM containment 主動排除，不能假設它「不會冒泡到 document」
const fineDrawnWrapperEls = new Map();

function registerFineDrawnWrapperEl(workId, field, el) {
  const cacheKey = `${workId}:${field}`;
  if (el) {
    fineDrawnWrapperEls.set(cacheKey, el);
  } else {
    fineDrawnWrapperEls.delete(cacheKey);
  }
}

function findWorkAndSchedule(workId) {
  for (const schedule of resources.value.items) {
    for (const task of schedule.tasks ?? []) {
      const work = (task.works ?? []).find((w) => String(w.id) === String(workId));
      if (work) return { work, schedule };
    }
  }
  return null;
}

function handleFineDrawnDocumentMousedown(event) {
  for (const [cacheKey, stateRef] of fineDrawnEditCache) {
    if (!stateRef.value.active) continue;

    const wrapperEl = fineDrawnWrapperEls.get(cacheKey);
    const listboxEl = document.getElementById(`listbox-finedrawn-select-${cacheKey}`);
    // 不能用 wrapperEl.contains(event.target)：點 .multiselect__placeholder 本身
    // 掛了 @mousedown.prevent="toggle()"，在冒泡到 document 之前就先把 isOpen 打開，
    // isOpen 一變 v-if="isPlaceholderVisible" 會把 placeholder 這個節點直接從 DOM
    // 移除（換成 input），此時 event.target 已經是「已被卸載的節點」，contains()
    // 一律回傳 false，把「點在元件內部把它打開」誤判成「點在外面」。composedPath()
    // 記錄的是事件一開始 dispatch 當下的原始冒泡路徑，不受後續 DOM 變動影響，才是
    // 可靠的判斷依據
    const path = event.composedPath();
    if ((wrapperEl && path.includes(wrapperEl)) || (listboxEl && path.includes(listboxEl)))
      continue;

    const [workId, field] = cacheKey.split(":");
    const found = findWorkAndSchedule(workId);
    if (found) confirmFineDrawnEdit(found.work, found.schedule, field);
  }
}

onMounted(() => {
  document.addEventListener("mousedown", handleFineDrawnDocumentMousedown);
});
onUnmounted(() => {
  document.removeEventListener("mousedown", handleFineDrawnDocumentMousedown);
});

const personnelEditModal = ref({
  show: false,
  scheduleId: null,
  work: null,
  keyword: null,
  options: [],
  errorMessage: null,
});

function openPersonnelEditModal(work, schedule) {
  personnelEditModal.value.show = true;
  personnelEditModal.value.scheduleId = schedule.id;
  personnelEditModal.value.work = work;
}

function resetPersonnelEditModal() {
  personnelEditModal.value = {
    show: false,
    scheduleId: null,
    work: null,
    keyword: null,
    options: [],
    errorMessage: null,
  };
}

let personnelEditSearchTimer = null;

function searchPersonnelForEdit() {
  clearTimeout(personnelEditSearchTimer);

  if (!personnelEditModal.value.keyword) {
    personnelEditModal.value.options = [];
    return;
  }

  personnelEditSearchTimer = setTimeout(() => {
    axios
      .get("/work/personnel/search", { params: { keyword: personnelEditModal.value.keyword } })
      .then((response) => {
        personnelEditModal.value.options = response.data.data;
      })
      .catch((error) => {
        console.log(error);
      });
  }, 300);
}

// 換人之後從 refreshSchedule 拿到的新 work 物件重新指回 modal，讓清單即時反映異動，
// 同時也讓工作紀錄表格的人員欄一併更新，modal 不需關閉即可連續新增/移除
function syncPersonnelEditModal(scheduleId, workId) {
  return refreshSchedule(scheduleId).then(() => {
    const schedule = resources.value.items.find((item) => item.id === scheduleId);
    const work = worksFor(schedule ?? { tasks: [] }).find((item) => item.id === workId);
    if (work) personnelEditModal.value.work = work;
  });
}

function addWorkPersonnel(option) {
  const work = personnelEditModal.value.work;
  if ((work.work_personals ?? []).some((person) => person.user_id === option.id)) return;

  personnelEditModal.value.errorMessage = null;

  axios
    .post("/work/work-personal", {
      work_id: work.id,
      user_id: option.id,
      start_time: work.start_time,
      end_time: work.end_time,
    })
    .then(() => {
      toast("系統訊息", "已新增人員");
      personnelEditModal.value.keyword = null;
      personnelEditModal.value.options = [];
      syncPersonnelEditModal(personnelEditModal.value.scheduleId, work.id);
    })
    .catch((error) => {
      personnelEditModal.value.errorMessage = error.response?.data?.message ?? "新增失敗";
    });
}

function removeWorkPersonnel(person) {
  if (!confirm("確定移除？")) return;

  const scheduleId = personnelEditModal.value.scheduleId;
  const workId = personnelEditModal.value.work.id;

  personnelEditModal.value.errorMessage = null;

  axios
    .delete(`/work/work-personal/${person.id}`)
    .then(() => {
      toast("系統訊息", "已移除人員");
      syncPersonnelEditModal(scheduleId, workId);
    })
    .catch((error) => {
      personnelEditModal.value.errorMessage = error.response?.data?.message ?? "移除失敗";
    });
}

function toast(title, body, variant = "success", progressVariant = "danger") {
  create({
    title: title,
    variant: variant,
    pos: "top-end",
    value: 3000,
    interval: 100,
    progressProps: {
      variant: progressVariant,
    },
    body: body,
  });
}
</script>

<template>
  <BFormGroup label="工單號碼 / 批號" class="w-25 mb-3">
    <BInputGroup>
      <BFormInput
        v-model.trim="searchKeyword"
        @keydown.enter="getPrepare"
        type="text"
        autocomplete="off"
      />
      <BButton @click="getPrepare" :disabled="!searchKeyword" variant="outline-primary"
        >查詢</BButton
      >
    </BInputGroup>
  </BFormGroup>

  <div v-if="SHOW_STATS_CARDS && resources.items.length" class="stats-cards mb-3">
    <div
      v-for="card in STATS_CARDS"
      :key="card.key"
      class="stats-card"
      :style="
        card.colorVar
          ? {
              '--stats-card-color': `var(${card.colorVar})`,
              '--stats-card-rgb': `var(${card.rgbVar})`,
            }
          : {}
      "
    >
      <div class="stats-card-label">{{ card.label }}</div>
      <div class="stats-card-value">{{ taskStatusStats[card.key] }}</div>
    </div>
  </div>

  <div v-if="resources.items.length" class="main-table-card mb-4">
    <div class="main-table-toolbar">
      <div class="main-table-toolbar-title">
        <IBiDiagram3 class="main-table-toolbar-icon" />
        <span class="main-table-toolbar-heading">製程清單</span>
        <span class="main-table-toolbar-badge">{{ searchKeyword }}</span>
      </div>
      <BButton
        @click="resetMainColumns"
        variant="outline-secondary"
        size="sm"
        title="還原這張製程清單表格的欄位順序與寬度"
        >重設欄位</BButton
      >
    </div>

    <div class="table-scroll-wrap">
      <BTable
        v-if="resources.items.length"
        :items="resources.items"
        :fields="mainBodyFields"
        v-model:sort-by="mainSortBy"
        :tbody-tr-class="scheduleRowClass"
        head-variant="light"
        class="text-nowrap align-middle mb-0 resizable-table"
        no-sortable-icon
        bordered
        hover
        small
      >
        <template #table-colgroup="{ fields: colFields }">
          <col v-for="field in colFields" :key="field.key" :style="{ width: `${field.width}px` }" />
        </template>

        <template #head()="{ label, column, field }">
          <span
            v-bind="{ ...mainDragHandleHandlersFor(column), ...mainDropTargetHandlersFor(column) }"
            class="th-content"
            :class="{
              'is-dragging': mainDraggedKey === column,
              'drop-before': mainDragOverKey === column && mainDragOverSide === 'before',
              'drop-after': mainDragOverKey === column && mainDragOverSide === 'after',
            }"
            title="拖曳整欄可調整順序"
          >
            <span class="drag-handle" aria-hidden="true">
              <IBiGripVertical />
            </span>
            <span class="th-label" :title="field.sortable ? undefined : label">{{ label }}</span>
          </span>
          <span
            v-if="field.sortable"
            class="sort-indicator"
            :class="{ 'is-active': mainSortOrderFor(column) }"
          >
            <IBiChevronUp v-if="mainSortOrderFor(column) === 'asc'" />
            <IBiChevronDown v-else-if="mainSortOrderFor(column) === 'desc'" />
            <IBiChevronExpand v-else />
          </span>
          <span
            @mousedown.stop.prevent="startMainResize($event, column)"
            class="col-resize-handle"
          ></span>
        </template>

        <!-- 沒有自訂 #cell(key) 的欄位（純文字顯示）都走這個 fallback：欄寬被拖窄、內容被
           resizable-table 的 CSS 截斷時，title 讓滑鼠移上去還能看到完整內容 -->
        <template #cell()="{ value }">
          <span :title="value ?? ''">{{ value }}</span>
        </template>

        <template #cell(functions)="row">
          <BButton
            @click="toggleSchedule(row.item)"
            :variant="row.item._showDetails ? 'primary' : 'outline-primary'"
            size="sm"
          >
            {{ row.item._showDetails ? "收合" : "工作明細" }}
          </BButton>
        </template>

        <template #cell(operation)="row">
          {{ row.item.operation_number }} {{ row.item.operation_name }}
        </template>

        <template #cell(status)="row">
          <div
            v-if="row.item.tasks.length === 1"
            class="status-pill"
            :class="statusPillModifier(row.item.tasks[0].status)"
          >
            <BFormSelect
              v-model="row.item.tasks[0].status"
              @change="patchTask(row.item.tasks[0], row.item.id)"
              :options="STATUS_OPTIONS_SHORT"
              class="status-pill-select"
            />
            <IBiChevronDown class="status-pill-arrow" aria-hidden="true" />
          </div>
          <span v-else class="text-muted">{{ row.item.tasks.length }} 個拆單</span>
        </template>

        <template #cell(cold_heading_unit_weight)="row">
          <BFormInput
            v-model="row.item.cold_heading_unit_weight"
            @change="patchSchedule(row.item)"
            @keydown.enter="$event.target.blur()"
            autocomplete="off"
            style="width: 90px"
          />
        </template>

        <template #cell(summary)="row">
          <div class="d-flex flex-column gap-2 py-2 summary-cell">
            <div class="d-flex gap-3">
              <span>淨重 {{ row.item.net_weight_sum }}</span>
              <span>數量 {{ row.item.ok_qty_sum }}</span>
            </div>
            <div class="d-flex gap-3 text-muted">
              <span>小 {{ row.item.small_drum_sum }}</span>
              <span>中 {{ row.item.medium_drum_sum }}</span>
              <span>大 {{ row.item.large_drum_sum }}</span>
            </div>
          </div>
        </template>

        <template #row-details="{ item: schedule }">
          <div class="detail-panel-inline">
            <!-- 用單元素陣列的 v-for 只求一個 template 內的區塊變數（cols），避免下面
               每個屬性綁定都各自呼叫一次 workColumnsFor(schedule)（Map 查找）。同作業
               編號的工作紀錄表共用同一個 composable instance，所以顯示欄位／重設欄位
               套用的範圍是整個作業編號，不是單一拆單小表格 -->
            <template v-for="cols in [workColumnsFor(schedule)]" :key="cols">
              <div class="d-flex justify-content-between align-items-center mb-2">
                <h6 class="mb-0">工作紀錄</h6>
                <div class="d-flex gap-2">
                  <details class="field-visibility-menu">
                    <summary
                      class="btn btn-outline-secondary btn-sm"
                      title="選擇下方工作紀錄表格要顯示/隱藏的欄位"
                    >
                      顯示欄位
                    </summary>
                    <div class="field-visibility-panel">
                      <label
                        v-for="field in cols.fields.value"
                        :key="field.key"
                        class="field-visibility-item"
                      >
                        <input
                          @change="cols.toggleFieldVisibility(field.key)"
                          :checked="cols.isFieldVisible(field)"
                          :disabled="field.lockedVisible"
                          type="checkbox"
                        />
                        {{ field.label }}
                      </label>
                    </div>
                  </details>
                  <BButton
                    @click="cols.resetColumns()"
                    variant="outline-secondary"
                    size="sm"
                    title="還原下方工作紀錄表格的欄位順序與寬度"
                    >重設欄位</BButton
                  >
                </div>
              </div>
              <!-- 拆單狀態＋工作紀錄合併成同一張卡片：拆單號碼／可編輯狀態／分配數量／
               完成數量／補報工入口都收進卡片標頭，不再另外開一張「拆單狀態」表格
               重複顯示同一批資訊。拆單只有 1 筆時 workGroupsFor 回傳 group.task
               為 null（taskForGroup 退回 schedule.tasks[0]），標頭一樣顯示但不套
               色帶（見 task-work-group-header--flat），跟原本「單一拆單無色帶」
               的邏輯一致，只是現在標頭一定會出現，不會因為單筆就整個消失 -->
              <div
                v-for="group in workGroupsFor(schedule)"
                :key="group.task?.id ?? 'flat'"
                class="mb-3"
                :class="group.task ? 'task-work-group' : ''"
              >
                <div
                  class="task-work-group-header"
                  :class="
                    group.task
                      ? taskBandClassById(schedule, group.task.id)
                      : 'task-work-group-header--flat'
                  "
                >
                  <div class="task-work-group-header-left">
                    <span v-if="group.task" class="task-work-group-bar" aria-hidden="true"></span>
                    <span class="task-work-group-label"
                      ><template v-if="group.task">拆單 </template
                      >{{ taskForGroup(schedule, group).ta_sfb001 }}-{{
                        taskForGroup(schedule, group).task_no
                      }}</span
                    >
                    <span
                      v-if="
                        taskMachineLabel(schedule, group) &&
                        taskForGroup(schedule, group).status !== 'Y'
                      "
                      class="task-work-group-machine"
                    >
                      <IBiGearFill aria-hidden="true" />
                      {{ taskMachineLabel(schedule, group) }}
                    </span>
                    <div
                      class="status-pill"
                      :class="statusPillModifier(taskForGroup(schedule, group).status)"
                    >
                      <BFormSelect
                        v-model="taskForGroup(schedule, group).status"
                        @change="patchTask(taskForGroup(schedule, group), schedule.id)"
                        :options="STATUS_OPTIONS_SHORT"
                        class="status-pill-select"
                      />
                      <IBiChevronDown class="status-pill-arrow" aria-hidden="true" />
                    </div>
                  </div>
                  <div class="task-work-group-stats">
                    <span>分配 {{ taskForGroup(schedule, group).quantity_assigned }}</span>
                    <strong>完成 {{ taskDoneQuantity(taskForGroup(schedule, group)) }}</strong>
                    <BButton
                      @click="openBackfillModal(taskForGroup(schedule, group), schedule)"
                      variant="outline-primary"
                      size="sm"
                      >補報工</BButton
                    >
                  </div>
                </div>
                <div v-if="group.works.length" class="table-scroll-wrap detail-panel">
                  <BTable
                    :items="sortedWorksFor(schedule, group)"
                    :fields="cols.bodyFields.value"
                    :tbody-tr-class="workRowClass"
                    :tbody-tr-attrs="workRowAttrs"
                    head-variant="light"
                    class="mb-0 resizable-table work-record-table"
                    bordered
                    hover
                    small
                  >
                    <template #table-colgroup="{ fields: colFields }">
                      <col
                        v-for="field in colFields"
                        :key="field.key"
                        :style="{ width: `${field.width}px` }"
                      />
                    </template>

                    <template #cell(seq)="row">
                      {{ row.index + 1 }}
                    </template>

                    <template #cell(fine_drawn_work_orders)="row">
                      <template
                        v-for="editState in [
                          fineDrawnEditStateFor(row.item.id, 'fine_drawn_work_orders').value,
                        ]"
                        :key="editState"
                      >
                        <div
                          :ref="
                            (el) =>
                              registerFineDrawnWrapperEl(row.item.id, 'fine_drawn_work_orders', el)
                          "
                        >
                          <div
                            v-if="!editState.active"
                            class="fine-drawn-display"
                            :class="{ 'fine-drawn-display--editable': row.item.end_time }"
                            :title="
                              row.item.end_time
                                ? formatFineDrawnList(row.item.fine_drawn_work_orders)
                                : '進行中的報工不能改精抽工單'
                            "
                            @click="
                              startFineDrawnEdit(row.item, schedule, 'fine_drawn_work_orders')
                            "
                          >
                            <span class="fine-drawn-text">{{
                              formatFineDrawnList(row.item.fine_drawn_work_orders)
                            }}</span>
                            <IBiPencil
                              v-if="row.item.end_time"
                              class="fine-drawn-edit-icon"
                              aria-hidden="true"
                            />
                          </div>
                          <div v-else class="fine-drawn-edit-block">
                            <multiselect
                              :id="`finedrawn-select-${row.item.id}:fine_drawn_work_orders`"
                              v-model="editState.values"
                              :options="fineDrawnWorkOrderOptions"
                              :searchable="true"
                              :multiple="true"
                              :close-on-select="false"
                              :use-teleport="true"
                              selectLabel="選取"
                              selectedLabel="已選取"
                              deselect-label="取消選取"
                              placeholder="輸入關鍵字搜尋 ERP 工單號碼"
                              @search-change="searchFineDrawnWorkOrders"
                              @close="
                                confirmFineDrawnEdit(row.item, schedule, 'fine_drawn_work_orders')
                              "
                            >
                              <template #noResult><span>沒有符合的資料。</span></template>
                            </multiselect>
                            <div class="fine-drawn-edit-actions">
                              <BButton
                                size="sm"
                                variant="outline-secondary"
                                :disabled="editState.submitting"
                                @click="cancelFineDrawnEdit(row.item, 'fine_drawn_work_orders')"
                                >取消</BButton
                              >
                              <BButton
                                size="sm"
                                variant="outline-primary"
                                :disabled="editState.submitting"
                                @click="
                                  confirmFineDrawnEdit(row.item, schedule, 'fine_drawn_work_orders')
                                "
                                >確認</BButton
                              >
                            </div>
                            <BAlert
                              v-if="editState.errorMessage"
                              :model-value="true"
                              variant="danger"
                              class="fine-drawn-edit-alert"
                              >{{ editState.errorMessage }}</BAlert
                            >
                          </div>
                        </div>
                      </template>
                    </template>

                    <template #cell(fine_drawn_heat_nos)="row">
                      <template
                        v-for="editState in [
                          fineDrawnEditStateFor(row.item.id, 'fine_drawn_heat_nos').value,
                        ]"
                        :key="editState"
                      >
                        <div
                          :ref="
                            (el) =>
                              registerFineDrawnWrapperEl(row.item.id, 'fine_drawn_heat_nos', el)
                          "
                        >
                          <div
                            v-if="!editState.active"
                            class="fine-drawn-display"
                            :class="{ 'fine-drawn-display--editable': row.item.end_time }"
                            :title="
                              row.item.end_time
                                ? formatFineDrawnList(row.item.fine_drawn_heat_nos)
                                : '進行中的報工不能改精抽爐號'
                            "
                            @click="startFineDrawnEdit(row.item, schedule, 'fine_drawn_heat_nos')"
                          >
                            <span class="fine-drawn-text">{{
                              formatFineDrawnList(row.item.fine_drawn_heat_nos)
                            }}</span>
                            <IBiPencil
                              v-if="row.item.end_time"
                              class="fine-drawn-edit-icon"
                              aria-hidden="true"
                            />
                          </div>
                          <div v-else class="fine-drawn-edit-block">
                            <multiselect
                              :id="`finedrawn-select-${row.item.id}:fine_drawn_heat_nos`"
                              v-model="editState.values"
                              :options="tableHeatNoOptionsFor(schedule)"
                              :searchable="true"
                              :multiple="true"
                              :close-on-select="false"
                              :use-teleport="true"
                              selectLabel="選取"
                              selectedLabel="已選取"
                              deselect-label="取消選取"
                              placeholder="請選取爐號"
                              @close="
                                confirmFineDrawnEdit(row.item, schedule, 'fine_drawn_heat_nos')
                              "
                            >
                              <template #noResult><span>沒有符合的資料。</span></template>
                            </multiselect>
                            <div class="fine-drawn-edit-actions">
                              <BButton
                                size="sm"
                                variant="outline-secondary"
                                :disabled="editState.submitting"
                                @click="cancelFineDrawnEdit(row.item, 'fine_drawn_heat_nos')"
                                >取消</BButton
                              >
                              <BButton
                                size="sm"
                                variant="outline-primary"
                                :disabled="editState.submitting"
                                @click="
                                  confirmFineDrawnEdit(row.item, schedule, 'fine_drawn_heat_nos')
                                "
                                >確認</BButton
                              >
                            </div>
                            <BAlert
                              v-if="editState.errorMessage"
                              :model-value="true"
                              variant="danger"
                              class="fine-drawn-edit-alert"
                              >{{ editState.errorMessage }}</BAlert
                            >
                          </div>
                        </div>
                      </template>
                    </template>

                    <template #head()="{ label, column, field }">
                      <span
                        v-bind="{
                          ...cols.dragHandleHandlersFor(column),
                          ...cols.dropTargetHandlersFor(column),
                        }"
                        @click="field.workSortable && toggleWorkSort(schedule, group, column)"
                        class="th-content"
                        :class="{
                          'is-dragging': cols.draggedKey.value === column,
                          'drop-before':
                            cols.dragOverKey.value === column &&
                            cols.dragOverSide.value === 'before',
                          'drop-after':
                            cols.dragOverKey.value === column &&
                            cols.dragOverSide.value === 'after',
                        }"
                        title="拖曳整欄可調整順序"
                      >
                        <span class="drag-handle" aria-hidden="true">
                          <IBiGripVertical />
                        </span>
                        <span class="th-label" :title="label">{{ label }}</span>
                      </span>
                      <template
                        v-for="order in field.workSortable
                          ? [workSortOrderFor(schedule, group, column)]
                          : []"
                        :key="order"
                      >
                        <span class="sort-indicator" :class="{ 'is-active': order }">
                          <IBiChevronUp v-if="order === 'asc'" />
                          <IBiChevronDown v-else-if="order === 'desc'" />
                          <IBiChevronExpand v-else />
                        </span>
                      </template>
                      <span
                        @mousedown.stop.prevent="cols.startResize($event, column)"
                        class="col-resize-handle"
                      ></span>
                    </template>

                    <template #cell()="{ value }">
                      <span :title="value ?? ''">{{ value }}</span>
                    </template>

                    <template #cell(functions)="row">
                      <BButton
                        @click="deleteWork(row.item, schedule.id)"
                        variant="outline-danger"
                        size="sm"
                        >刪除</BButton
                      >
                    </template>

                    <template #cell(start_time)="row">
                      <BFormInput
                        :model-value="toDatetimeLocal(row.item.start_time)"
                        @change="
                          updateWorkTime(
                            row.item,
                            group.task,
                            schedule.id,
                            'start_time',
                            $event.target.value
                          )
                        "
                        type="datetime-local"
                        size="sm"
                        :disabled="!row.item.end_time"
                        :title="!row.item.end_time ? '進行中的報工不能改時間' : ''"
                      />
                    </template>

                    <template #cell(end_time)="row">
                      <BFormInput
                        :model-value="toDatetimeLocal(row.item.end_time)"
                        @change="
                          updateWorkTime(
                            row.item,
                            group.task,
                            schedule.id,
                            'end_time',
                            $event.target.value
                          )
                        "
                        type="datetime-local"
                        size="sm"
                        :disabled="!row.item.end_time"
                        :title="!row.item.end_time ? '進行中的報工不能改時間' : ''"
                      />
                    </template>

                    <template #cell(gross_production_weight)="row">
                      <BFormInput
                        v-model="row.item.gross_production_weight"
                        @change="setWork(row.item, schedule.id)"
                        @keydown.enter="$event.target.blur()"
                        type="number"
                        size="sm"
                        autocomplete="off"
                      />
                    </template>
                    <template #cell(small_drum)="row">
                      <BFormInput
                        v-model="row.item.small_drum"
                        @change="setWork(row.item, schedule.id)"
                        @keydown.enter="$event.target.blur()"
                        type="number"
                        size="sm"
                        autocomplete="off"
                      />
                    </template>
                    <template #cell(medium_drum)="row">
                      <BFormInput
                        v-model="row.item.medium_drum"
                        @change="setWork(row.item, schedule.id)"
                        @keydown.enter="$event.target.blur()"
                        type="number"
                        size="sm"
                        autocomplete="off"
                      />
                    </template>
                    <template #cell(large_drum)="row">
                      <BFormInput
                        v-model="row.item.large_drum"
                        @change="setWork(row.item, schedule.id)"
                        @keydown.enter="$event.target.blur()"
                        type="number"
                        size="sm"
                        autocomplete="off"
                      />
                    </template>
                    <template #cell(start_quantity)="row">
                      <BFormInput
                        v-model="row.item.start_quantity"
                        @change="setWork(row.item, schedule.id)"
                        @keydown.enter="$event.target.blur()"
                        type="number"
                        size="sm"
                        autocomplete="off"
                      />
                    </template>
                    <template #cell(end_quantity)="row">
                      <BFormInput
                        v-model="row.item.end_quantity"
                        @change="setWork(row.item, schedule.id)"
                        @keydown.enter="$event.target.blur()"
                        type="number"
                        size="sm"
                        autocomplete="off"
                      />
                    </template>
                    <template #cell(machine)="row">
                      <multiselect
                        :id="`table-machine-select-${row.item.id}`"
                        :model-value="tableSelectedMachine(schedule, row.item.machine)"
                        @select="(option) => setTableMachine(row.item, schedule, option.eci01)"
                        @remove="setTableMachine(row.item, schedule, null)"
                        @open="
                          machineSearchText = '';
                          openMachineSelect(
                            `table-machine-select-${row.item.id}`,
                            tableSelectedMachine(schedule, row.item.machine)?.ta_eci001
                          );
                        "
                        @close="machineSearchText = ''"
                        @search-change="(query) => (machineSearchText = query)"
                        :options="tableMachineOptionsFor(schedule)"
                        :searchable="true"
                        :allow-empty="true"
                        :multiple="false"
                        :close-on-select="true"
                        :use-teleport="true"
                        track-by="eci01"
                        label="displayLabel"
                        selectLabel="選取"
                        selectedLabel="已選取"
                        deselect-label="移除"
                        placeholder="未選取"
                        class="table-machine-select"
                      >
                        <template #option="{ option }">
                          <div
                            v-if="option.isZoneHeader"
                            class="machine-zone-header d-flex align-items-center justify-content-between"
                            @mousedown.stop.prevent="toggleMachineZone(option.zone)"
                          >
                            <span>{{ option.zone }}（{{ option.count }}）</span>
                            <IBiChevronDown
                              :class="{
                                'machine-zone-header__chevron--collapsed': option.collapsed,
                              }"
                            />
                          </div>
                          <span v-else>{{ option.displayLabel }}</span>
                        </template>
                        <template #noResult>
                          <span>沒有符合的資料。</span>
                        </template>
                      </multiselect>
                    </template>

                    <template #cell(personnel)="row">
                      <BButton
                        @click="openPersonnelEditModal(row.item, schedule)"
                        :title="workPersonnelText(row.item)"
                        aria-label="檢視／編輯人員"
                        variant="outline-secondary"
                        size="sm"
                        class="position-relative"
                      >
                        <IBiEye />
                        <BBadge
                          v-if="(row.item.work_personals ?? []).length"
                          pill
                          variant="secondary"
                          class="position-absolute top-0 start-100 translate-middle"
                        >
                          {{ row.item.work_personals.length }}
                        </BBadge>
                      </BButton>
                    </template>
                  </BTable>
                </div>
                <div v-else class="task-work-group-empty">
                  <IBiClipboard class="task-work-group-empty-icon" aria-hidden="true" />
                  <p class="task-work-group-empty-text">尚無工作紀錄，點上方「補報工」新增</p>
                </div>
              </div>
            </template>
          </div>
        </template>
      </BTable>
    </div>
  </div>

  <BModal
    v-model="backfillModal.show"
    @hidden="resetBackfillModal"
    @ok="handleBackfillOk"
    title="補報工"
    :noCloseOnBackdrop="true"
    :okDisabled="!backfillModal.personnel.length"
    size="lg"
    okTitle="送出"
    cancelTitle="取消"
    content-class="backfill-modal-shadcn"
  >
    <BAlert
      v-if="backfillModal.errorMessage"
      variant="danger"
      class="d-flex align-items-center gap-2"
    >
      <IBiExclamationTriangle class="flex-shrink-0" />
      <span>{{ backfillModal.errorMessage }}</span>
    </BAlert>

    <BForm
      @submit.stop.prevent="submitBackfill"
      id="backfill-form"
      class="backfill-form"
      :class="{ 'was-validated': backfillSubmitAttempted }"
    >
      <section class="backfill-section">
        <h6 class="backfill-section-title">工作時段</h6>
        <div class="session-track">
          <BFormGroup label="進站時間" class="homnreen-required session-field">
            <BFormInput v-model="backfillModal.form.start_time" type="datetime-local" />
          </BFormGroup>

          <div class="session-connector" :class="{ 'is-invalid': backfillDurationInvalid }">
            <span class="session-connector-line" aria-hidden="true"></span>
            <span class="session-duration">{{ backfillDurationText }}</span>
          </div>

          <BFormGroup label="出站時間" class="homnreen-required session-field">
            <BFormInput v-model="backfillModal.form.end_time" type="datetime-local" />
          </BFormGroup>
        </div>
      </section>

      <section
        class="backfill-section"
        v-if="backfillFieldKeys.includes('machine') || backfillModal.operationNumber === 'A01'"
      >
        <h6 class="backfill-section-title">機台與爐號</h6>
        <BFormRow class="mb-0">
          <BCol
            :cols="backfillModal.operationNumber === 'A01' ? 6 : 12"
            class="mb-3"
            v-if="backfillFieldKeys.includes('machine')"
          >
            <BFormGroup label="機器" class="homnreen-required">
              <multiselect
                id="backfill-machine-select"
                v-model="backfillModal.form.machineObject"
                :options="backfillMachineOptions"
                :searchable="true"
                :allow-empty="true"
                :multiple="false"
                :close-on-select="true"
                track-by="eci01"
                label="displayLabel"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="已選取"
                placeholder="輸入關鍵字搜尋機台"
                @open="
                  machineSearchText = '';
                  openMachineSelect(
                    'backfill-machine-select',
                    backfillModal.form.machineObject?.ta_eci001
                  );
                "
                @close="machineSearchText = ''"
                @search-change="(query) => (machineSearchText = query)"
              >
                <template #option="{ option }">
                  <div
                    v-if="option.isZoneHeader"
                    class="machine-zone-header d-flex align-items-center justify-content-between"
                    @mousedown.stop.prevent="toggleMachineZone(option.zone)"
                  >
                    <span>{{ option.zone }}（{{ option.count }}）</span>
                    <IBiChevronDown
                      :class="{ 'machine-zone-header__chevron--collapsed': option.collapsed }"
                    />
                  </div>
                  <span v-else>{{ option.displayLabel }}</span>
                </template>
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BFormGroup>
          </BCol>

          <BCol
            :cols="backfillFieldKeys.includes('machine') ? 6 : 12"
            class="mb-3"
            v-if="backfillModal.operationNumber === 'A01'"
          >
            <BFormGroup label="精抽爐號">
              <multiselect
                v-model="backfillModal.form.fine_drawn_heat_nos"
                :options="backfillModal.heatNoOptions"
                :searchable="true"
                :allow-empty="true"
                :multiple="true"
                :close-on-select="false"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                placeholder="請選取爐號"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
              <div v-if="!backfillModal.heatNoOptions.length" class="form-text text-danger">
                查無這張工單的合法爐號
              </div>
            </BFormGroup>
          </BCol>
        </BFormRow>

        <BFormRow v-if="backfillModal.operationNumber === 'A01'" class="mb-0">
          <BCol cols="12" class="mb-3">
            <BFormGroup label="精抽工單">
              <multiselect
                v-model="backfillModal.form.fine_drawn_work_orders"
                :options="fineDrawnWorkOrderOptions"
                :searchable="true"
                :multiple="true"
                :close-on-select="false"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                placeholder="輸入關鍵字搜尋 ERP 工單號碼"
                @search-change="searchFineDrawnWorkOrders"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BFormGroup>
          </BCol>
        </BFormRow>
      </section>

      <section class="backfill-section">
        <h6 class="backfill-section-title">生產數量</h6>
        <BFormRow class="mb-0">
          <BCol cols="4" class="mb-3" v-for="field in backfillNumericFields" :key="field.key">
            <BFormGroup :label="field.label">
              <BInputGroup>
                <BFormInput
                  v-model="backfillModal.form[field.key]"
                  type="number"
                  autocomplete="off"
                  class="qty-input"
                />
                <template #append>
                  <span class="input-group-text qty-unit">{{ field.unit }}</span>
                </template>
              </BInputGroup>
            </BFormGroup>
          </BCol>
        </BFormRow>
      </section>

      <section class="backfill-section backfill-section-personnel">
        <h6 class="backfill-section-title backfill-section-title--required">人員</h6>
        <BInputGroup class="mb-2">
          <span class="input-group-text personnel-search-icon"><IBiSearch /></span>
          <BFormInput
            v-model="backfillModal.personnelKeyword"
            @input="searchPersonnel"
            placeholder="輸入工號或姓名搜尋"
            autocomplete="off"
          />
        </BInputGroup>
        <BListGroup v-if="backfillModal.personnelOptions.length" class="mb-3">
          <BListGroupItem
            v-for="option in backfillModal.personnelOptions"
            :key="option.id"
            button
            @click="addPersonnel(option)"
          >
            {{ option.code }} {{ option.name }}
          </BListGroupItem>
        </BListGroup>

        <ul class="personnel-list mb-0" v-if="backfillModal.personnel.length">
          <li
            v-for="(person, index) in backfillModal.personnel"
            :key="person.user_id"
            class="personnel-row"
          >
            <span class="personnel-avatar" aria-hidden="true">{{
              personnelInitials(person.name)
            }}</span>
            <span class="personnel-info">
              <span class="personnel-name">{{ person.name }}</span>
              <span class="personnel-code">{{ person.code }}</span>
            </span>
            <BButton @click="removePersonnel(index)" variant="outline-danger" size="sm"
              >移除</BButton
            >
          </li>
        </ul>
        <div v-else class="personnel-empty mb-0">尚未加入人員，請至少新增 1 名</div>
      </section>
    </BForm>
  </BModal>

  <BModal
    v-model="personnelEditModal.show"
    @hidden="resetPersonnelEditModal"
    title="編輯人員"
    :noCloseOnBackdrop="true"
    size="lg"
    :hide-footer="true"
  >
    <BAlert v-if="personnelEditModal.errorMessage" variant="danger">{{
      personnelEditModal.errorMessage
    }}</BAlert>

    <template v-if="personnelEditModal.work">
      <div class="backfill-form">
        <BFormInput
          v-model="personnelEditModal.keyword"
          @input="searchPersonnelForEdit"
          placeholder="輸入工號或姓名搜尋以新增人員"
          autocomplete="off"
          class="mb-2"
        />
        <BListGroup v-if="personnelEditModal.options.length" class="mb-3">
          <BListGroupItem
            v-for="option in personnelEditModal.options"
            :key="option.id"
            button
            @click="addWorkPersonnel(option)"
          >
            {{ option.code }} {{ option.name }}
          </BListGroupItem>
        </BListGroup>

        <ul
          class="personnel-list mb-0"
          v-if="(personnelEditModal.work.work_personals ?? []).length"
        >
          <li
            v-for="person in personnelEditModal.work.work_personals"
            :key="person.id"
            class="personnel-row"
          >
            <span class="personnel-avatar" aria-hidden="true">{{
              personnelInitials(person.user_name)
            }}</span>
            <span class="personnel-info">
              <span class="personnel-name">{{ person.user_name }}</span>
              <span class="personnel-code">{{ person.code }}</span>
            </span>
            <BButton @click="removeWorkPersonnel(person)" variant="outline-danger" size="sm"
              >移除</BButton
            >
          </li>
        </ul>
        <div v-else class="text-muted">尚未指派人員</div>
      </div>
    </template>
  </BModal>
</template>

<!-- Add Multiselect CSS. Can be added as a static asset or inside a component. -->
<style src="vue-multiselect/dist/vue-multiselect.min.css"></style>

<style scoped>
/* 統計卡片：範圍限縮到目前查詢到的這張工單（見 taskStatusStats）。白底卡片
   （陰影＋邊框）＋右上角狀態色模糊光暈當裝飾，跟使用者提供的 mockup
   （tmp/stitch_production_control_dashboard）同一套手法，但光暈色沿用票 01
   的狀態色 token，不用 mockup 自己的第二支藍。
   --stats-card-rgb 只有 4 張狀態卡有帶（見 template 的 :style），Total 卡
   沒有這個變數，var() fallback 就會退回 stone-500 的 rgb 分量，跟
   --color-text-muted 是同一支灰 */
.stats-cards {
  display: flex;
  flex-wrap: wrap;
  gap: 1rem;
}
.stats-card {
  position: relative;
  overflow: hidden;
  flex: 1 1 180px;
  min-height: 104px;
  padding: 1rem 1.125rem;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 12px;
  box-shadow: 0 1px 2px rgba(28, 25, 23, 0.06);
}
.stats-card::before {
  content: "";
  position: absolute;
  top: -2rem;
  right: -2rem;
  width: 6rem;
  height: 6rem;
  border-radius: 50%;
  background: rgba(var(--stats-card-rgb, 120, 113, 108), 0.16);
  filter: blur(20px);
}
.stats-card-label {
  position: relative;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: var(--color-text-muted);
}
.stats-card-value {
  position: relative;
  font-size: 2.5rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
  color: var(--stats-card-color, var(--color-text));
  line-height: 1.1;
}

/* 主表格容器：工具列＋表格合成同一張卡片（跟使用者提供的 mockup
   tmp/stitch_production_control_dashboard/code.html 同一種結構——外層一個
   圓角/陰影容器，工具列只用 border-bottom 分隔，不是兩個各自成框的區塊），
   工具列只留標題／工單號碼徽章／重設欄位按鈕，不做 mockup 裡篩選／分頁那兩顆
   假按鈕（現有頁面沒有對應功能） */
.main-table-card {
  background-color: var(--color-surface);
  border: 1px solid var(--color-border);
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(28, 25, 23, 0.06);
  overflow: hidden;
}
.main-table-toolbar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  padding: 0.75rem;
  background-color: var(--color-surface-alt);
  border-bottom: 1px solid var(--color-border);
}
.main-table-toolbar-title {
  display: flex;
  align-items: center;
  gap: 0.375rem;
}
.main-table-toolbar-icon {
  font-size: 1.5rem;
  color: var(--bs-primary);
}
.main-table-toolbar-heading {
  font-size: 1.5rem;
  font-weight: 600;
  color: var(--color-text);
}
.main-table-toolbar-badge {
  padding: 0.2rem 0.6rem;
  font-size: 0.85rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
  color: var(--bs-primary);
  background-color: rgba(var(--bs-primary-rgb), 0.1);
  border-radius: 3px;
}
.main-table-card .table-scroll-wrap {
  border-radius: 0;
  box-shadow: none;
}

/* 狀態欄 pill：色條＋淡底＋自訂下拉箭頭，結構對照 mockup
   （tmp/stitch_production_control_dashboard/code.html）的
   `inline-flex items-center border rounded bg-primary/5`，顏色換成票 01 的
   狀態色 token（不用 mockup 自己的第二支藍）。字級/padding 比 mockup 原尺寸
   放大——這是現場操作用的表單控制項，不是儀表板展示用的小標籤，太小反而
   看不清楚（使用者實測回饋）。
   BFormSelect 拿掉原生外框/底色/箭頭（appearance:none），讓 pill 容器接管
   視覺，顏色統一交給 --pill-color/--pill-rgb 這兩個變數 */
.status-pill {
  --pill-color: var(--color-status-none);
  --pill-rgb: var(--color-status-none-rgb);
  position: relative;
  display: inline-flex;
  align-items: stretch;
  width: 100%;
  max-width: 196px;
  background-color: rgba(var(--pill-rgb), 0.05);
  border: 1px solid rgba(var(--pill-rgb), 0.4);
  border-radius: 5px;
  overflow: hidden;
}
.status-pill::before {
  content: "";
  flex: 0 0 5px;
  background-color: var(--pill-color);
}
.status-pill--production {
  --pill-color: var(--color-status-production);
  --pill-rgb: var(--color-status-production-rgb);
}
.status-pill--interrupted {
  --pill-color: var(--color-status-interrupted);
  --pill-rgb: var(--color-status-interrupted-rgb);
}
.status-pill--completed {
  --pill-color: var(--color-status-completed);
  --pill-rgb: var(--color-status-completed-rgb);
}
.status-pill-select {
  flex: 1 1 auto;
  min-width: 0;
  padding: 0.55rem 2rem 0.55rem 0.85rem;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  border: none !important;
  background-color: transparent !important;
  background-image: none !important;
  color: var(--pill-color) !important;
  font-weight: 700;
  font-size: 1.1rem;
  appearance: none;
  box-shadow: none !important;
}
/* appearance: none 拿掉原生外框後，Bootstrap 內建的 focus box-shadow 貼著
   select 邊界會被 pill 的 overflow: hidden 裁掉、鍵盤操作幾乎看不到游標在哪。
   改成整個 pill 容器套 focus-visible 外框，範圍明確、也不會被裁切 */
.status-pill:focus-within {
  outline: 2px solid var(--bs-primary);
  outline-offset: 2px;
}
.status-pill-arrow {
  position: absolute;
  top: 50%;
  right: 0.45rem;
  transform: translateY(-50%);
  font-size: 1.25rem;
  color: var(--pill-color);
  pointer-events: none;
}

/* 拆單分組色（task-band-a~e）：定義在 design-tokens.css 的 --band-a~e，
   因為兩個表格（拆單狀態／工作紀錄）分屬不同的 BTable 實例、DOM 不相鄰，
   用全域變數才能兩邊共用同一份色票 */

/* min-width: 0 是關鍵：這個 wrap 的祖先（App.vue 的 BCol）是 flex item，
   預設 min-width: auto 會讓 flex item 撐到內容的 min-content 寬度，寬表格
   就會把 BCol／整個頁面撐開變成外層水平捲軸，而不是這裡的 overflow-x 生效。
   加上 min-width: 0 讓這層本身可以縮小，滾動才會被限制在表格自己身上 */
.table-scroll-wrap {
  overflow-x: auto;
  min-width: 0;
  max-width: 100%;
  border-radius: 8px;
  box-shadow: 0 1px 2px rgba(28, 25, 23, 0.06);
}

.detail-panel {
  max-height: 45vh;
  overflow-y: auto;
}

/* 按鈕質感：圓角、hover 微浮起 + 陰影、按下微縮的按壓回饋，取代預設 Bootstrap
   按鈕扁平無回饋的樣子；只加形狀跟動態，不改 variant 顏色語意（primary/danger/
   secondary 照舊），所以套用範圍不限於這個 table，補報工 Modal 裡的按鈕也一併
   吃到同一套質感，全頁一致 */
:deep(.btn) {
  border-radius: 6px;
  font-weight: 500;
  transition:
    transform 0.15s ease,
    box-shadow 0.15s ease,
    background-color 0.15s ease,
    border-color 0.15s ease,
    color 0.15s ease;
}
:deep(.btn:hover:not(:disabled)) {
  transform: translateY(-1px);
  box-shadow: 0 3px 8px rgba(28, 25, 23, 0.12);
}
:deep(.btn:active:not(:disabled)) {
  transform: translateY(0) scale(0.97);
  box-shadow: none;
  transition-duration: 0.05s;
}
:deep(.btn:focus-visible) {
  box-shadow: 0 0 0 0.2rem rgba(var(--bs-primary-rgb), 0.25);
}
@media (prefers-reduced-motion: reduce) {
  :deep(.btn) {
    transition: none;
  }
  :deep(.btn:hover:not(:disabled)),
  :deep(.btn:active:not(:disabled)) {
    transform: none;
  }
}

/* 累計統計欄字體比表格其餘欄位（0.9rem）大一號，資訊密度雖高但要看得清楚 */
.summary-cell {
  font-size: 1.05rem;
}

/* 明細直接展開在該批次列底下（BTable #row-details） */
.detail-panel-inline {
  padding: 1rem;
  background-color: var(--color-surface-alt);
  white-space: normal;
}

/* 多筆拆單時，工作紀錄拆成一組一組（見 workGroupsFor），每組外框 + 標題列
   跟拆單狀態表格用同一套 task-band 顏色，機台／人員各自獨立不會混在一起。
   1:1 照 mockup（tmp/stitch_production_control_dashboard）還原：標頭底色是
   該組顏色的 5% 淡色調（不是 stone 中性色），左側是一根帶發光陰影的圓角色條
   （不是貼滿整個標頭高度的 border-left），組名文字本身也是該組顏色 */
.task-work-group {
  border: 1px solid var(--color-border);
  border-radius: 12px;
  overflow: hidden;
  box-shadow: 0 1px 2px rgba(28, 25, 23, 0.05);
}
.task-work-group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 0.5rem 0.75rem;
  padding: 0.55rem 0.85rem;
  background-color: var(--color-surface-alt);
  border-bottom: 1px solid var(--color-border);
  border-radius: 8px 8px 0 0;
}
/* 只有 1 筆拆單時（workGroupsFor 攤平顯示，group.task 為 null）不套色帶，
   標頭退回中性 stone 樣式，跟 main-table-toolbar 同一套語言——現在多拆單
   跟單拆單其實已經共用同一份底色，差別只在有沒有左側色條，不用再另外定義 */
.task-work-group-header--flat {
  border-radius: 8px;
  margin-bottom: 0.5rem;
}
/* 標頭裡的狀態下拉沿用主表格的 status-pill，但這裡是行內小標頭，縮小尺寸避免
   把整排擠爆 */
.task-work-group-header .status-pill {
  max-width: 150px;
}
.task-work-group-header .status-pill-select {
  padding: 0.3rem 1.6rem 0.3rem 0.6rem;
  font-size: 0.85rem;
}
.task-work-group-header .status-pill-arrow {
  font-size: 1rem;
}
.task-work-group-header-left {
  display: flex;
  align-items: center;
  gap: 0.6rem;
  min-width: 0;
}
/* 分組色只留在這根 4px 色條上（不上色文字、不加光暈），飽和度也收斂到
   -700/-800，避免在小範圍標頭裡跟藍（互動色）／紅（刪除）／綠（完工狀態）
   這些既有語意色搶注意力 */
.task-work-group-bar {
  flex: none;
  width: 4px;
  height: 1.5rem;
  border-radius: 999px;
  background-color: var(--band-a);
}
.task-work-group-label {
  flex: none;
  font-weight: 700;
  font-size: 0.95rem;
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}
.task-work-group-machine {
  display: flex;
  align-items: center;
  gap: 0.3rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.task-work-group-stats {
  flex: none;
  display: flex;
  align-items: baseline;
  gap: 0.75rem;
  font-size: 0.85rem;
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}
/* 「完成」是這排資訊裡真正重要的數字（跟主表格 badge 用同一支 --bs-primary
   強調色），字級也拉大一階，才會比左邊機台名稱、右邊「分配」這些敘述性文字
   更早被看到 */
.task-work-group-stats strong {
  font-size: 1rem;
  font-weight: 700;
  color: var(--bs-primary);
}
.task-work-group-header.task-band-b .task-work-group-bar {
  background-color: var(--band-b);
}
.task-work-group-header.task-band-c .task-work-group-bar {
  background-color: var(--band-c);
}
.task-work-group-header.task-band-d .task-work-group-bar {
  background-color: var(--band-d);
}
.task-work-group-header.task-band-e .task-work-group-bar {
  background-color: var(--band-e);
}

/* 工作紀錄 0 筆時的空狀態：虛線框＋提示文字，取代空表格（只有表頭沒有任何
   列，使用者看不出來是「還沒開始」還是資料沒載出來）。補報工按鈕已經在卡片
   標頭（跟拆單狀態合併後常駐顯示），這裡不重複放一顆，提示文字直接指過去 */
.task-work-group-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 0.5rem;
  padding: 1.5rem 1rem;
  border: 1px dashed var(--color-border-strong);
  border-radius: 6px;
  background-color: var(--color-surface-alt);
  color: var(--color-text-muted);
}
.task-work-group-empty-icon {
  font-size: 1.5rem;
  opacity: 0.5;
}
.task-work-group-empty-text {
  margin: 0;
  font-size: 0.9rem;
}

/* 工作紀錄表格「機器」欄直接搬補報工 Modal 那顆 multiselect 過來用（依
   ta_eci001 分區、可收合、可打字搜尋），取代原本的原生 <select>。不套用
   Modal 那邊針對整頁表單寫的 --bf-* 配色覆寫（沒有那層 .backfill-form scope），
   維持 vue-multiselect 預設樣式，只調整表格儲存格內需要的寬度/字級。
   :use-teleport="true" 是必要的：這顆 multiselect 在 .table-scroll-wrap
   （overflow-x: auto，連帶讓 overflow-y 隱含變成 auto）裡面，下拉選單展開
   會被這層裁掉/蓋住，用 Vue Teleport 把選單搬到 body 底下就能跳出裁切範圍 */
.table-machine-select {
  width: 100%;
  min-width: 200px;
  font-size: 1rem;
}

/* 精抽工單/爐號儲存格「顯示/編輯」雙態：預設純文字＋hover 才淡入的鉛筆 icon，
   點擊原地換成 multiselect，不用 Popover／額外浮動容器，跟機器欄同一套技術路線 */
.fine-drawn-display {
  display: flex;
  align-items: center;
  gap: 6px;
  min-height: 1.5em;
}
.fine-drawn-display--editable {
  cursor: pointer;
}
.fine-drawn-text {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.fine-drawn-edit-icon {
  flex: none;
  opacity: 0;
  color: var(--color-text-muted);
  transition:
    opacity 0.15s ease,
    color 0.15s ease;
}
.fine-drawn-display--editable:hover .fine-drawn-edit-icon {
  opacity: 1;
  color: var(--bs-primary);
}
/* 精抽工單/爐號可複選，選越多 tag 越多，欄位本身的固定欄寬（table-layout: fixed）
   完全不會因為內容變寬而跟著撐開——多選的 tag 列表跟展開的下拉選單都會被
   .resizable-table 對 td 統一設的 overflow: hidden 直接裁掉，也是使用者回報「下拉選單
   破版」的成因。編輯中的儲存格改用 position: absolute 浮出當前 td 的固定寬度限制，
   跟機台欄「儲存格本體留在原地、下拉選單另外 teleport」不同：這裡是連 tag 輸入本體
   都要跳出裁切，用 :has() 讓該 td 在「內含編輯中區塊」時關掉 overflow: hidden，
   view-multiselect 的下拉選單寬度是依 trigger 元素當下的實際寬度計算，trigger
   跟著這裡加寬，teleport 出去的下拉選單也會跟著變寬，不用另外處理 */
.resizable-table :deep(td):has(.fine-drawn-edit-block) {
  position: relative;
  overflow: visible;
  z-index: 5;
}
.fine-drawn-edit-block {
  position: absolute;
  top: 2px;
  left: 2px;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 4px;
  min-width: 240px;
  max-width: min(480px, 70vw);
  padding: 6px;
  background: var(--bs-body-bg);
  border: 1px solid var(--bs-border-color);
  /* .table :deep(tbody) td 全表統一設了 white-space: nowrap（見下方，讓一般儲存格內容
     不換行、太長用 ellipsis 截斷），會一路繼承到這裡；multiselect 的已選 tag 是
     display: inline-block 排在 display: block 容器裡，換不換行純靠 white-space
     決定——不是 flex-wrap，繼承到 nowrap 的後果不是「不換行看起來擠成一排」，
     是 tag 直接溢出容器右側、卡片邊框在原地不動、視覺上像整個破版。這裡要蓋回
     normal 才會在 max-width 內正常換行、卡片高度跟著長 */
  white-space: normal;
  border-radius: 6px;
  box-shadow: 0 4px 16px rgba(0, 0, 0, 0.18);
}
.fine-drawn-edit-actions {
  display: flex;
  justify-content: flex-end;
}
.fine-drawn-edit-alert {
  margin-bottom: 0;
  padding: 4px 8px;
  font-size: 0.8rem;
}

/* 拆單狀態／工作紀錄依拆單分組上色，只在同批次有多個拆單時套用（見 taskBandClassById）。
   底色統一極淺（--stone-50），群組辨識靠左側色條（跟上面 header 同一套顏色對得起來） */
.table :deep(tbody) tr.task-band-a,
.table :deep(tbody) tr.task-band-b,
.table :deep(tbody) tr.task-band-c,
.table :deep(tbody) tr.task-band-d,
.table :deep(tbody) tr.task-band-e {
  background-color: var(--stone-50);
}
.table :deep(tbody) tr.task-band-a > td:first-child {
  box-shadow: inset 5px 0 0 0 var(--band-a);
}
.table :deep(tbody) tr.task-band-b > td:first-child {
  box-shadow: inset 5px 0 0 0 var(--band-b);
}
.table :deep(tbody) tr.task-band-c > td:first-child {
  box-shadow: inset 5px 0 0 0 var(--band-c);
}
.table :deep(tbody) tr.task-band-d > td:first-child {
  box-shadow: inset 5px 0 0 0 var(--band-d);
}
.table :deep(tbody) tr.task-band-e > td:first-child {
  box-shadow: inset 5px 0 0 0 var(--band-e);
}

/* 互動／提示色彩系統：結構色（表頭、格線、分組色條）走安靜的 stone，但「這裡
   可以操作」「這是目前狀態」這類提示統一收斂回同一支主色（--bs-primary 藍），
   不再跟結構色混在一起分不清楚——hover／拖曳／排序／選取全部同一種語言，
   只靠深淺表達強度（hover 最淺、選取次強、拖曳進行中最搶眼），使用者只要
   認一種顏色。hover 疊色套在 td 而不是 tr 上，這樣不管列本身有沒有拆單分組
   底色（task-band-*）疊上去都還是看得出來 */
.table :deep(tbody) tr:hover > td {
  background-color: rgba(var(--bs-primary-rgb), 0.08);
}

/* 選取列：左側色條只在第一格加（:first-child），不然每個 td 都是選取列的
   直接子元素，加在全部 td 上會變成每個欄位交界處都插一條色線，看起來像雜訊 */
.table :deep(tbody) tr.schedule-row-active > td {
  background-color: rgba(var(--bs-primary-rgb), 0.14);
}
.table :deep(tbody) tr.schedule-row-active > td:first-child {
  box-shadow: inset 3px 0 0 0 var(--bs-primary);
}
.table :deep(tbody) tr.schedule-row-active:hover > td {
  background-color: rgba(var(--bs-primary-rgb), 0.2);
}

/* 新增／修改工作紀錄短暫上色：套色是立即生效（無 transition），只有結束前
   0.8 秒（見 highlightWork 的 fadingWorkIds）才會多掛 .work-row-fading 帶
   transition，跟拿掉 .work-row-highlight 同一個 tick 觸發，動畫完就把
   fading 也拿掉。transition 屬性從頭到尾都不掛在 td 本身，hover 變色永遠
   是瞬間切換，不會被牽連進來。
   !important 是必要的：Bootstrap 5 的 .table 本身就會在每個 td 上設定
   background-color: var(--bs-table-bg)（見 bootstrap.css 對
   .table > :not(caption) > * > * 的規則），不 !important 蓋不掉，之前
   drop-target-cell（見上面 .resizable-table :deep(td.drop-target-cell)）
   已經踩過同一個坑 */
.work-record-table :deep(tbody) tr.work-row-highlight > td {
  background-color: rgba(var(--bs-success-rgb), 0.18) !important;
}
.work-record-table :deep(tbody) tr.work-row-fading > td {
  transition: background-color 0.8s ease;
}

.table :deep(thead) th {
  position: sticky !important;
  top: 0;
  z-index: 1;
  background-color: var(--color-surface-alt);
  color: var(--color-text-muted);
  border-color: var(--color-border-strong);
  border-bottom-width: 2px;
  font-size: 1rem;
  font-weight: 700;
  letter-spacing: 0.03em;
  vertical-align: middle !important;
  word-break: keep-all;
  white-space: nowrap;
}
.table :deep(tbody) td {
  font-size: 1.05rem;
  vertical-align: middle !important;
  /* 防止資料折行 */
  word-break: keep-all;
  white-space: nowrap;
  border-color: var(--color-border);
}
/* 拿掉欄與欄之間的直線，只留橫線分隔列——照 mockup 的表格語言（開放式、
   靠列分隔而非整格網格線），跟 03/04 建立的卡片式表格容器搭配起來比較不會
   顯得像試算表。外框改由 .main-table-card／.table-scroll-wrap 的容器邊界負責 */
.table :deep(thead) th,
.table :deep(tbody) td {
  border-left: none !important;
  border-right: none !important;
}

/* 主表可拖曳欄寬／欄序（useResizableColumns）：table-layout: fixed 讓 colgroup
   設定的 width 真正生效，欄位太窄時內容用 ellipsis 截斷，靠 tdAttr title 補完整內容 */
.resizable-table {
  table-layout: fixed;
}
.resizable-table :deep(th),
.resizable-table :deep(td) {
  overflow: hidden;
  text-overflow: ellipsis;
}
.resizable-table :deep(th) {
  position: relative;
}

/* width: 100% 讓拖放的判定範圍是「整個表頭儲存格」，不是只有文字＋icon 撐出來的寬度
   ——欄位被拖寬之後，右邊那一大片空白也要能收到 dragover/drop，不然只有窄窄的文字
   那幾 px 能觸發，使用者會覺得「明明滑鼠在這一欄裡卻沒反應」 */
/* draggable 直接綁在整個 .th-content 上（見 template 的 v-bind），不是只綁在
   小 icon 上——icon 只有 14px 見方，滑鼠要精準落在那幾 px 裡才會觸發拖曳，
   使用者回報「常常無法觸發」就是這個原因。現在整個表頭儲存格都能拖，原生
   HTML5 drag 只有滑鼠真的移動超過門檻才會轉成拖曳，單純點擊（沒有移動）
   還是正常觸發排序，兩者不衝突 */
.th-content {
  position: relative;
  display: flex;
  align-items: center;
  gap: 0.25rem;
  width: 100%;
  /* 右側留給絕對定位的排序箭頭（.sort-indicator）跟欄寬拖拉手把（.col-resize-handle），
     避免欄名文字太長時被蓋住 */
  padding-right: 22px;
  box-sizing: border-box;
  cursor: grab;
  transition: transform 0.15s ease;
}
.th-content:active {
  cursor: grabbing;
}
/* 小 icon 純粹是「這裡可以拖」的視覺提示，不是實際的拖曳判定範圍；hover 整個
   表頭時 icon 跟著亮起來，讓使用者知道現在整欄都在可拖曳狀態 */
.drag-handle {
  display: inline-flex;
  flex: none;
  padding: 2px;
  border-radius: 4px;
  color: var(--color-text-muted);
  transition:
    color 0.15s ease,
    background-color 0.15s ease;
}
.th-content:hover .drag-handle {
  color: var(--bs-primary);
  background-color: rgba(var(--bs-primary-rgb), 0.12);
}
.th-label {
  overflow: hidden;
  text-overflow: ellipsis;
}
/* 正在被拿起來拖走的那一欄：縮小＋半透明，像被拎離桌面 */
.th-content.is-dragging {
  opacity: 0.35;
  transform: scale(0.94);
}
/* reorder() 依拖曳方向決定插到目標欄前面還是後面（見 useResizableColumns.reorder：
   往後拖插在目標後面、往前拖插在目標前面——固定插前面的話，拖到緊鄰的下一欄會等於
   插回原位，畫面完全沒變化）。指示條跟著同一個方向規則畫在目標欄的左側或右側，
   一條會脈動的發光色條代表「影子」卡在這個縫隙，欄名／icon 同時往反方向挪出空間，
   模擬兩側被擠開讓出一格的視覺效果 */
.th-content.drop-before {
  transform: translateX(10px);
}
.th-content.drop-after {
  transform: translateX(-10px);
}
.th-content.drop-before::before,
.th-content.drop-after::after {
  content: "";
  position: absolute;
  top: -0.35em;
  bottom: -0.35em;
  width: 4px;
  border-radius: 2px;
  background: var(--bs-primary);
  box-shadow: 0 0 0 5px rgba(var(--bs-primary-rgb), 0.18);
  animation: drop-slot-pulse 0.9s ease-in-out infinite;
}
.th-content.drop-before::before {
  left: -9px;
}
.th-content.drop-after::after {
  right: -9px;
}
@keyframes drop-slot-pulse {
  0%,
  100% {
    opacity: 0.55;
  }
  50% {
    opacity: 1;
  }
}
@media (prefers-reduced-motion: reduce) {
  .th-content,
  .th-content.drop-before::before,
  .th-content.drop-after::after {
    animation: none;
    transition: none;
  }
}

/* 排序箭頭絕對定位疊在表頭右側（緊靠拖寬手把左邊），不佔用 .th-content 的 flex
   版面空間，欄名再長、欄再窄都不會把箭頭擠到跳行或看不到 */
.sort-indicator {
  position: absolute;
  top: 50%;
  right: 8px;
  transform: translateY(-50%);
  display: flex;
  color: var(--color-text-muted);
  opacity: 0.5;
  font-size: 0.75rem;
  pointer-events: none;
}
.sort-indicator.is-active {
  opacity: 1;
  color: var(--bs-primary);
}

.col-resize-handle {
  position: absolute;
  top: 0;
  right: 0;
  width: 6px;
  height: 100%;
  cursor: col-resize;
  z-index: 2;
}
.col-resize-handle:hover {
  background-color: rgba(var(--bs-primary-rgb), 0.35);
}

/* 拖曳欄位排序時，資料列（td）也是 drop target（withDropTargetTdAttr），滑鼠移到
   該欄任一列都要有反應，不能只有表頭才亮；用 !important 蓋掉 task-band-*／選取列
   的底色，這個提示只在拖曳進行中短暫出現，優先權要蓋過其他常駐的列底色 */
.resizable-table :deep(td.drop-target-cell) {
  background-color: rgba(var(--bs-primary-rgb), 0.14) !important;
}

/* 用原生 <details>/<summary> 當「顯示欄位」下拉選單：不需要額外的 ref 追蹤開關狀態，
   點 summary 之外的地方也不會自動收合（範圍小、非高頻互動，可接受） */
.field-visibility-menu {
  position: relative;
}
.field-visibility-menu summary {
  list-style: none;
  cursor: pointer;
}
.field-visibility-menu summary::-webkit-details-marker {
  display: none;
}
.field-visibility-panel {
  position: absolute;
  top: calc(100% + 4px);
  right: 0;
  z-index: 5;
  display: flex;
  flex-direction: column;
  gap: 0.4rem;
  min-width: 160px;
  padding: 0.6rem 0.75rem;
  background: var(--bs-body-bg);
  border: 1px solid var(--bs-border-color);
  border-radius: 0.375rem;
  box-shadow: 0 0.5rem 1rem rgba(0, 0, 0, 0.15);
}
.field-visibility-item {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  margin: 0;
  font-weight: normal;
  white-space: nowrap;
}

/* 補報工表單：白底，色票照 shadcn/ui 官方 Zinc light theme 的預設（無彩色）
   組合抄——熊貓配色，不另外加彩色強調色。強調色統一用 zinc-900 黑，文字、
   色塊背景疊白字/圖示、裝飾線都用同一支，跟中性色階同一組，全表單只有
   黑/白/灰三階，最乾淨也最不會跟系統其他頁面的顏色語意（primary 藍、
   danger 紅）打架。Modal 本身的 CSS variable 介面在檔案最下方
   .backfill-modal-shadcn 全域樣式 */
.backfill-form {
  --bf-bg: #ffffff;
  --bf-surface: #f4f4f5;
  --bf-ink: #09090b;
  --bf-steel: #71717a;
  --bf-accent: #18181b;
  --bf-accent-text: #18181b;
  --bf-accent-soft: rgba(24, 24, 27, 0.08);
  --bf-line: #e4e4e7;
  --bf-danger-text: #dc2626;
  --bf-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

/* 分區：時段／機台爐號／數量／人員四段用細分隔線 + 小標籤隔開，取代原本
   擠在一起、只靠一條 <hr> 分兩半的排法；標籤前的小色條呼應下面工作
   時段的連接線，全表單只有一個色調，識別度集中不分散 */
.backfill-section {
  padding-bottom: 1rem;
  margin-bottom: 1rem;
  border-bottom: 1px solid var(--bf-line);
}
.backfill-section:last-child {
  padding-bottom: 0;
  margin-bottom: 0;
  border-bottom: none;
}
.backfill-section-title {
  display: flex;
  align-items: center;
  gap: 0.4rem;
  margin-bottom: 0.75rem;
  font-size: 0.75rem;
  font-weight: 700;
  letter-spacing: 0.08em;
  color: var(--bf-steel);
}
.backfill-section-title::before {
  content: "";
  display: inline-block;
  width: 10px;
  height: 2px;
  border-radius: 1px;
  background: var(--bf-accent-text);
}

/* 簽名元素：進站／出站時間原本是兩個互不相關的欄位，現在用一條連接線＋
   即時算出的時長串起來，變成「這是一段工作時段」而不是兩個孤立輸入框，
   同時讓現場人員送出前就能看出時間打錯（時長為負會整條變成 danger 色） */
.session-track {
  display: flex;
  align-items: flex-end;
  gap: 0.75rem;
}
.session-field {
  flex: 1 1 0;
  min-width: 0;
  margin-bottom: 0.75rem;
}
.session-connector {
  display: flex;
  flex: 0 0 auto;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  min-width: 6.5rem;
  padding-bottom: 0.6rem;
}
.session-connector-line {
  position: relative;
  width: 100%;
  height: 2px;
  border-radius: 1px;
  background: var(--bf-accent-text);
}
.session-connector-line::before,
.session-connector-line::after {
  content: "";
  position: absolute;
  top: 50%;
  width: 5px;
  height: 5px;
  border-radius: 50%;
  background: var(--bf-accent-text);
  transform: translateY(-50%);
}
.session-connector-line::before {
  left: -2px;
}
.session-connector-line::after {
  right: -2px;
}
.session-duration {
  margin-top: 0.4rem;
  font-family: var(--bf-mono);
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.01em;
  color: var(--bf-accent-text);
  white-space: nowrap;
  transition: color 0.15s ease;
}
.session-connector.is-invalid .session-connector-line,
.session-connector.is-invalid .session-connector-line::before,
.session-connector.is-invalid .session-connector-line::after {
  background: var(--bf-danger-text);
}
.session-connector.is-invalid .session-duration {
  color: var(--bf-danger-text);
}

@media (max-width: 575.98px) {
  .session-track {
    flex-direction: column;
    align-items: stretch;
  }
  .session-connector {
    min-width: 0;
    padding-bottom: 0;
  }
}

/* 數量區的輸入框用等寬數字對齊 + 等寬字體，單位疊在 input-group 尾巴，
   讀起來像儀表讀數，不用逐一去讀 label 才知道這格是 KG 還是 PCS */
.qty-input {
  text-align: right;
  font-family: var(--bf-mono);
  font-variant-numeric: tabular-nums;
}
.qty-unit {
  min-width: 2.75rem;
  justify-content: center;
  font-family: var(--bf-mono);
  font-size: 0.75rem;
  color: var(--bf-steel);
}

/* vue-multiselect 已選取的爐號標籤預設是飽和綠色，跟表單其餘顏色系統（zinc
   黑白灰）不搭、格外搶眼；改成同一支強調色統一 */
.backfill-form :deep(.multiselect__tag) {
  background: var(--bf-accent);
}
.backfill-form :deep(.multiselect__tag-icon)::after {
  color: rgba(255, 255, 255, 0.85);
}
.backfill-form :deep(.multiselect__tag-icon:hover) {
  background: #3f3f46;
}
.backfill-form :deep(.multiselect__option--highlight) {
  background: var(--bf-accent);
}
.backfill-form :deep(.multiselect__option--highlight::after) {
  background: var(--bf-accent);
}

/* 機台清單依工作區域（ta_eci001）分組，標題列借用 vue-multiselect 的
   $isDisabled 讓 library 原生的選取/鍵盤導覽自動跳過——這裡用不到「真的停用
   某台機器」的情境，所有 disabled 選項都是我們自己塞的標題列。library 對
   disabled 選項的 <span> 內建 onMousedown 會呼叫 selectGroup()，該函式讀
   this.groupValues（我們沒設這個 prop）→ undefined.every() 直接炸掉
   （Cannot read properties of undefined (reading 'every')）。曾經把
   pointer-events:auto 蓋回 <span> 本身讓收合點擊生效，但這樣點到 <span>
   padding（.machine-zone-header 沒蓋滿的區域）就會直接命中那顆會炸的
   onMousedown。改成只保留配色覆蓋，<span> 維持 library 預設的
   pointer-events:none（不會被當成點擊目標，selectGroup 永遠不會被觸發），
   靠 .machine-zone-header 用 absolute + inset:0 蓋滿整個 <span> 的可點擊
   範圍，點擊一律落在自己的 div 上 */
.backfill-form :deep(.multiselect__option--disabled) {
  background: var(--bf-surface) !important;
  color: var(--bf-ink) !important;
}
.machine-zone-header {
  position: absolute;
  inset: 0;
  padding: 12px;
  box-sizing: border-box;
  font-weight: 700;
  font-size: 0.8rem;
  letter-spacing: 0.03em;
  /* 子元素顯式宣告 pointer-events 會蓋掉 <span> 繼承下來的 none（不受
     ancestor 的 !important 影響），工作紀錄表格那顆 multiselect 用
     use-teleport 搬到 <body> 也吃得到，不用管 teleport */
  pointer-events: auto;
  cursor: pointer;
}
.machine-zone-header svg {
  transition: transform 0.15s ease;
}
.machine-zone-header__chevron--collapsed {
  transform: rotate(-90deg);
}

/* 人員：搜尋框加放大鏡，已加入名單改用列表而非陽春 <table>，工號用等寬
   徽章跟數量區的讀數風格呼應 */
.personnel-search-icon {
  color: var(--bf-steel);
}
.personnel-list {
  margin: 0;
  padding: 0;
  list-style: none;
  background: var(--bf-surface);
  border: 1px solid var(--bf-line);
  border-radius: 0.375rem;
  overflow: hidden;
}
.personnel-row {
  display: flex;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.75rem;
}
.personnel-row + .personnel-row {
  border-top: 1px solid var(--bf-line);
}
/* 頭像縮寫圓圈：取代原本純文字的工號徽章，姓名前兩碼當縮寫，不需要新欄位 */
.personnel-avatar {
  display: flex;
  flex: 0 0 auto;
  align-items: center;
  justify-content: center;
  width: 2.75rem;
  height: 2.75rem;
  border-radius: 50%;
  background: var(--bf-accent-soft);
  color: var(--bf-accent-text);
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: -0.02em;
}
.personnel-info {
  display: flex;
  flex: 1 1 auto;
  min-width: 0;
  flex-direction: column;
}
.personnel-name {
  font-size: 1.1rem;
  font-weight: 600;
  color: var(--bf-ink);
}
.personnel-code {
  font-family: var(--bf-mono);
  font-size: 0.9rem;
  color: var(--bf-steel);
}
.personnel-empty {
  padding: 0.6rem 0.75rem;
  border: 1px dashed var(--bf-line);
  border-radius: 0.375rem;
  color: var(--bf-steel);
  font-size: 0.85rem;
  text-align: center;
}

/* 補報工必填欄位加紅色星號；機台／起訖時間走 BFormGroup 的 homnreen-required
   慣例，人員名單不是 BFormGroup（是搜尋 + 清單），直接在區塊標題後加星號 */
:deep(.homnreen-required) label::after {
  color: var(--bf-danger-text);
  content: " *";
}
.backfill-section-title--required::after {
  color: var(--bf-danger-text);
  content: " *";
}

@media (prefers-reduced-motion: reduce) {
  .session-duration {
    transition: none;
  }
}

:deep(select) option {
  color: var(--bs-secondary);
}
:deep(select) option[value="P"] {
  color: var(--bs-primary);
}
:deep(select) option[value="I"] {
  color: var(--bs-danger);
}
:deep(select) option[value="Y"] {
  color: var(--bs-success);
}
</style>

<style>
/* 補報工 Modal：系統其餘頁面都是亮色，這裡不能整個換暗色主題，改回白底黑字，
   色票照 shadcn/ui 的 Zinc light theme 預設（無彩色）抄，不是自己調的顏色
   （跟上面 .backfill-form 用同一套 token 數值，只是這裡要覆寫的是 Bootstrap
   原生 modal-content/表單元件，寫死 hex 而非 CSS var，因為 BModal 的
   header/footer/close 按鈕是元件自己的模板，不是我們 slot 進去的內容，
   scoped style 的 :deep() 吃不到——跟 teleport 無關，純粹是那些節點不屬於
   這個元件的 render 輸出，所以獨立開一個非 scoped 區塊，改用 Bootstrap 5.3
   modal 本身的 CSS variable 介面覆寫，不用 !important 硬蓋 */
.backfill-modal-shadcn {
  --bs-modal-bg: #ffffff;
  --bs-modal-color: #09090b;
  --bs-modal-border-color: #e4e4e7;
  --bs-modal-header-border-color: #e4e4e7;
  --bs-modal-footer-border-color: #e4e4e7;
}

.backfill-modal-shadcn .form-label,
.backfill-modal-shadcn label,
.backfill-modal-shadcn .form-text:not(.text-danger) {
  color: #09090b;
}

.backfill-modal-shadcn .form-control,
.backfill-modal-shadcn .form-select,
.backfill-modal-shadcn .input-group-text,
.backfill-modal-shadcn .multiselect__tags,
.backfill-modal-shadcn .multiselect__input,
.backfill-modal-shadcn .multiselect__single {
  background-color: #ffffff;
  border-color: #e4e4e7;
  color: #09090b;
}
.backfill-modal-shadcn .form-control::placeholder,
.backfill-modal-shadcn .multiselect__placeholder,
.backfill-modal-shadcn .multiselect__input::placeholder {
  color: #a1a1aa;
}
.backfill-modal-shadcn .form-control:focus,
.backfill-modal-shadcn .form-select:focus {
  background-color: #ffffff;
  color: #09090b;
  border-color: #18181b;
  box-shadow: 0 0 0 0.25rem rgba(24, 24, 27, 0.15);
}

.backfill-modal-shadcn .multiselect__content-wrapper {
  background-color: #ffffff;
  border-color: #e4e4e7;
  color: #09090b;
}
.backfill-modal-shadcn .multiselect__option {
  color: #09090b;
}
/* 上面那條把所有選項文字都設成黑色，但選中/滑過的那一列背景被
   .backfill-form :deep(.multiselect__option--highlight) 蓋成黑底（var(--bf-accent)），
   兩條規則 specificity 打平、這條在後面所以贏，結果黑字疊黑底看不見——
   必須明確把 highlight 狀態的文字改回白色 */
.backfill-modal-shadcn .multiselect__option--highlight,
.backfill-modal-shadcn .multiselect__option--highlight::after {
  color: #fff;
}

.backfill-modal-shadcn .list-group-item {
  background-color: #ffffff;
  border-color: #e4e4e7;
  color: #09090b;
}
.backfill-modal-shadcn .list-group-item:hover,
.backfill-modal-shadcn .list-group-item:focus {
  background-color: #f4f4f5;
}

.backfill-modal-shadcn .alert-danger {
  background-color: #fef2f2;
  border-color: #fecaca;
  color: #dc2626;
}
</style>
```

