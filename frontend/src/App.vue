<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import AppHeader from '@/components/AppHeader.vue'
import NativeDetailPane from '@/components/NativeDetailPane.vue'
import NativeListPane from '@/components/NativeListPane.vue'
import ToastHost from '@/components/ToastHost.vue'
import ConfirmHost from '@/components/ConfirmHost.vue'
import SettingsModal from '@/components/modals/SettingsModal.vue'
import LoginModal from '@/components/modals/LoginModal.vue'
import UserProfileModal from '@/components/modals/UserProfileModal.vue'
import ChangePasswordModal from '@/components/modals/ChangePasswordModal.vue'
import EditTranslationModal from '@/components/modals/EditTranslationModal.vue'
import EditParamsModal from '@/components/modals/EditParamsModal.vue'
import EditCodeModal from '@/components/modals/EditCodeModal.vue'
import { useThemeStore } from '@/stores/theme'
import { useSettingsStore } from '@/stores/settings'
import { useAuthStore } from '@/stores/auth'
import { useNativesStore } from '@/stores/natives'
import { loadLocale } from '@/composables/useI18n'

useThemeStore()
const settingsStore = useSettingsStore()
const authStore = useAuthStore()
const nativesStore = useNativesStore()

const showSettings = ref(false)
const showLogin = ref(false)
const showUser = ref(false)
const showChangePass = ref(false)
const showEditTrans = ref(false)
const showEditParams = ref(false)
const showEditCode = ref(false)

function selectNativeByHash(hash: string) {
  window.location.hash = `_${hash}`
  void nativesStore.selectNative(hash)
}

function closeMobileDetail() {
  nativesStore.clearSelection()
  window.location.hash = ''
  window.history.replaceState({}, document.title, window.location.pathname)
}

function resetHome() {
  nativesStore.searchQuery = ''
  nativesStore.filterApiset = 'all'
  nativesStore.filterNamespace = 'all'
  closeMobileDetail()
}

function handleHashChange() {
  const h = window.location.hash.startsWith('#_') ? window.location.hash.slice(2) : ''
  if (h && h !== nativesStore.selectedHash) {
    void nativesStore.selectNative(h)
  }
}

onMounted(async () => {
  window.addEventListener('hashchange', handleHashChange)
  await Promise.all([
    loadLocale(settingsStore.locale),
    authStore.checkSession(),
    nativesStore.fetchNatives()
  ])
  const initialHash = window.location.hash.startsWith('#_') ? window.location.hash.slice(2) : ''
  if (initialHash) {
    void nativesStore.selectNative(initialHash)
  }
})

onUnmounted(() => {
  window.removeEventListener('hashchange', handleHashChange)
})
</script>

<template>
  <ToastHost />
  <ConfirmHost />

  <div class="flex h-screen flex-col overflow-hidden bg-(--mica-bg) text-(--mica-text)">
    <AppHeader
      @open-settings="showSettings = true"
      @open-login="showLogin = true"
      @open-user="showUser = true"
      @reset-home="resetHome"
    />

    <div class="relative flex flex-1 overflow-hidden">
      <NativeDetailPane
        @close-mobile="closeMobileDetail"
        @edit-params="showEditParams = true"
        @edit-trans="showEditTrans = true"
        @edit-code="showEditCode = true"
      />
      <NativeListPane @select="selectNativeByHash" />
    </div>
  </div>

  <SettingsModal :open="showSettings" @close="showSettings = false" />
  <LoginModal :open="showLogin" @close="showLogin = false" />
  <UserProfileModal
    :open="showUser"
    @close="showUser = false"
    @change-password="showUser = false; showChangePass = true"
  />
  <ChangePasswordModal :open="showChangePass" @close="showChangePass = false" />
  <EditTranslationModal :open="showEditTrans" @close="showEditTrans = false" />
  <EditParamsModal :open="showEditParams" @close="showEditParams = false" />
  <EditCodeModal :open="showEditCode" @close="showEditCode = false" />
</template>
