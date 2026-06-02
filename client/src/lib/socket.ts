import { io, Socket } from "socket.io-client"

const BACKEND_URL = import.meta.env.VITE_BACKEND_URL as string

// Create one socket instance with autoConnect disabled.
// We manually connect/disconnect inside SocketProvider.
export const socket: Socket = io(BACKEND_URL, {
  autoConnect: false,
  withCredentials: true,
})
