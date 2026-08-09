import express from "express";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/authMiddleware.js";
import { client } from "../config/connection.js";

const router = express.Router();

// 1. PATCH /relawan/status - Mengubah status online/offline relawan
router.patch(
  "/status",
  authenticateToken,
  authorizeRoles("RELAWAN"),
  async (req, res) => {
    try {
      const userId = req.user.id;
      const { is_online } = req.body;

      if (typeof is_online !== "boolean") {
        return res.status(400).json({
          success: false,
          message: "Field 'is_online' harus berupa boolean (true/false).",
        });
      }

      const query = `
        UPDATE users 
        SET is_online = $1, updated_at = NOW() 
        WHERE id = $2 AND role = 'RELAWAN'
        RETURNING id, name, is_online;
      `;

      const result = await client.query(query, [is_online, userId]);

      if (result.rowCount === 0) {
        return res.status(404).json({
          success: false,
          message: "User relawan tidak ditemukan.",
        });
      }

      return res.status(200).json({
        success: true,
        message: `Status relawan berhasil diperbarui menjadi ${is_online ? "Online" : "Offline"}.`,
        data: result.rows[0],
      });
    } catch (error) {
      console.error("Error updating status:", error);
      return res.status(500).json({
        success: false,
        message: "Terjadi kesalahan pada server.",
      });
    }
  },
);

// 2. GET /relawan/online - Melihat daftar relawan yang sedang online
router.get("/online", authenticateToken, async (req, res) => {
  try {
    const query = `
      SELECT id, name, phone, is_online 
      FROM users 
      WHERE UPPER(role) = 'RELAWAN' AND is_online = true;
    `;

    const result = await client.query(query);

    return res.status(200).json({
      success: true,
      message: "Berhasil mengambil daftar relawan online.",
      count: result.rows.length,
      data: result.rows,
    });
  } catch (error) {
    console.error("Error get online relawan:", error);
    return res.status(500).json({
      success: false,
      message: "Terjadi kesalahan pada server.",
    });
  }
});

export default router;
