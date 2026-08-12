# 01 — 資料庫與路由基礎建設（work_amendments 表 + auth:sanctum 路由群組）

**What to build:** 新增 `work_amendments` 資料表與 `WorkAmendmentController` 骨架，並在既有 `Route::prefix('work')->group()` 內新增一個巢狀的 `auth:sanctum` 子群組，掛上 3 條新路由（`POST work-amendment/backfill`、`PATCH work-amendment/work/{work}`、`PATCH work-amendment/work-personal/{work_personal}`），路由先指向骨架方法（回傳 501 或空殼即可）。純基礎建設，不含任何業務邏輯，讓後續兩張功能票可以各自平行開工。

**Blocked by:** None — can start immediately.

**Status:** done（commit `103e5ea`，laravel repo）

- [x] Migration 建立 `work_amendments` 表：`id`、`action`（`backfill`｜`time_range_edit`）、`target_type`（`work`｜`work_personal`）、`target_id`、`field`（nullable）、`old_value`（nullable string）、`new_value`（text）、`user_id`（not nullable）、`created_at`；無 `updated_at`
- [x] 新建 `app/Http/Controllers/Api/Work/WorkAmendmentController.php` 骨架（3 個方法：`backfill`、`updateWorkTime`、`updateWorkPersonalTime`）
- [x] `routes/api.php` 的 `Route::prefix('work')->group()` 內新增巢狀 `auth:sanctum` 子群組，只包這 3 條新路由；其餘既有 `/api/work/*` 路由完全不動、不受影響
- [x] 確認未帶 Bearer token 呼叫這 3 條新路由回傳 401，其餘既有 `/api/work/*` 路由行為不變（`tests/Feature/Api/Work/WorkAmendmentRouteAuthTest.php`，3 個測試皆過）
