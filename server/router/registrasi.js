// router/registrasi.js
import express from "express";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { client } from "../config/connection.js"; // <-- Pakai client

const router = express.Router();

router.post("/register", async (req, res) => {
  try {
    const { name, phone, password, role } = req.body;

    if (!name || !phone || !password || !role) {
      return res.status(400).json({
        success: false,
        message: "Nama, nomor telepon, password, dan role wajib diisi.",
      });
    }

    const upperRole = role.toUpperCase();
    if (!["TUNANETRA", "RELAWAN"].includes(upperRole)) {
      return res.status(400).json({
        success: false,
        message: "Role harus berupa TUNANETRA atau RELAWAN.",
      });
    }

    // Cek duplikasi nomor telepon menggunakan client.query
    const checkPhone = await client.query(
      "SELECT id FROM users WHERE phone = $1",
      [phone],
    );

    if (checkPhone.rows.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Nomor telepon sudah terdaftar.",
      });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const userId = uuidv4();

    // Query INSERT dengan kolom 'password' (bukan password_hash)
    const queryText = `
      INSERT INTO users (id, name, phone, password, role, is_online)
      VALUES ($1, $2, $3, $4, $5, $6)
      RETURNING id, name, phone, role, is_online, created_at;
    `;

    const values = [userId, name, phone, passwordHash, upperRole, false];

    const result = await client.query(queryText, values);

    return res.status(201).json({
      success: true,
      message: "Pendaftaran berhasil.",
      data: result.rows[0],
    });
  } catch (error) {
    console.error("Registration Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default router;
