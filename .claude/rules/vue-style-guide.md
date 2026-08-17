---
globs: ["**/*.vue"]
---

# Vue 3 元件規範

## v-for / v-if
`v-for` 必須加 `:key`；`v-if` 與 `v-for` 不可同層，用 `computed` 先過濾出子集。

## Props / Emits / v-model
Props 必須定義型別（`defineProps<{ title: string }>()`，禁止字串陣列寫法）。值同步用 `defineModel()`；事件/callback（非值同步）用 `defineEmits`。

## 元件命名
名稱用多個單字（`DefectItem.vue`，避免與原生標籤衝突），SFC 檔名 PascalCase。

## Template 表達式複雜度
符合任一條就移到 `computed`：含函數呼叫、三元內還有邏輯運算、屬性鏈超過兩層、同一表達式重複出現。純三元 `isActive ? 'on' : 'off'` 可留。

## `<script setup>` 排列順序
`defineModel`/`defineProps`/`defineEmits` → `inject` → composable 呼叫 → `ref`/`reactive` → `computed` → `watch`/`watchEffect` → lifecycle hooks → 方法函數。

## 狀態宣告：只用 `ref`
禁止 `reactive`（整包重新賦值會靜默斷開響應鏈）。關聯狀態用命名空間 `ref` 分組（如 `pagination = ref({ perPage, currentPage })`），不要零散宣告。

## State Initializer Pattern
`reset` 的語義是「回到組件誕生時的值」，不是「回到父層現在傳的值」。`props` 存活期間可能被父層改變，`reset` 直接讀 `props.xxx` 會拿到當下值而非初始值。

```ts
const initialValue = props.initialValue   // 初始化當下鎖定一次
const value = ref(initialValue)
const reset = () => { value.value = initialValue }  // 永遠回鎖定值
```

## watch / watchEffect / computed 選用

| 需求 | 用什麼 |
|------|--------|
| 需要 oldValue/newValue 對比 | `watch` |
| 值變了就執行副作用，不在乎舊值 | `watchEffect` |
| 衍生新的響應式值（無副作用） | `computed` |

`watch({ deep: true })` 遞迴追蹤全部巢狀屬性，成本高；能用 getter 縮小範圍就不 deep（`watch(() => obj.value.name, cb)`）。Vue 3.5+ 可用 `deep: 1` 折衷。

## nextTick
只在「等 DOM 更新後才能操作 DOM」時用（如 v-if 切換後 focus），不得當延遲執行的替代品。

## SFC 區塊順序與其他
`<script setup>` → `<template>` → `<style scoped>`。靜態內容用 `v-once`；大量列表+昂貴渲染用 `v-memo`。避免 `v-html`，必須用時來源須為後端可信資料。
