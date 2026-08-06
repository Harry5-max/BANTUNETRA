import express from "express";
import { authenticateToken } from "../middleware/authMiddleware.js";
import { client } from "../config/connection.js";

const router = express.Router();

// 1. Ambil Profil (Butuh Token)
router.get("/me", authenticateToken, async (req, res) => {
  try {
    const result = await client.query(
      "SELECT id, name, phone, role, is_online FROM users WHERE id = $1",
      [req.user.id], // req.user.id didapat dari middleware
    );

    return res.status(200).json({
      success: true,
      data: result.rows[0],
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
});

// 2. Logout (Butuh Token)
router.post("/logout", authenticateToken, async (req, res) => {
  try {
    // Ubah status online jadi false
    await client.query("UPDATE users SET is_online = false WHERE id = $1", [
      req.user.id,
    ]);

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
