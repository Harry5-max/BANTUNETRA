import { io } from "socket.io-client";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? window.location.port === "5173"
      ? `${window.location.protocol}//${window.location.hostname}:5000`
      : window.location.port === "5000"
      ? ""
      : `${window.location.protocol}//${window.location.hostname}:5000`
    : "http://localhost:5000");

let socket = null;

export function getSocket() {
  if (!socket) {
    socket = io(API_URL, {
      transports: ["websocket", "polling"],
      autoConnect: true,
      withCredentials: true,
    });

    socket.on("connect", () => {
      console.log("[Socket Client] Connected with ID:", socket.id);
      const raw = localStorage.getItem("bantunetra_user");
      if (raw) {
        try {
          const user = JSON.parse(raw);
          registerSocketUser(user);
        } catch { /* ignore */ }
      }
    });

    socket.on("disconnect", (reason) => {
      console.warn("[Socket Client] Disconnected:", reason);
    });

    socket.on("connect_error", (err) => {
      console.error("[Socket Client] Connection error:", err.message);
    });
  }
  return socket;
}

export function registerSocketUser(user) {
  if (!user || !user.id) return;
  const s = getSocket();
  s.emit("register-user", {
    userId: user.id,
    name: user.name,
    role: user.role,
    is_online: user.is_online,
  });
}
