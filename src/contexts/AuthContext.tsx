import {createContext, ReactNode, useContext, useEffect, useMemo, useState} from 'react'
import {authService, pocketbase} from '../services/pocketbase'
import AsyncStorage from '@react-native-async-storage/async-storage'

type AuthUser = Record<string, unknown> | null

type AuthContextState = {
  user: AuthUser
  signIn: (email: string, password: string) => Promise<void>
  requestOTP: (email: string) => Promise<any>
  signInWithOTP: (otpId: string, code: string) => Promise<void>
  signUp: (email: string, password: string, name: string) => Promise<void>
  signOut: () => void
  loading: boolean
}

const AuthContext = createContext<AuthContextState | undefined>(undefined)

export function AuthProvider({children}: {children: ReactNode}) {
  const [user, setUser] = useState<AuthUser>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    const initAuth = async () => {
      // Wait for store to load from AsyncStorage
      const store = pocketbase.authStore as any
      if (store.wait) {
        await store.wait()
      }

      setUser(pocketbase.authStore.isValid ? pocketbase.authStore.model : null)

      // 10-day inactivity logout logic
      if (pocketbase.authStore.isValid) {
        try {
          const lastActivity = await AsyncStorage.getItem('last_activity_timestamp')
          const now = Date.now()
          const tenDaysInMs = 10 * 24 * 60 * 60 * 1000

          if (lastActivity && now - parseInt(lastActivity) > tenDaysInMs) {
            authService.logout()
            setUser(null)
          } else {
            // Update activity timestamp
            await AsyncStorage.setItem('last_activity_timestamp', now.toString())
          }
        } catch (e) {
          console.error('AuthContext: Activity check error:', e)
        }
      }

      // Setup change listener
      const unsubscribe = pocketbase.authStore.onChange(async () => {
        const isValid = pocketbase.authStore.isValid
        setUser(isValid ? pocketbase.authStore.model : null)
        if (isValid) {
          await AsyncStorage.setItem('last_activity_timestamp', Date.now().toString())
        } else {
          await AsyncStorage.removeItem('last_activity_timestamp')
        }
      })

      // Try to refresh the session if we have one
      if (pocketbase.authStore.isValid) {
        try {
          await authService.refresh()
        } catch (e) {
          // Token refresh failed, user will be prompted to re-login if needed
        }
      }

      setLoading(false)
      return unsubscribe
    }

    const promise = initAuth()
    return () => {
      promise.then((unsub) => typeof unsub === 'function' && unsub())
    }
  }, [])

  async function signIn(email: string, password: string) {
    setLoading(true)
    try {
      const authData = await authService.signIn(email, password)
      setUser(authData.record)
    } finally {
      setLoading(false)
    }
  }

  async function requestOTP(email: string) {
    return authService.requestOTP(email)
  }

  async function signInWithOTP(otpId: string, code: string) {
    setLoading(true)
    try {
      const authData = await authService.signInWithOTP(otpId, code)
      setUser(authData.record)
    } finally {
      setLoading(false)
    }
  }

  async function signUp(email: string, password: string, name: string) {
    setLoading(true)
    try {
      await authService.signUp(email, password, name)
      await signIn(email, password)
    } finally {
      setLoading(false)
    }
  }

  async function signOut() {
    authService.logout()
    await AsyncStorage.removeItem('last_activity_timestamp')
    setUser(null)
  }

  const value = useMemo(
    () => ({user, signIn, requestOTP, signInWithOTP, signUp, signOut, loading}),
    [user, loading]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}
