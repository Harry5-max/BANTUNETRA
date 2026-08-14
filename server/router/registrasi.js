// router/registrasi.js
import express from "express";
import bcrypt from "bcrypt";
import { v4 as uuidv4 } from "uuid";
import { eq } from "drizzle-orm";
import { db } from "../config/connection.js";
import { users } from "../db/schema.js";

const router = express.Router();

router.post(["/", "/register"], async (req, res) => {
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

    // Cek duplikasi nomor telepon menggunakan Drizzle ORM
    const checkPhone = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.phone, phone));

    if (checkPhone.length > 0) {
      return res.status(409).json({
        success: false,
        message: "Nomor telepon sudah terdaftar.",
      });
    }

    const saltRounds = 10;
    const passwordHash = await bcrypt.hash(password, saltRounds);
    const userId = uuidv4();

    // Query INSERT dengan Drizzle ORM
    const [newUser] = await db
      .insert(users)
      .values({
        id: userId,
        name,
        phone,
        password: passwordHash,
        role: upperRole,
        is_online: false,
      })
      .returning({
        id: users.id,
        name: users.name,
        phone: users.phone,
        role: users.role,
        is_online: users.is_online,
        created_at: users.created_at,
      });

    return res.status(201).json({
      success: true,
      message: "Pendaftaran berhasil.",
      data: newUser,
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
