# Vitest Testing Principles

> Claude Code 撰寫或修改任何測試時，必須遵守本文件。
> 適用範圍:`*.test.ts`, `*.test.tsx`, `*.spec.ts`, Vitest + Testing Library + MSW。

## Core Rule

**測試驗證「意圖 (Intention)」,永不驗證「實作細節 (Implementation)」。**

一個測試只允許在「系統意圖未被滿足」時失敗 (The Golden Rule of Assertions)。
若測試會因重構(改演算法、改變數名、for → map、fetch → axios)而失敗,即為違規,必須改寫。

## MUST

1. **AAA 結構**:每個測試依序為 Arrange / Act / Assert 三區塊,用空行分隔。Act 只觸發一個核心行為(1–2 行)。
2. **只斷言可觀察的輸出**:回傳值、UI 上使用者可見的變化、寫入 DB 的資料、發出的 request payload(經 MSW 攔截)。
3. **隔離外部邊界**:任何網路請求一律用 MSW mock,不得依賴真實伺服器。測試不因網路狀況而 flaky。
4. **測試失敗時先信任測試**:預設修正實作,不是改 expected 值。除非商業意圖本身已變更,才更新測試。
5. **同時測魯棒性**:對外部依賴,除了 happy path,需覆蓋 `500`、timeout/`delay()` 等異常情境,斷言錯誤處理後的使用者可見結果。
6. **測試名稱描述意圖**,用行為語句,不含實作字眼。
   - ✅ `test('當購物車滿千時,應正確折抵百元')`
   - ❌ `test('應該調用 calculateAlgorithmA')`

## MUST NOT

1. **禁止 `vi.spyOn` / `toHaveBeenCalled` 於內部方法**:不得斷言私有方法、內部模組、內部函數是否被呼叫、被呼叫幾次、以什麼參數呼叫。(對外部邊界的 request 斷言例外,但優先斷言最終結果。)
2. **禁止斷言內部狀態**:React `useState` 具體值、內部變數、class 私有屬性。
3. **禁止斷言 DOM 實作結構**:特定節點層級、className 如 `span.text-red`、wrapper 深度。改斷言使用者實際看見的文字/角色 (`getByRole`, `getByText`)。
4. **禁止過度 mock 內部模組**:mock 掉被測邏輯本身會產生 False Positive(功能壞了測試仍過)。只 mock 系統邊界(網路、時間、隨機、檔案系統)。
5. **禁止一個測試塞多個 Act**:多行為 = 拆成多個測試。
6. **禁止為覆蓋率而寫測試**:覆蓋率是副產物,不是目標。

## Assertion Checklist(寫下每個 expect 前自問)

- 這個斷言失敗,是否必然代表「使用者/呼叫者得到的承諾」被打破?
- 若同事把內部實作全部重寫但外部行為不變,這個斷言還會過嗎?→ 不會就重寫斷言。

## Canonical Examples

```ts
// ❌ 綁定實作,重構即壞
test("checkout 應調用 calculateAlgorithmA", () => {
  const cart = new ShoppingCart();
  const spy = vi.spyOn(cart, "calculateAlgorithmA");
  cart.checkout();
  expect(spy).toHaveBeenCalled();
});

// ✅ 鎖定意圖:滿千折百
test("當購物車滿千時,應正確折抵百元", () => {
  // Arrange
  const cart = new ShoppingCart();
  cart.addItem({ name: "高級鍵盤", price: 1200 });

  // Act
  const finalPrice = cart.getFinalPrice();

  // Assert
  expect(finalPrice).toBe(1100);
});
```

```ts
// ✅ 邊界隔離 + 異常情境 (MSW)
import { http, HttpResponse } from "msw";
import { server } from "./mocks/server";

it("fetches the user by id", async () => {
  // Arrange (MSW handler 已於 setup 定義)

  // Act
  const user = await fetchUser("abc-123");

  // Assert
  expect(user).toEqual({ name: "Cody" });
});

it("伺服器 500 時應回傳友善錯誤", async () => {
  // Arrange
  server.use(
    http.get("https://example.com/user", () =>
      HttpResponse.json(null, { status: 500 }),
    ),
  );

  // Act & Assert
  await expect(fetchUser("abc-123")).rejects.toThrow("無法取得使用者資料");
});
```

## Failure Triage

測試紅燈時的處理順序:

1. 讀 Assertion → 確認測試描述的意圖是否仍是正確的商業需求。
2. 意圖正確 → 修實作,直到綠燈。
3. 意圖已變更(產品需求改了)→ 更新測試以反映新意圖,並在 commit message 註明。
4. 測試因外部環境(網路、時間)失敗 → 這是邊界洩漏,補上 mock,不是重跑到過。

## Quick Reference

| 面向                  | 對待方式                |
| --------------------- | ----------------------- |
| 意圖 (Intention)      | 斷言的唯一目標,鎖死     |
| 實作 (Implementation) | 黑盒子,完全忽略         |
| 邊界 (Boundary)       | MSW 隔離 + 刻意注入異常 |
