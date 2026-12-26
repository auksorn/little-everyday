<script setup>
import { onBeforeUnmount, onMounted, watch } from 'vue'
import HomeView from './views/HomeView.vue'
import ShoppingListsView from './views/ShoppingListsView.vue'
import ShoppingDetailView from './views/ShoppingDetailView.vue'
import TasksListView from './views/TasksListView.vue'
import TaskDetailView from './views/TaskDetailView.vue'
import NotesView from './views/NotesView.vue'
import SettingsView from './views/SettingsView.vue'
import AppToast from './components/AppToast.vue'
import { useHashRoute } from './composables/useHashRoute'
import { useToast } from './composables/useToast'
import { useShoppingList } from './composables/useShoppingList'
import { startReminders } from './composables/useReminders'

const { route, go } = useHashRoute()
const { dismissToast, showToast } = useToast()
const { processRecurring } = useShoppingList()

let stopReminders = () => {}
let recurringTimer = null

function handleRecurring() {
  const result = processRecurring()
  if (result.added.length) {
    const listNames = [...new Set(result.added.map((entry) => entry.list.name))]
    showToast(
      `เพิ่มของซื้อซ้ำอัตโนมัติ ${result.added.length} อย่างใน “${listNames[0]}” แล้ว`,
    )
  }
}

onMounted(() => {
  stopReminders = startReminders()
  handleRecurring()
  recurringTimer = window.setInterval(handleRecurring, 300_000)
})

onBeforeUnmount(() => {
  stopReminders()
  if (recurringTimer) window.clearInterval(recurringTimer)
})

watch(route, () => dismissToast())
</script>

<template>
  <HomeView v-if="route === 'home'" key="home" @open="go" />
  <ShoppingListsView
    v-else-if="route === 'shopping'"
    key="shopping"
    @back="go('home')"
    @open="(id) => go(`shopping/${id}`)"
  />
  <ShoppingDetailView
    v-else-if="route.startsWith('shopping/')"
    :key="route"
    :list-id="route.slice('shopping/'.length)"
    @back="go('shopping')"
  />
  <TasksListView
    v-else-if="route === 'tasks'"
    key="tasks"
    @back="go('home')"
    @open="(id) => go(`tasks/${id}`)"
  />
  <TaskDetailView
    v-else-if="route.startsWith('tasks/')"
    :key="route"
    :goal-id="route.slice('tasks/'.length)"
    @back="go('tasks')"
  />
  <NotesView v-else-if="route === 'notes'" key="notes" @back="go('home')" />
  <SettingsView v-else-if="route === 'settings'" key="settings" @back="go('home')" />

  <AppToast :raised="route.startsWith('shopping/') || route.startsWith('tasks/')" />
</template>
