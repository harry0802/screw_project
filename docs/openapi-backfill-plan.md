# OpenAPI 補齊計畫

目標：後端每條會被前端呼叫的 API 都在 OpenAPI 文件裡，前端靠它產生型別，不再手寫、不再各自猜欄位。

## 現況（2026-11-11 粗比對，路徑＋方法）

- 已註冊 API 路由 432 條，文件裡找不到的約 190 條。
- 數字偏高：`apiResource` 的空殼方法（`store`／`show`／`update`／`destroy` 沒實作）和 PUT／PATCH 重複都算進去；Swagger 自己的路由（`docs`、`oauth2-callback`）不用補。
- 原因：work 模組手動維護 `laravel/app/OpenApi/WorkRoutes.php`，其他模組靠 `scripts/generate-swagger-routes.php` 自動產生，新模組沒跑到或沒人補。

| 模組 | 缺（粗估） |
|---|---|
| `mes/staff-schedule`（排班） | 36 |
| `trigger-rotary-part` | 34 |
| `optical-sorting-machine` | 25 |
| `glpi-kpi` | 11 |
| `mes/capacity-review` | 9 |
| `work/*` | 約 30（扣掉空殼後實際較少） |
| 其他零星（`con-mas`、`report-limits`、`report-alerts`…） | 少量 |

## 補的順序

1. **work 現場真的會呼叫的**（最優先，work 已有 `gen:types`）
   - `POST work/work/{work}/shift-change`
   - `GET work/personnel/search`、`GET work/personnel/search-public`
   - `work/work-amendment/*`（backfill、work、fine-drawn、work-personal、task status）
   - `GET work/qrcode`、`work/working-area` 的實際有用的方法
2. **mes 正在做畫面的模組**：排班、產能檢討、報工限制、異常警示。
3. **其餘**（旋轉零件、光學篩選機、GLPI KPI）：前端要接的時候再補。
4. **空殼方法**：不補文件；要嘛刪路由、要嘛等真的實作再補。

每一條要補的流程：先確認前端真的有用 → 看 Controller 的驗證規則和回傳 → 寫註解 → 重新產生文件 → 前端 `gen:types`。

## 完成標準

- 新增的 API：同一個 commit 一定附 OpenAPI（見 `.claude/rules/openapi-contract.md`）。
- 舊 API：用「路由對文件」的比對腳本重跑，work 模組缺的歸零（空殼除外），其餘依序遞減。
- 比對方式：取 `app('router')->getRoutes()` 的路徑＋方法，對 `storage/api-docs/*.json` 的 `paths`。（`php artisan route:list` 目前會因 `App\Http\Controllers\Api\Work\SelfCheckController` 不存在而失敗，先別用。）

## 已知待處理

- `route:list` 因上面那個不存在的 Controller 壞掉，路由表有殘留。
- mes 還沒有 `gen:types`（只有 zod 依賴）。補 mes 型別前先決定產生到哪個路徑。
