import { Server } from "socket.io";

let ioInstance = null;
const onlineUsers = new Map(); // socket.id -> { userId, name, role, is_online }
const activeCalls = new Map();  // callId -> call data
const activePhysicalRequests = new Map(); // requestId -> request data

export function setupSocket(io) {
  ioInstance = io;

  io.on("connection", (socket) => {
    console.log(`[Socket] Connected: ${socket.id}`);

    // Register user details on socket
    socket.on("register-user", (userData) => {
      if (!userData || !userData.userId) return;
      const { userId, name, role, is_online } = userData;

      socket.userId = userId;
      socket.userName = name;
      socket.userRole = role;
      socket.isOnline = !!is_online;

      onlineUsers.set(socket.id, {
        socketId: socket.id,
        userId,
        name,
        role,
        is_online: !!is_online,
      });

      if (role === "RELAWAN") {
        socket.join("relawans");
        if (is_online) {
          socket.join("relawans-online");
        } else {
          socket.leave("relawans-online");
        }
      } else if (role === "TUNANETRA") {
        socket.join("tunanetras");
      }

      console.log(`[Socket] Registered: ${name} (${role}) | Online: ${!!is_online}`);
      broadcastOnlineRelawanCount();
    });

    // Relawan toggle status update
    socket.on("update-relawan-status", ({ is_online }) => {
      socket.isOnline = !!is_online;
      if (socket.userId) {
        const existing = onlineUsers.get(socket.id);
        if (existing) existing.is_online = !!is_online;
      }

      if (socket.userRole === "RELAWAN" || !socket.userRole) {
        socket.userRole = "RELAWAN";
        socket.join("relawans");
        if (is_online) {
          socket.join("relawans-online");
        } else {
          socket.leave("relawans-online");
        }
        console.log(`[Socket] Relawan ${socket.userName || socket.id} status: ${is_online ? "Online" : "Offline"}`);
        broadcastOnlineRelawanCount();
      }
    });

    // ─── VIDEO CALL EVENTS ───
    socket.on("call-relawan", (payload) => {
      const callerId = payload?.callerId || socket.userId || "tunanetra_user";
      const callerName = payload?.callerName || socket.userName || "Pengguna Tunanetra";

      console.log(`[Socket] Call request from ${callerName} (${callerId})`);

      const callId = `call_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const channelName = `room_${callerId.toString().substring(0, 8)}_${Date.now()}`;

      const callData = {
        callId,
        callerId,
        callerName,
        callerSocketId: socket.id,
        channelName,
        status: "ringing",
        rejections: new Set(),
        createdAt: Date.now(),
      };

      activeCalls.set(callId, callData);

      socket.emit("call-initiated", {
        callId,
        channelName,
        message: "Memanggil relawan...",
      });

      io.to("relawans-online").to("relawans").emit("incoming-call", {
        callId,
        callerId,
        callerName,
        channelName,
        timestamp: Date.now(),
      });
    });

    socket.on("accept-call", ({ callId, relawanId, relawanName }) => {
      console.log(`[Socket] Call ${callId} accepted by ${relawanName || relawanId}`);
      const call = activeCalls.get(callId);

      if (!call) {
        socket.emit("call-joined", { callId });
        return;
      }

      if (call.status !== "ringing") {
        socket.emit("call-error", { message: "Panggilan sudah diterima oleh relawan lain." });
        return;
      }

      call.status = "accepted";
      call.acceptedBy = { relawanId, relawanName, socketId: socket.id };

      io.to(call.callerSocketId).emit("call-accepted", {
        callId,
        relawanId,
        relawanName,
        channelName: call.channelName,
      });

      socket.emit("call-joined", {
        callId,
        channelName: call.channelName,
      });

      socket.to("relawans-online").to("relawans").emit("call-taken-by-other", {
        callId,
        takenBy: relawanName || "Relawan lain",
      });
    });

    socket.on("reject-call", ({ callId, relawanId }) => {
      console.log(`[Socket] Call ${callId} rejected by ${relawanId}`);
      const call = activeCalls.get(callId);
      if (call && call.status === "ringing") {
        call.rejections.add(relawanId);
      }
    });

    socket.on("cancel-call", ({ callId }) => {
      console.log(`[Socket] Call ${callId} cancelled by caller`);
      const call = activeCalls.get(callId);
      if (call) {
        io.to("relawans-online").to("relawans").emit("call-cancelled", { callId });
        activeCalls.delete(callId);
      } else {
        io.to("relawans-online").to("relawans").emit("call-cancelled", { callId });
      }
    });

    socket.on("end-call", ({ callId, channelName }) => {
      console.log(`[Socket] Call ended for channel: ${channelName}`);
      io.emit("call-ended", { callId, channelName });
      if (callId) activeCalls.delete(callId);
    });

    // ─── PHYSICAL ASSISTANCE REQUEST EVENTS ───
    socket.on("request-physical-assistance", (payload) => {
      const requestId = `req_${Date.now()}_${Math.floor(Math.random() * 10000)}`;
      const callerId = payload?.callerId || socket.userId;
      const callerName = payload?.callerName || socket.userName || "Pengguna Tunanetra";
      const { lat, lng, address, notes } = payload || {};

      console.log(`[Socket] Physical assistance requested by ${callerName} at [${lat}, ${lng}]`);

      const reqData = {
        requestId,
        callerId,
        callerName,
        callerSocketId: socket.id,
        lat,
        lng,
        address: address || "Lokasi Tunanetra",
        notes: notes || "",
        status: "PENDING",
        createdAt: Date.now(),
      };

      activePhysicalRequests.set(requestId, reqData);

      // Confirm to caller
      socket.emit("physical-request-initiated", {
        requestId,
        status: "PENDING",
        message: "Mencari relawan fisik terdekat...",
      });

      // Broadcast to all relawans
      io.to("relawans-online").to("relawans").emit("incoming-physical-request", {
        requestId,
        callerId,
        callerName,
        lat,
        lng,
        address,
        notes,
        timestamp: Date.now(),
      });
    });

    socket.on("accept-physical-request", ({ requestId, relawanId, relawanName }) => {
      console.log(`[Socket] Physical request ${requestId} accepted by ${relawanName}`);
      const reqData = activePhysicalRequests.get(requestId);

      if (!reqData) {
        socket.emit("physical-request-error", { message: "Permintaan sudah tidak berlaku." });
        return;
      }

      if (reqData.status !== "PENDING") {
        socket.emit("physical-request-error", { message: "Permintaan sudah diambil oleh relawan lain." });
        return;
      }

      reqData.status = "ACCEPTED";
      reqData.acceptedBy = { relawanId, relawanName, socketId: socket.id };

      // Notify caller
      io.to(reqData.callerSocketId).emit("physical-request-accepted", {
        requestId,
        relawanId,
        relawanName: relawanName || "Relawan BANTU NETRA",
        status: "ACCEPTED",
        message: `Relawan ${relawanName || ""} telah menerima permintaan dan sedang menuju lokasi Anda!`,
      });

      // Confirm to accepting relawan
      socket.emit("physical-request-confirmed", {
        requestId,
        reqData,
      });

      // Notify other relawans
      socket.to("relawans-online").to("relawans").emit("physical-request-taken", {
        requestId,
        takenBy: relawanName || "Relawan lain",
      });
    });

    socket.on("update-physical-status", ({ requestId, status }) => {
      console.log(`[Socket] Physical request ${requestId} status updated to: ${status}`);
      const reqData = activePhysicalRequests.get(requestId);

      if (reqData) {
        reqData.status = status;
        // Broadcast update to caller & accepting relawan
        io.to(reqData.callerSocketId).emit("physical-status-changed", {
          requestId,
          status,
          message: status === "ARRIVED"
            ? "Relawan telah TIBADI LOKASI Anda! 🙋"
            : status === "COMPLETED"
            ? "Permintaan bantuan fisik telah SELESAI. Terima kasih! ✅"
            : `Status bantuan fisik: ${status}`,
        });

        if (reqData.acceptedBy?.socketId) {
          io.to(reqData.acceptedBy.socketId).emit("physical-status-changed", {
            requestId,
            status,
          });
        }

        if (status === "COMPLETED" || status === "CANCELLED") {
          activePhysicalRequests.delete(requestId);
        }
      } else {
        io.emit("physical-status-changed", { requestId, status });
      }
    });

    socket.on("cancel-physical-request", ({ requestId }) => {
      console.log(`[Socket] Physical request ${requestId} cancelled`);
      const reqData = activePhysicalRequests.get(requestId);
      if (reqData) {
        io.to("relawans-online").to("relawans").emit("physical-request-cancelled", { requestId });
        activePhysicalRequests.delete(requestId);
      }
    });

    // Disconnect handler
    socket.on("disconnect", () => {
      console.log(`[Socket] Disconnected: ${socket.id}`);
      onlineUsers.delete(socket.id);
      broadcastOnlineRelawanCount();
    });
  });
}

function broadcastOnlineRelawanCount() {
  if (!ioInstance) return;
  const onlineRelawansRoom = ioInstance.sockets.adapter.rooms.get("relawans-online");
  const relawansRoom = ioInstance.sockets.adapter.rooms.get("relawans");
  const count = onlineRelawansRoom ? onlineRelawansRoom.size : (relawansRoom ? relawansRoom.size : 0);
  ioInstance.emit("online-relawan-count", { count });
}

export function getIO() {
  return ioInstance;
}
