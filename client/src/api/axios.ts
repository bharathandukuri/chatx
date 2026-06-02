import { ACCESS_TOKEN_COOKIE } from "@/context/auth.context"
import type { ApiResponse } from "@/types/api"
import axios, {
  AxiosError,
  type AxiosResponse,
  type InternalAxiosRequestConfig,
} from "axios"
import Cookies from "universal-cookie"

const cookies = new Cookies()

const api = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
  withCredentials: true,
})

const refreshApi = axios.create({
  baseURL: import.meta.env.VITE_BACKEND_URL,
  withCredentials: true,
  headers: {
    "Content-Type": "application/json",
  },
})

type RetryRequestConfig = InternalAxiosRequestConfig & {
  _retry?: boolean
}

api.interceptors.request.use((config) => {
  const token: string | undefined = cookies.get(ACCESS_TOKEN_COOKIE)

  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }

  return config
})

let isRefreshing = false
let refreshPromise: Promise<string> | null = null

api.interceptors.response.use(
  (response: AxiosResponse) => response,

  async (error: AxiosError<ApiResponse>) => {
    const originalRequest = error.config as RetryRequestConfig

    if (!originalRequest) {
      return Promise.reject(error)
    }

    const status = error.response?.status
    const code = error.response?.data?.code

    const isRefreshRequest = originalRequest.url?.includes("/auth/refresh")

    const shouldRefresh =
      status === 401 &&
      code === "INVALID_SESSION" &&
      !originalRequest._retry &&
      !isRefreshRequest

    if (shouldRefresh) {
      originalRequest._retry = true

      if (!isRefreshing) {
        isRefreshing = true

        refreshPromise = refreshApi
          .post("/auth/refresh")
          .then((res) => {
            const token = res.data?.data?.accessToken

            if (!token) {
              throw new Error("No access token returned")
            }

            const expires = new Date()
            expires.setDate(expires.getDate() + 7)

            cookies.set(ACCESS_TOKEN_COOKIE, token, {
              path: "/",
              expires,
              sameSite: "lax",
              secure: import.meta.env.PROD,
            })

            return token
          })
          .finally(() => {
            isRefreshing = false
            refreshPromise = null
          })
      }

      try {
        const newToken = await refreshPromise

        originalRequest.headers.Authorization = `Bearer ${newToken}`

        return api(originalRequest)
      } catch (refreshError) {
        cookies.remove(ACCESS_TOKEN_COOKIE, { path: "/" })
        window.location.href = "/auth/login"

        return Promise.reject(refreshError)
      }
    }

    if (
      status === 401 &&
      (code === "SESSION_EXPIRED" ||
        code === "SECURITY_BREACH" ||
        code === "UNAUTHORIZED")
    ) {
      cookies.remove(ACCESS_TOKEN_COOKIE, { path: "/" })
      window.location.href = "/auth/login"
    }

    return Promise.reject(error)
  }
)

export default api
