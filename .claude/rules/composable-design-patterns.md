---
globs: ["**/*.vue", "**/*.ts", "**/*.js"]
---

## Vue 3 Composable 設計心法

通用於任何 Vue 3 + Composition API 專案，與目錄結構或技術選型無關。

### 跨層資料傳遞決策順序

遇到「資料要往下傳很多層」時，依序評估，不要直接跳到全域狀態管理（Pinia/Vuex）：

```
1. slot              — UI 結構問題（這個框框裡要放什麼）
2. provide / inject  — 跨層資料問題（這個資料要讓深層組件讀到）
3. 全域 store        — 全域 client state（多個不相關頁面都要用）
```

禁止「因為要傳很多層」就直接用全域 store——先評估能否用 slot 重組結構。

```vue
<!-- ❌ 中間層 AppLayout 不需要 user，只是負責往下傳 -->
<AppLayout :user="user">
  <Feed />
</AppLayout>

<!-- ✅ slot：在真正需要 user 的地方直接注入，AppLayout 不需要知道 user 存在 -->
<AppLayout>
  <template #header><UserGreeting :user="user" /></template>
  <template #content><Feed :user="user" /></template>
</AppLayout>
```

```ts
// ✅ slot 解決不了（資料要給深層子樹的多個元件）才用 provide/inject
// 例如：同一模組內的 wizard 多步驟元件都要讀目前使用者
provide(CURRENT_USER_KEY, readonly(currentUser));
```

`provide / inject` 的 key 必須用 `Symbol` 或具名常數，禁止直接用字串。

### computed vs ref 的邊界

衍生狀態（可從其他 `ref` / `computed` 算出的值）一律用 `computed`，禁止另開 `ref` 手動同步；`watch` 只能用於副作用（呼叫 API、寫 localStorage、觸發動畫），不能用來同步可推導的狀態。

```ts
// ❌ total 是 items 的衍生值，卻用 ref + watch 手動同步，多一層失準風險
const items = ref<OrderItem[]>([]);
const total = ref(0);
watch(
  items,
  (newItems) => {
    total.value = newItems.reduce((acc, i) => acc + i.price, 0);
  },
  { deep: true },
);

// ✅ 衍生值用 computed，永遠與來源同步，無需手動維護
const items = ref<OrderItem[]>([]);
const total = computed(() => items.value.reduce((acc, i) => acc + i.price, 0));
```

### Composable IoC（控制反轉）

composable 內部行為需要讓使用端客製化時，透過 options 函數注入；禁止暴露 setter 讓外部直接改寫內部狀態。

```ts
// ❌ 暴露 setter，外部可以任意覆寫內部狀態，行為不可預期
export function useToggle() {
  const isOn = ref(false);
  return {
    isOn,
    setIsOn: (v: boolean) => {
      isOn.value = v;
    },
  };
}

// ✅ 用 options 函數讓外部「決定要不要允許這次行為」，而不是直接改狀態
interface UseToggleOptions {
  canToggle?: (current: boolean) => boolean;
  onToggle?: (next: boolean) => void;
}
export function useToggle(options: UseToggleOptions = {}) {
  const isOn = ref(false);
  function toggle() {
    if (options.canToggle && !options.canToggle(isOn.value)) return;
    isOn.value = !isOn.value;
    options.onToggle?.(isOn.value);
  }
  return { isOn: readonly(isOn), toggle };
}
```

### Composable 回傳屬性物件 + `v-bind`

封裝 a11y 屬性或整合第三方元件時，composable 回傳一包屬性物件，使用端用 `v-bind` 一次套用，不需要記住每個屬性細節；多個 composable 的屬性物件可以多次 `v-bind` 疊加。

```ts
// ✅ composable 統一管理 aria 屬性，使用端不需逐一拼寫
export function useToggle() {
  const isOn = ref(false);
  const toggle = () => {
    isOn.value = !isOn.value;
  };
  const toggleAttrs = computed(() => ({
    "aria-pressed": isOn.value,
    role: "button",
    tabindex: 0,
    onClick: toggle,
  }));
  return { isOn: readonly(isOn), toggle, toggleAttrs };
}
```

```vue
<!-- ✅ v-bind 一次套用；多個 composable 的屬性物件可疊加 -->
<button
  v-bind="toggleAttrs"
  v-bind="focusAttrs"
  class="my-btn"
>{{ isOn ? '開' : '關' }}</button>
```

### `watch` async 競態處理

`watch` 內含 async 操作必須處理競態——快速連續觸發時，較舊的請求結果可能比新請求晚回來，覆蓋掉最新狀態。一律用第三個參數 `onCleanup` 標記過期請求。

```ts
// ❌ 快速切換 userId 時，舊請求可能比新請求晚完成，覆蓋掉最新資料
watch(userId, async (id) => {
  userData.value = await fetchUser(id);
});

// ✅ onCleanup 標記過期請求，過期結果不再寫入狀態
watch(userId, async (id, _, onCleanup) => {
  let cancelled = false;
  onCleanup(() => {
    cancelled = true;
  });

  const result = await fetchUser(id);
  if (!cancelled && result.ok) {
    userData.value = result.data;
  }
});
```

### VueUse 優先原則

開發時**優先使用 VueUse 提供的 composable**，禁止自行實作 VueUse 已涵蓋的功能。

常見對照：

| 需求        | 用 VueUse，不要自己寫                              |
| ----------- | -------------------------------------------------- |
| 滾動位置    | `useScroll`、`useWindowScroll`                     |
| 視窗尺寸    | `useWindowSize`、`useElementSize`                  |
| 元素可見性  | `useIntersectionObserver`、`useElementVisibility`  |
| 本地儲存    | `useLocalStorage`、`useSessionStorage`             |
| 防抖 / 節流 | `useDebounceFn`、`useThrottleFn`                   |
| 剪貼簿      | `useClipboard`                                     |
| 拖曳        | `useDraggable`                                     |
| 裝置感測    | `useDeviceOrientation`、`useBattery`               |
| 網路狀態    | `useOnline`、`useNetwork`                          |
| 事件監聽    | `useEventListener`（自動清理，不用 `onUnmounted`） |
| 非同步狀態  | `useAsyncState`                                    |
| 計時器      | `useInterval`、`useTimeout`                        |
| 表單 focus  | `useFocus`、`useFocusWithin`                       |
| 媒體查詢    | `useMediaQuery`、`useBreakpoints`                  |

若 VueUse 沒有對應功能，才自行實作通用版本。
