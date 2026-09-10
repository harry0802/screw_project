# `PATCH /api/work/schedule/{schedule}` 消費者調查

調查目的：在把 `laravel` 的 `App\Http\Controllers\Api\Work\ScheduleController::update()` 從目前
「無白名單、`$request->all()` 全欄位 mass-update」改成白名單化之前，先確認除了 `work` 前端即將移除的
呼叫方之外，還有沒有其他消費者（尤其是 `mes` 前端），以及這支路由本身的認證狀況。

調查方式：對三個 repo（`laravel`、`work`、`mes`）逐一用 `grep -rn` 搜尋路由字串
（`work/schedule`、`/schedule/sort` 等各種可能寫法），並實際打開命中的檔案確認上下文；同時打開
`laravel/routes/api.php`、`laravel/bootstrap/app.php`、`laravel/storage/api-docs/*.json`、
`laravel/app/OpenApi/WorkRoutes.php` 逐行核對路由中介層與 OpenAPI 文件內容。以下每條結論都附實際
`file:line` 出處。

---

## 結論摘要

| 問題 | 結論 |
|---|---|
| 1. `mes` 有沒有呼叫這支 API？ | **有，而且是現役、使用中的呼叫，共 4 個呼叫點（分散在 2 個檔案）**，其中一個呼叫點傳的欄位跟 `work` 前端即將移除的呼叫方完全一樣：`cold_heading_unit_weight`。 |
| 2. 這支路由理論上哪些 client 有權限打？ | **目前完全沒有認證中介層**——不是「`work`/`mes` 共用同一組 token」的問題，而是這支路由（`schedules` 這個 `apiResource` 整組）在 `routes/api.php` 裡沒有被包進任何 `auth:sanctum` group，任何能連到後端網段的 client 理論上都能未登入呼叫。OpenAPI 文件（`storage/api-docs/work-docs.json`、`app/OpenApi/WorkRoutes.php`）標記 `security: [['sanctum'=>[]]]` 與實際路由設定不符，是文件過時／失真。 |
| 3. `sort` 分支有沒有實際呼叫方？ | **有，在 `mes` 找到唯一呼叫方**：`mes/src/views/Schedule.vue:547` 的 `axios.put('/work/schedule/sort', {...})`。這條分支不是死代碼。 |
| 4. `mes/CONTEXT.md` 有沒有提到跟 `schedules` 表或這支 API 的整合關係？ | **沒有直接提到**。`mes/CONTEXT.md` 裡唯一與 `schedules` 表相關的字句是講 `fine_drawn_heat_nos` 欄位驗證要對照 `schedules.work_order_id`（讀取關係，不是這支 API 的寫入整合），沒有任何一段描述 `Schedule.vue`／`WorkStatus.vue` 對這支 PATCH/PUT 端點的呼叫。 |

---

## 1. `mes` repo 對這支 endpoint 的呼叫

用指令：

```
grep -rn "work/schedule" --include='*.js' --include='*.ts' --include='*.vue' . | grep -v node_modules
```

在 `/home/harry/screw_project/mes` 找到以下命中（已排除 `schedule-run`、`schedule-date` 這兩支不同的
endpoint）：

- `mes/src/views/Schedule.vue:547` — `axios.put('/work/schedule/sort', {...})`
- `mes/src/views/Schedule.vue:607` — `axios.put(\`/work/schedule/${item.id}\`, {...})`
- `mes/src/views/Schedule.vue:686` — `axios.put('/work/schedule/' + item.id, {...})`
- `mes/src/views/Schedule.vue:711`、`:755` — `GET`，非 mass-update 範圍，僅列出供對照
- `mes/src/views/maintain/WorkStatus.vue:606` — `axios.patch(\`/work/schedule/${item.schedule_id}\`, {...})`

由於 Laravel 的 `Route::apiResource()` 會把 `PUT` 與 `PATCH` 都導到同一個 `ScheduleController::update()`
方法（見下方第 2 節路由證據），上述所有 `put`／`patch` 呼叫，無論前端寫的是哪個 HTTP method，實際上都是
呼叫同一支 `update()`。

