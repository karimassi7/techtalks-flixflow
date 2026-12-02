import { useCallback, useEffect, useMemo, useState } from 'react'
import { AUTH_UNAUTHORIZED_EVENT } from '../api/client.js'
import { loginRequest, registerRequest } from '../services/authService.js'
import {
  clearStoredToken,
  getStoredToken,
  getUserFromToken,
  setStoredToken,
} from '../utils/token.js'
import { AuthContext } from './authContext.js'

function readInitialAuthState() {
  const token = getStoredToken()
  if (!token) {
    return { token: null, user: null }
  }
  const user = getUserFromToken(token)
  if (!user) {
    clearStoredToken()
    return { token: null, user: null }
  }
  return { token, user }
}

export function AuthProvider({ children }) {
  const [authState, setAuthState] = useState(readInitialAuthState)

  const logout = useCallback(() => {
    clearStoredToken()
    setAuthState({ token: null, user: null })
  }, [])

  useEffect(() => {
    window.addEventListener(AUTH_UNAUTHORIZED_EVENT, logout)
    return () => {
      window.removeEventListener(AUTH_UNAUTHORIZED_EVENT, logout)
    }
  }, [logout])

  const login = useCallback(async ({ email, password }) => {
    const data = await loginRequest({ email, password })
    const user = getUserFromToken(data.access_token)
    if (!user) {
      clearStoredToken()
      throw new Error('Received invalid authentication token')
    }
    setStoredToken(data.access_token)
    setAuthState({ token: data.access_token, user })
    return user
  }, [])

  const register = useCallback(async ({ fullName, email, password }) => {
    return registerRequest({ fullName, email, password })
  }, [])

  const value = useMemo(
    () => ({
      token: authState.token,
      user: authState.user,
      isAuthenticated: Boolean(authState.token && authState.user),
      login,
      register,
      logout,
    }),
    [authState.token, authState.user, login, register, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
