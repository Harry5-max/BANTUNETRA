// app.js
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import axios from "axios";

// load env
dotenv.config();

// helper untuk path dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// import routers
import routerRegis from "./router/registrasi.js";
import routerLogin from "./router/login.js";
import routerUser from "./router/user.js"; // <-- 1. IMPORT ROUTER USER

const app = express();

// static asset
app.use("/asset", express.static(path.join(__dirname, "asset")));

// cors
app.use(
  cors({
    origin: [
      process.env.DOMAIN_1,
      process.env.DOMAIN_2,
      process.env.DOMAIN_3,
      process.env.DOMAIN_4,
      process.env.DOMAIN_5,
    ].filter(Boolean), // biar gak masuk undefined
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

// middleware umum
app.use(cookieParser());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// routes
app.use("/register", routerRegis);
app.use("/login", routerLogin);
app.use("/user", routerUser); // <-- 2. TAMBAHKAN DAFTAR ROUTE USER

export default app;
