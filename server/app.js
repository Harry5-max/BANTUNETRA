import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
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

// CORS Configuration
app.use(
  cors({
    origin: [
      process.env.DOMAIN_1,
      process.env.DOMAIN_2,
      process.env.DOMAIN_3,
      process.env.DOMAIN_4,
      process.env.DOMAIN_5,
    ].filter(Boolean), // Menyaring domain yang bernilai undefined
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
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

export default app;
