export interface SocketEnvelope<T = unknown> {
  code: string
  message: string
  data: T
  timestamp: string
}
