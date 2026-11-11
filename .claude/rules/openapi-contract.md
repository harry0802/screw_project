# OpenAPI 契約規範

後端 API 是前後端的契約。**新增或修改會被前端呼叫的 API，同一個 commit 必須同步更新 OpenAPI**；前端型別從文件產生，不手寫。

## 後端（laravel）

- work 模組：手動維護 `app/OpenApi/WorkRoutes.php`，改完跑 `php artisan l5-swagger:generate work`（容器內），一起 commit `storage/api-docs/work-docs.json`。不得把 `api/work/` 加回自動產生。
- 其他模組：`app/OpenApi/GeneratedApiRoutes.php` 由 `scripts/generate-swagger-routes.php` 產生。
- 註解要寫：參數（必填與否、型別、範例）、成功回傳的欄位、錯誤碼（404／422）。沒填值可能是 `null` 的欄位標 `nullable: true`。
- 不暴露後端實作細節；欄位說明用現場看得懂的話。
- 有認證的路由標 `security`；現場免登入路由不標，並在 description 寫明免登入。

## 前端（mes、work）

- 型別來源只有一個：`openapi-typescript` 從文件產生（work 已有 `pnpm gen:types`），禁止手寫與後端重複的 interface。
- **靜態（TS）**：呼叫 API 的函式用產生的型別當回傳型別。
- **動態（zod）**：只在「資料來源不可信、或要擋髒資料才不會壞畫面」時用，例如：外部系統透傳的資料（ConMas）、表單輸入、`localStorage`。用 `z.infer` 推型別，不要再手寫第二份。
- 不是每個 API 都要 zod。內部自家後端、型別已由文件產生的，不加 zod，避免兩套契約打架。
- 欄位對不上時，先改後端文件，再重新產生型別，不在前端用 `as` 硬轉。

## 補舊帳

沒進 OpenAPI 的舊 API 依 `docs/openapi-backfill-plan.md` 逐步補；碰到哪條要改，就順手補哪條。
