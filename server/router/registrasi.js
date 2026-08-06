// router/registrasi.js
import express from "express";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { pool } from "../Connection.js";

const router = express.Router();

router.post("/register", async (req, res) => {
  // ... isi logika pendaftaran Anda tetap di sini ...
});

// PASTIKAN BARIS INI ADA DI PALING BAWAH
export default router;
