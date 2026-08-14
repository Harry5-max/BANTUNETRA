//server.js

import "dotenv/config";
import http from "http";
import { Server } from "socket.io";
import app from "./app.js";
import { connecttodb } from "./config/connection.js";
import { setupSocket } from "./socket.js";

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST", "PATCH", "PUT", "DELETE"],
    credentials: true,
  },
});

setupSocket(io);

app.get("/", (req, res) => {
  res.send("Server is active with Socket.io signaling");
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, async () => {
  try {
    await connecttodb();
    console.log(`Server & Socket.io is running on port ${PORT}`);
  } catch (error) {
    console.error("Error starting server:", error);
  }
});

