import app from "../app.js";
import { connecttodb } from "../config/connection.js";

// Inisialisasi koneksi database Neon
connecttodb();

export default app;
