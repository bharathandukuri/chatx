import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react"
import { useCookies } from "react-cookie"
import { decodeJWT } from "@/utils/jwt"
import { logoutFn, refreshFn } from "@/api/methods/auth"

export const ACCESS_TOKEN_COOKIE = "accessToken"

export type AccessTokenPayload = {
  sub: string
  sid: string
  exp: number
  iat: number
}

type AuthContextType = {
  accessToken: string | null
  accessTokenPayload: AccessTokenPayload | null
  setAuth: (token: string) => void
  clearAuth: () => void
  isAuthenticated: boolean
  authLoading: boolean
  refreshAuth: () => Promise<boolean>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | undefined>(undefined)

type AuthProviderProps = {
  children: ReactNode
}

export function AuthProvider({ children }: AuthProviderProps) {
  const [cookies, setCookie, removeCookie] = useCookies([ACCESS_TOKEN_COOKIE])

  const accessToken: string | null = cookies[ACCESS_TOKEN_COOKIE] ?? null
  const [authLoading, setAuthLoading] = useState(true)
  const [isAuthenticated, setIsAuthenticated] = useState(false)

  const accessTokenPayload: AccessTokenPayload | null = useMemo(() => {
    if (!accessToken) return null

    try {
      return decodeJWT(accessToken) as AccessTokenPayload
    } catch (error) {
      console.error("Failed to decode stored access token:", error)
      return null
    }
  }, [accessToken])

  const setAuth = useCallback(
    (token: string) => {
      try {
        const decoded = decodeJWT(token) as AccessTokenPayload

        const expires = new Date()
        expires.setDate(expires.getDate() + 7)

        setCookie(ACCESS_TOKEN_COOKIE, token, {
          path: "/",
          expires,
          sameSite: "lax",
          secure: import.meta.env.PROD,
        })

        setIsAuthenticated(decoded.exp * 1000 > Date.now())
      } catch (error) {
        console.error("Failed to decode access token:", error)
        setIsAuthenticated(false)
      }
    },
    [setCookie]
  )

  const clearAuth = useCallback(() => {
    removeCookie(ACCESS_TOKEN_COOKIE, {
      path: "/",
    })

    setIsAuthenticated(false)
  }, [removeCookie])

  const refreshAuth = useCallback(async (): Promise<boolean> => {
    try {
      const response = await refreshFn()

      const newToken = response.data?.accessToken

      if (!newToken) {
        throw new Error("No access token returned")
      }

      setAuth(newToken)

      return true
    } catch (error) {
      console.error("Failed to refresh auth:", error)

      clearAuth()

      return false
    } finally {
      setAuthLoading(false)
    }
  }, [setAuth, clearAuth])

  useEffect(() => {
    const initAuth = async () => {
      if (!accessToken) {
        await refreshAuth()
        return
      }

      try {
        const decoded = decodeJWT(accessToken) as AccessTokenPayload

        if (decoded.exp * 1000 <= Date.now()) {
          await refreshAuth()
        } else {
          setIsAuthenticated(true)
          setAuthLoading(false)
        }
      } catch (error) {
        console.error("Invalid stored token:", error)

        clearAuth()
        setAuthLoading(false)
      }
    }

    initAuth()
  }, [accessToken, refreshAuth, clearAuth])

  const logout = useCallback(async () => {
    try {
      await logoutFn()
    } catch (error) {
      console.error("Logout failed:", error)
    } finally {
      clearAuth()
    }
  }, [clearAuth])

  const value = useMemo<AuthContextType>(
    () => ({
      accessToken,
      accessTokenPayload,
      setAuth,
      clearAuth,
      isAuthenticated,
      authLoading,
      refreshAuth,
      logout,
    }),
    [
      accessToken,
      accessTokenPayload,
      setAuth,
      clearAuth,
      isAuthenticated,
      authLoading,
      refreshAuth,
      logout,
    ]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export default function useAuth() {
  const ctx = useContext(AuthContext)

  if (!ctx) {
    throw new Error("useAuth must be used within AuthProvider")
  }

  return ctx
}
