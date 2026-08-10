import express from "express";
import {
  authenticateToken,
  authorizeRoles,
} from "../middleware/authMiddleware.js";
import { eq, and, sql } from "drizzle-orm";
import { db } from "../config/connection.js";
import { users } from "../db/schema.js";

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

      const result = await db
        .update(users)
        .set({ is_online, updated_at: new Date() })
        .where(and(eq(users.id, userId), eq(users.role, "RELAWAN")))
        .returning({
          id: users.id,
          name: users.name,
          is_online: users.is_online,
        });

      if (result.length === 0) {
        return res.status(404).json({
          success: false,
          message: "User relawan tidak ditemukan.",
        });
      }

      return res.status(200).json({
        success: true,
        message: `Status relawan berhasil diperbarui menjadi ${is_online ? "Online" : "Offline"}.`,
        data: result[0],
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
    const onlineRelawan = await db
      .select({
        id: users.id,
        name: users.name,
        phone: users.phone,
        is_online: users.is_online,
      })
      .from(users)
      .where(
        and(sql`UPPER(${users.role}) = 'RELAWAN'`, eq(users.is_online, true)),
      );

    return res.status(200).json({
      success: true,
      message: "Berhasil mengambil daftar relawan online.",
      count: onlineRelawan.length,
      data: onlineRelawan,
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
