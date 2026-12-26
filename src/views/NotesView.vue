<script setup>
import { computed, nextTick, ref } from 'vue'
import AppIcon from '../components/AppIcon.vue'
import ToolTopbar from '../components/ToolTopbar.vue'
import { useNotes } from '../composables/useNotes'
import { useToast } from '../composables/useToast'
import { relativeTime } from '../lib/date'

defineEmits(['back'])

const { sortedNotes, maxLength, addNote, updateNote, removeNote, restoreNote } = useNotes()
const { showToast } = useToast()

const draft = ref('')
const editingId = ref(null)
const textareaEl = ref(null)
const formEl = ref(null)
const query = ref('')

const isEditing = computed(() => Boolean(editingId.value))
const canSave = computed(() => Boolean(draft.value.trim()))
const filteredNotes = computed(() => {
  const needle = query.value.trim().toLowerCase()
  if (!needle) return sortedNotes.value
  return sortedNotes.value.filter((note) => note.text.toLowerCase().includes(needle))
})

function reset() {
  draft.value = ''
  editingId.value = null
}

function submit() {
  if (!canSave.value) return

  if (isEditing.value) {
    const updated = updateNote(editingId.value, draft.value)
    if (updated) showToast('บันทึกการแก้ไขแล้ว')
  } else {
    const note = addNote(draft.value)
    if (note) showToast('บันทึกโน้ตแล้ว')
  }
  reset()
  textareaEl.value?.blur()
}

function startEdit(note) {
  editingId.value = note.id
  draft.value = note.text
  window.scrollTo({ top: 0, behavior: 'smooth' })
  nextTick(() => {
    textareaEl.value?.focus({ preventScroll: true })
  })
}

function cancelEdit() {
  reset()
}

function handleRemove(note) {
  const removed = removeNote(note.id)
  if (!removed) return
  if (editingId.value === removed.id) reset()
  showToast('ลบโน้ตแล้ว', {
    label: 'เลิกทำ',
    run: () => restoreNote(removed),
  })
}
</script>

<template>
  <main class="app">
    <ToolTopbar @back="$emit('back')" />

    <header class="hero">
      <h1>
        จดอะไรไว้<br />
        <span class="accent">
          ก่อนลืม?
          <svg viewBox="0 0 200 10" preserveAspectRatio="none" aria-hidden="true">
            <path d="M2 7c22-6 42 4 62-1s42-5 64 0 44 3 70-3" />
          </svg>
        </span>
      </h1>
      <p class="hero-sub">โน้ตสั้น ๆ ที่อยากเก็บไว้ ไม่ต้องจำให้ปวดหัว</p>
    </header>

    <form ref="formEl" class="note-form" :class="{ 'note-form--editing': isEditing }" @submit.prevent="submit">
      <div v-if="isEditing" class="note-editing">
        <span class="note-editing-label">
          <AppIcon name="pencil" :size="13" />
          กำลังแก้ไขโน้ต
        </span>
        <button type="button" class="text-btn" @click="cancelEdit">ยกเลิก</button>
      </div>

      <textarea
        ref="textareaEl"
        v-model="draft"
        class="note-input"
        rows="3"
        :maxlength="maxLength"
        placeholder="พิมพ์โน้ตสั้น ๆ ไว้ก่อนลืม…"
        aria-label="ข้อความโน้ต"
      />

      <div class="note-form-foot">
        <span class="char-count">{{ draft.length }}/{{ maxLength }}</span>
        <button type="submit" class="note-save" :disabled="!canSave">
          {{ isEditing ? 'บันทึกการแก้ไข' : 'บันทึกโน้ต' }}
        </button>
      </div>
    </form>

    <section class="section" aria-labelledby="notes-heading">
      <div class="section-head">
        <h2 id="notes-heading">
          โน้ตของฉัน
          <span class="count-badge">{{ filteredNotes.length }}</span>
        </h2>
        <span v-if="sortedNotes.length" class="section-hint">
          {{ query.trim() ? `จาก ${sortedNotes.length} โน้ต` : 'ล่าสุดขึ้นก่อน' }}
        </span>
      </div>

      <div v-if="sortedNotes.length" class="search-field">
        <AppIcon name="search" :size="15" />
        <input
          v-model="query"
          type="search"
          placeholder="ค้นหาในโน้ต…"
          aria-label="ค้นหาโน้ต"
        />
        <button
          v-if="query"
          type="button"
          class="search-clear"
          aria-label="ล้างคำค้นหา"
          @click="query = ''"
        >
          <AppIcon name="x" :size="12" />
        </button>
      </div>

      <TransitionGroup name="list" tag="ul" class="note-list">
        <li v-for="note in filteredNotes" :key="note.id" class="note-card">
          <p class="note-text">{{ note.text }}</p>
          <div class="note-foot">
            <span class="note-time">{{ relativeTime(note.updatedAt) }}</span>
            <div class="note-actions">
              <button
                type="button"
                class="icon-btn"
                :aria-label="`แก้ไขโน้ต: ${note.text.slice(0, 30)}`"
                @click="startEdit(note)"
              >
                <AppIcon name="pencil" :size="15" />
              </button>
              <button
                type="button"
                class="icon-btn icon-btn--danger"
                :aria-label="`ลบโน้ต: ${note.text.slice(0, 30)}`"
                @click="handleRemove(note)"
              >
                <AppIcon name="trash" :size="15" />
              </button>
            </div>
          </div>
        </li>
      </TransitionGroup>

      <Transition name="fade" mode="out-in">
        <div v-if="!sortedNotes.length" class="empty empty--slim">
          <span class="empty-icon empty-icon--butter"><AppIcon name="note" :size="28" /></span>
          <p class="empty-title">ยังไม่มีโน้ต</p>
          <p class="empty-text">จดเรื่องเล็ก ๆ ที่ไม่อยากลืมไว้ด้านบนได้เลย</p>
        </div>
        <div v-else-if="!filteredNotes.length" class="empty empty--slim">
          <span class="empty-icon empty-icon--butter"><AppIcon name="search" :size="28" /></span>
          <p class="empty-title">ไม่พบโน้ตที่ค้นหา</p>
          <p class="empty-text">ลองใช้คำอื่น หรือล้างคำค้นหาเพื่อดูโน้ตทั้งหมด</p>
        </div>
      </Transition>
    </section>

    <footer class="footer">
      <AppIcon name="lock" :size="13" />
      ข้อมูลทั้งหมดเก็บไว้ในเครื่องนี้เท่านั้น
    </footer>
  </main>
</template>
