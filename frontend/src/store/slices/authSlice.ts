/**
 * Redux Slice for Authentication State
 */

import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { authService, type LoginCredentials } from '@/services/authService'
import { fetchCommonCodes } from './commonCodeSlice'

export interface User {
  id: number
  username: string
  classCode?: string
  role?: string
  permissions?: string[]
}

export function hasAdminAccess(user: User | null | undefined): boolean {
  return user?.role?.toLowerCase() === 'admin'
    || Boolean(user?.permissions?.some((permission) => permission.toLowerCase() === 'admin:access'))
}

interface AuthState {
  isAuthenticated: boolean
  user: User | null
  loading: boolean
  error: string | null
  sessionStatus: 'idle' | 'checking' | 'valid' | 'invalid'
  passwordChangeRequired: boolean
}

const AUTH_TOKEN_KEY = 'authToken'
const AUTH_USERNAME_KEY = 'authUsername'
const AUTH_USER_KEY = 'authUser'
const PASSWORD_CHANGE_REQUIRED_KEY = 'passwordChangeRequired'

function isStorageAvailable(): boolean {
  return typeof window !== 'undefined' && Boolean(window.localStorage)
}

function removeStoredAuth(): void {
  if (!isStorageAvailable()) return

  localStorage.removeItem(AUTH_TOKEN_KEY)
  localStorage.removeItem(AUTH_USERNAME_KEY)
  localStorage.removeItem(AUTH_USER_KEY)
  localStorage.removeItem(PASSWORD_CHANGE_REQUIRED_KEY)
}

function readStoredUser(): User | null {
  if (!isStorageAvailable()) return null

  const rawUser = localStorage.getItem(AUTH_USER_KEY)
  if (rawUser) {
    try {
      const user = JSON.parse(rawUser) as Partial<User>
      if (typeof user.username === 'string' && user.username.trim()) {
        return {
          id: typeof user.id === 'number' ? user.id : 0,
          username: user.username,
          classCode: typeof user.classCode === 'string' ? user.classCode : undefined,
          role: user.role,
          permissions: Array.isArray(user.permissions) ? user.permissions : [],
        }
      }
    } catch {
      console.warn('Stored authentication data was invalid; clearing it')
      removeStoredAuth()
      return null
    }
  }

  const username = localStorage.getItem(AUTH_USERNAME_KEY)
  if (!username) return null

  return {
    id: 0,
    username,
    classCode: undefined,
    role: 'user',
    permissions: [],
  }
}

function createInitialState(): AuthState {
  const token = isStorageAvailable() ? localStorage.getItem(AUTH_TOKEN_KEY) : null
  const user = token ? readStoredUser() : null

  if (!token || !user) {
    return {
      isAuthenticated: false,
      user: null,
      loading: false,
      error: null,
      sessionStatus: 'invalid',
      passwordChangeRequired: false,
    }
  }

  return {
    isAuthenticated: true,
    user,
    loading: false,
    error: null,
    sessionStatus: 'idle',
    passwordChangeRequired: localStorage.getItem(PASSWORD_CHANGE_REQUIRED_KEY) === 'true',
  }
}

const initialState: AuthState = {
  ...createInitialState(),
}

export const loginUser = createAsyncThunk(
  'auth/loginUser',
  async (credentials: LoginCredentials, { rejectWithValue, dispatch }) => {
    try {
      const result = await authService.login(credentials)
      localStorage.setItem(AUTH_TOKEN_KEY, result.token)
      localStorage.setItem(AUTH_USERNAME_KEY, result.user.username)
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(result.user))
      localStorage.setItem(PASSWORD_CHANGE_REQUIRED_KEY, String(Boolean(result.passwordChangeRequired)))
      void dispatch(fetchCommonCodes())
      return result
    } catch (error) {
      removeStoredAuth()
      const message = error instanceof Error ? error.message : 'Invalid username or password'
      if (typeof error === 'object' && error && 'message' in error) {
        return rejectWithValue(String(error.message))
      }
      return rejectWithValue(message)
    }
  }
)

export const validateAuthSession = createAsyncThunk(
  'auth/validateAuthSession',
  async (_, { rejectWithValue }) => {
    try {
      const user = await authService.getCurrentSession()
      localStorage.setItem(AUTH_USERNAME_KEY, user.username)
      localStorage.setItem(AUTH_USER_KEY, JSON.stringify(user))
      return user
    } catch (error) {
      removeStoredAuth()
      return rejectWithValue(error instanceof Error ? error.message : 'Authentication session is invalid')
    }
  },
  {
    condition: (_, { getState }) => {
      const state = getState() as { auth: AuthState }
      return state.auth.isAuthenticated && state.auth.sessionStatus === 'idle'
    },
  }
)

export const logoutUser = createAsyncThunk('auth/logoutUser', async () => {
  try {
    await authService.logout()
  } catch {
    console.warn('Server logout failed; completing local sign-out')
    // Local sign-out must still complete when the server is unreachable.
  } finally {
    removeStoredAuth()
  }
})

const authSlice = createSlice({
  name: 'auth',
  initialState,
  reducers: {
    logout: (state) => {
      state.isAuthenticated = false
      state.user = null
      state.error = null
      state.sessionStatus = 'invalid'
      state.passwordChangeRequired = false
      removeStoredAuth()
    },
    setLoading: (state, action: PayloadAction<boolean>) => {
      state.loading = action.payload
    },
    passwordChangeCompleted: (state) => {
      state.passwordChangeRequired = false
      if (isStorageAvailable()) localStorage.removeItem(PASSWORD_CHANGE_REQUIRED_KEY)
    },
    passwordChangeSkipped: (state) => {
      // 다음 로그인 시 다시 비밀번호 변경을 요구할 수 있도록 저장 플래그는 유지한다.
      state.passwordChangeRequired = false
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loginUser.pending, (state) => {
        state.loading = true
        state.error = null
      })
      .addCase(loginUser.fulfilled, (state, action) => {
        state.loading = false
        state.isAuthenticated = true
        state.user = action.payload.user
      state.error = null
      state.sessionStatus = 'valid'
        state.passwordChangeRequired = Boolean(action.payload.passwordChangeRequired)
      })
      .addCase(loginUser.rejected, (state, action) => {
        state.loading = false
        state.isAuthenticated = false
        state.user = null
        state.error = typeof action.payload === 'string'
          ? action.payload
          : 'Invalid username or password'
        state.sessionStatus = 'invalid'
        state.passwordChangeRequired = false
      })
      .addCase(validateAuthSession.pending, (state) => {
        state.sessionStatus = 'checking'
      })
      .addCase(validateAuthSession.fulfilled, (state, action) => {
        state.isAuthenticated = true
        state.user = action.payload
        state.sessionStatus = 'valid'
        state.error = null
      })
      .addCase(validateAuthSession.rejected, (state, action) => {
        state.isAuthenticated = false
        state.user = null
        state.sessionStatus = 'invalid'
        state.passwordChangeRequired = false
        state.error = typeof action.payload === 'string' ? action.payload : null
      })
      .addCase(logoutUser.fulfilled, (state) => {
        state.isAuthenticated = false
        state.user = null
        state.error = null
        state.sessionStatus = 'invalid'
        state.passwordChangeRequired = false
      })
  },
})

export const { logout, setLoading, passwordChangeCompleted, passwordChangeSkipped } = authSlice.actions
export default authSlice.reducer
