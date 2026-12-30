<script setup>
import { onMounted, onBeforeUnmount, ref } from 'vue'
import axios from 'axios'
import { isDesktop } from '@/utils/printPreview'
const desktop = isDesktop()
const version = ref('')
const preferences = ref(null)
const busy = ref(false)
const error = ref('')
const options = [
  { key: 'startup', title: 'Start with Windows', hint: 'Open Biometric System when you sign in to Windows.' },
  { key: 'background', title: 'Run in background', hint: 'Closing the window keeps the app running. Use the system tray icon to reopen it or choose Quit.' },
]
async function loadPreferences(key) {
  busy.value = true
  error.value = ''
  try {
    const url = '/api/desktop/preferences'
    const response = key
      ? await axios.post(url, { setting: key, enabled: !preferences.value[key] })
      : await axios.get(url)
    preferences.value = response.data
  } catch {
    error.value = key ? 'Could not change this setting.' : 'Desktop settings unavailable. Check that the latest desktop build is installed.'
  } finally {
    busy.value = false
  }
}
const dialog = ref(null)
async function openSettings(event) {
  event.preventDefault()
  if (dialog.value.open) return
  dialog.value.showModal()
  if (busy.value) return
  void loadPreferences()
  try { version.value = (await axios.get('/api/desktop/version')).data.version } catch { /* Retry via update dialog. */ }
}
onMounted(() => {
  if (desktop) window.addEventListener('desktop-open-settings', openSettings)
})
onBeforeUnmount(() => window.removeEventListener('desktop-open-settings', openSettings))
const check = () => {
  dialog.value.close()
  window.dispatchEvent(new Event('desktop-check-updates'))
}
</script>
<template>
  <dialog v-if="desktop" ref="dialog" aria-labelledby="desktop-settings-title" class="m-auto w-[560px] max-w-[calc(100vw-2rem)] rounded-xl shadow-xl backdrop:bg-black/50 border border-slate-200 bg-white p-4 text-sm dark:border-slate-700 dark:bg-slate-900 dark:text-white">
    <div class="mb-4 flex items-center justify-between border-b border-slate-200 pb-3 dark:border-slate-700">
      <h2 id="desktop-settings-title" class="text-lg font-semibold">Desktop settings</h2>
      <button type="button" aria-label="Close desktop settings" class="rounded px-2 text-xl hover:bg-slate-100 dark:hover:bg-slate-800" @click="dialog.close()">&times;</button>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="font-semibold">Biometric System <span v-if="version">v{{ version }}</span><span v-else>— version unavailable</span></p>
      <button type="button" @click="check" class="rounded-md bg-sky-700 px-3 py-2 text-white">Check for updates</button>
    </div>
    <p class="mt-2 text-xs">Choose Download &amp; install to update. Installation starts automatically after the download completes.</p>
    <div class="mt-4 divide-y divide-slate-200 border-t border-slate-200 dark:divide-slate-700 dark:border-slate-700">
      <label v-for="option in options" :key="option.key" class="flex items-center justify-between gap-4 py-3 last:pb-0">
        <span>
          <span class="block font-medium">{{ option.title }}</span>
          <span class="mt-1 block text-xs text-slate-600 dark:text-slate-400">
            {{ preferences && !preferences[option.key + 'Available'] ? 'Available in the installed Windows app.' : option.hint }}
          </span>
        </span>
        <input type="checkbox" role="switch" class="peer sr-only" :aria-label="option.title"
          :checked="preferences?.[option.key] === true" :disabled="busy || !preferences?.[option.key + 'Available']"
          @click.prevent="loadPreferences(option.key)" />
        <span aria-hidden="true" class="relative h-5 w-9 shrink-0 rounded-full bg-slate-400 transition-colors after:absolute after:left-0.5 after:top-0.5 after:h-4 after:w-4 after:rounded-full after:bg-white after:transition-transform peer-checked:bg-teal-700 peer-checked:after:translate-x-4 peer-focus-visible:ring-2 peer-focus-visible:ring-teal-500 peer-disabled:opacity-50"></span>
      </label>
    </div>
    <p v-if="error" role="alert" class="mt-3 text-xs text-red-600 dark:text-red-400">
      {{ error }} <button type="button" class="underline" @click="loadPreferences()">Refresh</button>
    </p>
  </dialog>
</template>
