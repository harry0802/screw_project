# 討論內容

討論相關檔案：

- mes/src/modules/qa/NonconformityForm.vue
- mes/src/modules/qa/components/NonconformityFormTable.vue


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
- Only files matching these patterns are included: src/modules/qa/NonconformityForm.vue, src/modules/qa/components/NonconformityFormTable.vue
- Files matching patterns in .gitignore are excluded
- Files matching default ignore patterns are excluded
- Files are sorted by Git change count (files with more changes are at the bottom)

# Directory Structure
```
src/
  modules/
    qa/
      components/
        NonconformityFormTable.vue
      NonconformityForm.vue
```

# Files

## File: src/modules/qa/components/NonconformityFormTable.vue
```vue
<script setup lang="ts">
// 這張表格具備「展開列明細」能力，BaseDataTable 目前不支援 expand row（定位是
// SelfCheck/OptSelfCheck 那種單純列表+CRUD 骨架元件），遷移前巢狀明細本來就是原生
// <table>，這裡延續同一個決定（見 src/modules/maintain/WorkOrderSplit.vue 同款判斷），
// 維持語意化 <table> + Tailwind／既有 Bootstrap table 樣式，只把可重用的互動元件換成
// BaseXxx facade（BaseButton／BaseCheckbox／BaseFormField／BaseCard），符合
// feature-slice-architecture.md 的 AHA 例外條款。
//
// 同一份表格 markup 同時供「查詢檢視」（本元件）與 NonconformityForm.vue 內「歸檔檢視」
// 兩處使用，兩處欄位內容 100% 相同，只有 batch_number／sfb01 兩欄在歸檔檢視多了 ConMas
// 連結、工單超連結，因此開放這兩欄為具名 slot，其餘欄位固定在元件內部渲染。
import { computed, ref } from "vue";

import { BaseButton, BaseCard, BaseCheckbox, BaseFormField } from "@/modules/core/design-system";

export interface NonconformityFormTableField {
  key: string;
  label: string;
  sortable?: boolean;
}

export interface NonconformityProcess {
  station: string;
  pmc01: string | null;
  pmc03: string | null;
}

export interface NonconformityFormSub {
  id: number;
  conmas_report: string | null;
  list_code: string | null;
  list_name: string | null;
  down: number | string | null;
  up: number | string | null;
  min: number | string | null;
  max: number | string | null;
  defective_quantity: number | null;
  sample_size: number | null;
}

export interface NonconformityFormItem {
  id: number;
  ima02?: string | null;
  ima021?: string | null;
  note?: string | null;
  occurrence_station?: unknown[];
  sub?: NonconformityFormSub[];
  judgment_accept?: string | null;
  judgment_conditional_accept?: string | null;
  judgment_screening?: string | null;
  judgment_return?: string | null;
  judgment_scrap?: string | null;
  judgment_other?: string | null;
  judgment_excluded?: string | null;
  judgment_capa?: string | null;
  judgment_content?: string | null;
  judgment_qa_supervisor?: string | null;
  judgment_qa_supervisor_name?: string | null;
  photo_files?: string[] | string | null;
  pdf_attachments?: string[] | string | null;
  executetime?: string | null;
  created_at?: string | null;
  updated_at?: string | null;
  sfb22?: string | null;
  sfb221?: string | null;
  pkqty?: string | null;
  rvb37?: string[] | string | null;
  prefix_code?: string | null;
  abnormal_no?: string | null;
  batch_number?: string | null;
  sfb01?: string | null;
  [key: string]: unknown;
}

const props = defineProps<{
  items: NonconformityFormItem[];
  fields: NonconformityFormTableField[];
  webPath: string;
  isPdfGenerating: boolean;
  wireOccurrenceStations: string[];
  dayjs: (date: string) => { format: (pattern: string) => string };
  canManageNonconformityForm: (item: NonconformityFormItem) => boolean;
  deleteAttachment: (item: NonconformityFormItem, column: string, file: string) => void;
  isDeletingAttachment: (item: NonconformityFormItem, column: string, file: string) => boolean;
  getFileList: (files: unknown) => string[];
  getPkqtyList: (value: unknown) => (string | number)[];
  getStorageLocationText: (value: unknown) => string;
  getProcessDisplayList: (
    item: NonconformityFormItem,
    stationNames?: string[] | null
  ) => NonconformityProcess[];
  getProcessTableText: (process: NonconformityProcess, showStation?: boolean) => string;
  downloadPdf: (item: NonconformityFormItem) => void;
  showModal: (type: string, item: NonconformityFormItem | null) => void;
  deleteItem: (item: NonconformityFormItem) => void;
}>();

defineSlots<{
  "cell-batch_number"?: (scope: { item: NonconformityFormItem }) => unknown;
  "cell-sfb01"?: (scope: { item: NonconformityFormItem }) => unknown;
}>();

const detailColumnCount = computed(() => props.fields.length);

const expandedIds = ref<Set<number>>(new Set());

function isExpanded(item: NonconformityFormItem) {
  return expandedIds.value.has(item.id);
}

function toggleDetails(item: NonconformityFormItem) {
  const next = new Set(expandedIds.value);
  if (next.has(item.id)) {
    next.delete(item.id);
  } else {
    next.add(item.id);
  }
  expandedIds.value = next;
}

function hasRangePart(value: unknown) {
  return value !== null && typeof value !== "undefined" && String(value).trim() !== "";
}

function formatRangePart(value: unknown) {
  return hasRangePart(value) ? String(value).trim() : null;
}

function formatStandardRangeItem(item: NonconformityFormSub) {
  const lower = formatRangePart(item.down);
  const upper = formatRangePart(item.up);

  if (lower && upper) {
    return `${lower}/${upper}`;
  } else if (lower) {
    return `${lower} MIN`;
  } else if (upper) {
    return `${upper} MAX`;
  }

  return "";
}

function formatMeasuredRangeItem(item: NonconformityFormSub) {
  const min = formatRangePart(item.min);
  const max = formatRangePart(item.max);

  return min && max ? `${min}/${max}` : "";
}

const DEFECT_RATE_PRECISION = 2;

function formatDefectRate(sub: NonconformityFormSub) {
  if (!sub.defective_quantity || !sub.sample_size) {
    return "";
  }

  return `${((sub.defective_quantity / sub.sample_size) * 100).toFixed(DEFECT_RATE_PRECISION)}%`;
}
</script>

<template>
  <div class="nct-table-wrap table-responsive">
    <table class="table table-bordered table-striped table-hover">
      <thead class="table-light">
        <tr>
          <th v-for="field in fields" :key="field.key">{{ field.label }}</th>
        </tr>
      </thead>
      <tbody>
        <template v-for="(item, index) in items" :key="item.id">
          <tr>
            <template v-for="field in fields" :key="field.key">
              <td v-if="field.key === 'index'">{{ index + 1 }}</td>

              <td v-else-if="field.key === 'show_details'">
                <BaseCheckbox
                  :model-value="isExpanded(item)"
                  @update:model-value="toggleDetails(item)"
                />
              </td>

              <td v-else-if="field.key === 'photo_files'">
                <div v-if="getFileList(item.photo_files).length">
                  <div
                    v-for="(file, fileIndex) in getFileList(item.photo_files)"
                    :key="fileIndex"
                    class="attachment-link"
                  >
                    <a
                      :href="`${webPath}/${file}`"
                      target="_blank"
                      class="d-block attachment-link-text"
                    >
                      開啟 {{ fileIndex + 1 }}
                    </a>
                    <BaseButton
                      v-if="canManageNonconformityForm(item)"
                      color="error"
                      variant="solid"
                      size="xs"
                      class="attachment-delete-button"
                      title="刪除"
                      :disabled="isDeletingAttachment(item, 'photo_files', file)"
                      @click.prevent.stop="deleteAttachment(item, 'photo_files', file)"
                    >
                      ×
                    </BaseButton>
                  </div>
                </div>
              </td>

              <td v-else-if="field.key === 'pdf_attachments'">
                <div v-if="getFileList(item.pdf_attachments).length">
                  <div
                    v-for="(file, fileIndex) in getFileList(item.pdf_attachments)"
                    :key="fileIndex"
                    class="attachment-link"
                  >
                    <a
                      :href="`${webPath}/${file}`"
                      target="_blank"
                      class="d-block attachment-link-text"
                    >
                      開啟 PDF {{ fileIndex + 1 }}
                    </a>
                    <BaseButton
                      v-if="canManageNonconformityForm(item)"
                      color="error"
                      variant="solid"
                      size="xs"
                      class="attachment-delete-button"
                      title="刪除"
                      :disabled="isDeletingAttachment(item, 'pdf_attachments', file)"
                      @click.prevent.stop="deleteAttachment(item, 'pdf_attachments', file)"
                    >
                      ×
                    </BaseButton>
                  </div>
                </div>
              </td>

              <td v-else-if="field.key === 'executetime'">
                {{ item.executetime ? dayjs(item.executetime).format("YYYY-MM-DD HH:mm") : "" }}
              </td>

              <td v-else-if="field.key === 'sfb22'">{{ item.sfb22 }}-{{ item.sfb221 }}</td>

              <td v-else-if="field.key === 'pkqty'">
                <span v-for="(pkqty, pkqtyIndex) in getPkqtyList(item.pkqty)" :key="pkqtyIndex" class="d-block">
                  <span class="me-2">{{ pkqty }}KG</span>
                </span>
              </td>

              <td v-else-if="field.key === 'rvb37'">{{ getStorageLocationText(item.rvb37) }}</td>

              <td v-else-if="field.key === 'abnormal_no'">{{ item.prefix_code }}{{ item.abnormal_no }}</td>

              <td v-else-if="field.key === 'batch_number'">
                <slot name="cell-batch_number" :item="item">{{ item.batch_number }}</slot>
              </td>

              <td v-else-if="field.key === 'sfb01'">
                <slot name="cell-sfb01" :item="item">{{ item.sfb01 }}</slot>
              </td>

              <td v-else-if="field.key === 'created_at'">
                {{ item.created_at ? dayjs(item.created_at).format("YYYY-MM-DD HH:mm") : "" }}
              </td>

              <td v-else-if="field.key === 'updated_at'">
                {{ item.updated_at ? dayjs(item.updated_at).format("YYYY-MM-DD HH:mm") : "" }}
              </td>

              <td v-else-if="field.key === 'functions'">
                <BaseButton
                  color="primary"
                  variant="outline"
                  size="sm"
                  class="me-2"
                  :disabled="isPdfGenerating"
                  @click="downloadPdf(item)"
                >
                  {{ isPdfGenerating ? "PDF 產生中..." : "下載 PDF" }}
                </BaseButton>

                <BaseButton
                  v-if="canManageNonconformityForm(item)"
                  color="primary"
                  variant="outline"
                  size="sm"
                  class="me-2"
                  @click="showModal('編輯', item)"
                >
                  編輯
                </BaseButton>

                <BaseButton
                  color="secondary"
                  variant="outline"
                  size="sm"
                  class="me-2"
                  @click="showModal('複製', item)"
                >
                  複製
                </BaseButton>

                <BaseButton
                  v-if="canManageNonconformityForm(item)"
                  color="error"
                  variant="outline"
                  size="sm"
                  @click="deleteItem(item)"
                >
                  刪除
                </BaseButton>
              </td>

              <td v-else>{{ item[field.key] }}</td>
            </template>
          </tr>

          <tr v-if="isExpanded(item)">
            <td :colspan="detailColumnCount" class="p-2">
              <BaseCard>
                <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <BaseFormField label="品名">
                    <div class="text-sm">{{ item.ima02 }}</div>
                  </BaseFormField>
                  <BaseFormField label="規格">
                    <div class="text-sm">{{ item.ima021 }}</div>
                  </BaseFormField>
                  <BaseFormField label="狀況描述" class="sm:col-span-2">
                    <div class="text-sm">{{ item.note }}</div>
                  </BaseFormField>
                </div>

                <div class="table-responsive mt-3">
                  <table class="table table-bordered table-striped table-hover caption-top">
                    <caption class="text-center">異常製程</caption>
                    <thead>
                      <tr>
                        <th>線材</th>
                        <th>成型</th>
                        <th>夾尾</th>
                        <th>輾牙</th>
                        <th>割尾</th>
                        <th>熱處理</th>
                        <th>表面處理</th>
                        <th>包裝</th>
                        <th>其它</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, wireOccurrenceStations)"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process, true) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['打頭'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['夾尾'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['輾牙'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['割尾'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['熱處理'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['表面處理'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['包裝'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                        <td>
                          <div
                            v-for="process in getProcessDisplayList(item, ['其它'])"
                            :key="`${process.station}-${process.pmc01}`"
                          >
                            {{ getProcessTableText(process) }}
                          </div>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div v-if="item.sub" class="table-responsive mt-3">
                  <table class="table table-bordered table-striped table-hover caption-top">
                    <caption class="text-center">異常問題描述</caption>
                    <thead>
                      <tr>
                        <th>異常項目</th>
                        <th>不良概述</th>
                        <th>標準值</th>
                        <th>實測值</th>
                        <th>不良數</th>
                        <th>抽樣數</th>
                        <th>不良率</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr v-for="sub in item.sub" :key="sub.id">
                        <td>{{ sub.conmas_report }}</td>
                        <td>{{ sub.list_code }} {{ sub.list_name }}</td>
                        <td>{{ formatStandardRangeItem(sub) }}</td>
                        <td>{{ formatMeasuredRangeItem(sub) }}</td>
                        <td>{{ sub.defective_quantity }}</td>
                        <td>{{ sub.sample_size }}</td>
                        <td>{{ formatDefectRate(sub) }}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>

                <div class="table-responsive mt-3">
                  <table class="table table-bordered table-striped table-hover caption-top">
                    <caption class="text-center">判定</caption>
                    <thead>
                      <tr>
                        <th>允收</th>
                        <th>切結</th>
                        <th>剔檢</th>
                        <th>退貨</th>
                        <th>報廢</th>
                        <th>其他</th>
                        <th>不列入</th>
                        <th>矯正預防</th>
                        <th>內容</th>
                        <th>品保主管</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr>
                        <td><span v-if="item.judgment_accept">✓</span></td>
                        <td><span v-if="item.judgment_conditional_accept">✓</span></td>
                        <td><span v-if="item.judgment_screening">✓</span></td>
                        <td><span v-if="item.judgment_return">✓</span></td>
                        <td><span v-if="item.judgment_scrap">✓</span></td>
                        <td><span v-if="item.judgment_other">{{ item.judgment_other }}</span></td>
                        <td><span v-if="item.judgment_excluded">✓</span></td>
                        <td><span v-if="item.judgment_capa">✓</span></td>
                        <td><span v-if="item.judgment_content">{{ item.judgment_content }}</span></td>
                        <td>
                          <span v-if="item.judgment_qa_supervisor">{{
                            item.judgment_qa_supervisor_name
                          }}</span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </BaseCard>
            </td>
          </tr>
        </template>
      </tbody>
    </table>
  </div>
</template>

<style scoped>
.nct-table-wrap :deep(.table) thead th {
  position: sticky;
  top: 0;
  z-index: 1;
}
.nct-table-wrap :deep(.table) thead th,
.nct-table-wrap :deep(.table) tbody td {
  font-size: 0.9rem;
  vertical-align: middle !important;
  word-break: keep-all;
  white-space: nowrap;
}

.attachment-link {
  position: relative;
  min-width: 72px;
  padding-right: 20px;
  margin-right: 6px;
  margin-bottom: 4px;
}
.attachment-link-text {
  padding-right: 4px;
}
.attachment-delete-button {
  position: absolute;
  top: 0;
  right: 5px;
  width: 18px;
  height: 18px;
  padding: 0;
  line-height: 1;
  border-radius: 50%;
  font-size: 12px;
}
</style>
```

