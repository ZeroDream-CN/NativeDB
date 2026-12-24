import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiFetch } from '@/api/client'

export interface UserProfile {
  username: string
  email?: string
  avatar?: string
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(localStorage.getItem('native_db_token'))
  const user = ref<UserProfile | null>(null)
  const isLoggedIn = computed(() => Boolean(token.value && user.value))

  async function checkSession() {
    if (!token.value) return
    try {
      const res = await apiFetch<{ user?: UserProfile; username?: string; email?: string; avatar?: string }>(
        '/api/auth/me',
        { token: token.value }
      )
      if (res.ok) {
        const u = res.data.user || res.data
        if (u && u.username) {
          user.value = {
            username: u.username,
            email: u.email,
            avatar: u.avatar
          }
          return
        }
      }
      logout()
    } catch {
      // keep token on transient network error
    }
  }

  async function login(username: string, password: string): Promise<{ ok: boolean; error?: string }> {
    const res = await apiFetch<{ token?: string; user?: UserProfile; error?: string }>('/api/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })
    if (res.ok && res.data.token) {
      token.value = res.data.token
      localStorage.setItem('native_db_token', res.data.token)
      user.value = res.data.user || { username }
      return { ok: true }
    }
    return { ok: false, error: res.data.error || 'Login failed' }
  }

  async function changePassword(
    oldPassword: string,
    newPassword: string
  ): Promise<{ ok: boolean; error?: string }> {
    const res = await apiFetch<{ error?: string }>('/api/auth/change-password', {
      method: 'POST',
      token: token.value,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old_password: oldPassword, new_password: newPassword })
    })
    if (res.ok) return { ok: true }
    return { ok: false, error: res.data.error || 'Failed' }
  }

  function logout() {
    token.value = null
    user.value = null
    localStorage.removeItem('native_db_token')
  }

  return {
    token,
    user,
    isLoggedIn,
    checkSession,
    login,
    changePassword,
    logout
  }
})
