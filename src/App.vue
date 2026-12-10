<script setup>
import { watch } from 'vue'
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

const { route, go } = useHashRoute()
const { dismissToast } = useToast()

watch(route, () => dismissToast())
</script>

<template>
  <Transition name="view" mode="out-in">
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
  </Transition>

  <AppToast :raised="route.startsWith('shopping/') || route.startsWith('tasks/')" />
</template>
