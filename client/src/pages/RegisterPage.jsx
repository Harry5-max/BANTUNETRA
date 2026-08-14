import React, { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import "./LoginPage.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : "http://localhost:5000");

export default function RegisterPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState({ name: "", phone: "", password: "", role: "" });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const handleChange = (e) => {
    setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
    setError("");
  };

  const selectRole = (role) => {
    setForm((f) => ({ ...f, role }));
    setError("");
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.name.trim() || !form.phone.trim() || !form.password.trim() || !form.role) {
      setError("Semua field wajib diisi, termasuk pilih peran.");
      return;
    }
    setLoading(true);
    try {
      const res = await fetch(`${API_URL}/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.message || "Pendaftaran gagal.");
        return;
      }
      navigate("/login");
    } catch (err) {
      console.error("Register fetch error:", err);
      setError(`Tidak dapat terhubung ke server (${API_URL || "same-origin"}). Pastikan server berjalan & VITE_API_URL di Vercel sudah benar.`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-page">
      <div className="orb orb-1" />
      <div className="orb orb-2" />
      <div className="orb orb-3" />

      <div className="auth-container animate-scale">
        <div className="auth-brand">
          <div className="auth-logo">
            <span className="logo-eye">🤝</span>
          </div>
          <h1 className="auth-title">Daftar Akun</h1>
          <p className="auth-subtitle">Bergabung dengan komunitas BANTU NETRA</p>
        </div>

        <form onSubmit={handleSubmit} className="auth-form" noValidate>
          {error && (
            <div className="auth-error animate-fade">
              <span>⚠️</span> {error}
            </div>
          )}

          <div className="form-group">
            <label className="form-label" htmlFor="reg-name">Nama Lengkap</label>
            <input
              id="reg-name"
              className="form-input"
              type="text"
              name="name"
              value={form.name}
              onChange={handleChange}
              placeholder="Masukkan nama lengkap"
              autoComplete="name"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-phone">Nomor Telepon</label>
            <input
              id="reg-phone"
              className="form-input"
              type="tel"
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="Contoh: 081234567890"
              autoComplete="tel"
              required
            />
          </div>

          <div className="form-group">
            <label className="form-label" htmlFor="reg-password">Password</label>
            <div className="input-wrap">
              <input
                id="reg-password"
                className="form-input"
                type={showPassword ? "text" : "password"}
                name="password"
                value={form.password}
                onChange={handleChange}
                placeholder="Buat password yang kuat"
                autoComplete="new-password"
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

          <div className="form-group">
            <label className="form-label">Pilih Peran Anda</label>
            <div className="role-cards">
              <button
                type="button"
                id="role-tunanetra"
                className={`role-card ${form.role === "TUNANETRA" ? "selected-tunanetra" : ""}`}
                onClick={() => selectRole("TUNANETRA")}
              >
                <span className="role-icon">🦯</span>
                <span className="role-name">Tunanetra</span>
                <span className="role-desc">Saya membutuhkan bantuan relawan</span>
              </button>
              <button
                type="button"
                id="role-relawan"
                className={`role-card ${form.role === "RELAWAN" ? "selected-relawan" : ""}`}
                onClick={() => selectRole("RELAWAN")}
              >
                <span className="role-icon">🙋</span>
                <span className="role-name">Relawan</span>
                <span className="role-desc">Saya ingin membantu tunanetra</span>
              </button>
            </div>
          </div>

          <button
            id="register-submit"
            type="submit"
            className="btn btn-primary btn-full auth-btn"
            disabled={loading}
          >
            {loading ? <><span className="spinner" /> Mendaftarkan...</> : "Buat Akun"}
          </button>
        </form>

        <p className="auth-footer">
          Sudah punya akun?{" "}
          <Link to="/login" className="auth-link">Masuk di sini</Link>
        </p>
      </div>
    </div>
  );
}
