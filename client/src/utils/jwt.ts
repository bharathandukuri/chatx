import { jwtDecode } from "jwt-decode"

export type JwtPayload = {
  sub: string
  exp: number
  iat: number
  sid: string
}

export const decodeJWT = (token: string) => {
  return jwtDecode<JwtPayload>(token)
}