### 1-1. `sort` 分支呼叫方（對應問題 3）

`mes/src/views/Schedule.vue:544-549`：

```js
axios
  .put('/work/schedule/sort', {
    id: form.id.join(),
    sort: form.sort.join(),
    operation_id: form.operation_id,
    updated_user: profileStore.user.code
  })
```

這裡 URL path 參數字面值就是 `sort`（字串），對應 `ScheduleController::update(Request $request, string $id)`
裡 `switch ($id) { case 'sort': ... }` 這條分支
（`laravel/app/Http/Controllers/Api/Work/ScheduleController.php:222-251`）。呼叫入口是
`updateSchedulesSort()` 函式（`mes/src/views/Schedule.vue:509-568`，PUT 呼叫在 547 行），由
`onBlur(item, 'sort')`（`Schedule.vue:571-596`）在使用者編輯排序欄位時觸發——這是排程頁面「拖曳/輸入排序」
功能現役使用中的路徑，不是死代碼。

傳入欄位：`id`（逗號分隔字串）、`sort`（逗號分隔字串）、`operation_id`、`updated_user`。全部落在
`sort` 分支自己手動組的 `update([...])`（`ScheduleController.php:233-236`、`242-245`），沒有動到
`default` 分支的 `$request->all()` mass-update；`sort` 分支本身雖然也沒白名單，但它是手動指定欄位
`schedules.sort`／`schedules.updated_user`，跟 `default` 分支「$request->all() 整包塞進去」的風險型態不同。

### 1-2. `default` 分支（mass-update）的其他呼叫方

**(a) 交貨日更新** — `mes/src/views/Schedule.vue:604-609`：

```js
axios
  .put(`/work/schedule/${item.id}`, {
    delivery_date: item.delivery_date ? $dayjs(item.delivery_date).format('YYYY-MM-DD') : null,
    updated_user: profileStore.user.code
  })
```

由 `onBlur(item, 'delivery_date')` 觸發（`Schedule.vue:601-618`）。傳入欄位：`delivery_date`、
`updated_user`。

**(b) 生管/產線備註更新** — `mes/src/views/Schedule.vue:685-690`：

```js
axios
  .put('/work/schedule/' + item.id, {
    production_management_note: item.production_management_note,
    production_line_note: item.production_line_note,
    updated_user: profileStore.user.code
  })
```

由 `onBlur(item)` 的 `default` case 觸發（`Schedule.vue:684-698`）。傳入欄位：
`production_management_note`、`production_line_note`、`updated_user`。

**(c) 單位重更新（與 `work` 前端即將移除的呼叫方同一個欄位）** — `mes/src/views/maintain/WorkStatus.vue:604-611`：

```js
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
```

這是**現役使用中**的呼叫，不是殘留程式碼：`patchSchedule` 綁在畫面上一個可編輯的表格輸入框，觸發位置在
`mes/src/views/maintain/WorkStatus.vue:1599-1605`：

```vue
<template #cell(cold_heading_unit_weight)="row">
  <BFormInput
    v-model="row.item.cold_heading_unit_weight"
    @change="patchSchedule(row.item)"
    @keydown.enter="$event.target.blur()"
    autocomplete="off"
    style="width: 90px"
  />
</template>
```

該欄位是 `WorkStatus.vue` 主表格欄位定義的一部分（`mes/src/views/maintain/WorkStatus.vue:191-197`，
`key: "cold_heading_unit_weight"`，`label: "單位重 g"`）。

**重要結論**：`work` 前端目前唯一呼叫方 `src/modules/working/composables/useWorkingForm.ts:314-317`、
`:353-356`（透過 `workingApi.js:164-165` 的 `updateSchedule()`）與 `mes` 這個呼叫方，傳的是**完全同一個
欄位** `cold_heading_unit_weight`，只是編輯情境不同（`work` 是操作員報工完工/存檔時寫入，`mes` 是後台
`WorkStatus` 頁面人工修正時寫入）。若之後把這支 API 白名單化，白名單**必須保留**
`cold_heading_unit_weight`，否則會直接打壞 `mes` 這個現役維護頁面的功能，跟「`work` repo 的呼叫方即將被
移除」無關——`mes` 這邊沒有要移除的計畫痕跡（commit log、code comment 均無相關訊息）。