## File: src/modules/qa/NonconformityForm.vue
```vue
<template>
  <div class="mb-3 d-flex flex-wrap gap-2">
    <BaseButton color="primary" variant="outline" @click="showModal('新增')">新增</BaseButton>

    <BaseButton
      color="primary"
      :variant="isSearchMode ? 'solid' : 'outline'"
      @click="toggleSearchMode"
    >
      {{ isSearchMode ? "收納檢視" : "查詢" }}
    </BaseButton>
  </div>

  <form v-if="isSearchMode" class="mb-3" @submit.stop.prevent>
    <div class="grid grid-cols-12 gap-x-4">
      <div class="col-span-12 mb-2 md:col-span-4 lg:col-span-3">
        <BaseFormField label="查詢欄位">
          <BaseSelect v-model="searchParams.field" :options="searchFieldSelectOptions" />
        </BaseFormField>
      </div>
      <div class="col-span-12 mb-2 md:col-span-8 lg:col-span-6">
        <BaseFormField label="關鍵字">
          <BaseInput
            v-model.trim="searchParams.keyword"
            placeholder="請輸入關鍵字"
            autocomplete="off"
          />
        </BaseFormField>
      </div>
      <div class="col-span-12 mb-2 flex items-end gap-2 lg:col-span-3">
        <BaseButton color="secondary" variant="outline" @click="clearSearch">清除</BaseButton>
        <span class="text-muted">共 {{ filteredNonconformityForms.length }} 筆</span>
      </div>
    </div>
  </form>

  <NonconformityFormTable
    v-if="isSearchMode"
    :items="filteredNonconformityForms"
    :fields="fields"
    :web-path="webPath ?? ''"
    :is-pdf-generating="isPdfGenerating"
    :wire-occurrence-stations="wireOccurrenceStations"
    :dayjs="$dayjs"
    :can-manage-nonconformity-form="canManageNonconformityForm"
    :delete-attachment="deleteAttachment"
    :is-deleting-attachment="isDeletingAttachment"
    :get-file-list="getFileList"
    :get-pkqty-list="getPkqtyList"
    :get-storage-location-list="getStorageLocationList"
    :get-storage-location-text="getStorageLocationText"
    :get-process-display-list="getProcessDisplayList"
    :get-process-table-text="getProcessTableText"
    :download-pdf="downloadPDF"
    :show-modal="showModal"
    :delete-item="deleteItem"
  />

  <BaseTabs
    v-else-if="groupedNonconformityForms.length"
    v-model="activeYearTab"
    :items="yearTabItems"
    content
    class="mt-3"
  >
    <template
      v-for="yearGroup in groupedNonconformityForms"
      :key="yearGroup.key"
      #[`tab-${yearGroup.key}`]
    >
      <!-- 對應舊版 BAccordion 的 free：多個月份可同時展開，見 BaseAccordion multiple -->
      <BaseAccordion :items="monthAccordionItems(yearGroup)" multiple>
        <template
          v-for="monthGroup in yearGroup.months"
          :key="monthGroup.key"
          #[`body-${monthGroup.key}`]
        >
          <NonconformityFormTable
            :items="monthGroup.items"
            :fields="fields"
            :web-path="webPath ?? ''"
            :is-pdf-generating="isPdfGenerating"
            :wire-occurrence-stations="wireOccurrenceStations"
            :dayjs="$dayjs"
            :can-manage-nonconformity-form="canManageNonconformityForm"
            :delete-attachment="deleteAttachment"
            :is-deleting-attachment="isDeletingAttachment"
            :get-file-list="getFileList"
            :get-pkqty-list="getPkqtyList"
            :get-storage-location-list="getStorageLocationList"
            :get-storage-location-text="getStorageLocationText"
            :get-process-display-list="getProcessDisplayList"
            :get-process-table-text="getProcessTableText"
            :download-pdf="downloadPDF"
            :show-modal="showModal"
            :delete-item="deleteItem"
          >
            <template #cell-batch_number="{ item }">
              <div
                @mouseenter="getConMasLinks(item.batch_number)"
                @focusin="getConMasLinks(item.batch_number)"
                @click="getConMasLinks(item.batch_number)"
              >
                <span class="text-primary">{{ item.batch_number }}</span>

                <BaseDropdown
                  v-if="getConMasLinksByBatch(item.batch_number).length"
                  :items="getConMasDropdownItems(item.batch_number)"
                  class="mt-1"
                >
                  <BaseButton color="primary" variant="outline" size="sm">ConMas</BaseButton>
                </BaseDropdown>
              </div>
            </template>

            <template #cell-sfb01="{ item }">
              <a
                :href="`https://django.homnreen.com.tw/zh-hant/app1/workorder-inspect/read/${item.sfb01}/None/None/None/None/None/None/None/None/None/None`"
                target="_blank"
                >{{ item.sfb01 }}</a
              >
            </template>
          </NonconformityFormTable>
        </template>
      </BaseAccordion>
    </template>
  </BaseTabs>

  <div ref="pdfContent" class="pdf-area">
    <template v-if="pdfItem">
      <!-- 第一頁：原本表單內容 -->
      <div class="pdf-page">
        <h4 style="color: #000000; margin-bottom: 0; text-align: center">宏穎企業股份有限公司</h4>
        <h5 style="margin-bottom: 0; text-align: center">品質異常處理單</h5>

        <span style="color: #000000; font-size: 14px"
          >日期：{{ $dayjs(pdfItem.created_at).format("YYYY-MM-DD") }}</span
        >
        <span style="float: right; font-size: 14px">
          <span style="color: #000000; margin-right: 50px"
            >建立人員：{{ pdfItem.created_by_name }}</span
          >
          <span style="color: #000000"
            >異常編號：{{ pdfItem.prefix_code }}{{ pdfItem.abnormal_no }}</span
          >
        </span>
        <table
          style="
            border-collapse: collapse;
            border: 1px solid #000000;
            color: #000000;
            font-size: 14px;
          "
        >
          <tbody>
            <tr>
              <td rowspan="2" colspan="2" style="text-align: center; width: 2cm">責任單位</td>
              <td rowspan="2" style="width: 3cm">
                <span
                  v-for="process in getProcessDisplayList(pdfItem)"
                  :key="`${process.station}-${process.pmc01}`"
                  style="display: block; text-align: center"
                >
                  {{ getResponsibilityProcessLabel(process) }}
                </span>
              </td>
              <td style="text-align: center; width: 2cm">批號</td>
              <td style="text-align: center; width: 4cm">{{ pdfItem.batch_number }}</td>
              <td style="text-align: center; width: 2cm">報工重量</td>
              <td style="text-align: center">
                <span v-for="(pkqty, index) in getPkqtyList(pdfItem.pkqty)" :key="index">
                  {{ pkqty }}KG
                </span>
              </td>
            </tr>
            <tr>
              <td style="text-align: center">工單編號</td>
              <td style="text-align: center">{{ pdfItem.sfb01 }}</td>
              <td style="text-align: center">報工桶數</td>
              <td style="text-align: center">{{ pdfItem.wr203_wr204_wr205 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">品名</td>
              <td colspan="5">{{ pdfItem.ima02 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">規格</td>
              <td colspan="5">{{ pdfItem.ima021 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">異常發現點</td>
              <td style="text-align: center">
                {{ pdfItem.detection_point }}
                {{ pdfItem.detection_point_sub ? `(${pdfItem.detection_point_sub})` : "" }}
              </td>
              <td style="text-align: center">客戶</td>
              <td style="text-align: center">{{ getCustomerDisplay(pdfItem) }}</td>
              <td style="text-align: center">訂單編號</td>
              <td style="text-align: center">{{ pdfItem.sfb22 }}-{{ pdfItem.sfb221 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">報工日期</td>
              <td style="text-align: center">
                {{ pdfItem.executetime ? $dayjs(pdfItem.executetime).format("YYYY-MM-DD") : "" }}
              </td>
              <td style="text-align: center">機台</td>
              <td style="text-align: center">{{ pdfItem.eqid }}</td>
              <td style="text-align: center">儲位</td>
              <td style="text-align: center">{{ getStorageLocationText(pdfItem.rvb37) }}</td>
            </tr>
            <tr>
              <td rowspan="2" style="text-align: center">
                <span style="display: block">異</span>
                <span style="display: block">常</span>
                <span style="display: block">狀</span>
                <span style="display: block">況</span>
              </td>
              <td style="text-align: center">
                異常<br />
                問題
              </td>
              <td colspan="5">
                <table style="width: 100%">
                  <tbody>
                    <tr>
                      <td>異常項目</td>
                      <td>不良概述</td>
                      <td>標準值</td>
                      <td>實測值</td>
                      <td>不良數</td>
                      <td>抽樣數</td>
                      <td>不良率</td>
                    </tr>
                    <tr v-for="(item, index) in pdfItem.sub" :key="index">
                      <td>{{ item.conmas_report }}</td>
                      <td>{{ item.list_code }} {{ item.list_name }}</td>
                      <td>{{ formatStandardRangeItem(item) }}</td>
                      <td>{{ formatMeasuredRangeItem(item) }}</td>
                      <td>{{ item.defective_quantity }}</td>
                      <td>{{ item.sample_size }}</td>
                      <td>
                        {{
                          item.defective_quantity && item.sample_size
                            ? ((item.defective_quantity / item.sample_size) * 100).toFixed(2) + "%"
                            : ""
                        }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
            <tr>
              <td style="text-align: center">
                狀況<br />
                描述
              </td>
              <td colspan="5" class="pdf-note">
                {{ pdfItem.note }}
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">品保<br />調查結果</td>
              <td colspan="5">
                <span style="display: block; margin-top: 1cm; margin-right: 4cm; text-align: right">
                  簽名：
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">暫時對策</td>
              <td colspan="5">
                <div>（責任單位填寫）</div>

                <ol>
                  <li>
                    立即處理：□ 已生產完畢<br />
                    &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;□
                    生產中，停機調整<br />
                    &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;□
                    建議產品處置方式：___________________________________________
                  </li>
                  <li>
                    清查廠內其它產品是否有相同問題：<br />
                    □ 無&nbsp;&nbsp;&nbsp;□
                    有：________________________________________________________________
                  </li>
                </ol>

                <div style="text-align: right">
                  <span style="display: inline-block; text-align: left; width: 3.8cm">主管：</span>
                  <span style="display: inline-block; text-align: left; width: 3.8cm"
                    >製造者：</span
                  >
                </div>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">判定</td>
              <td colspan="5">
                <span style="display: block; margin-bottom: 0.5cm"
                  >{{ pdfItem.judgment_accept ? "☑" : "□" }} 允收&nbsp;&nbsp;{{
                    pdfItem.judgment_conditional_accept ? "☑" : "□"
                  }}
                  切結&nbsp;&nbsp;{{ pdfItem.judgment_screening ? "☑" : "□" }} 剔檢&nbsp;&nbsp;{{
                    pdfItem.judgment_return ? "☑" : "□"
                  }}
                  退貨&nbsp;&nbsp;{{ pdfItem.judgment_scrap ? "☑" : "□" }} 報廢&nbsp;&nbsp;{{
                    pdfItem.judgment_other ? "☑" : "□"
                  }}
                  其它 {{ pdfItem.judgment_other ? pdfItem.judgment_other : "" }}&nbsp;&nbsp;□
                  未自主，扣品質獎金</span
                >

                <div v-if="pdfItem.judgment_content">{{ pdfItem.judgment_content }}</div>

                <span style="display: block; margin-right: 100px; text-align: right"
                  >不列入
                  {{ pdfItem.judgment_excluded ? "☑" : "□" }}
                  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;矯正預防：{{
                    pdfItem.judgment_capa ? "☑" : "□"
                  }}
                  &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;品保主管：{{
                    pdfItem.judgment_qa_supervisor ? pdfItem.judgment_qa_supervisor_name : ""
                  }}
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">會簽單位</td>
              <td colspan="5">
                <span style="display: block; margin-bottom: 1cm">
                  <span style="display: inline-block; margin-right: 2.5cm"> □ 生管部 </span>
                  <span style="display: inline-block; margin-right: 2.5cm"> □ 包裝部 </span>
                  <span style="display: inline-block; margin-right: 2.5cm"> □ 廠務 </span>
                  <span style="display: inline-block"> □ 其它 </span>
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">批示</td>
              <td colspan="5">
                <span style="display: block; margin-top: 1cm; margin-right: 4cm; text-align: right">
                  簽名：
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">不良品<br />處理<br />後續追蹤</td>
              <td colspan="5">
                <span style="display: block; margin-bottom: 2cm"></span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">備註</td>
              <td colspan="5">
                發出異常單-責任單位進行原因分析<br />
                ① 品質異常處理單需隔天繳回&nbsp;&nbsp;② 異常矯正預防處理單需三天內繳回
              </td>
            </tr>
          </tbody>
        </table>

        <div v-if="pdfItem.judgment_capa" style="float: left">
          <span style="color: #000000">矯正措施續下一頁</span>
        </div>

        <span style="color: #000000; float: right">QA05B</span>
      </div>

      <!-- ☑ 矯正預防，第二頁 -->
      <div v-if="pdfItem.judgment_capa" class="pdf-page page-break">
        <h4 style="color: #000000; margin-bottom: 0; text-align: center">宏穎企業股份有限公司</h4>
        <h5 style="color: #000000; margin-bottom: 0; text-align: center">異常矯正預防處理單</h5>

        <span style="color: #000000; font-size: 14px"
          >日期：{{ $dayjs(pdfItem.created_at).format("YYYY-MM-DD") }}</span
        >
        <span style="float: right; font-size: 14px">
          <span style="color: #000000; margin-right: 50px"
            >建立人員：{{ pdfItem.created_by_name }}</span
          >
          <span style="color: #000000"
            >異常編號：{{ pdfItem.prefix_code }}{{ pdfItem.abnormal_no }}</span
          >
        </span>
        <table
          style="
            border-collapse: collapse;
            border: 1px solid #000000;
            color: #000000;
            font-size: 14px;
          "
        >
          <tbody>
            <tr>
              <td rowspan="2" colspan="2" style="text-align: center; width: 2cm">責任單位</td>
              <td rowspan="2" style="width: 3cm">
                <span
                  v-for="process in getProcessDisplayList(pdfItem)"
                  :key="`${process.station}-${process.pmc01}`"
                  style="display: block; text-align: center"
                >
                  {{ getResponsibilityProcessLabel(process) }}
                </span>
              </td>
              <td style="text-align: center; width: 2cm">批號</td>
              <td style="text-align: center; width: 4cm">{{ pdfItem.batch_number }}</td>
              <td style="text-align: center; width: 2cm">報工重量</td>
              <td style="text-align: center">
                <span v-for="(pkqty, index) in getPkqtyList(pdfItem.pkqty)" :key="index">
                  {{ pkqty }}KG
                </span>
              </td>
            </tr>
            <tr>
              <td style="text-align: center">工單編號</td>
              <td style="text-align: center">{{ pdfItem.sfb01 }}</td>
              <td style="text-align: center">報工桶數</td>
              <td style="text-align: center">{{ pdfItem.wr203_wr204_wr205 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">品名</td>
              <td colspan="5">{{ pdfItem.ima02 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">規格</td>
              <td colspan="5">{{ pdfItem.ima021 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">異常發現點</td>
              <td style="text-align: center">
                {{ pdfItem.detection_point }}
                {{ pdfItem.detection_point_sub ? `(${pdfItem.detection_point_sub})` : "" }}
              </td>
              <td style="text-align: center">客戶</td>
              <td style="text-align: center">{{ getCustomerDisplay(pdfItem) }}</td>
              <td style="text-align: center">訂單編號</td>
              <td style="text-align: center">{{ pdfItem.sfb22 }}-{{ pdfItem.sfb221 }}</td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">報工日期</td>
              <td style="text-align: center">
                {{ pdfItem.executetime ? $dayjs(pdfItem.executetime).format("YYYY-MM-DD") : "" }}
              </td>
              <td style="text-align: center">機台</td>
              <td style="text-align: center">{{ pdfItem.eqid }}</td>
              <td style="text-align: center">儲位</td>
              <td style="text-align: center">{{ getStorageLocationText(pdfItem.rvb37) }}</td>
            </tr>
            <tr>
              <td rowspan="2" style="text-align: center">
                <span style="display: block">異</span>
                <span style="display: block">常</span>
                <span style="display: block">狀</span>
                <span style="display: block">況</span>
              </td>
              <td style="text-align: center">
                異常<br />
                問題
              </td>
              <td colspan="5">
                <table style="width: 100%">
                  <tbody>
                    <tr>
                      <td>異常項目</td>
                      <td>不良概述</td>
                      <td>標準值</td>
                      <td>實測值</td>
                      <td>不良數</td>
                      <td>抽樣數</td>
                      <td>不良率</td>
                    </tr>
                    <tr v-for="(item, index) in pdfItem.sub" :key="index">
                      <td>{{ item.conmas_report }}</td>
                      <td>{{ item.list_code }} {{ item.list_name }}</td>
                      <td>{{ formatStandardRangeItem(item) }}</td>
                      <td>{{ formatMeasuredRangeItem(item) }}</td>
                      <td>{{ item.defective_quantity }}</td>
                      <td>{{ item.sample_size }}</td>
                      <td>
                        {{
                          item.defective_quantity && item.sample_size
                            ? ((item.defective_quantity / item.sample_size) * 100).toFixed(2) + "%"
                            : ""
                        }}
                      </td>
                    </tr>
                  </tbody>
                </table>
              </td>
            </tr>
            <tr>
              <td style="text-align: center">
                狀況<br />
                描述
              </td>
              <td colspan="5" class="pdf-note">
                {{ pdfItem.note }}
              </td>
            </tr>
            <tr>
              <td rowspan="2" colspan="2" style="text-align: center">
                <span style="display: block">責</span>
                <span style="display: block">任</span>
                <span style="display: block">單</span>
                <span style="display: block">位</span>
                <span style="display: block">填</span>
                <span style="display: block">寫</span>
              </td>
              <td colspan="5">
                <span style="display: block; margin-bottom: 3cm">
                  原因分析：□ 人&nbsp;&nbsp;□ 機&nbsp;&nbsp;□ 料&nbsp;&nbsp;□ 法&nbsp;&nbsp;□
                  環（可用 5Why、魚骨圖）
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="5">
                <span style="display: block; margin-bottom: 2.5cm">
                  改善對策：文件預防措施&nbsp;&nbsp;&nbsp;&nbsp; □ pfema&nbsp;&nbsp;□
                  CP&nbsp;&nbsp;□ 檢驗標準 SIP&nbsp;&nbsp;□ SOP&nbsp;&nbsp;□ 其他
                </span>

                <span style="display: block; text-align: center">
                  <span style="display: inline-block; text-align: left; width: 3.2cm"
                    >負責人：</span
                  >
                  <span style="display: inline-block; text-align: left; width: 3.8cm"
                    >完成期限：</span
                  >
                  <span style="display: inline-block">主管：</span>
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">批示</td>
              <td colspan="5">
                <span style="display: block; margin-top: 1cm; margin-right: 4cm; text-align: right">
                  簽名：
                </span>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">
                追<br />
                蹤<br />
                確<br />
                認<br />
                （品保）
              </td>
              <td colspan="3" style="vertical-align: top">矯正預防措施效果確認</td>
              <td colspan="2" style="vertical-align: top">
                □ 實際改善完成日期<br />
                □ 已有改善，可以結案<br />
                □ 已有改善，但尚有欠缺，不可結案<br />
                □ 改善沒有執行，需重新改善，不可結案<br />

                <div style="margin-top: 0.2cm">
                  <span style="float: left">確認：</span>
                  <span style="float: right; margin-right: 4cm">核淮：</span>
                </div>
              </td>
            </tr>
            <tr>
              <td colspan="2" style="text-align: center">備註</td>
              <td colspan="5">
                發出異常單-責任單位進行原因分析<br />
                ① 品質異常處理單需隔天繳回&nbsp;&nbsp;② 異常矯正預防處理單需三天內繳回
              </td>
            </tr>
          </tbody>
        </table>

        <div style="color: #000000; text-align: right">
          <span>QA06A</span>
        </div>
      </div>

      <!-- 圖片頁：每張照片固定獨立一頁，避免 html2pdf 將圖片 canvas 從中切開。 -->
      <template v-if="getPhotoFilePages(pdfItem.photo_files).length">
        <div
          v-for="(photoPage, pageIndex) in getPhotoFilePages(pdfItem.photo_files)"
          :key="pageIndex"
          class="pdf-page photo-pdf-page page-break"
        >
          <h4 style="margin-bottom: 12px; text-align: center">異常照片</h4>

          <div
            v-for="(file, photoIndex) in photoPage"
            :key="`${pageIndex}-${photoIndex}-${file}`"
            class="photo-box"
          >
            <div class="photo-img-frame">
              <img
                :src="`${webPath}/${file}`"
                :alt="`photo-${pageIndex * 2 + photoIndex + 1}`"
                class="photo-img"
              />
            </div>
            <div class="photo-name">第 {{ pageIndex * 2 + photoIndex + 1 }} 張</div>
          </div>
        </div>
      </template>
    </template>
  </div>

  <BaseModal
    v-model="modal"
    :title="modalTitle"
    :closable="true"
    :dismissible="false"
    size="lg"
  >
    <template v-if="modalTitle == '簽名'">
      <vue-esign ref="esign" :height="300" />
    </template>
    <form v-else @submit.stop.prevent="handleSubmit" id="homnreen-form" class="was-validated">
      <div class="grid grid-cols-12 gap-x-4">
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="工單編號" :error="state.work_order === false">
            <multiselect
              v-model="params.work_order"
              @select="selectWorkOrder"
              @remove="removeWorkOrder"
              :options="resources.workOrders"
              placeholder="請輸入工單編號關鍵字"
              selectLabel="選取"
              selectedLabel="已選取"
              deselect-label="取消選取"
              label="sfb01"
              track-by="sfb01"
            >
              <template #option="{ option }">
                <span>{{ option.sfb01 }}</span>
              </template>
              <template #singleLabel="{ option }">
                <span>{{ option.sfb01 }}</span>
              </template>
              <template #noResult>
                <span>沒有符合的資料。</span>
              </template>
            </multiselect>
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="批號" :error="state.batch_number === false">
            <multiselect
              v-model="params.batch_number"
              @select="selectBatchNumber"
              @remove="removeBatchNumber"
              :options="resources.batchNumbers"
              placeholder="請輸入批號關鍵字"
              selectLabel="選取"
              selectedLabel="已選取"
              deselect-label="取消選取"
              label="ta_sfb001"
              track-by="ta_sfb001"
            >
              <template #noResult>
                <span>沒有符合的資料。</span>
              </template>
            </multiselect>
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="訂單單號">
            <BaseInput v-model="manualSfb.sfb22" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="訂單項次">
            <BaseInput v-model="manualSfb.sfb221" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="客戶代號">
            <BaseInput v-model="manualSfb.occ01" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="品名">
            <BaseInput v-model="manualSfb.ima02" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="規格">
            <BaseInput v-model="manualSfb.ima021" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="報工桶數">
            <BaseInput v-model="params.wr203_wr204_wr205" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="報工日期">
            <VueDatePicker
              v-model="params.executetime"
              :enable-time-picker="false"
              :is-24="true"
              :enable-seconds="false"
              :format="'yyyy-MM-dd'"
              :locales="{ 'zh-TW': zhTW }"
              locale="zh-TW"
            />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="機台">
            <BaseInput v-model="params.eqid" type="text" autocomplete="off" />
          </BaseFormField>
        </div>
        <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
          <BaseFormField label="儲位">
            <multiselect
              v-model="params.rvb37"
              :options="storageLocationOptions"
              :multiple="true"
              :taggable="true"
              @tag="addStorageLocation"
              placeholder="請輸入或選取儲位"
              selectLabel="選取"
              selectedLabel="已選取"
              deselect-label="取消選取"
              tag-placeholder="新增儲位"
            >
              <template #noResult>
                <span>沒有符合的資料。</span>
              </template>
            </multiselect>
          </BaseFormField>
        </div>
        <template v-for="(reportWeight, index) in reportWeights" :key="`pkqty-${index}`">
          <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
            <BaseFormField :label="index === 0 ? '報工重量' : `報工重量 ${index + 1}`">
              <div class="d-flex align-items-center gap-2">
                <BaseInput
                  v-model="reportWeight.pkqty"
                  @input="syncPkqtyFromReportWeights"
                  type="number"
                  autocomplete="off"
                />
                <IBiplusCircle
                  v-if="index === reportWeights.length - 1 && reportWeight.pkqty"
                  @click="addReportWeight"
                  class="text-primary flex-shrink-0"
                  style="cursor: pointer; font-size: 2rem"
                />
                <IBiDashCircle
                  v-if="reportWeights.length > 1"
                  @click="removeReportWeight(index)"
                  class="text-danger flex-shrink-0"
                  style="cursor: pointer; font-size: 2rem"
                />
              </div>
            </BaseFormField>
          </div>
        </template>

        <hr />

        <h5 class="text-center">異常製程</h5>

        <template v-for="(process, index) in processes" :key="index">
          <div class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="發生站別">
              <BaseSelect
                v-model="process.occurrenceStation"
                @update:model-value="changeOccurrenceStation(index)"
                :options="occurrenceStationSelectOptions"
                placeholder="-- 請選擇 --"
              />
            </BaseFormField>
          </div>

          <div v-if="['盤元', '粗抽', '炖爐', '精抽'].includes(processes[index].occurrenceStation)" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="線材">
              <multiselect
                v-model="process.process"
                @select="selectProcess(0, '線材')"
                @remove="removeProcess(0)"
                :options="resources.wire"
                :allow-empty="true"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '酸洗'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="線材">
              <multiselect
                v-model="process.process"
                @select="selectProcess(0, '線材')"
                @remove="removeProcess(0)"
                :options="resources.pickling"
                :allow-empty="true"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '打頭'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="打頭">
              <multiselect
                v-model="process.process"
                @select="selectProcess(1, '打頭')"
                @remove="removeProcess(1)"
                :options="resources.hotHeading"
                :allow-empty="true"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '夾尾'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="夾尾">
              <multiselect
                v-model="process.process"
                @select="selectProcess(2, '夾尾')"
                @remove="removeProcess(2)"
                :options="resources.trimming"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '輾牙'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="輾牙">
              <multiselect
                v-model="process.process"
                @select="selectProcess(3, '輾牙')"
                @remove="removeProcess(3)"
                :options="resources.threadRolling"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '割尾'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="割尾">
              <multiselect
                v-model="process.process"
                @select="selectProcess(4, '割尾')"
                @remove="removeProcess(4)"
                :options="resources.endCutting"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '熱處理'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="熱處理">
              <multiselect
                v-model="process.process"
                @select="selectProcess(5, '熱處理')"
                @remove="removeProcess(5)"
                :options="resources.heatTreatment"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '表面處理'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="表面處理">
              <multiselect
                v-model="process.process"
                @select="selectProcess(6, '表面處理')"
                @remove="removeProcess(6)"
                :options="resources.surfaceTreatment"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '包裝'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="包裝">
              <multiselect
                v-model="process.process"
                :options="resources.packaging"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '成品後製程'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="成品後製程">
              <multiselect
                v-model="process.process"
                :options="resources.finishedGoodsPostProcess"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
          <div v-if="processes[index].occurrenceStation === '其它'" class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="其它">
              <multiselect
                v-model="process.process"
                :options="resources.other"
                placeholder="請輸入關鍵字"
                selectLabel="選取"
                selectedLabel="已選取"
                deselect-label="取消選取"
                label="fullname"
                track-by="fullname"
              >
                <template #noResult>
                  <span>沒有符合的資料。</span>
                </template>
              </multiselect>
            </BaseFormField>
          </div>
        </template>

        <div class="text-start mb-2">
          <IBiplusCircle
            v-if="processes[processes.length - 1].process"
            @click="addProcess"
            class="text-primary"
            style="cursor: pointer; font-size: 2rem"
          />
        </div>

        <hr />

        <div class="col-span-12 mb-3">
          <BaseFormField
            label="異常發現點"
            required
            :error="state.detection_point === false ? '必選' : undefined"
          >
            <BaseRadioGroup
              v-model="params.detection_point"
              @update:model-value="changeDetectionPoint"
              :options="resources.detectionPoints"
              required
            />
          </BaseFormField>
        </div>

        <div v-if="resources.detectionPointSubs.length" class="col-span-12 mb-3">
          <BaseRadioGroup
            v-model="params.detection_point_sub"
            @update:model-value="changeDetectionPointSub"
            :options="resources.detectionPointSubs"
            required
          />
        </div>
        <div class="col-span-12">
          <hr />

          <h5 class="text-center">異常問題描述</h5>

          <div v-for="(description, index) of descriptions" :key="index" class="grid grid-cols-12 gap-x-4">
            <div class="col-span-12 mb-3">
              <BaseFormField label="異常項目">
                <div class="d-flex align-items-center gap-2">
                  <BaseRadioGroup
                    v-model="params.conmas_report[index]"
                    @update:model-value="changeConmasReport($event, index)"
                    :options="conmasReportOptions"
                    class="d-inline"
                  />
                  <IBiDashCircle
                    v-if="canRemoveDescription(index)"
                    @click="removeDescription(index)"
                    class="text-danger flex-shrink-0"
                    style="cursor: pointer; font-size: 1.5rem"
                  />
                </div>
              </BaseFormField>
            </div>
            <div v-if="params.conmas_report[index]" class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
              <BaseFormField label="不良概述">
                <multiselect
                  v-model="description.sampleQuantity"
                  :options="description.sampleQuantityOptions ?? []"
                  :searchable="false"
                  placeholder="請輸入關鍵字"
                  selectLabel="選取"
                  selectedLabel="已選取"
                  deselect-label="取消選取"
                  label="fullname"
                  track-by="fullname"
                  required
                >
                  <template #option="{ option }">
                    <span :class="{ 'text-danger': setMultiselectColor(option) }">{{
                      option.fullname
                    }}</span>
                  </template>

                  <template #noResult>
                    <span>沒有符合的資料。</span>
                  </template>
                  <template #noOptions>
                    <span v-if="description.isLoadingSampleQuantity">ConMas 資料載入中...</span>
                    <span v-else>ConMas 無資料，請確認。</span>
                  </template>
                </multiselect>
              </BaseFormField>
            </div>

            <template v-if="description.sampleQuantity">
              <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
                <BaseFormField label="標準值">
                  <BaseInput
                    v-model="description.sampleQuantity.down_up"
                    type="text"
                    placeholder="0.01/0.01"
                    autocomplete="off"
                  />
                </BaseFormField>
              </div>
              <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
                <BaseFormField label="實測值">
                  <BaseInput
                    v-model="description.sampleQuantity.min_max"
                    type="text"
                    placeholder="0.01/0.01"
                    autocomplete="off"
                  />
                </BaseFormField>
              </div>
              <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
                <BaseFormField label="不良數">
                  <BaseInput
                    v-model="description.defectiveQuantity"
                    type="text"
                    inputmode="numeric"
                    pattern="[0-9]*"
                    autocomplete="off"
                  />
                </BaseFormField>
              </div>
              <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
                <BaseFormField label="抽樣數">
                  <BaseInput
                    v-model="description.sampleSize"
                    type="text"
                    inputmode="numeric"
                    pattern="[0-9]*"
                    autocomplete="off"
                  />
                </BaseFormField>
              </div>
              <div class="col-span-12 mb-3 md:col-span-6 lg:col-span-4">
                <BaseFormField label="不良率">
                  <BaseInput
                    :model-value="
                      description.defectiveQuantity !== null &&
                      description.defectiveQuantity !== '' &&
                      description.sampleSize
                        ? ((description.defectiveQuantity / description.sampleSize) * 100).toFixed(
                            2
                          ) + '%'
                        : ''
                    "
                    readonly
                  />
                </BaseFormField>
              </div>
            </template>
          </div>
        </div>
      </div>

      <IBiplusCircle
        v-if="descriptions[descriptions.length - 1].sampleQuantity"
        @click="addDescript"
        class="text-primary"
        style="cursor: pointer; font-size: 2rem"
      />

      <hr />

      <div class="grid grid-cols-12 gap-x-4">
        <div class="col-span-12 mb-3">
          <BaseFormField label="狀況描述" description="可用人事時地物描述">
            <BaseTextarea v-model="params.note" :rows="2" />
          </BaseFormField>
        </div>

        <hr />

        <h5 class="text-center">判定</h5>

        <template v-if="[452, 202, 347, 317, 343].includes(profileStore.user.id)">
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseCheckbox
              v-model="judgmentAcceptModel"
              :disabled="!!params.judgment_qa_supervisor"
            >
              允收
            </BaseCheckbox>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseCheckbox
              v-model="judgmentConditionalAcceptModel"
              :disabled="!!params.judgment_qa_supervisor"
            >
              切結
            </BaseCheckbox>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseCheckbox
              v-model="judgmentScreeningModel"
              :disabled="!!params.judgment_qa_supervisor"
            >
              剔檢
            </BaseCheckbox>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseCheckbox
              v-model="judgmentReturnModel"
              :disabled="!!params.judgment_qa_supervisor"
            >
              退貨
            </BaseCheckbox>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseCheckbox
              v-model="judgmentScrapModel"
              :disabled="!!params.judgment_qa_supervisor"
            >
              報廢
            </BaseCheckbox>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseFormField label="其它">
              <BaseInput
                v-model="params.judgment_other"
                type="text"
                autocomplete="off"
                :disabled="!!params.judgment_qa_supervisor"
              />
            </BaseFormField>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseCheckbox
              v-model="judgmentExcludedModel"
              :disabled="!!params.judgment_qa_supervisor"
            >
              不列入
            </BaseCheckbox>
          </div>
        </template>

        <div class="col-span-12 mb-3 md:col-span-2">
          <BaseCheckbox
            v-model="judgmentCapaModel"
            :disabled="!!params.judgment_qa_supervisor"
          >
            矯正預防
          </BaseCheckbox>
        </div>

        <template v-if="[452, 202, 347, 317, 343].includes(profileStore.user.id)">
          <div class="col-span-12 mb-3 md:col-span-6">
            <BaseFormField label="內容">
              <BaseTextarea
                v-model="params.judgment_content"
                :disabled="!!params.judgment_qa_supervisor"
                :rows="2"
              />
            </BaseFormField>
          </div>
          <div class="col-span-12 mb-3 md:col-span-2">
            <BaseFormField label="品保主管">
              <BaseButton
                color="primary"
                :variant="params.judgment_qa_supervisor ? 'solid' : 'outline'"
                :disabled="!!params.judgment_qa_supervisor"
                @click="confirmQaSupervisor"
              >
                {{ judgmentQaSupervisorName || "確認" }}
              </BaseButton>
            </BaseFormField>
          </div>
        </template>

        <hr />

        <div class="col-span-12 mb-3">
          <BaseFormField label="異常照片" description="選擇多張或拍攝">
            <!-- BFormFile 無對應 facade（僅此一處使用），依 feature-slice-architecture.md
                 的 AHA 例外原則改用語意化 input + Tailwind class -->
            <input
              type="file"
              accept="image/*"
              multiple
              class="form-control"
              @change="onFileChange"
            />
          </BaseFormField>

          <div v-if="previews.length" class="my-3">
            <div class="d-flex flex-wrap gap-3">
              <BaseCard v-for="(src, index) in previews" :key="index">
                <img :src="src" class="h-auto max-w-full object-contain" />
              </BaseCard>
            </div>
          </div>

          <div v-if="copiedPhotoFiles.length" class="my-3">
            <div class="d-flex flex-wrap gap-3">
              <a
                v-for="(file, index) in copiedPhotoFiles"
                :key="index"
                :href="`${webPath}/${file}`"
                target="_blank"
              >
                <BaseCard>
                  <img :src="`${webPath}/${file}`" class="h-auto max-w-full object-contain" />
                </BaseCard>
              </a>
            </div>
          </div>
        </div>

        <div class="col-span-12 mb-3">
          <BaseFormField label="PDF 附件" description="可選擇多個 PDF 檔">
            <input
              type="file"
              accept="application/pdf,.pdf"
              multiple
              class="form-control"
              @change="onPdfFileChange"
            />
          </BaseFormField>

          <div v-if="pdfFiles.length" class="my-3">
            <div v-for="(file, index) in pdfFiles" :key="index">
              {{ index + 1 }}. {{ file.name }}
            </div>
          </div>

          <div v-if="copiedPdfAttachments.length" class="my-3">
            <div class="d-flex flex-wrap gap-3">
              <a
                v-for="(file, index) in copiedPdfAttachments"
                :key="index"
                :href="`${webPath}/${file}`"
                target="_blank"
              >
                <BaseCard class="flex h-24 w-24 items-center justify-center text-center">
                  PDF {{ index + 1 }}
                </BaseCard>
              </a>
            </div>
          </div>
        </div>
      </div>
    </form>

    <template #footer="{ close }">
      <BaseButton color="neutral" variant="outline" @click="close">取消</BaseButton>
      <BaseButton :loading="isSubmitting" :disabled="isSubmitting" @click="handleSubmit">
        儲存
      </BaseButton>
    </template>
  </BaseModal>
</template>

<script setup>
import { useToast } from "@nuxt/ui/composables/useToast";
import VueDatePicker from "@vuepic/vue-datepicker";
import axios from "axios";
import { zhTW } from "date-fns/locale"; // 引入 date-fns 的繁體中文語系物件
import html2pdf from "html2pdf.js";
import { computed, inject, nextTick, onMounted, ref, watch } from "vue";
import Multiselect from "vue-multiselect";

import { useOrientation } from "@/components/useOrientation.js"; // 判斷行動裝置，直向 or 橫向
import {
  BaseAccordion,
  BaseButton,
  BaseCard,
  BaseCheckbox,
  BaseDropdown,
  BaseFormField,
  BaseInput,
  BaseModal,
  BaseRadioGroup,
  BaseSelect,
  BaseTabs,
  BaseTextarea,
} from "@/modules/core/design-system";
import { useProfileStore } from "@/stores/profile";

import NonconformityFormTable from "./components/NonconformityFormTable.vue";

import "@vuepic/vue-datepicker/dist/main.css";

// import Vconsole from 'vconsole'

const pdfContent = ref(null);
const pdfItem = ref(null);
const isPdfGenerating = ref(false);

function getPdfOptions(item) {
  const filename = `${item.prefix_code}${item.abnormal_no}-${getCustomerDisplay(item)}.pdf`.replace(
    /[\\/:*?"<>|]/g,
    "-"
  );

  return {
    margin: 10,
    filename,
    image: { type: "jpeg", quality: 0.98 },
    html2canvas: { scale: isIosDevice() ? 1 : 2, useCORS: true },
    jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
    pagebreak: {
      mode: ["css", "legacy"],
      before: ".page-break",
      avoid: [".photo-box", ".photo-img-frame"],
    },
  };
}

function isIosDevice() {
  return (
    /iPad|iPhone|iPod/.test(navigator.userAgent) ||
    ((navigator.platform === "MacIntel" || /Macintosh/.test(navigator.userAgent)) &&
      navigator.maxTouchPoints > 1)
  );
}

async function createPdfBlob(element, options) {
  const worker = html2pdf().set(options).from(element).toPdf();

  await worker.get("pdf").then((pdf) => {
    pdf.setProperties({
      title: options.filename,
      subject: options.filename,
      creator: "MES",
    });
  });

  return worker.output("blob");
}

async function waitForPdfContentReady(element) {
  await nextTick();
  await new Promise((resolve) => requestAnimationFrame(resolve));

  const images = Array.from(element.querySelectorAll("img"));

  await Promise.all(
    images.map((image) => {
      if (image.complete) {
        return Promise.resolve();
      }

      return new Promise((resolve) => {
        image.onload = resolve;
        image.onerror = resolve;
      });
    })
  );
}

function openPdfInNewWindow(pdfBlob, targetWindow = null) {
  const pdfUrl = URL.createObjectURL(pdfBlob);
  const opened = targetWindow ?? window.open(pdfUrl, "_blank");

  if (targetWindow) {
    targetWindow.location.replace(pdfUrl);
  } else if (!opened) {
    window.location.href = pdfUrl;
  }

  setTimeout(() => {
    URL.revokeObjectURL(pdfUrl);
  }, 600000);
}

async function uploadPdfAndOpen(pdfBlob, filename) {
  const formData = new FormData();
  formData.append("pdf_file", new File([pdfBlob], filename, { type: "application/pdf" }));
  formData.append("filename", filename);

  const response = await axios.post("/mes/nonconformity-form/pdf", formData);

  if (!response.data?.url) {
    throw new Error("PDF URL 回傳空白");
  }

  const opened = window.open(response.data.url, "_blank");

  if (!opened) {
    window.location.assign(response.data.url);
  }
}

function getPdfErrorMessage(error) {
  if (error.response?.status) {
    return `${error.response.status} ${error.response.statusText || ""}`.trim();
  }

  return error.message || "未知錯誤";
}

// 預覽 PDF：開啟新分頁 iPad Safari 不支援
const previewPDF = async (item) => {
  console.log(item);

  pdfItem.value = item;

  const element = pdfContent.value;
  const options = getPdfOptions(item);

  try {
    await waitForPdfContentReady(element);

    const pdfBlob = await createPdfBlob(element, options);
    const pdfUrl = URL.createObjectURL(pdfBlob);
    window.open(pdfUrl, "_blank"); // ✅ 在新分頁中開啟
  } finally {
    pdfItem.value = null;
  }
};

// 下載 PDF（原本行為）
const downloadPDF = async (item) => {
  isPdfGenerating.value = true;
  pdfItem.value = item;

  const element = pdfContent.value;
  const options = getPdfOptions(item);

  try {
    await waitForPdfContentReady(element);

    if (isIosDevice()) {
      const pdfBlob = await createPdfBlob(element, options);
      await uploadPdfAndOpen(pdfBlob, options.filename);
    } else {
      await html2pdf().set(options).from(element).save();
    }
  } catch (error) {
    console.log(error);
    toast("系統訊息", `PDF 產生失敗：${getPdfErrorMessage(error)}`, "danger", "danger");
  } finally {
    pdfItem.value = null;
    isPdfGenerating.value = false;
  }
};

const nuxtToast = useToast();
const { orientation } = useOrientation();

// const vConsole = new Vconsole({
//   theme: 'dark',
//   onReady: () => {
//     console.log('vConsole: onReady');
//   },
// })

const profileStore = useProfileStore();
const $dayjs = inject("$dayjs");

const modal = ref(false);
const isSubmitting = ref(false);
const isSearchMode = ref(false);
const searchParams = ref({
  field: "abnormal_no",
  keyword: "",
});

const webPath = ref(null);
const modalTitle = ref(null);
const selectId = ref(null);
const sfbFile = ref(null);
const conMasLinksByBatch = ref({});
const loadingConMasLinkBatches = ref(new Set());
const manualSfb = ref({
  sfb22: null,
  sfb221: null,
  occ01: null,
  ima02: null,
  ima021: null,
});
const files = ref([]);
const previews = ref([]);
const pdfFiles = ref([]);
const copiedPhotoFiles = ref([]);
const copiedPdfAttachments = ref([]);
const deletingAttachment = ref(null);
const deletedDescriptionIds = ref([]);
const esign = ref(null);
const judgmentQaSupervisorName = ref(null);
const eqidTmp = ref([null, null, null, null, null, null, null]);
const sftWsRunRequestId = ref(0);
const storageLocationOptions = ref([]);
const reportWeights = ref([
  {
    pkqty: null,
  },
]);
const processes = ref([
  {
    occurrenceStation: null,
    process: null,
  },
]);

const descriptions = ref([
  {
    id: null,
    sampleQuantity: null,
    downUp: null,
    minMax: null,
    defectiveQuantity: null,
    sampleSize: null,
  },
]);
const state = ref({
  work_order: null,
  batch_number: null,
  detection_point: null,
  detection_point_sub: null,
});
const params = ref({
  work_order: null,
  batch_number: null,
  detection_point: null,
  detection_point_sub: null,
  conmas_report: [],
  occurrence_station: null, // 發生站別

  /**
   * WIP 資料
   */
  pkqty: null, // 參考數量 (報工重量)
  wr203_wr204_wr205: null, // 大、中、小桶
  executetime: null, // 執行日期時間 (報工日期)
  eqid: null, // 機台代號

  /**
   * TIPTOP 資料
   */
  rvb37: [], // 儲位

  /**
   * 異常狀況
   */
  note: null,
  judgment_accept: null,
  judgment_conditional_accept: null,
  judgment_screening: null,
  judgment_return: null,
  judgment_scrap: null,
  judgment_other: null,
  judgment_excluded: null,
  judgment_capa: null,
  judgment_content: null,
  judgment_qa_supervisor: null,
});

// BaseCheckbox 的 v-model 只接受 boolean（見 core/design-system/BaseCheckbox.vue），
// 舊版 BFormCheckbox 用 value="Y" / :unchecked-value="null" 讓 params 直接存 "Y"/null
// 給後端與 PDF 判定顯示用，這裡用 get/set computed 在畫面 boolean 與資料 "Y"/null 間轉換，
// 維持送出的 payload 與既有 truthy 判斷（v-if="item.judgment_xxx"）完全不變。
function createYesNoCheckboxModel(field) {
  return computed({
    get: () => params.value[field] === "Y",
    set: (checked) => {
      params.value[field] = checked ? "Y" : null;
    },
  });
}

const judgmentAcceptModel = createYesNoCheckboxModel("judgment_accept");
const judgmentConditionalAcceptModel = createYesNoCheckboxModel("judgment_conditional_accept");
const judgmentScreeningModel = createYesNoCheckboxModel("judgment_screening");
const judgmentReturnModel = createYesNoCheckboxModel("judgment_return");
const judgmentScrapModel = createYesNoCheckboxModel("judgment_scrap");
const judgmentExcludedModel = createYesNoCheckboxModel("judgment_excluded");
const judgmentCapaModel = createYesNoCheckboxModel("judgment_capa");

watch(
  () => params.value.pkqty,
  (value) => {
    const currentValue = getSerializedReportWeights();
    const nextValue = getSerializedPkqty(value);

    if (currentValue !== nextValue) {
      syncReportWeightsFromPkqty(value);
    }
  }
);

watch(reportWeights, syncPkqtyFromReportWeights, { deep: true });

watch(processes, syncJudgmentCapaFromProcesses, { deep: true });

const occurrenceStationOptions = ref([
  { value: "盤元", text: "盤元" },
  { value: "粗抽", text: "粗抽" },
  { value: "炖爐", text: "炖爐" },
  { value: "酸洗", text: "酸洗" },
  { value: "精抽", text: "精抽" },

  { value: "打頭", text: "打頭" },
  { value: "夾尾", text: "夾尾" },
  { value: "輾牙", text: "輾牙" },
  { value: "割尾", text: "割尾" },
  { value: "熱處理", text: "熱處理" },
  { value: "表面處理", text: "表面處理" },
  { value: "包裝", text: "包裝" },

  { value: "成品後製程", text: "成品後製程" },

  { value: "其它", text: "其它" },
]);

// BaseSelect 的 options 是 { label, value }（見 core/design-system/BaseSelect.vue），
// 舊版 BFormSelect 用 { value, text }，這裡轉換一次供模板使用，來源陣列本身不動
const occurrenceStationSelectOptions = computed(() =>
  occurrenceStationOptions.value.map((option) => ({ value: option.value, label: option.text }))
);

const wireOccurrenceStations = ["盤元", "粗抽", "炖爐", "酸洗", "精抽"];

const responsibilityStationLabels = {
  打頭: "成型",
};

const supplierNameFallbacks = {
  BR007: "雄順",
  BS121: "明佑昇",
  BS114: "恆懋",
  H006: "聚亨",
  "000": "廠內",
};

const conmasReportOptions = ref([]);

const resources = ref({
  nonconformityForms: [],
  workOrders: [], // 取得不重覆工單編號
  batchNumbers: [], // 取得不重覆批號
  detectionPoints: [], // 異常發現點
  detectionPointSubs: [], // 異常發現點 (子)

  /**
   * 作業說明取得供應商代號
   */
  wire: [], // 線材
  pickling: [], // 酸洗
  hotHeading: [], // 成型 (打頭)
  trimming: [], // 夾尾
  threadRolling: [], // 輾牙
  endCutting: [], // 割尾
  heatTreatment: [], // 熱處理
  surfaceTreatment: [], // 表面處理
  packaging: [], // 包裝
  finishedGoodsPostProcess: [], // 成品後製程
  other: [], // 其它

  /**
   * 取得維護 > 不良項目
   *
   */
  defectItems: [],

  /**
   * 取得 ConMas 各類型資料
   */
  sampleQuantity: [],

  /**
   * WIP
   */
  sftWsRun: [],
});
const fields = ref([
  { key: "index", label: "#" },
  { key: "functions", label: "功能" },
  { key: "show_details", label: "內容" },
  { key: "abnormal_no", label: "異常編號", sortable: true },
  { key: "batch_number", label: "批號", sortable: true },
  { key: "sfb01", label: "工單編號", sortable: true },
  { key: "sfb22", label: "訂單單號", sortable: true },
  { key: "photo_files", label: "異常照片" },
  { key: "pdf_attachments", label: "PDF 附件" },
  { key: "occ01", label: "客戶代號", sortable: true },
  { key: "pkqty", label: "報工重量", sortable: true },
  { key: "wr203_wr204_wr205", label: "報工桶數", sortable: true },
  { key: "executetime", label: "報工日期", sortable: true },
  { key: "eqid", label: "機台代號", sortable: true },
  { key: "rvb37", label: "儲位", sortable: true },
  { key: "detection_point", label: "異常發現點", sortable: true },
  { key: "note", label: "狀況描述", sortable: true },
  { key: "created_by_name", label: "建立人員", sortable: true },
  { key: "updated_by_name", label: "修改人員", sortable: true },
  { key: "created_at", label: "建立時間", sortable: true },
  { key: "updated_at", label: "修改時間", sortable: true },
]);

const searchFieldOptions = [
  { value: "abnormal_no", text: "異常編號" },
  { value: "batch_number", text: "批號" },
  { value: "sfb01", text: "工單編號" },
];
// BaseSelect 的 options 是 { label, value }，來源陣列沿用舊版 { value, text } 格式不動
const searchFieldSelectOptions = searchFieldOptions.map((option) => ({
  value: option.value,
  label: option.text,
}));

const filteredNonconformityForms = computed(() => {
  const keyword = normalizeSearchValue(searchParams.value.keyword);

  if (!keyword) {
    return resources.value.nonconformityForms;
  }

  return resources.value.nonconformityForms.filter((item) =>
    getSearchTargetValue(item, searchParams.value.field).includes(keyword)
  );
});

const groupedNonconformityForms = computed(() => {
  const groups = new Map();

  resources.value.nonconformityForms.forEach((item) => {
    const dateParts = getArchiveDateParts(item.created_at);

    if (!groups.has(dateParts.yearKey)) {
      groups.set(dateParts.yearKey, {
        key: dateParts.yearKey,
        label: dateParts.yearLabel,
        count: 0,
        months: new Map(),
      });
    }

    const yearGroup = groups.get(dateParts.yearKey);
    yearGroup.count += 1;

    if (!yearGroup.months.has(dateParts.monthKey)) {
      yearGroup.months.set(dateParts.monthKey, {
        key: `${dateParts.yearKey}-${dateParts.monthKey}`,
        sortKey: dateParts.monthSortKey,
        label: dateParts.monthLabel,
        items: [],
      });
    }

    yearGroup.months.get(dateParts.monthKey).items.push(item);
  });

  return Array.from(groups.values())
    .map((yearGroup) => ({
      ...yearGroup,
      sortKey: Number(yearGroup.key) || 0,
      months: Array.from(yearGroup.months.values()).sort((a, b) => b.sortKey - a.sortKey),
    }))
    .sort((a, b) => b.sortKey - a.sortKey);
});

// BaseTabs 需要受控的 v-model；資料重新整理後若目前選取的年度分組消失（如篩選變動），
// 才切回第一個分組，避免每次重新計算都被重置到第一頁
const activeYearTab = ref(null);
watch(
  groupedNonconformityForms,
  (groups) => {
    if (!groups.length) return;

    const hasActiveGroup = groups.some((group) => group.key === activeYearTab.value);
    if (!hasActiveGroup) activeYearTab.value = groups[0].key;
  },
  { immediate: true }
);

const yearTabItems = computed(() =>
  groupedNonconformityForms.value.map((yearGroup) => ({
    value: yearGroup.key,
    label: `${yearGroup.label} (${yearGroup.count})`,
  }))
);

function monthAccordionItems(yearGroup) {
  return yearGroup.months.map((monthGroup) => ({
    value: monthGroup.key,
    label: `${monthGroup.label} (${monthGroup.items.length})`,
  }));
}

function getConMasDropdownItems(batch) {
  return getConMasLinksByBatch(batch).map((item) => ({
    label: item.rep_top_name,
    onSelect: () => openConMasLink(item),
  }));
}

function getArchiveDateParts(value) {
  const match = String(value ?? "").match(/^(\d{4})-(\d{1,2})/);

  if (!match) {
    return {
      yearKey: "unknown",
      yearLabel: "未分類",
      monthKey: "unknown",
      monthSortKey: 0,
      monthLabel: "未分類",
    };
  }

  const year = match[1];
  const month = match[2].padStart(2, "0");

  return {
    yearKey: year,
    yearLabel: `${year}年`,
    monthKey: month,
    monthSortKey: Number(month),
    monthLabel: `${Number(month)}月`,
  };
}

function normalizeSearchValue(value) {
  return String(value ?? "")
    .trim()
    .toLowerCase();
}

function getSearchTargetValue(item, field) {
  switch (field) {
    case "abnormal_no":
      return normalizeSearchValue(`${item.prefix_code ?? ""}${item.abnormal_no ?? ""}`);
    case "batch_number":
      return normalizeSearchValue(item.batch_number);
    case "sfb01":
      return normalizeSearchValue(item.sfb01);
    default:
      return "";
  }
}

function toggleSearchMode() {
  isSearchMode.value = !isSearchMode.value;
}

function clearSearch() {
  searchParams.value.keyword = "";
}

function changeDetectionPoint(value) {
  params.value.detection_point = value;
  checkState("detection_point");
}

function changeDetectionPointSub(value) {
  params.value.detection_point_sub = value;
  checkState("detection_point_sub");
}

function changeConmasReport(value, index) {
  params.value.conmas_report[index] = value;
  checkState("conmas_report", index);
}

function changeOccurrenceStation(index) {
  processes.value[index].process = null;
  pruneEqidTmp();
  applyReportDataRule(processes.value[index].occurrenceStation);
}

function getPhotoFiles(photoFiles) {
  return getFileList(photoFiles);
}

function getPhotoFilePages(photoFiles) {
  const files = getPhotoFiles(photoFiles);
  const pages = [];

  for (let index = 0; index < files.length; index += 2) {
    pages.push(files.slice(index, index + 2));
  }

  return pages;
}

function getFileList(files) {
  if (!files) return [];

  if (Array.isArray(files)) {
    return files;
  }

  if (typeof files === "string") {
    try {
      const parsed = JSON.parse(files);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  return [];
}

function getCustomerDisplay(item) {
  return item?.occ01 ?? item?.occ02 ?? "";
}

function canManageNonconformityForm(item) {
  return (
    ["E2402473-4CBF-4410-9F64-4BE81AD4D62C"].includes(profileStore.user.department_id) ||
    [452, 202, 347, 343].includes(profileStore.user.id) ||
    profileStore.user.id == item.created_by
  );
}

function getAttachmentKey(item, column, file) {
  return `${item.id}-${column}-${file}`;
}

function isDeletingAttachment(item, column, file) {
  return deletingAttachment.value === getAttachmentKey(item, column, file);
}

function deleteAttachment(item, column, file) {
  if (!confirm("確定刪除此檔案？")) {
    return;
  }

  deletingAttachment.value = getAttachmentKey(item, column, file);

  axios
    .delete(`/mes/nonconformity-form/${item.id}/file`, {
      data: {
        column,
        file,
      },
    })
    .then((response) => {
      const index = resources.value.nonconformityForms.findIndex(
        (element) => element.id == response.data.data.id
      );

      if (index !== -1) {
        resources.value.nonconformityForms.splice(index, 1, response.data.data);
      }

      toast("系統訊息", "檔案刪除成功！");
    })
    .catch((error) => {
      console.log(error);
      toast("系統訊息", "檔案刪除失敗，請重新執行動作，並通知「資訊部」！", "danger", "danger");
    })
    .finally(() => {
      deletingAttachment.value = null;
    });
}

function getStorageLocationList(value) {
  if (value === null || typeof value === "undefined" || value === "") {
    return [];
  }

  const normalize = (items) =>
    Array.from(
      new Set(items.map((item) => String(item ?? "").trim()).filter((item) => item !== ""))
    );

  if (Array.isArray(value)) {
    return normalize(value);
  }

  const text = String(value).trim();

  if (!text) {
    return [];
  }

  try {
    const parsed = JSON.parse(text);

    if (Array.isArray(parsed)) {
      return normalize(parsed);
    }
  } catch {
    // 舊資料是空白分隔字串時，走下面的相容處理。
  }

  return normalize(text.split(/\s+/));
}

function getStorageLocationText(value) {
  return getStorageLocationList(value).join(" ");
}

function getSerializedStorageLocations(value = params.value.rvb37) {
  const values = getStorageLocationList(value);

  return values.length ? JSON.stringify(values) : null;
}

function addStorageLocation(value) {
  const text = String(value ?? "").trim();

  if (!text) {
    return;
  }

  if (!storageLocationOptions.value.includes(text)) {
    storageLocationOptions.value.push(text);
  }

  params.value.rvb37 = getStorageLocationList([
    ...getStorageLocationList(params.value.rvb37),
    text,
  ]);
}

function mergeStorageLocationOptions(values) {
  getStorageLocationList(values).forEach((value) => {
    if (!storageLocationOptions.value.includes(value)) {
      storageLocationOptions.value.push(value);
    }
  });
}

function getPkqtyList(value) {
  if (value === null || typeof value === "undefined" || value === "") {
    return [];
  }

  if (Array.isArray(value)) {
    return value.filter((item) => item !== null && typeof item !== "undefined" && item !== "");
  }

  const text = String(value).trim();

  if (!text) {
    return [];
  }

  try {
    const parsed = JSON.parse(text);

    if (Array.isArray(parsed)) {
      return parsed.filter((item) => item !== null && typeof item !== "undefined" && item !== "");
    }
  } catch {
    // 舊資料是純數字或逗號字串時，走下面的相容處理。
  }

  return text
    .split(",")
    .map((item) => item.trim())
    .filter(Boolean);
}

function normalizePkqtyValue(value) {
  const number = Number(value);

  return Number.isNaN(number) ? value : number;
}

function getSerializedPkqty(value) {
  const values = getPkqtyList(value).map(normalizePkqtyValue);

  return values.length ? JSON.stringify(values) : null;
}

function getSerializedReportWeights() {
  const values = reportWeights.value
    .map((item) => item.pkqty)
    .filter((item) => item !== null && typeof item !== "undefined" && item !== "")
    .map(normalizePkqtyValue);

  return values.length ? JSON.stringify(values) : null;
}

function syncReportWeightsFromPkqty(value = params.value.pkqty) {
  const values = getPkqtyList(value);

  reportWeights.value = values.length
    ? values.map((pkqty) => ({ pkqty }))
    : [
        {
          pkqty: null,
        },
      ];
}

function syncPkqtyFromReportWeights() {
  params.value.pkqty = getSerializedReportWeights();
}

function isInternalFactoryProcess(process) {
  if (!process) return false;

  const code = String(process.pmc01 ?? "").trim();
  const name = String(process.pmc03 ?? process.pmc02 ?? "").trim();
  const fullname = String(process.fullname ?? "").trim();

  return code === "000" && (name === "廠內" || fullname === "000 廠內");
}

function syncJudgmentCapaFromProcesses() {
  if (params.value.judgment_qa_supervisor) return;

  params.value.judgment_capa = processes.value.some((item) =>
    isInternalFactoryProcess(item.process)
  )
    ? "Y"
    : null;
}

function syncEqidFromTmp() {
  params.value.eqid = (eqidTmp.value ?? []).filter((value) => value != null).join(", ") || null;
}

function getEqidIndexByOccurrenceStation(name) {
  if (wireOccurrenceStations.includes(name)) {
    return 0;
  }

  switch (name) {
    case "打頭":
      return 1;
    case "夾尾":
      return 2;
    case "輾牙":
      return 3;
    case "割尾":
      return 4;
    case "熱處理":
      return 5;
    case "表面處理":
      return 6;
    default:
      return null;
  }
}

function pruneEqidTmp() {
  const activeEqidIndexes = processes.value
    .map((process) => getEqidIndexByOccurrenceStation(process.occurrenceStation))
    .filter((index) => index !== null);

  eqidTmp.value = eqidTmp.value.map((eqid, index) =>
    activeEqidIndexes.includes(index) ? eqid : null
  );
  syncEqidFromTmp();
}

function refreshEqidsFromSelectedProcesses() {
  const nextEqids = [null, null, null, null, null, null, null];

  processes.value.forEach((process) => {
    const occurrenceStation = process.occurrenceStation;
    const eqidIndex = getEqidIndexByOccurrenceStation(occurrenceStation);

    if (eqidIndex === null) {
      return;
    }

    const processName = wireOccurrenceStations.includes(occurrenceStation)
      ? "線材"
      : getReportProcessNameByOccurrenceStation(occurrenceStation);

    if (processName) {
      nextEqids[eqidIndex] = getEqidFromSftWsRun(processName, resources.value.sftWsRun);
    }
  });

  eqidTmp.value = nextEqids;
  syncEqidFromTmp();
}

function addReportWeight() {
  reportWeights.value.push({
    pkqty: null,
  });
}

function removeReportWeight(index) {
  reportWeights.value.splice(index, 1);

  if (!reportWeights.value.length) {
    addReportWeight();
  }

  syncPkqtyFromReportWeights();
}

function getWireOccurrenceStation(item) {
  const occurrenceStations = Array.isArray(item?.occurrence_station) ? item.occurrence_station : [];

  return (
    occurrenceStations
      .map(getOccurrenceStationName)
      .find((element) => wireOccurrenceStations.includes(element)) ?? ""
  );
}

function getOccurrenceStationName(entry) {
  return entry ?? null;
}

function getOccurrenceSupplierCode(entry) {
  return entry ?? null;
}

function getOccurrenceSupplierCodeList(item) {
  return Array.isArray(item?.occurrence_supplier_codes) ? item.occurrence_supplier_codes : [];
}

function getSupplierOptionsByOccurrenceStation(occurrenceStation) {
  if (occurrenceStation === "酸洗") {
    return resources.value.pickling;
  }

  if (wireOccurrenceStations.includes(occurrenceStation)) {
    return resources.value.wire;
  }

  switch (occurrenceStation) {
    case "打頭":
      return resources.value.hotHeading;
    case "夾尾":
      return resources.value.trimming;
    case "輾牙":
      return resources.value.threadRolling;
    case "割尾":
      return resources.value.endCutting;
    case "熱處理":
      return resources.value.heatTreatment;
    case "表面處理":
      return resources.value.surfaceTreatment;
    case "包裝":
      return resources.value.packaging;
    case "成品後製程":
      return resources.value.finishedGoodsPostProcess;
    case "其它":
      return resources.value.other;
    default:
      return [];
  }
}

function findSupplierOption(occurrenceStation, code) {
  if (!code) return null;

  return (
    getSupplierOptionsByOccurrenceStation(occurrenceStation).find(
      (option) => String(option.pmc01) === String(code)
    ) ?? null
  );
}

function getStoredProcess(occurrenceStation, supplierCode) {
  const code = getOccurrenceSupplierCode(supplierCode);
  const option = findSupplierOption(occurrenceStation, code);
  const name = option?.pmc03 ?? option?.pmc02 ?? supplierNameFallbacks[code] ?? null;

  return {
    ecd02: null,
    pmc01: code,
    pmc03: name,
    fullname: option?.fullname ?? [code, name].filter(Boolean).join(" "),
  };
}

function getOccurrenceStationPayload(process) {
  return process.process?.pmc01 ?? null;
}

function getProcessDisplayList(item, stationNames = null) {
  const occurrenceStations = Array.isArray(item?.occurrence_station) ? item.occurrence_station : [];
  const occurrenceSupplierCodes = getOccurrenceSupplierCodeList(item);
  const stationNameSet = stationNames ? new Set(stationNames) : null;

  return occurrenceStations
    .map((entry, index) => {
      const station = getOccurrenceStationName(entry);
      const process = getStoredProcess(station, occurrenceSupplierCodes[index] ?? null);

      return stationNameSet && !stationNameSet.has(station)
        ? null
        : {
            station,
            pmc01: process.pmc01,
            pmc03: process.pmc03,
          };
    })
    .filter((process) => process && (process.pmc01 || process.pmc03));
}

function getProcessTableText(process, showStation = false) {
  const text = [process.pmc01, process.pmc03].filter(Boolean).join(" ");

  return showStation ? `（${process.station}）${text}` : text;
}

function getResponsibilityProcessLabel(process) {
  const supplierName = process.pmc03 ?? process.pmc01 ?? "";

  if (wireOccurrenceStations.includes(process.station)) {
    return `線材（${process.station}）${supplierName}`;
  }

  return `${responsibilityStationLabels[process.station] ?? process.station} ${supplierName}`;
}

function getReportPkqty(items) {
  const pkqty = items.reduce((sum, item) => {
    const quantity = Number(item.pkqty) || 0;
    const executetype = String(item.executetype ?? "");
    const multiplier = /取消.*送檢/.test(executetype) ? -1 : 1;

    return sum + quantity * multiplier;
  }, 0);

  return pkqty ? Math.ceil(pkqty) : null;
}

function getReportProcessRule(occurrenceStation = null) {
  const detectionPoint = params.value.detection_point;
  const detectionPointSub = params.value.detection_point_sub;
  const selectedOccurrenceStation = occurrenceStation ?? getSelectedOccurrenceStationForReport();

  switch (detectionPoint) {
    case "螺絲外包":
      return { processName: "輾牙" };
    case "首件檢驗":
      if (detectionPointSub === "成型") {
        return { processName: null, clearWeight: true, clearMachine: true };
      }
      if (detectionPointSub === "輾牙") {
        return { processName: "打頭" };
      }
      break;
    case "製程檢驗":
      if (detectionPointSub === "巡檢") {
        return selectedOccurrenceStation
          ? { processName: getReportProcessNameByOccurrenceStation(selectedOccurrenceStation) }
          : { processName: null, clearWeight: true };
      }
      if (detectionPointSub === "半品") {
        return { processName: "輾牙" };
      }
      if (detectionPointSub === "熱處理") {
        return { processName: "熱處理" };
      }
      break;
    case "自主檢驗":
      return { processName: getReportProcessNameByOccurrenceStation(detectionPointSub) };
    case "成品檢驗":
      return { processName: "表面處理" };
    case "包裝":
    case "客戶抱怨":
      return { processName: "包裝" };
  }

  return { processName: null };
}

function getSelectedOccurrenceStationForReport() {
  return processes.value.find((process) => process.occurrenceStation)?.occurrenceStation ?? null;
}

function getReportProcessNameByOccurrenceStation(name) {
  switch (name) {
    case "成型":
      return "打頭";
    case "打頭":
    case "夾尾":
    case "輾牙":
    case "割尾":
    case "熱處理":
    case "表面處理":
    case "包裝":
      return name;
    default:
      return null;
  }
}

function clearReportWeightData({ clearMachine = false } = {}) {
  params.value.pkqty = null;
  params.value.wr203_wr204_wr205 = null;
  params.value.executetime = null;

  if (clearMachine) {
    eqidTmp.value = [null, null, null, null, null, null, null];
    params.value.eqid = null;
  }
}

function applyReportDataRule(occurrenceStation = null) {
  const rule = getReportProcessRule(occurrenceStation);

  if (rule.clearWeight || rule.clearMachine) {
    clearReportWeightData({ clearMachine: rule.clearMachine });
  }

  if (!rule.processName || !params.value.batch_number) {
    return;
  }

  applyReportDataByProcess(rule.processName);
}

function applyReportDataByProcess(processName) {
  const items = getReportItemsByProcess(processName);
  const eqidIndex = getEqidIndexByOccurrenceStation(processName);
  const eqid = getEqidFromSftWsRun(processName, resources.value.sftWsRun);

  if (eqidIndex !== null) {
    eqidTmp.value[eqidIndex] = eqid;
    syncEqidFromTmp();
  }

  applyReportItems(items);
}

function getReportItemsByProcess(processName) {
  return [...resources.value.sftWsRun]
    .filter(
      (item) => isReportProcessItem(item, processName) && isReportExecutionItem(item, processName)
    )
    .sort((a, b) => String(a.executetime ?? "").localeCompare(String(b.executetime ?? "")));
}

function isReportProcessItem(item, processName) {
  const operationName = String(item.op002 ?? "");

  switch (processName) {
    case "打頭":
      return /打頭|成型/.test(operationName);
    case "輾牙":
      return /輾牙/.test(operationName);
    default:
      return new RegExp(processName).test(operationName);
  }
}

function isReportExecutionItem(item, processName) {
  const executetype = String(item.executetype ?? "");

  switch (processName) {
    case "打頭":
    case "夾尾":
    case "割尾":
      return executetype === "出站";
    case "輾牙":
    case "表面處理":
      return ["送檢", "取消送檢"].some((name) => executetype.includes(name));
    case "熱處理":
      return executetype === "進站";
    case "包裝":
      return executetype === "生產入庫";
    default:
      return true;
  }
}

function applyReportItems(items) {
  params.value.pkqty = getReportPkqty(items);
  params.value.wr203_wr204_wr205 = getReportBucketText(items);
  params.value.executetime = items[items.length - 1]?.executetime ?? null;
}

function getReportBucketText(items) {
  const bucketCounts = items.reduce(
    (counts, item) => ({
      wr203: counts.wr203 + (parseInt(item.wr203, 10) || 0),
      wr204: counts.wr204 + (parseInt(item.wr204, 10) || 0),
      wr205: counts.wr205 + (parseInt(item.wr205, 10) || 0),
    }),
    { wr203: 0, wr204: 0, wr205: 0 }
  );

  return (
    [
      bucketCounts.wr203 ? `${bucketCounts.wr203}大` : null,
      bucketCounts.wr204 ? `${bucketCounts.wr204}中` : null,
      bucketCounts.wr205 ? `${bucketCounts.wr205}小` : null,
    ]
      .filter(Boolean)
      .join("") || null
  );
}

/**
 * @param {Object} option
 * @param {Number} option.down - 公差下限
 * @param {Number} option.up - 公差上限
 * @param {Number} option.min - 實測最小值
 * @param {Number} option.max - 實測最大值
 * @return {Boolean} true 表示超出公差範圍（應變色）
 */
function setMultiselectColor(option) {
  if (option.down == option.up) {
    return false;
  } else {
    //「標準值」下限、上限一個沒有值 ||「實測值」下限、上限一個沒有值
    if (!option.down || !option.up || !option.min || !option.max) {
      return false;

      //「實則值」不足 || 超出「標準值」
    } else if (
      option.min < option.down ||
      option.min > option.up ||
      option.max < option.down ||
      option.max > option.up
    ) {
      return true;
    } else {
      return false;
    }
  }
}

function selectProcess(indexEqid, type) {
  void indexEqid;

  if (!params.value.batch_number) {
    return;
  }

  const rule = getReportProcessRule(type);

  if (rule.processName) {
    applyReportDataByProcess(rule.processName);
    return;
  }

  const processName = getReportProcessNameByOccurrenceStation(type);

  if (!processName) {
    return;
  }

  applyReportDataByProcess(processName);
}

function getEqidFromSftWsRun(type, items) {
  return (
    [...items].reverse().find((item) => {
      if (!item.eqid || !isReportProcessItem(item, type)) {
        return false;
      }

      return isReportExecutionItem(item, type);
    })?.eqid ?? null
  );
}

function removeProcess(index) {
  eqidTmp.value[index] = null;
  syncEqidFromTmp();
}

function esignReset() {
  esign.value.reset();
}

function esignGenerate() {
  esign.value
    .generate()
    .then(() => {})
    .catch((error) => {
      alert(error); // 畫布沒有簽字時會執行這裡 'Not Signned'
    });
}

function clearFile() {
  previews.value.forEach((url) => URL.revokeObjectURL(url));
  files.value = [];
  previews.value = [];
}

function clearPdfFile() {
  pdfFiles.value = [];
}

function clearCopiedAttachments() {
  copiedPhotoFiles.value = [];
  copiedPdfAttachments.value = [];
}

function onFileChange(e) {
  const input = e.target;
  const selectedFiles = Array.from(input.files || []);

  if (!selectedFiles.length) return;

  files.value = [...files.value, ...selectedFiles];
  previews.value = [...previews.value, ...selectedFiles.map((file) => URL.createObjectURL(file))];

  // 允許同檔再次選取
  // iOS 有時在 change 階段馬上清空 value 會讓拍照結果被回收，延後處理較穩
  setTimeout(() => {
    input.value = null;
  }, 0);
}

function onPdfFileChange(e) {
  const input = e.target;
  const selectedFiles = Array.from(input.files || []);

  if (!selectedFiles.length) return;

  pdfFiles.value = [...pdfFiles.value, ...selectedFiles];

  setTimeout(() => {
    input.value = null;
  }, 0);
}

function addProcess() {
  processes.value.push({
    occurrenceStation: null,
    process: null,
  });
}

function addDescript() {
  descriptions.value.push({
    id: null,
    sampleQuantity: null,
    sampleQuantityOptions: [],
    downUp: null,
    minMax: null,
    defectiveQuantity: null,
    sampleSize: null,
  });
}

function canRemoveDescription(index) {
  return descriptions.value.length > 1 || !!descriptions.value[index]?.sampleQuantity;
}

function removeDescription(index) {
  const removedDescription = descriptions.value[index];

  if (removedDescription?.id) {
    deletedDescriptionIds.value.push(removedDescription.id);
  }

  descriptions.value.splice(index, 1);
  params.value.conmas_report.splice(index, 1);

  if (!descriptions.value.length) {
    descriptions.value.push({
      id: null,
      sampleQuantity: null,
      downUp: null,
      minMax: null,
      defectiveQuantity: null,
      sampleSize: null,
    });
  }
}

function hasRangePart(value) {
  return value !== null && typeof value !== "undefined" && String(value).trim() !== "";
}

function formatRangePart(value) {
  return hasRangePart(value) ? String(value).trim() : null;
}

function normalizeRangePart(value) {
  if (value === null || typeof value === "undefined") {
    return null;
  }

  const text = String(value)
    .replace(/\s*(MIN|MAX)\s*$/i, "")
    .trim();

  return text || null;
}

function parseRangeParts(value) {
  if (value === null || typeof value === "undefined" || value === "") {
    return [null, null];
  }

  const text = String(value).trim();

  if (text.includes("/")) {
    const [first, second] = text.split("/");

    return [normalizeRangePart(first), normalizeRangePart(second)];
  }

  if (/\s*MAX\s*$/i.test(text)) {
    return [null, normalizeRangePart(text)];
  }

  return [normalizeRangePart(text), null];
}

function formatRangeValue(down, up) {
  const lower = formatRangePart(down);
  const upper = formatRangePart(up);

  if (lower && upper) {
    return `${lower}/${upper}`;
  } else if (lower) {
    return lower;
  } else if (upper) {
    return upper;
  }

  return null;
}

function formatStandardRangeValue(down, up) {
  const lower = formatRangePart(down);
  const upper = formatRangePart(up);

  if (lower && upper) {
    return `${lower}/${upper}`;
  } else if (lower) {
    return `${lower} MIN`;
  } else if (upper) {
    return `${upper} MAX`;
  }

  return "";
}

function formatStandardRangeItem(item) {
  return formatStandardRangeValue(item.down, item.up);
}

function formatMeasuredRangeItem(item) {
  const min = formatRangePart(item.min);
  const max = formatRangePart(item.max);

  return min && max ? `${min}/${max}` : "";
}

function createSampleQuantityFromSub(sub) {
  const downUp = formatStandardRangeValue(sub.down, sub.up) || null;
  const minMax = formatRangeValue(sub.min, sub.max);

  return {
    code: sub.list_code,
    description: sub.list_name,
    down: sub.down,
    up: sub.up,
    down_up: downUp,
    min: sub.min,
    max: sub.max,
    min_max: minMax,
    fullname: `${sub.list_code} ${sub.list_name}`,
  };
}

function getProcessDescription(process) {
  return process?.pmc03 ?? process?.pmc02 ?? null;
}

function setConmasReportOptions() {
  if (params.value.detection_point === "線材檢驗") {
    conmasReportOptions.value = ["盤元", "粗抽", "鈍爐", "酸洗", "成品"];
  } else {
    conmasReportOptions.value = ["打頭首件", "輾牙首件", "半成品", "熱處理", "成品"];
  }
}

function buildSubPayload(index, nonconformityFormId) {
  const [down, up] = parseRangeParts(descriptions.value[index].sampleQuantity.down_up);
  const [min, max] = parseRangeParts(descriptions.value[index].sampleQuantity.min_max);

  return {
    nonconformity_form_id: nonconformityFormId,
    list_code: descriptions.value[index].sampleQuantity.code,
    list_name: descriptions.value[index].sampleQuantity.description,
    down,
    up,
    min,
    max,
    defective_quantity: descriptions.value[index].defectiveQuantity,
    sample_size: descriptions.value[index].sampleSize,
    conmas_report: params.value.conmas_report[index],
  };
}

function clearBatchRelatedData() {
  sftWsRunRequestId.value += 1;
  eqidTmp.value = [null, null, null, null, null, null, null];

  params.value.pkqty = null;
  params.value.wr203_wr204_wr205 = null;
  params.value.executetime = null;
  params.value.eqid = null;
  params.value.rvb37 = [];
  storageLocationOptions.value = [];
  resources.value.sftWsRun = [];

  sfbFile.value = null;
  clearManualSfb();
}

function clearManualSfb() {
  manualSfb.value = {
    sfb22: null,
    sfb221: null,
    occ01: null,
    ima02: null,
    ima021: null,
  };
}

function syncManualSfbFromItem(item = null) {
  manualSfb.value = {
    sfb22: item?.sfb22 ?? null,
    sfb221: item?.sfb221 ?? null,
    occ01: item?.occ01 ?? item?.occ02 ?? null,
    ima02: item?.ima02 ?? null,
    ima021: item?.ima021 ?? null,
  };
}

function removeWorkOrder() {
  checkState("work_order");
}

function selectWorkOrder(option = params.value.work_order) {
  params.value.batch_number =
    resources.value.batchNumbers.find((item) => item.sfb01 === option?.sfb01) ?? null;

  checkState("work_order");
  checkState("batch_number");

  if (/編輯/.test(modalTitle.value)) {
    if (!params.value.batch_number) {
      clearBatchRelatedData();
    }

    return;
  }

  if (params.value.batch_number) {
    selectBatchNumber();
  } else {
    clearBatchRelatedData();
  }
}

function removeBatchNumber() {
  checkState("batch_number");
  clearBatchRelatedData();
}

function selectBatchNumber(option = params.value.batch_number) {
  if (!option) {
    removeBatchNumber();
    return;
  }

  params.value.work_order =
    resources.value.workOrders.find((item) => item.sfb01 === option?.sfb01) ?? null;

  checkState("work_order");
  checkState("batch_number");

  if (/編輯/.test(modalTitle.value)) {
    return;
  }

  clearBatchRelatedData();

  getSfbFile();
  getSftWsRun();
  getRvbFile();
}

function confirmQaSupervisor() {
  if (params.value.judgment_qa_supervisor) {
    return;
  }

  if (confirm("確定品保主管確認？確認後「判定」資料將無法修改！")) {
    params.value.judgment_qa_supervisor = profileStore.user.id;
    judgmentQaSupervisorName.value = profileStore.user.name;
  }
}

function deleteItem(item) {
  if (confirm("確定刪除！")) {
    axios
      .delete(`/mes/nonconformity-form/${item.id}`)
      .then(() => {
        const index = resources.value.nonconformityForms.findIndex(
          (element) => element.id == item.id
        );
        resources.value.nonconformityForms.splice(index, 1);

        toast("系統訊息", "刪除成功！");
      })
      .catch((error) => {
        console.log(error);
      });
  }
}

function checkState(name, index = null) {
  if (name === "work_order" || name === "batch_number") {
    state.value[name] = true;
    return;
  }

  state.value[name] = params.value[name] ? true : false;

  setConmasReportOptions();

  if (name == "detection_point") {
    resources.value.sampleQuantity = [];

    descriptions.value = [
      {
        id: null,
        sampleQuantity: null,
        downUp: null,
        minMax: null,
        defectiveQuantity: null,
        sampleSize: null,
      },
    ];

    state.value.detection_point_sub = null;
    params.value.detection_point_sub = null;
    params.value.conmas_report = [];

    setDetectionPointSubOptions(params.value[name]);

    if (!resources.value.detectionPointSubs.length) {
      state.value.detection_point_sub = true;
      applyReportDataRule();
    } else {
      clearReportWeightData();
    }
  }

  if (name == "detection_point_sub") {
    applyReportDataRule();

    resources.value.sampleQuantity = [];

    descriptions.value = [
      {
        id: null,
        sampleQuantity: null,
        downUp: null,
        minMax: null,
        defectiveQuantity: null,
        sampleSize: null,
      },
    ];
  }

  if (name == "conmas_report") {
    switch (params.value.conmas_report[index]) {
      case "打頭首件":
        getConMas("%首件%打頭%", index);
        break;
      case "輾牙首件":
        getConMas("%首件%輾牙%", index);
        break;
      case "半成品":
        getConMas("%半品檢驗報告%", index);
        break;
      case "熱處理":
        getConMas("%熱處理檢驗報告%", index);
        break;
      case "成品":
        getConMas("%成品檢驗報告%", index);
        break;
      default:
        getConMas("線材檢驗", index);
    }
  }
}

function setDetectionPointSubOptions(detectionPoint) {
  switch (detectionPoint) {
    case "螺絲外包":
      resources.value.detectionPointSubs = ["成型", "輾牙", "成型+輾牙", "成型+夾尾+輾牙"];
      break;
    case "首件檢驗":
      resources.value.detectionPointSubs = ["成型", "輾牙"];
      break;
    case "製程檢驗":
      resources.value.detectionPointSubs = ["巡檢", "半品", "熱處理"];
      break;
    case "自主檢驗":
      resources.value.detectionPointSubs = ["成型", "夾尾", "輾牙", "熱處理"];
      break;
    default:
      resources.value.detectionPointSubs = [];
  }
}

function showModal(type, row = null) {
  switch (type) {
    case "新增":
      modalTitle.value = type;
      modal.value = true;
      break;
    case "簽名":
      if (orientation.value === "portrait") {
        modal.value = false;
        alert("請轉橫向");

        return;
      }

      modalTitle.value = type;
      modal.value = true;
      break;
    case "編輯":
      modalTitle.value = `${type} - ${row.prefix_code}${row.abnormal_no}`;
      modal.value = true;
      {
        selectId.value = row.id;
        judgmentQaSupervisorName.value = row.judgment_qa_supervisor_name;
        syncManualSfbFromItem(row);
        storageLocationOptions.value = [];

        for (let prop in params.value) {
          switch (prop) {
            case "work_order":
              params.value[prop] =
                resources.value.workOrders.find((item) => item.sfb01 === row.sfb01) ?? null;
              break;
            case "batch_number":
              params.value[prop] =
                resources.value.batchNumbers.find((item) => item.ta_sfb001 === row[prop]) ?? null;

              if (!params.value[prop]) {
                clearBatchRelatedData();
              }
              break;
            case "rvb37":
              params.value[prop] = [];
              storageLocationOptions.value = [];
              params.value[prop] = getStorageLocationList(row[prop]);
              mergeStorageLocationOptions(row[prop]);
              params.value[prop] = getStorageLocationList(row[prop]);
              break;
            default:
              if (prop !== "conmas_report") {
                params.value[prop] = row[prop];
              }
          }
        }

        setDetectionPointSubOptions(params.value.detection_point);
        state.value.detection_point = !!params.value.detection_point;
        state.value.detection_point_sub = resources.value.detectionPointSubs.length
          ? !!params.value.detection_point_sub
          : true;

        if (row.occurrence_station) {
          const occurrenceSupplierCodes = getOccurrenceSupplierCodeList(row);

          for (let i = 0, len = row.occurrence_station.length; i < len; i++) {
            const occurrenceStation = getOccurrenceStationName(row.occurrence_station[i]);
            const supplierCode = occurrenceSupplierCodes[i] ?? null;

            if (typeof processes.value[i] === "undefined") {
              processes.value[i] = {
                occurrenceStation: null,
                process: {},
              };
            }

            processes.value[i].occurrenceStation = occurrenceStation;
            processes.value[i].process = getStoredProcess(occurrenceStation, supplierCode);
          }
        }

        setConmasReportOptions();

        for (let i = 0, len = row.sub.length; i < len; i++) {
          params.value.conmas_report[i] = row.sub[i].conmas_report;

          if (typeof descriptions.value[i] === "undefined") {
            descriptions.value[i] = {
              id: null,
              sampleQuantity: null,
              downUp: null,
              minMax: null,
              defectiveQuantity: null,
              sampleSize: null,
            };
          }

          descriptions.value[i].id = row.sub[i].id;

          checkState("conmas_report", i);
        }
      }
      break;
    case "複製":
      modalTitle.value = `${type} - ${row.prefix_code}${row.abnormal_no}`;
      modal.value = true;
      {

        params.value.detection_point = row.detection_point;
        params.value.detection_point_sub = row.detection_point_sub;
        params.value.note = row.note;
        syncManualSfbFromItem(row);
        copiedPhotoFiles.value = getFileList(row.photo_files);
        copiedPdfAttachments.value = getFileList(row.pdf_attachments);

        setDetectionPointSubOptions(params.value.detection_point);
        state.value.detection_point = !!params.value.detection_point;
        state.value.detection_point_sub = resources.value.detectionPointSubs.length
          ? !!params.value.detection_point_sub
          : true;

        resources.value.sampleQuantity = [];
        descriptions.value = [];
        params.value.conmas_report = [];

        for (let i = 0, len = row.sub?.length ?? 0; i < len; i++) {
          const sampleQuantity = createSampleQuantityFromSub(row.sub[i]);

          params.value.conmas_report[i] = row.sub[i].conmas_report;
          resources.value.sampleQuantity.push(sampleQuantity);
          descriptions.value[i] = {
            id: null,
            sampleQuantity,
            sampleQuantityOptions: [sampleQuantity],
            downUp: null,
            minMax: null,
            defectiveQuantity: row.sub[i].defective_quantity,
            sampleSize: row.sub[i].sample_size,
          };
        }

        if (!descriptions.value.length) {
          descriptions.value = [
            {
              id: null,
              sampleQuantity: null,
              downUp: null,
              minMax: null,
              defectiveQuantity: null,
              sampleSize: null,
            },
          ];
        }

        setConmasReportOptions();
      }
      break;
  }
}

function checkFormValidity() {
  const form = document.getElementById("homnreen-form");
  const valid = form?.checkValidity() ?? false;
  let stateValid = true;

  for (let prop in state.value) {
    if (prop === "work_order" || prop === "batch_number") {
      state.value[prop] = true;
      continue;
    }

    if (prop === "detection_point_sub" && !resources.value.detectionPointSubs.length) {
      state.value[prop] = true;
      continue;
    }

    state.value[prop] = params.value[prop] ? true : false;

    if (!state.value[prop]) {
      stateValid = false;
    }
  }

  if (!valid || !stateValid) {
    form?.reportValidity();
    toast("系統訊息", "請先填寫紅色標示的必填欄位。", "warning", "warning");
  }

  return valid && stateValid;
}

function getSaveErrorMessage(error) {
  const responseMessage = error.response?.data?.message;
  const validationErrors = error.response?.data?.errors;
  const firstValidationError = validationErrors
    ? Object.values(validationErrors).flat().find(Boolean)
    : null;

  return firstValidationError ?? responseMessage ?? error.message ?? "未知錯誤";
}

function resetModal() {
  /**
   * 回復預設值
   */
  isSubmitting.value = false;
  selectId.value = null;
  sfbFile.value = null;
  clearManualSfb();

  for (let prop in params.value) {
    if (prop != "process_category_id") {
      if (prop === "conmas_report" || prop === "rvb37") {
        params.value[prop] = [];
      } else {
        params.value[prop] = null;
      }
    }
  }

  for (let prop in state.value) {
    state.value[prop] = null;
  }

  processes.value = [
    {
      occurrenceStation: null,
      process: null,
    },
  ];

  reportWeights.value = [
    {
      pkqty: null,
    },
  ];

  eqidTmp.value = [null, null, null, null, null, null, null];
  judgmentQaSupervisorName.value = null;

  descriptions.value = [
    {
      id: null,
      sampleQuantity: null,
      downUp: null,
      minMax: null,
      defectiveQuantity: null,
      sampleSize: null,
    },
  ];

  clearFile();
  clearPdfFile();
  clearCopiedAttachments();
  deletedDescriptionIds.value = [];

  if (esign.value) {
    esignReset();
  }
}

// 舊版 BModal 用 @show="resetModal" 在「開啟前」重置，這裡改成「關閉後」重置
// （BaseModal 沒有對應的 show 事件），效果相同：下次開啟新增表單時欄位已是空的，
// 而編輯/複製走 showModal() 自己的同步賦值，不受這裡影響（見 DefectItem.vue 同款慣例）
watch(modal, (isOpen) => {
  if (!isOpen) resetModal();
});

function handleSubmit() {
  let formData = new FormData();
  const isCopyMode = /複製/.test(modalTitle.value);
  const isCreateMode = modalTitle.value === "新增" || isCopyMode;

  syncPkqtyFromReportWeights();

  // 更新 API 的回應可能仍帶有 WIP 自動加總的舊值；保留本次實際送出的人工修正值。
  const submittedReportData = {
    pkqty: params.value.pkqty,
    wr203_wr204_wr205: params.value.wr203_wr204_wr205,
  };

  if (modalTitle.value != "簽名") {
    // Exit when the form isn't valid
    if (!checkFormValidity()) {
      return;
    }
  }

  // 父表單與異常問題分開送出；先快照，避免 Modal 關閉或再次開啟時重設資料，
  // 導致非同步回應回來後只剩第一列或更新到錯誤的列。
  const descriptionSnapshots = descriptions.value.flatMap((description, index) =>
    description.sampleQuantity
      ? [
          {
            id: description.id,
            payload: buildSubPayload(index, null),
          },
        ]
      : []
  );
  const deletedDescriptionIdSnapshots = [...deletedDescriptionIds.value];

  if (modalTitle.value !== "簽名") {
    isSubmitting.value = true;
  }

  for (let prop in params.value) {
    switch (prop) {
      case "work_order":
        break;
      case "batch_number": // 批號
        formData.append(prop, params.value[prop]?.ta_sfb001 ?? null);
        break;
      case "executetime": // 執行日期時間 (報工日期)
        if (params.value[prop]) {
          formData.append(prop, $dayjs(params.value[prop]).format("YYYY-MM-DD HH:mm"));
        } else {
          formData.append(prop, null);
        }
        break;
      case "rvb37":
        formData.append(prop, getSerializedStorageLocations());
        break;
      default:
        if (prop !== "conmas_report" && prop !== "occurrence_station") {
          if (params.value[prop]) {
            formData.append(prop, params.value[prop]);
          } else {
            formData.append(prop, null);
          }
        }
    }
  }

  let promise = [];
  let idSup = null;
  let occurrenceStation = [];
  let occurrenceSupplierCodes = [];

  for (let i = 0, len = processes.value.length; i < len; i++) {
    const occurrenceSupplierCode = getOccurrenceStationPayload(processes.value[i]);

    if (processes.value[i].occurrenceStation && processes.value[i].process) {
      occurrenceStation.push(processes.value[i].occurrenceStation);
      occurrenceSupplierCodes.push(occurrenceSupplierCode);
    }
  }

  formData.append(
    "occurrence_station",
    occurrenceStation.length ? JSON.stringify(occurrenceStation) : null
  );
  formData.append(
    "occurrence_supplier_codes",
    occurrenceSupplierCodes.length ? JSON.stringify(occurrenceSupplierCodes) : null
  );

  if (isCreateMode || /編輯/.test(modalTitle.value)) {
    const sfb01 = params.value.work_order?.sfb01 ?? sfbFile.value?.sfb01 ?? null;

    if (sfb01) {
      formData.append("sfb01", sfb01);
    }
    formData.append("sfb22", manualSfb.value.sfb22 ?? null);
    formData.append("sfb221", manualSfb.value.sfb221 ?? null);
    formData.append("occ01", manualSfb.value.occ01 ?? null);
    formData.append("ima02", manualSfb.value.ima02 ?? null);
    formData.append("ima021", manualSfb.value.ima021 ?? null);

    if (isCopyMode && copiedPhotoFiles.value.length) {
      formData.append("photo_files", JSON.stringify(copiedPhotoFiles.value));
    }

    if (isCopyMode && copiedPdfAttachments.value.length) {
      formData.append("pdf_attachments", JSON.stringify(copiedPdfAttachments.value));
    }

    if (files.value?.length) {
      files.value.forEach((file) => {
        formData.append("photo_files[]", file);
      });
    }

    if (pdfFiles.value?.length) {
      pdfFiles.value.forEach((file) => {
        formData.append("pdf_attachments[]", file);
      });
    }
  }

  if (isCreateMode) {
    formData.append("created_by", profileStore.user.id);
    formData.append("method", "POST");

    axios
      .post("/mes/nonconformity-form", formData)
      .then((response) => {
        resources.value.nonconformityForms.splice(0, 0, response.data.data);
        idSup = response.data.data.id;

        for (const descriptionSnapshot of descriptionSnapshots) {
          const sub = {
            ...descriptionSnapshot.payload,
            nonconformity_form_id: idSup,
            created_by: profileStore.user.id,
          };

          promise.push(
            axios
              .post("/mes/nonconformity-form-sub", sub)
              .then((response) => {
                let index = resources.value.nonconformityForms.findIndex(
                  (element) => element.id == idSup
                );

                if (!Array.isArray(resources.value.nonconformityForms[index].sub)) {
                  resources.value.nonconformityForms[index].sub = [];
                }

                resources.value.nonconformityForms[index].sub.push(response.data.data);
              })
              .catch((error) => {
                console.log(error);
              })
          );
        }

        return Promise.all(promise).then(() => {
          toast("系統訊息", "新增成功！");
          modal.value = false;
        });
      })
      .catch((error) => {
        console.log(error);
        toast(
          "系統訊息",
          `新增失敗：${getSaveErrorMessage(error)}`,
          "danger",
          "danger"
        );
      })
      .finally(() => {
        isSubmitting.value = false;
      });
  } else if (modalTitle.value === "簽名") {
    esignGenerate();
  } else {
    // 編輯
    formData.append("id", selectId.value);
    formData.append("updated_by", profileStore.user.id);
    formData.append("method", "UPDATE");

    axios
      .post("/mes/nonconformity-form", formData)
      .then((response) => {
        const updatedNonconformityForm = {
          ...response.data.data,
          ...submittedReportData,
        };
        let index = resources.value.nonconformityForms.findIndex(
          (element) => element.id == updatedNonconformityForm.id
        );
        resources.value.nonconformityForms.splice(index, 1, updatedNonconformityForm);
        idSup = updatedNonconformityForm.id;

        deletedDescriptionIdSnapshots.forEach((subId) => {
          promise.push(
            axios
              .delete(`/mes/nonconformity-form-sub/${subId}`)
              .then(() => {
                let index = resources.value.nonconformityForms.findIndex(
                  (element) => element.id == idSup
                );

                if (!Array.isArray(resources.value.nonconformityForms[index]?.sub)) {
                  return;
                }

                let indexSub = resources.value.nonconformityForms[index].sub.findIndex(
                  (element) => element.id == subId
                );

                if (indexSub !== -1) {
                  resources.value.nonconformityForms[index].sub.splice(indexSub, 1);
                }
              })
              .catch((error) => {
                console.log(error);
              })
          );
        });

        for (const descriptionSnapshot of descriptionSnapshots) {
          const sub = {
            ...descriptionSnapshot.payload,
            nonconformity_form_id: idSup,
          };
          const subId = descriptionSnapshot.id;

          let indexSub = resources.value.nonconformityForms[index].sub.findIndex((element) =>
            subId
              ? element.id === subId
              : element.list_code === sub.list_code && element.conmas_report === sub.conmas_report
          );
          // 不重複的再新增
          if (!subId && indexSub === -1) {
            sub.created_by = profileStore.user.id;

            promise.push(
              axios
                .post("/mes/nonconformity-form-sub", sub)
                .then((response) => {
                  let index = resources.value.nonconformityForms.findIndex(
                    (element) => element.id == idSup
                  );

                  if (!Array.isArray(resources.value.nonconformityForms[index].sub)) {
                    resources.value.nonconformityForms[index].sub = [];
                  }

                  resources.value.nonconformityForms[index].sub.push(response.data.data);
                })
                .catch((error) => {
                  console.log(error);
                })
            );
            // 已存在資料更新
          } else {
            sub.updated_by = profileStore.user.id;

            promise.push(
              axios
                .patch(
                  `/mes/nonconformity-form-sub/${subId ?? resources.value.nonconformityForms[index].sub[indexSub].id}`,
                  sub
                )
                .then((response) => {
                  let index = resources.value.nonconformityForms.findIndex(
                    (element) => element.id == idSup
                  );

                  let indexSub = resources.value.nonconformityForms[index].sub.findIndex(
                    (element) => element.id === response.data.data.id
                  );

                  if (indexSub === -1) {
                    resources.value.nonconformityForms[index].sub.push(response.data.data);
                  } else {
                    resources.value.nonconformityForms[index].sub.splice(
                      indexSub,
                      1,
                      response.data.data
                    );
                  }
                })
                .catch((error) => {
                  console.log(error);
                })
            );
          }
        }

        return Promise.all(promise).then(() => {
          deletedDescriptionIds.value = [];
          toast("系統訊息", "資料已更新！");
          modal.value = false;
        });
      })
      .catch((error) => {
        console.log(error);
      })
      .finally(() => {
        isSubmitting.value = false;
      });
  }

  if (modalTitle.value === "簽名") {
    modal.value = false;
  }
}

function getSfbFile() {
  if (!params.value.batch_number) {
    return;
  }

  axios
    .get("/tiptop/sfb-file", {
      params: {
        filter: `SFB_FILE.TA_SFB001:${params.value.batch_number.ta_sfb001}`,
      },
    })
    .then((response) => {
      if (/編輯/.test(modalTitle.value)) {
        return;
      }

      sfbFile.value = response.data.data[0];
      syncManualSfbFromItem(sfbFile.value);
    })
    .catch((error) => {
      console.log(error);
    });
}

function getSftWsRun() {
  if (!params.value.batch_number) {
    return;
  }

  const batchNumber = params.value.batch_number.ta_sfb001;
  const requestId = ++sftWsRunRequestId.value;

  axios
    .get("/wip/sft-ws-run", {
      params: {
        filter: `MODETAIL.MO204:${batchNumber}`,
      },
    })
    .then((response) => {
      // 使用者可能已切換批號；忽略較慢的舊批號回應，避免機台代號被舊資料清掉。
      if (
        requestId !== sftWsRunRequestId.value ||
        params.value.batch_number?.ta_sfb001 !== batchNumber
      ) {
        return;
      }

      resources.value.sftWsRun = response.data.data;
      // 若使用者在 WIP 資料載入完成前已選好數個異常製程，載入後一次補齊所有機台代號。
      refreshEqidsFromSelectedProcesses();
      applyReportDataRule();
    })
    .catch((error) => {
      console.log(error);
    });
}

function getRvbFile() {
  if (!params.value.batch_number) {
    return;
  }

  axios
    .get("/tiptop/rvb-file", {
      params: {
        filter: `RVB_FILE.RVB38:${params.value.batch_number.ta_sfb001}`,
        sort: "-RVB_FILE.RVB38",
      },
    })
    .then((response) => {
      if (/編輯/.test(modalTitle.value)) {
        return;
      }

      console.log(response.data.data);

      let rvb37Tmp = [];
      response.data.data.forEach((element) => {
        if (element.rvb37) {
          if (response.data.data.length >= 2) {
            rvb37Tmp.push(`${element.rvb37}(${element.rvb82})`);
          } else {
            rvb37Tmp.push(element.rvb37);
          }
        }
      });

      storageLocationOptions.value = Array.from(new Set(rvb37Tmp));
      params.value.rvb37 = [...storageLocationOptions.value];
    })
    .catch((error) => {
      console.log(error);
    });
}

function toast(title, body, variant = "success") {
  nuxtToast.add({
    title,
    description: body,
    color: variant === "danger" ? "error" : variant,
  });
}

function getConMasLinksByBatch(batch) {
  return conMasLinksByBatch.value[batch] ?? [];
}

function getConMasLinks(batch) {
  if (!batch || conMasLinksByBatch.value[batch] || loadingConMasLinkBatches.value.has(batch)) {
    return;
  }

  loadingConMasLinkBatches.value.add(batch);

  axios
    .get("/con-mas/batch-data", {
      params: {
        filter: `rep_top.deleted:0,rep_top.system_key2:${batch}`,
        sort: "-rep_top.sys_update_time",
      },
    })
    .then((response) => {
      conMasLinksByBatch.value[batch] = response.data.data ?? [];
    })
    .finally(() => {
      loadingConMasLinkBatches.value.delete(batch);
    });
}

function openConMasLink(item) {
  window.open(
    `https://cir.homnreen.com.tw/ConMasManager/InputReport/Details?repTopId=${item.rep_top_id}`,
    "_blank",
    "noopener"
  );
}

async function getConMas(name, descriptionIndex = null) {
  if (descriptionIndex === null || !descriptions.value[descriptionIndex]) {
    return;
  }

  // 將請求綁定到該列，避免刪除列或較慢的舊請求覆蓋使用者的新選擇。
  const description = descriptions.value[descriptionIndex];
  const requestId = Symbol("sample-quantity-request");
  description.sampleQuantityRequestId = requestId;
  description.isLoadingSampleQuantity = true;
  const batchNumber = params.value.batch_number?.ta_sfb001;

  const conMasRequest = batchNumber
    ? axios.get("/con-mas/batch-check-data", {
        params: {
          filter: `rep_top.deleted:0,rep_top.system_key2:${batchNumber},rep_top.rep_top_name:${name}`,
        },
      })
    : Promise.resolve({ data: { data: [] } });

  try {
    const [conMasResponse, defectResponse] = await Promise.all([
      conMasRequest,
      axios.get("/mes/defect-item", {
        params: { sort: "defect_items.code" },
      }),
    ]);

    if (
      !descriptions.value.includes(description) ||
      description.sampleQuantityRequestId !== requestId
    ) {
      return;
    }

    const defectItems = (defectResponse.data.data ?? []).map((element) => ({
      code: element.code,
      description: element.name,
      down: null,
      down_up: null,
      fullname: `${element.code} ${element.name}`,
      max: null,
      min: null,
      min_max: null,
      up: null,
    }));
    const conMasItems = filterConMas(conMasResponse.data.data ?? []);
    const sampleQuantityOptions =
      name === "線材檢驗" ? defectItems : [...defectItems, ...conMasItems];

    description.sampleQuantityOptions = sampleQuantityOptions;
    resources.value.defectItems = defectItems;
    resources.value.sampleQuantity = sampleQuantityOptions;

    if (selectId.value && descriptionIndex !== null) {
      let selectItem = resources.value.nonconformityForms.find(
        (element) => element.id == selectId.value
      );
      let sub = selectItem?.sub?.[descriptionIndex];

      if (!sub) {
        return;
      }

      description.id = sub.id;
      const storedSampleQuantity = createSampleQuantityFromSub(sub);
      const normalizedStoredCode = String(sub.list_code ?? "");
      const matchedSampleQuantity =
        sampleQuantityOptions.find(
          (element) =>
            String(element.code ?? "") === normalizedStoredCode &&
            element.description === sub.list_name
        ) ??
        sampleQuantityOptions.find(
          (element) => String(element.code ?? "") === normalizedStoredCode
        );

      // ConMas 的熱處理報表可能已更新或暫時查不到原項目；編輯時仍須保留已儲存資料。
      description.sampleQuantity = matchedSampleQuantity ?? storedSampleQuantity;

      if (!matchedSampleQuantity) {
        description.sampleQuantityOptions = [
          storedSampleQuantity,
          ...description.sampleQuantityOptions,
        ];
      }

      if (description.sampleQuantity) {
        description.sampleQuantity.down_up = formatStandardRangeValue(sub.down, sub.up) || null;
        description.sampleQuantity.min_max = formatRangeValue(sub.min, sub.max);
      }

      description.defectiveQuantity = sub.defective_quantity;
      description.sampleSize = sub.sample_size;
    }
  } catch (error) {
    console.log(error);
  } finally {
    if (description.sampleQuantityRequestId === requestId) {
      description.isLoadingSampleQuantity = false;
    }
  }
}

function filterConMas(items) {
  let data = [];

  let code = []; // 檢驗代號
  let description = []; // 檢驗說明
  let down = []; // 下限
  let up = []; // 上限
  let min = []; // 實測(最小)
  let max = []; // 實測(最大)

  items.sort((a, b) => a.top_position - b.bottom_position);

  for (let i = 0, len = items.length; i < len; i++) {
    if (items[i].left_position == "0.0188195" && items[i].right_position == "0.07014542") {
      if (
        [
          "0.6836056",
          "0.7029643",
          "0.7223231",
          "0.7416818",
          "0.7610405",
          "0.7803993",
          "0.799758",
          "0.8191168",
          "0.8384755",
          "0.8578342",
        ].findIndex((element) => element == items[i].top_position) != -1
      ) {
        code.push(items[i].input_value);
      }
    }

    if (items[i].left_position == "0.07142857" && items[i].right_position == "0.1753636") {
      if (
        [
          "0.6836056",
          "0.7029643",
          "0.7223231",
          "0.7416818",
          "0.7610405",
          "0.7803993",
          "0.799758",
          "0.8191168",
          "0.8384755",
          "0.8578342",
        ].findIndex((element) => element == items[i].top_position) != -1
      ) {
        description.push(items[i].input_value);
      }
    }

    if (items[i].left_position == "0.1950385" && items[i].right_position == "0.2467921") {
      if (
        [
          "0.6836056",
          "0.7029643",
          "0.7223231",
          "0.7416818",
          "0.7610405",
          "0.7803993",
          "0.799758",
          "0.8191168",
          "0.8384755",
          "0.8578342",
        ].findIndex((element) => element == items[i].top_position) != -1
      ) {
        down.push(items[i].input_value);
      }
    }

    if (items[i].left_position == "0.2476476" && items[i].right_position == "0.2989735") {
      if (
        [
          "0.6836056",
          "0.7029643",
          "0.7223231",
          "0.7416818",
          "0.7610405",
          "0.7803993",
          "0.799758",
          "0.8191168",
          "0.8384755",
          "0.8578342",
        ].findIndex((element) => element == items[i].top_position) != -1
      ) {
        up.push(items[i].input_value);
      }
    }

    if (items[i].left_position == "0.3002566" && items[i].right_position == "0.3515826") {
      if (
        [
          "0.6836056",
          "0.7029643",
          "0.7223231",
          "0.7416818",
          "0.7610405",
          "0.7803993",
          "0.799758",
          "0.8191168",
          "0.8384755",
          "0.8578342",
        ].findIndex((element) => element == items[i].top_position) != -1
      ) {
        min.push(items[i].input_value);
      }
    }

    if (items[i].left_position == "0.352438" && items[i].right_position == "0.4041916") {
      if (
        [
          "0.6836056",
          "0.7029643",
          "0.7223231",
          "0.7416818",
          "0.7610405",
          "0.7803993",
          "0.799758",
          "0.8191168",
          "0.8384755",
          "0.8578342",
        ].findIndex((element) => element == items[i].top_position) != -1
      ) {
        max.push(items[i].input_value);
      }
    }
  }

  let downUp = null;
  let minMax = null;
  for (let i = 0, len = code.length; i < len; i++) {
    if (code[i] != "") {
      downUp = formatStandardRangeValue(down[i], up[i]) || null;

      if (hasRangePart(min[i]) && hasRangePart(max[i])) {
        minMax = `${formatRangePart(min[i])}/${formatRangePart(max[i])}`;
      } else {
        minMax = null;
      }

      let index = data.findIndex((element) => element.code === code[i]);

      if (index === -1) {
        data.push({
          code: code[i],
          description: description[i] != "" ? description[i] : null,
          fullname: `${code[i]} ${description[i] != "" ? description[i] : null}`,
          down: formatRangePart(down[i]),
          up: formatRangePart(up[i]),
          down_up: downUp,
          min: formatRangePart(min[i]),
          max: formatRangePart(max[i]),
          min_max: minMax,
        });
      } else {
        if (
          hasRangePart(min[i]) &&
          (!hasRangePart(data[index].min) ||
            parseFloat(min[i], 10) <= parseFloat(data[index].min, 10))
        ) {
          data[index].min = formatRangePart(min[i]);
        }

        if (
          hasRangePart(max[i]) &&
          (!hasRangePart(data[index].max) ||
            parseFloat(max[i], 10) >= parseFloat(data[index].max, 10))
        ) {
          data[index].max = formatRangePart(max[i]);
        }

        if (hasRangePart(data[index].min) && hasRangePart(data[index].max)) {
          data[index].min_max = `${data[index].min}/${data[index].max}`;
        } else {
          data[index].min_max = null;
        }
      }
    }
  }

  return data;
}

onMounted(() => {
  axios
    .get("/mes/nonconformity-form", {
      params: {
        sort: "-NONCONFORMITY_FORMS.ID",
      },
    })
    .then((response) => {
      webPath.value = response.data.webPath;
      resources.value.nonconformityForms = response.data.data;
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/batch-number")
    .then((response) => {
      resources.value.batchNumbers = response.data.data;
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/work-order", {
      params: {
        sort: "sfb01",
      },
    })
    .then((response) => {
      resources.value.workOrders = response.data.data;
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/mes/detection-point")
    .then((response) => {
      resources.value.detectionPoints = response.data.data;
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "pmc_file.pmc02:01",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.wire = response.data.data;

      resources.value.wire.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:酸洗",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.pickling = response.data.data;
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:打頭",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.hotHeading = response.data.data;

      resources.value.hotHeading.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:夾尾",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.trimming = response.data.data;

      resources.value.trimming.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:輾牙",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.threadRolling = response.data.data;

      resources.value.threadRolling.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:割尾",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.endCutting = response.data.data;

      resources.value.endCutting.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:熱處理",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.heatTreatment = response.data.data;

      resources.value.heatTreatment.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:表面處理",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.surfaceTreatment = response.data.data;

      resources.value.surfaceTreatment.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  resources.value.packaging = [
    {
      pmc01: "000",
      pmc03: "廠內",
      ecd01: null,
      ecd02: null,
      fullname: "000 廠內",
    },
  ];

  axios
    .get("/tiptop/job-supplier", {
      params: {
        filter: "ecd_file.ecd02:成品後製程",
        sort: "pmc_file.pmc01",
      },
    })
    .then((response) => {
      resources.value.finishedGoodsPostProcess = response.data.data;

      resources.value.finishedGoodsPostProcess.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    })
    .catch((error) => {
      console.log(error);
    });

  axios
    .get("/mes/occurrence-station-other", {
      params: {
        sort: "occurrence_station_other.code",
      },
    })
    .then((response) => {
      resources.value.other = response.data.data.map((element) => ({
        pmc01: element.code,
        pmc03: element.name,
        ecd01: null,
        ecd02: null,
        fullname: `${element.code} ${element.name}`,
      }));

      resources.value.other.splice(0, 0, {
        pmc01: "000",
        pmc03: "廠內",
        ecd01: null,
        ecd02: null,
        fullname: "000 廠內",
      });
    });
});
</script>

<!-- Add Multiselect CSS. Can be added as a static asset or inside a component. -->
<style src="vue-multiselect/dist/vue-multiselect.min.css"></style>

<style scoped>
.table-responsive :deep(.table) thead th {
  position: sticky !important;
  top: 0;
}
.table-responsive :deep(.table) thead th,
.table-responsive :deep(.table) tbody td {
  font-size: 0.9rem;
  vertical-align: middle !important;
  /* 防止資料折行 */
  word-break: keep-all;
  white-space: nowrap;
}

.attachment-link {
  position: relative;
  /* display: inline-block; */
  min-width: 72px;
  padding-right: 20px;
  margin-right: 6px;
  margin-bottom: 4px;
}
.attachment-link-text {
  padding-right: 4px;
}
.attachment-delete-button {
  position: absolute;
  top: 0;
  right: 5px;
  width: 18px;
  height: 18px;
  padding: 0;
  line-height: 1;
  border-radius: 50%;
  font-size: 12px;
}

/**
 * PDF
 */
.pdf-area table {
  width: 100%;
}
.pdf-area table td {
  border: 0.5px solid #000000;
}
.pdf-area table td table td {
  border: none;
}
.pdf-note {
  white-space: pre-wrap;
  overflow-wrap: anywhere;
}
.pdf-img-box {
  width: 5cm;
  height: 5cm;
  display: flex;
  justify-content: center;
  align-items: center;
  overflow: hidden; /* 防止超出 */
  margin: 0 auto;
}
.pdf-img {
  max-width: 100%;
  max-height: 100%;
  width: auto !important; /* 防止被全域 width:100% 覆寫 */
  height: auto !important;
  object-fit: contain;
  object-position: center;
  display: block;
  image-orientation: from-image; /* 處理部分 EXIF 方向 */
}
.pdf-page {
  width: 100%;
}
.page-break {
  page-break-before: always;
  break-before: page;
  padding-top: 12px;
}
.photo-pdf-page {
  break-inside: avoid;
  page-break-inside: avoid;
}
.photo-box {
  width: 100%;
  margin-bottom: 12px;
  border: 1px solid #ccc;
  padding: 8px;
  box-sizing: border-box;
  text-align: center;
  break-inside: avoid;
  page-break-inside: avoid;
}
.photo-img-frame {
  width: 100%;
  height: 400px;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  break-inside: avoid;
  page-break-inside: avoid;
}
.photo-img {
  max-width: 100%;
  max-height: 100%;
  width: auto !important;
  height: auto !important;
  object-fit: contain;
  object-position: center;
  display: block;
  image-orientation: from-image;
}
.photo-name {
  margin-top: 8px;
  font-size: 12px;
}
</style>
```

