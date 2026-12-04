import { Server as HttpServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import config from "./index";

let io: SocketIOServer | null = null;

export const initSocket = (httpServer: HttpServer): SocketIOServer => {
  io = new SocketIOServer(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (
          origin === config.frontend_url ||
          /^https:\/\/([a-z0-9-]+\.)*xovaar\.com$/.test(origin) ||
          /^http:\/\/(localhost|127\.0\.0\.1):(3000|3002)$/.test(origin)
        ) {
          return callback(null, true);
        }
        return callback(null, true);
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
  });

  io.on("connection", (socket) => {
    console.log(`🔌 [Socket.IO] Client connected: ${socket.id}`);
    socket.on("disconnect", () => {
      console.log(`🔌 [Socket.IO] Client disconnected: ${socket.id}`);
    });
  });

  return io;
};

export interface NewOrderNotificationPayload {
  id: string;
  orderNumber: string;
  customerName: string;
  total: number;
  createdAt: Date | string;
}

export const emitNewOrder = (payload: NewOrderNotificationPayload): void => {
  if (!io) return;
  io.emit("new-order", payload);
};
