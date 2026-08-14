import express from "express";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { eq } from "drizzle-orm";
import { db } from "../config/connection.js";
import { users } from "../db/schema.js";

const router = express.Router();

// 1. Ambil Profil (Butuh Token)
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const userList = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        role: users.role,
        is_online: users.is_online,
      })
      .from(users)
      .where(eq(users.id, req.user.id));

    if (userList.length === 0) {
      return res.status(404).json({ success: false, message: "User tidak ditemukan." });
    }

    return res.status(200).json({
      success: true,
      data: userList[0],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Logout (Butuh Token)
router.post("/logout", authenticateToken, async (req, res) => {
  try {
    // Ubah status online jadi false
    await db
      .update(users)
      .set({ is_online: false, updated_at: new Date() })
      .where(eq(users.id, req.user.id));

    // Hapus cookie token
    res.clearCookie("token");

    return res.status(200).json({
      success: true,
      message: "Logout berhasil.",
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

export default router;
