import { createApp } from 'vue'
import './style.css'
import App from './SessionGate.vue'
import { makeRouter } from './router'
const router = makeRouter()
const app = createApp(App).use(router)
router.isReady().then(() => app.mount('#app'))
import './studio.css'
import './tokens.css'

import './library.css'