---

## 2. laravel 路由與認證狀況（對應問題 2）

### 2-1. 路由定義

`laravel/routes/api.php:225`：

```php
Route::apiResource('schedule', ScheduleController::class);              // 排程
```

此行在 `Route::prefix('work')->group(function () { ... })` 區塊內
（`laravel/routes/api.php:213-256`）。`apiResource` 會自動產生
`GET /api/work/schedule`、`GET /api/work/schedule/{schedule}`、
`PUT/PATCH /api/work/schedule/{schedule}`、`DELETE /api/work/schedule/{schedule}` 等路由，
`PUT` 與 `PATCH` 都對應同一個 controller action `update()`（Laravel 框架標準行為，本檔未另外覆寫）。

### 2-2. 認證中介層——目前完全沒有

檢查 `laravel/routes/api.php` 全檔的 `Route::group`／`middleware` 分佈
（`grep -n "middleware\|Route::group\|Route::prefix"`）：

- `laravel/routes/api.php:94-192` 是一個獨立的 `Route::group(['middleware' => ['auth:sanctum']], ...)`
  區塊，只包含 `hr`、`con-mas`、`old-erp`、`mes`（`staff-schedule` 子路由）、`wip`、
  `trigger-rotary-part` 這幾個 prefix，**不包含 `work` prefix**。
- `work` prefix 的路由群組另外從 `laravel/routes/api.php:213` 開始（`Route::prefix('work')->group(...)`），
  是獨立於上面 94-192 區塊之外的呼叫，本身**沒有掛任何 `middleware` 參數**。
- `work` 群組內部只有 `work-amendment`、`personnel/search` 這兩類子路由被額外包進
  `Route::group(['middleware' => ['auth:sanctum']], ...)`
  （`laravel/routes/api.php:245-255`），`schedule`（第 225 行）不在這個內層 group 裡，不受其保護。

再檢查全域中介層設定 `laravel/bootstrap/app.php:16-19`：

```php
->withMiddleware(function (Middleware $middleware): void {
    $middleware->redirectGuestsTo(function (Request $request) {
        return $request->is('api/*') ? null : route('login');
    });
})
```

只設定了「訪客被導向哪裡」的行為（api 路徑不導向登入頁，直接回 401/其他），**沒有**對 `api` middleware
group 額外附加 `auth`／`auth:sanctum`。專案沒有 `app/Http/Kernel.php`（Laravel 11 結構，全域中介層只在
`bootstrap/app.php` 設定），確認過 `find . -iname Kernel.php` 查無結果。

**結論**：`PATCH/PUT/GET/DELETE /api/work/schedule{,/…}` 這一整組路由目前對外**沒有任何認證要求**，
不是「`work`/`mes` 共用同一組 API token 因此都打得到」這種相對溫和的情境，而是任何能連上這個 Laravel
服務網段的 HTTP client（不需要登入、不需要 sanctum token）理論上都能直接呼叫。這比原調查問題假設的情境更
寬鬆。

### 2-3. OpenAPI 文件與實際路由的落差

`laravel/app/OpenApi/WorkRoutes.php:417-448`（`PATCH` 版本的屬性註解）：

```php
#[OA\Patch(
    path: '/api/work/schedule/{schedule}',
    tags: ['Work.工單'],
    summary: '更新排程（部分欄位）',
    operationId: 'updateSchedule',
    security: [['sanctum' => []]],
    ...
```

對應產出的 `laravel/storage/api-docs/work-docs.json:929-1029`（`patch` 區塊）同樣標記
`"security": [{"sanctum": []}]`，且 `requestBody` 只列出 `status`、`pqc`、`customer_confirm`、
`line_id`、`updated_user` 五個欄位（`work-docs.json:947-969`）——**完全沒有出現** `cold_heading_unit_weight`、
`delivery_date`、`production_management_note`、`production_line_note`、`sort` 這些實際上正被兩個前端寫入
的欄位。也就是說：

