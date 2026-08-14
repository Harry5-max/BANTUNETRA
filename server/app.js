import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";
import dotenv from "dotenv";

// Load environment variables
dotenv.config();

// Helper untuk path dirname (ES Module)
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Import Routers
import routerRegis from "./router/registrasi.js";
import routerLogin from "./router/login.js";
import routerUser from "./router/user.js";
import routerRelawanStatus from "./router/Status_R.js";
import routerAgora from "./router/agora.js";
const app = express();

// Serve Static Assets
app.use("/asset", express.static(path.join(__dirname, "asset")));

// Serve Built Client (SPA)
const clientBuildPath = path.join(__dirname, "../client/dist");
app.use(express.static(clientBuildPath));

// CORS Configuration
const allowedOrigins = [
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:3000",
  "http://localhost:5000",
  process.env.CLIENT_URL,
  process.env.DOMAIN_1,
  process.env.DOMAIN_2,
  process.env.DOMAIN_3,
  process.env.DOMAIN_4,
  process.env.DOMAIN_5,
].filter(Boolean);

app.use(
  cors({
    origin: function (origin, callback) {
      // Izinkan request tanpa origin (seperti dari cURL, Postman, atau same-origin)
      if (!origin) return callback(null, true);

      // Izinkan jika origin terdaftar di array atau merupakan localhost/127.0.0.1/IP LAN (192.168.x.x, 10.x.x.x, 172.x.x.x)
      if (
        allowedOrigins.includes(origin) ||
        /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+|172\.(1[6-9]|2[0-9]|3[01])\.\d+\.\d+)(:\d+)?$/.test(origin)
      ) {
        return callback(null, true);
      }

      console.warn(`[CORS Blocked] Origin: ${origin}`);
      return callback(new Error("CORS Policy: Origin tidak diizinkan"), false);
    },
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Authorization", "X-Requested-With"],
    credentials: true,
  }),
);

// Middleware Umum
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Registrasi Routes
app.use("/register", routerRegis);
app.use("/login", routerLogin);
app.use("/user", routerUser);
app.use("/relawan", routerRelawanStatus);
app.use("/agora", routerAgora);

// Fallback for client SPA
app.get("*", (req, res, next) => {
  const indexPath = path.join(clientBuildPath, "index.html");
  if (req.accepts("html") && fs.existsSync(indexPath)) {
    return res.sendFile(indexPath);
  }
  next();
});

export default app;

