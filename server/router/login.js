import express from "express";
import bcrypt from "bcrypt";
import jwt from "jsonwebtoken";
import { eq, sql } from "drizzle-orm";
import { db } from "../config/connection.js";
import { users } from "../db/schema.js";

const router = express.Router();

router.post("/", async (req, res) => {
  try {
    const { name, password } = req.body;

    // 1. Validasi Input Wajib (Nama dan Password)
    if (!name || !password) {
      return res.status(400).json({
        success: false,
        message: "Nama dan password wajib diisi.",
      });
    }

    // 2. Cari user berdasarkan nama (case-insensitive) menggunakan Drizzle ORM
    const userList = await db
      .select()
      .from(users)
      .where(sql`LOWER(${users.name}) = LOWER(${name.trim()})`);

    if (userList.length === 0) {
      return res.status(404).json({
        success: false,
        message: "Nama atau password salah.",
      });
    }

    const user = userList[0];

    // 3. Verifikasi Password dengan bcrypt
    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Nama atau password salah.",
      });
    }

    // 4. Generate JWT Token
    const token = jwt.sign(
      { id: user.id, role: user.role },
      process.env.JWT_SECRET || "SUPER_SECRET_KEY",
      { expiresIn: "7d" },
    );

    // 5. Simpan token ke cookie HTTP-Only
    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    // 6. Update status online user menggunakan Drizzle ORM
    await db
      .update(users)
      .set({ is_online: true, updated_at: new Date() })
      .where(eq(users.id, user.id));

    // 7. Respon Sukses
    return res.status(200).json({
      success: true,
      message: "Login berhasil.",
      token,
      user: {
        id: user.id,
        name: user.name,
        phone: user.phone,
        role: user.role,
        is_online: true,
      },
    });
  } catch (error) {
    console.error("Login Error:", error);
    return res.status(500).json({
      success: false,
      message: error.message,
    });
  }
});

export default router;
