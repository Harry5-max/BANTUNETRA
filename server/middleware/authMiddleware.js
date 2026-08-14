//middleware/authMiddleware.js

import jwt from "jsonwebtoken";

// Middleware 1: Verifikasi Token JWT (Untuk mengamankan route privat)
export const authenticateToken = (req, res, next) => {
  try {
    // 1. Ambil token dari Cookie ATAU dari Header Authorization (Bearer <token>)
    let token = req.cookies?.token;

    if (!token && req.headers.authorization) {
      const authHeader = req.headers.authorization;
      if (authHeader.startsWith("Bearer ")) {
        token = authHeader.split(" ")[1];
      }
    }

    // 2. Jika tidak ada token
    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Akses ditolak. Silakan login terlebih dahulu.",
      });
    }

    // 3. Verifikasi token
    const secretKey = process.env.JWT_SECRET || "SUPER_SECRET_KEY";
    const decoded = jwt.verify(token, secretKey);

    // 4. Simpan data user hasil dekripsi token ke req.user
    req.user = decoded;

    // 5. Lanjut ke proses berikutnya
    next();
  } catch (error) {
    console.error("Auth Middleware Error:", error.message);
    return res.status(403).json({
      success: false,
      message: "Token tidak valid atau sudah kadaluwarsa.",
    });
  }
};

// Middleware 2: Pengecekan Role (Role-Based Access Control)
export const authorizeRoles = (...allowedRoles) => {
  return (req, res, next) => {
    if (!req.user || !allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: "Anda tidak memiliki hak akses untuk fitur ini.",
      });
    }
    next();
  };
};
