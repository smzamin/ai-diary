import {Platform} from 'react-native'
import PocketBase, {BaseAuthStore} from 'pocketbase'
import AsyncStorage from '@react-native-async-storage/async-storage'

class AsyncAuthStore extends BaseAuthStore {
  private queue: Promise<void> = Promise.resolve()
  private initPromise: Promise<void>

  constructor() {
    super()
    this.initPromise = this.init()
  }

  private async init() {
    try {
      if (!AsyncStorage) {
        this.initPromise = Promise.resolve()
        return
      }
      const data = await AsyncStorage.getItem('pb_auth')
      if (data) {
        this.loadFromCookie(data)
      }
    } catch (e) {
      console.error('AsyncAuthStore: Failed to load auth store:', e)
    }
  }

  async wait() {
    return this.initPromise
  }

  async save(token: string, model: any) {
    super.save(token, model)
    if (AsyncStorage) {
      this.queue = this.queue.then(() => AsyncStorage.setItem('pb_auth', this.exportToCookie()))
    }
  }

  async clear() {
    super.clear()
    if (AsyncStorage) {
      this.queue = this.queue.then(() => AsyncStorage.removeItem('pb_auth'))
    }
  }
}

const emulatorHost = Platform.OS === 'android' ? 'http://10.0.2.2:8090' : 'http://127.0.0.1:8090'
// In Expo, process.env might not be available, use a fallback
const env = (globalThis as any)?.process?.env || {}
const POCKETBASE_URL = env.POCKETBASE_URL ?? emulatorHost

let pb
try {
  pb = new PocketBase(POCKETBASE_URL, new AsyncAuthStore())
  pb.autoCancellation(false)
} catch (e) {
  console.error('PocketBase: Failed to create instance:', e)
  // Fallback to in-memory store if AsyncAuthStore fails
  pb = new PocketBase(POCKETBASE_URL)
}
export const pocketbase = pb

export const authService = {
  // Passwordless flow (OTP / Magic Link)
  async requestOTP(email: string) {
    return pocketbase.collection('users').requestOTP(email)
  },

  async signInWithOTP(otpId: string, code: string) {
    const authData = await pocketbase.collection('users').authWithOTP(otpId, code)
    return authData
  },

  // Legacy sign in for compatibility if needed
  async signIn(email: string, password: string) {
    const authData = await pocketbase.collection('users').authWithPassword(email, password)
    return authData
  },

  async signUp(email: string, password: string, name: string) {
    return pocketbase.collection('users').create({
      email,
      password,
      passwordConfirm: password,
      name
    })
  },

  async refresh() {
    if (pocketbase.authStore.isValid) {
      return pocketbase.collection('users').authRefresh()
    }
  },

  logout() {
    pocketbase.authStore.clear()
  },

  isAuthenticated() {
    return pocketbase.authStore.isValid
  },

  getCurrentUser() {
    return pocketbase.authStore.model
  },

  async deleteAccount(userId: string) {
    return pocketbase.collection('users').delete(userId)
  }
}

export interface Category {
  id: string
  name: string
  user: string
  created: string
  updated: string
}

export const diaryService = {
  async listEntries(userId?: string) {
    const filter = userId ? `user = "${userId}"` : undefined
    try {
      const result = await pocketbase
        .collection('diary_entries')
        .getFullList({sort: '-created', filter, requestKey: null})
      return result
    } catch (error) {
      console.error('diaryService.listEntries: error =', error)
      throw error
    }
  },

  getEntry(entryId: string) {
    return pocketbase.collection('diary_entries').getOne(entryId)
  },

  createEntry(data: Record<string, unknown>) {
    return pocketbase.collection('diary_entries').create(data)
  },

  updateEntry(entryId: string, data: Record<string, unknown>) {
    return pocketbase.collection('diary_entries').update(entryId, data)
  },

  deleteEntry(entryId: string) {
    return pocketbase.collection('diary_entries').delete(entryId)
  }
}

export const categoriesService = {
  async getCategories() {
    try {
      const result = await pocketbase
        .collection('categories')
        .getFullList<Category>({sort: 'name', requestKey: null})
      return result
    } catch (error) {
      console.error('categoriesService.getCategories: error =', error)
      throw error
    }
  },

  async createCategory(name: string, userId: string) {
    try {
      const result = await pocketbase.collection('categories').create({
        name,
        user: userId
      })
      return result
    } catch (error) {
      console.error('categoriesService.createCategory: error =', error)
      throw error
    }
  },

  async deleteCategory(categoryId: string) {
    try {
      return await pocketbase.collection('categories').delete(categoryId)
    } catch (error) {
      console.error('categoriesService.deleteCategory: error =', error)
      throw error
    }
  }
}

export const pocketbaseAudioService = {
  async uploadAudio(entryId: string, uri: string) {
    const fileName = uri.split('/').pop() || 'recording.m4a'

    // Ensure URI has file:// prefix for iOS/Android consistency
    const uploadUri =
      uri.startsWith('file://') || uri.startsWith('content://') ? uri : `file://${uri}`

    const formData = new FormData()
    formData.append('audio_file', {
      uri: uploadUri,
      name: fileName,
      type: 'audio/m4a'
    } as any)

    try {
      const result = await pocketbase.collection('diary_entries').update(entryId, formData)
      return result
    } catch (error) {
      console.error('pocketbaseAudioService: Upload failed:', error)
      throw error
    }
  }
}

export function getFileUrl(record: any, fieldName: string) {
  if (!record || !record[fieldName]) return ''
  return pocketbase.files.getURL(record, record[fieldName])
}