1. 文件標記的 `sanctum` 認證要求，跟路由實際設定（無認證）不一致，文件是過時／理想狀態的記載，不能作為
   「這支 API 需要登入才能打」的證據。
2. 文件記載的可寫欄位清單，跟 `mes`／`work` 兩個前端實際在用的欄位清單也不一致——這也印證了
   `default` 分支 `$request->all()` 沒有白名單的實際影響範圍，比 OpenAPI 文件描述的大得多。

### 2-4. `work`／`mes` 是否走同一個後端

`mes/src/main.js:44`：`axios.defaults.baseURL = "/api";`（`mes/src/main.js:43` 註解掉的舊寫法是
`http://192.168.1.8:8080/api`，可推斷正式環境走同一台後端，開發環境走 proxy）。`work` 前端同樣是打
`/api` 開頭的相對路徑（`workingApi.js:165` 的 `axios.patch(\`/work/schedule/${scheduleId}\`, data)`，
`axios` 實例設定未在本次調查範圍內另外複查，但路徑格式一致）。兩者共用同一個 Laravel 後端這件事本身在此次
調查中不是關鍵——因為這支端點根本沒有認證檢查，「是否共用同一組 token」已經不影響誰能呼叫它。

---

## 3. `mes/CONTEXT.md` 是否記載此整合（對應問題 4）

指令：

```
grep -n -i "schedule\|cold_heading_unit_weight" /home/harry/screw_project/mes/CONTEXT.md
```

結果只命中一行，`mes/CONTEXT.md:15`：

> A01 站專屬欄位（`fine_drawn_heat_nos`），紀錄這筆 Work 用到的原料爐號，可複選。合法值綁定「這張工單」
> （`schedules.work_order_id`），必須通過 `/tiptop/available-heat-no` 查詢到的清單比對（不分大小寫）
> 才能送出，後端 `assertFineDrawnHeatNosValid` 是唯一事實來源，前端 multiselect 選項只是輔助，不能取代
> 這道驗證。

這一句提到的是**讀取** `schedules.work_order_id` 做驗證比對，跟本次調查的 `PATCH /api/work/schedule/{id}`
**寫入**端點無關，也沒有任何段落描述 `Schedule.vue` 或 `WorkStatus.vue` 對這支端點的呼叫、或
`cold_heading_unit_weight`／`sort`／`delivery_date`／`production_management_note`／
`production_line_note` 這些欄位的維護責任歸屬。

**結論：查無證據**——`mes/CONTEXT.md` 沒有記載這支 API 或 `schedules` 表寫入面的整合關係，這件事完全是
「程式碼裡有、文件沒寫」的落差，不是本次調查的疏漏。

---

## 對「白名單化 `ScheduleController::update()` default 分支」的影響（風險提示）

若要把 `laravel/app/Http/Controllers/Api/Work/ScheduleController.php:253-257` 的
`default` 分支從 `$request->all()` 改成白名單，白名單**必須至少涵蓋**以下已確認現役使用中的欄位，否則
會直接打壞 `mes` 前端兩個頁面的既有功能：

- `cold_heading_unit_weight`（`mes/src/views/maintain/WorkStatus.vue:606-608`，且 `work` 前端目前也在用
  同一欄位，即使 `work` 側呼叫方即將移除，`mes` 側仍需要）
- `delivery_date`（`mes/src/views/Schedule.vue:607`）
- `production_management_note`、`production_line_note`（`mes/src/views/Schedule.vue:686-689`）
- `updated_user`（上述三個呼叫方都會帶，用於記錄修改人）

`sort` 分支（`ScheduleController.php:222-251`）是獨立的 `switch` case，不受 `default` 分支白名單化影響，
但因為它本身也是手動 `update([...])` 不經白名單，若之後要一併整理，其呼叫方是
`mes/src/views/Schedule.vue:547`（見本文件第 1-1 節），欄位為 `id`、`sort`、`operation_id`、
`updated_user`，改動前需同步確認。
