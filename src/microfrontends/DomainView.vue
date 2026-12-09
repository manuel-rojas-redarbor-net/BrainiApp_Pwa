<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import EntryDetailView from '../views/EntryDetailView.vue'
import EntryFormView from '../views/EntryFormView.vue'
import LibraryView from '../views/LibraryView.vue'

const props = defineProps({ domain: { type: String, required: true }, projectId: { type: Number, default: 0 }, searchQuery: { type: String, default: '' } })
const route = useRoute()
const page = computed(() => route.path === '/entry/new' ? EntryFormView : route.path.startsWith('/entry/') ? EntryDetailView : LibraryView)
</script>

<template>
  <component :is="page" :module-type="props.domain" :project-id="props.projectId" :search-query="props.searchQuery" />
</template>
