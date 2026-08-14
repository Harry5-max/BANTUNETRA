import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./LoginPage.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : "http://localhost:5000");

export default function LoginPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", password: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.password.trim()) {
      setError("Nama dan password wajib diisi.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name: form.name.trim(), password: form.password }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data) {
        setError(data?.message || "Login gagal. Cek kembali nama dan password Anda.");
        return;
      }
      // Save to localStorage
      localStorage.setItem("bantunetra_token", data.token);
      localStorage.setItem("bantunetra_user", JSON.stringify(data.user));

      // Redirect based on role
      if (data.user?.role === "TUNANETRA") navigate("/tunanetra");
      else if (data.user?.role === "RELAWAN") navigate("/relawan");
    } catch (err) {
      console.error("Login fetch error:", err);
      setError(`Tidak dapat terhubung ke server (${API_URL || "same-origin"}). Pastikan server berjalan & VITE_API_URL di Vercel sudah benar.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      {/* Background Orbs */}
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />

      <div className="auth-container animate-scale">
        {/* Logo / Brand */}
        <div className="auth-brand">
          <div className="auth-logo">
            <span className="logo-eye">👁️</span>
          </div>
          <h1 className="auth-title">BANTU NETRA</h1>
          <p className="auth-subtitle">Menghubungkan tunanetra dengan relawan</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {error && (
            <div className="auth-error animate-fade">
              <span>⚠️</span> {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="login-name">Nama Lengkap</label>
            <input
              id="login-name"
              className="form-input"
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Masukkan nama Anda"
              autoComplete="name"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="login-password">Password</label>
            <div className="input-wrap">
              <input
                id="login-password"
                className="form-input"
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Masukkan password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="input-eye-btn"
                onClick={() => setShowPassword((v) => !v)}
                tabIndex={-1}
                aria-label={showPassword ? "Sembunyikan password" : "Tampilkan password"}
              >
                {showPassword ? "🙈" : "👁"}
              </button>
            </div>
          </div>

          <button
            id="login-submit"
            type="submit"
            className="btn btn-primary btn-full auth-btn"
            disabled={loading}
          >
            {loading ? <><span className="spinner" /> Memproses...</> : "Masuk"}
          </button>
        </form>

        <p className="auth-footer">
          Belum punya akun?{" "}
          <Link to="/register" className="auth-link">Daftar sekarang</Link>
        </p>
      </div>
    </div>
  );
}
