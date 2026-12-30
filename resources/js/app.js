/**
 * First we will load all of this project's JavaScript dependencies which
 * includes Vue and other libraries. It is a great starting point when
 * building robust, powerful web applications using Vue and Laravel.
 */

import './bootstrap';
import '../css/app.css';
import 'swiper/css'
import 'swiper/css/pagination'
import 'vue-loading-overlay/dist/css/index.css';
import "vue-awesome-paginate/dist/style.css";
import 'vue-select/dist/vue-select.css';

import App from './App.vue'
import Router from '@/router'
import axios from 'axios'
import VueApexCharts from 'vue3-apexcharts'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import VueTailwindDatepicker from "vue-tailwind-datepicker";
import VueAwesomePaginate from "vue-awesome-paginate";
import JsonExcel from "vue-json-excel3";
import Loading from 'vue-loading-overlay';
import vSelect from 'vue-select'
import { useAuthStore } from '@/store/AuthStore'
import { registerGlobalHelpers } from './globals/helpers'
import { API_BASE_URL } from './config/api'
import { markRaw, createApp } from 'vue'
import { createPinia } from 'pinia'

if (typeof window !== 'undefined') {
  window.Native?.on?.('OpenDesktopSettings', () => {
    const event = new Event('desktop-open-settings', { cancelable: true })
    if (window.dispatchEvent(event)) window.alert('Sign in as an administrator to open desktop settings.')
  })
	window.__deferredInstallPrompt = window.__deferredInstallPrompt || null

	window.addEventListener('beforeinstallprompt', (event) => {
		event.preventDefault()
		window.__deferredInstallPrompt = event
		window.dispatchEvent(new Event('pwa-install-available'))
	})

	window.addEventListener('appinstalled', () => {
		window.__deferredInstallPrompt = null
		window.dispatchEvent(new Event('pwa-installed'))
	})
}


/**
 * Next, we will create a fresh Vue application instance. You may then begin
 * registering components with the application instance so they are ready
 * to use in your application's views. An example is included for you.
 */

const app = createApp(App);
registerGlobalHelpers(app)
const pinia = createPinia();
pinia.use(({ store }) => {store.$router = markRaw(Router)})
pinia.use(piniaPluginPersistedstate)

let sessionCheck = null

axios.defaults.baseURL = API_BASE_URL
axios.defaults.withCredentials = true

axios.interceptors.response.use(
	(response) => response,
	async (error) => {
		const status = error.response?.status
		const message = error.response?.data?.message
		const isUnauthorized = status === 401 || message === 'Unauthenticated.'

		if (isUnauthorized && !error.config?.skipSessionCheck) {
			const authStore = useAuthStore(pinia)
			if (authStore.authenticated) {
				// Share one check across concurrent failures. Do not replay device
				// requests: they can perform writes or start enrollment.
				if (!sessionCheck) {
					sessionCheck = axios.post('/api/user', {}, { skipSessionCheck: true })
						.catch((sessionError) => {
							if (sessionError.response?.status === 401) authStore.clearAccount()
						})
						.finally(() => { sessionCheck = null })
				}
				await sessionCheck
			}
		}

		return Promise.reject(error)
	}
)


app.component("downloadExcel", JsonExcel);
app.component('loading', Loading);
app.component('v-select', vSelect)

app.use(VueTailwindDatepicker);
app.use(pinia)
app.use(Router)
app.use(VueAwesomePaginate)
app.use(VueApexCharts)
app.mount('#app');

if ('serviceWorker' in navigator) {
	window.addEventListener('load', async () => {
		try {
			const registration = await navigator.serviceWorker.register('/sw.js', {
				updateViaCache: 'none',
			})

			const promptWorkerToActivate = () => {
				if (registration.waiting) {
					registration.waiting.postMessage({ type: 'SKIP_WAITING' })
				}
			}

			if (registration.waiting) {
				promptWorkerToActivate()
			}

			registration.addEventListener('updatefound', () => {
				const newWorker = registration.installing
				if (!newWorker) {
					return
				}

				newWorker.addEventListener('statechange', () => {
					if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
						promptWorkerToActivate()
					}
				})
			})

			let hasRefreshed = false
			navigator.serviceWorker.addEventListener('controllerchange', () => {
				if (hasRefreshed) {
					return
				}

				hasRefreshed = true
				window.location.reload()
			})

			const checkForUpdates = () => {
				registration.update().catch(() => {})
			}

			setInterval(checkForUpdates, 60 * 1000)
			window.addEventListener('focus', checkForUpdates)
			document.addEventListener('visibilitychange', () => {
				if (document.visibilityState === 'visible') {
					checkForUpdates()
				}
			})
		} catch (error) {
			console.warn('Service worker registration failed:', error)
		}
	})
}
