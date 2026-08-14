import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getSocket, registerSocketUser } from "../services/socket.js";
import { startRingtone, stopRingtone, playChime, unlockAudioContext } from "../services/sound.js";
import { renderMap } from "../services/maps.js";
import "./RelawanPage.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : "http://localhost:5000");
const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

export default function RelawanPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [isOnline, setIsOnline] = useState(false);
  const [loading, setLoading] = useState(false);

  // Video Call State
  const [hasCall, setHasCall] = useState(false);
  const [incomingCallData, setIncomingCallData] = useState(null);

  // Physical Request State
  const [hasPhysicalReq, setHasPhysicalReq] = useState(false);
  const [incomingPhysicalData, setIncomingPhysicalData] = useState(null);
  const [activeMission, setActiveMission] = useState(null); // Active physical mission object

  const [notificationMsg, setNotificationMsg] = useState("");
  const [onlineDuration, setOnlineDuration] = useState(0);
  const timerRef = useRef(null);

  const reqMapRef = useRef(null);
  const missionMapRef = useRef(null);

  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudioContext);
    window.addEventListener("keydown", unlockAudioContext);

    if ("Notification" in window && Notification.permission === "default") {
      Notification.requestPermission();
    }

    const token = localStorage.getItem("bantunetra_token");
    const raw = localStorage.getItem("bantunetra_user");
    let currentUser = null;

    if (raw) {
      currentUser = JSON.parse(raw);
      setUser(currentUser);
      setIsOnline(currentUser.is_online ?? false);
    }

    if (token) {
      fetch(`${API_URL}/user/me`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      })
        .then((res) => {
          if (res.status === 401 || res.status === 403) {
            localStorage.removeItem("bantunetra_token");
            localStorage.removeItem("bantunetra_user");
            navigate("/login");
            return null;
          }
          return res.json();
        })
        .then((data) => {
          if (data?.success && data?.data) {
            setUser(data.data);
            setIsOnline(data.data.is_online ?? false);
            localStorage.setItem("bantunetra_user", JSON.stringify(data.data));
            registerSocketUser(data.data);
          }
        })
        .catch((err) => console.error("Error fetching user profile:", err));
    }

    // Socket Event Handling
    const socket = getSocket();
    if (currentUser) {
      registerSocketUser(currentUser);
    }

    const handleIncomingCall = (callInfo) => {
      console.log("[Relawan] Incoming video call received:", callInfo);
      setIncomingCallData(callInfo);
      setHasCall(true);
      startRingtone();

      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("📞 Video Call Masuk - BANTU NETRA", {
            body: `${callInfo.callerName || "Pengguna Tunanetra"} membutuhkan bantuan Anda!`,
          });
        } catch (e) { /* ignore */ }
      }
    };

    const handleCallTakenByOther = ({ takenBy }) => {
      stopRingtone();
      setHasCall(false);
      setIncomingCallData(null);
      setNotificationMsg(`Panggilan video telah dijawab oleh relawan ${takenBy}.`);
      setTimeout(() => setNotificationMsg(""), 4000);
    };

    const handleCallCancelled = () => {
      stopRingtone();
      setHasCall(false);
      setIncomingCallData(null);
      setNotificationMsg("Panggilan video dibatalkan.");
      setTimeout(() => setNotificationMsg(""), 4000);
    };

    // Physical Request Socket Handlers
    const handleIncomingPhysicalRequest = (physReqData) => {
      console.log("[Relawan] Incoming physical request received:", physReqData);
      setIncomingPhysicalData(physReqData);
      setHasPhysicalReq(true);
      startRingtone();

      if ("Notification" in window && Notification.permission === "granted") {
        try {
          new Notification("📌 Permintaan Bantuan Fisik Baru!", {
            body: `${physReqData.callerName || "Tunanetra"} meminta bantuan fisik di ${physReqData.address || "lokasi"}`,
          });
        } catch (e) { /* ignore */ }
      }
    };

    const handlePhysicalTaken = ({ takenBy }) => {
      stopRingtone();
      setHasPhysicalReq(false);
      setIncomingPhysicalData(null);
      setNotificationMsg(`Permintaan bantuan fisik telah diambil oleh ${takenBy}.`);
      setTimeout(() => setNotificationMsg(""), 4000);
    };

    const handlePhysicalCancelled = () => {
      stopRingtone();
      setHasPhysicalReq(false);
      setIncomingPhysicalData(null);
      setNotificationMsg("Permintaan bantuan fisik dibatalkan.");
      setTimeout(() => setNotificationMsg(""), 4000);
    };

    const handlePhysicalStatusChanged = ({ requestId, status }) => {
      if (activeMission && activeMission.requestId === requestId) {
        if (status === "COMPLETED" || status === "CANCELLED") {
          setActiveMission(null);
          setNotificationMsg(status === "COMPLETED" ? "Misi bantuan fisik selesai! Terima kasih. 🎉" : "Misi dibatalkan.");
          setTimeout(() => setNotificationMsg(""), 5000);
        } else {
          setActiveMission((prev) => (prev ? { ...prev, status } : null));
        }
      }
    };

    socket.on("incoming-call", handleIncomingCall);
    socket.on("call-taken-by-other", handleCallTakenByOther);
    socket.on("call-cancelled", handleCallCancelled);

    socket.on("incoming-physical-request", handleIncomingPhysicalRequest);
    socket.on("physical-request-taken", handlePhysicalTaken);
    socket.on("physical-request-cancelled", handlePhysicalCancelled);
    socket.on("physical-status-changed", handlePhysicalStatusChanged);

    return () => {
      stopRingtone();
      window.removeEventListener("pointerdown", unlockAudioContext);
      window.removeEventListener("keydown", unlockAudioContext);

      socket.off("incoming-call", handleIncomingCall);
      socket.off("call-taken-by-other", handleCallTakenByOther);
      socket.off("call-cancelled", handleCallCancelled);
      socket.off("incoming-physical-request", handleIncomingPhysicalRequest);
      socket.off("physical-request-taken", handlePhysicalTaken);
      socket.off("physical-request-cancelled", handlePhysicalCancelled);
      socket.off("physical-status-changed", handlePhysicalStatusChanged);
    };
  }, [navigate, activeMission]);

  // Online duration timer
  useEffect(() => {
    if (isOnline) {
      timerRef.current = setInterval(() => {
        setOnlineDuration((prev) => prev + 1);
      }, 1000);
    } else {
      clearInterval(timerRef.current);
      setOnlineDuration(0);
    }
    return () => clearInterval(timerRef.current);
  }, [isOnline]);

  // Render Map for Incoming Physical Request Modal
  useEffect(() => {
    if (hasPhysicalReq && incomingPhysicalData && reqMapRef.current) {
      renderMap(reqMapRef.current, {
        lat: incomingPhysicalData.lat,
        lng: incomingPhysicalData.lng,
        title: `Lokasi ${incomingPhysicalData.callerName}`,
        apiKey: GOOGLE_MAPS_KEY,
      });
    }
  }, [hasPhysicalReq, incomingPhysicalData]);

  // Render Map for Active Mission Card
  useEffect(() => {
    if (activeMission && missionMapRef.current) {
      renderMap(missionMapRef.current, {
        lat: activeMission.lat,
        lng: activeMission.lng,
        title: `Navigasi ke ${activeMission.callerName}`,
        apiKey: GOOGLE_MAPS_KEY,
      });
    }
  }, [activeMission]);

  const formatDuration = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return h > 0 ? `${h}:${m}:${s}` : `${m}:${s}`;
  };

  const toggleStatus = async () => {
    setLoading(true);
    const newStatus = !isOnline;

    try {
      const token = localStorage.getItem("bantunetra_token");
      const res = await fetch(`${API_URL}/relawan/status`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${token}`,
        },
        credentials: "include",
        body: JSON.stringify({ is_online: newStatus }),
      });
      const data = await res.json();

      if (res.ok && data?.data) {
        setIsOnline(newStatus);
        const updated = { ...user, ...data.data, is_online: newStatus };
        setUser(updated);
        localStorage.setItem("bantunetra_user", JSON.stringify(updated));

        const socket = getSocket();
        socket.emit("update-relawan-status", { is_online: newStatus });
      }
    } catch (err) {
      console.error("Toggle status error:", err);
    } finally {
      setLoading(false);
    }
  };

  // Accept Video Call
  const handleAcceptCall = () => {
    stopRingtone();
    playChime("success");
    setHasCall(false);

    if (incomingCallData) {
      const socket = getSocket();
      socket.emit("accept-call", {
        callId: incomingCallData.callId,
        relawanId: user?.id,
        relawanName: user?.name,
      });

      navigate(`/call?channel=${encodeURIComponent(incomingCallData.channelName)}&partner=${encodeURIComponent(incomingCallData.callerName)}`);
    } else {
      navigate("/call");
    }
  };

  const handleRejectCall = () => {
    stopRingtone();
    setHasCall(false);

    if (incomingCallData) {
      const socket = getSocket();
      socket.emit("reject-call", {
        callId: incomingCallData.callId,
        relawanId: user?.id,
      });
      setIncomingCallData(null);
    }
  };

  // Accept Physical Assistance Request
  const handleAcceptPhysicalRequest = () => {
    stopRingtone();
    playChime("success");
    setHasPhysicalReq(false);

    if (incomingPhysicalData) {
      const socket = getSocket();
      socket.emit("accept-physical-request", {
        requestId: incomingPhysicalData.requestId,
        relawanId: user?.id,
        relawanName: user?.name,
      });

      setActiveMission({
        ...incomingPhysicalData,
        status: "ACCEPTED",
      });
      setIncomingPhysicalData(null);
    }
  };

  const handleIgnorePhysicalRequest = () => {
    stopRingtone();
    setHasPhysicalReq(false);
    setIncomingPhysicalData(null);
  };

  // Update Mission Status (ARRIVED / COMPLETED)
  const handleUpdateMissionStatus = (newStatus) => {
    if (!activeMission) return;
    playChime("success");

    const socket = getSocket();
    socket.emit("update-physical-status", {
      requestId: activeMission.requestId,
      status: newStatus,
    });

    if (newStatus === "COMPLETED") {
      setActiveMission(null);
      setNotificationMsg("Bantuan fisik telah selesai diselesaikan. Terima kasih atas dedikasi Anda! 🌟");
      setTimeout(() => setNotificationMsg(""), 6000);
    } else {
      setActiveMission((prev) => (prev ? { ...prev, status: newStatus } : null));
    }
  };

  const handleLogout = async () => {
    stopRingtone();
    try {
      const token = localStorage.getItem("bantunetra_token");
      if (token) {
        await fetch(`${API_URL}/user/logout`, {
          method: "POST",
          credentials: "include",
          headers: { Authorization: `Bearer ${token}` },
        });
      }
    } catch { /* ignore */ }
    localStorage.removeItem("bantunetra_token");
    localStorage.removeItem("bantunetra_user");
    navigate("/login");
  };

  return (
    <div className="rv-page">
      <div className="rv-bg-orb rv-bg-orb-1" />
      <div className="rv-bg-orb rv-bg-orb-2" />

      {/* Toast Notification */}
      {notificationMsg && (
        <div className="tn-toast animate-fade" style={{ background: "#3B82F6", color: "#FFF", zIndex: 99999 }}>
          ℹ️ {notificationMsg}
        </div>
      )}

      {/* ─── Video Call Incoming Overlay ─── */}
      {hasCall && (
        <div className="rv-incoming-overlay animate-fade">
          <div className="rv-incoming-card animate-scale">
            <div className="rv-incoming-ring">
              <div className="rv-ring rv-ring-1" />
              <div className="rv-ring rv-ring-2" />
              <div className="rv-ring rv-ring-3" />
              <div className="rv-incoming-icon">📞</div>
            </div>
            <h2 className="rv-incoming-title">Video Call Masuk!</h2>
            <p className="rv-incoming-subtitle">Tunanetra membutuhkan bantuan visual Anda</p>
            <div className="rv-incoming-caller">
              <span className="rv-caller-avatar">🦯</span>
              <div>
                <p className="rv-caller-label">{incomingCallData?.callerName || "Pengguna Tunanetra"}</p>
                <p className="rv-caller-sub">Meminta Video Call...</p>
              </div>
            </div>
            <div className="rv-incoming-actions">
              <button id="btn-reject-call" className="rv-call-btn rv-btn-reject" onClick={handleRejectCall}>
                ✕ Tolak
              </button>
              <button id="btn-accept-call" className="rv-call-btn rv-btn-accept" onClick={handleAcceptCall}>
                📞 Terima
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Physical Request Incoming Overlay (Google Maps) ─── */}
      {hasPhysicalReq && (
        <div className="rv-incoming-overlay animate-fade">
          <div className="rv-incoming-card animate-scale" style={{ maxWidth: "480px" }}>
            <div className="rv-incoming-ring" style={{ background: "#2563EB" }}>
              <div className="rv-ring rv-ring-1" />
              <div className="rv-ring rv-ring-2" />
              <div className="rv-incoming-icon">📌</div>
            </div>
            <h2 className="rv-incoming-title" style={{ color: "#60A5FA" }}>Permintaan Bantuan Fisik!</h2>
            <p className="rv-incoming-subtitle">Tunanetra meminta Anda datang ke lokasi secara fisik</p>

            <div className="rv-incoming-caller" style={{ background: "#0F172A", padding: "14px", borderRadius: "12px", textAlign: "left", marginBottom: "12px" }}>
              <span className="rv-caller-avatar">🦯</span>
              <div>
                <p className="rv-caller-label" style={{ color: "#FFF", fontWeight: "700" }}>{incomingPhysicalData?.callerName || "Pengguna Tunanetra"}</p>
                <p className="rv-caller-sub" style={{ color: "#94A3B8", fontSize: "0.85rem" }}>📍 {incomingPhysicalData?.address}</p>
                {incomingPhysicalData?.notes && (
                  <p style={{ color: "#F59E0B", fontSize: "0.8rem", marginTop: "4px" }}>✏️ "{incomingPhysicalData.notes}"</p>
                )}
              </div>
            </div>

            {/* Map Preview in Modal */}
            <div style={{ width: "100%", height: "160px", borderRadius: "12px", overflow: "hidden", marginBottom: "16px" }} ref={reqMapRef} />

            <div className="rv-incoming-actions">
              <button className="rv-call-btn rv-btn-reject" onClick={handleIgnorePhysicalRequest}>
                ✕ Abaikan
              </button>
              <button className="rv-call-btn rv-btn-accept" style={{ background: "#2563EB" }} onClick={handleAcceptPhysicalRequest}>
                🏃 Terima & Berangkat
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Header ─── */}
      <header className="rv-header">
        <div className="rv-brand">
          <div className="rv-brand-logo">
            <span>👁️</span>
          </div>
          <span className="rv-brand-name">BANTU NETRA</span>
        </div>
        <div className="rv-header-right">
          <div className={`badge ${isOnline ? "badge-online" : "badge-offline"}`}>
            <span className="badge-dot" />
            {isOnline ? "Online" : "Offline"}
          </div>
          <button id="rv-logout" className="rv-logout-btn" onClick={handleLogout}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <polyline points="16 17 21 12 16 7" />
              <line x1="21" y1="12" x2="9" y2="12" />
            </svg>
            <span className="rv-logout-text">Keluar</span>
          </button>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="rv-main">

        {/* Active Physical Mission Card (If Relawan accepted a physical request) */}
        {activeMission && (
          <div className="glass-card animate-fade" style={{ background: "linear-gradient(135deg, #1E293B, #0F172A)", border: "2px solid #3B82F6", padding: "20px", marginBottom: "24px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px" }}>
                <span style={{ fontSize: "1.8rem" }}>🚶‍♂️</span>
                <div>
                  <h3 style={{ color: "#60A5FA", fontSize: "1.2rem", margin: 0, fontWeight: "700" }}>
                    Misi Bantuan Fisik Aktif
                  </h3>
                  <p style={{ color: "#94A3B8", fontSize: "0.85rem", margin: 0 }}>
                    Menuju ke lokasi {activeMission.callerName}
                  </p>
                </div>
              </div>
              <a
                href={`https://www.google.com/maps/dir/?api=1&destination=${activeMission.lat},${activeMission.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                style={{
                  background: "#2563EB",
                  color: "#FFF",
                  padding: "8px 14px",
                  borderRadius: "10px",
                  textDecoration: "none",
                  fontWeight: "700",
                  fontSize: "0.85rem",
                  display: "flex",
                  alignItems: "center",
                  gap: "6px"
                }}
              >
                🗺️ Buka Rute Google Maps ↗
              </a>
            </div>

            {/* Address & Notes */}
            <div style={{ background: "rgba(15, 23, 42, 0.6)", padding: "12px 16px", borderRadius: "12px", marginBottom: "14px" }}>
              <p style={{ color: "#FFF", margin: "0 0 4px 0", fontSize: "0.95rem" }}>📍 <strong>Tujuan:</strong> {activeMission.address}</p>
              {activeMission.notes && <p style={{ color: "#FBBF24", margin: 0, fontSize: "0.85rem" }}>✏️ <strong>Catatan:</strong> {activeMission.notes}</p>}
            </div>

            {/* Mission Google Map View */}
            <div style={{ width: "100%", height: "200px", borderRadius: "12px", overflow: "hidden", marginBottom: "16px" }} ref={missionMapRef} />

            {/* Mission Action Buttons */}
            <div style={{ display: "flex", gap: "12px" }}>
              {activeMission.status === "ACCEPTED" && (
                <button
                  onClick={() => handleUpdateMissionStatus("ARRIVED")}
                  style={{ flex: 1, padding: "14px", borderRadius: "12px", background: "#3B82F6", color: "#FFF", border: "none", fontWeight: "700", fontSize: "1rem", cursor: "pointer" }}
                >
                  🙋 Saya Sudah Tiba di Lokasi
                </button>
              )}
              {(activeMission.status === "ARRIVED" || activeMission.status === "ACCEPTED") && (
                <button
                  onClick={() => handleUpdateMissionStatus("COMPLETED")}
                  style={{ flex: 1, padding: "14px", borderRadius: "12px", background: "#10B981", color: "#FFF", border: "none", fontWeight: "700", fontSize: "1rem", cursor: "pointer" }}
                >
                  ✅ Selesai Membantu
                </button>
              )}
            </div>
          </div>
        )}

        {/* Welcome Card */}
        <div className="rv-welcome-card glass-card animate-fade">
          <div className="rv-welcome-left">
            <div className="rv-avatar">
              {user?.name?.[0]?.toUpperCase() ?? "R"}
            </div>
            <div>
              <p className="rv-welcome-label">Selamat datang,</p>
              <h2 className="rv-welcome-name">{user?.name ?? "Relawan"}</h2>
              <div className="badge badge-role" style={{ marginTop: "8px" }}>
                <span>🙋</span> Relawan Aktif
              </div>
            </div>
          </div>
          {isOnline && (
            <div className="rv-online-timer">
              <div className="rv-timer-label">Durasi Online</div>
              <div className="rv-timer-value">{formatDuration(onlineDuration)}</div>
            </div>
          )}
        </div>

        {/* Status Toggle Card */}
        <div className={`rv-status-card glass-card animate-fade ${isOnline ? "rv-card-online" : "rv-card-offline"}`}>
          <div className="rv-status-header">
            <div className="rv-status-icon-wrap">
              {isOnline ? (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.6 3.38 2 2 0 0 1 3.58 1.2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 8.27a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 14.92z" />
                </svg>
              ) : (
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.69 12 19.79 19.79 0 0 1 1.6 3.38 2 2 0 0 1 3.58 1.2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 8.27a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 14.92z" />
                  <line x1="1" y1="1" x2="23" y2="23" />
                </svg>
              )}
            </div>
            <div className="rv-status-info">
              <h3 className="rv-status-label">Status Ketersediaan</h3>
              <p className="rv-status-desc">
                {isOnline
                  ? "🟢 Anda sedang online. Siap menerima panggilan video & bantuan fisik."
                  : "⚫ Anda sedang offline. Aktifkan untuk membantu."}
              </p>
            </div>
            {/* Toggle Switch */}
            <button
              id="toggle-status"
              className={`rv-toggle ${isOnline ? "rv-toggle-on" : ""}`}
              onClick={toggleStatus}
              disabled={loading}
              aria-label={isOnline ? "Set Offline" : "Set Online"}
            >
              <span className="rv-toggle-knob">
                {loading ? <span className="rv-mini-spinner" /> : (isOnline ? "✓" : "")}
              </span>
            </button>
          </div>

          <div className="rv-status-divider" />

          {/* CTA button */}
          <button
            id="btn-toggle-status-main"
            className={`btn btn-full ${isOnline ? "btn-danger" : "btn-green"}`}
            onClick={toggleStatus}
            disabled={loading}
            style={{ height: "56px", fontSize: "1.05rem" }}
          >
            {loading ? (
              <><span className="spinner" /> Memproses...</>
            ) : isOnline ? (
              <><span>⏸</span> Set Offline — Istirahat</>
            ) : (
              <><span>▶</span> Set Online — Mulai Membantu!</>
            )}
          </button>
        </div>

        {/* Stats Row */}
        <div className="rv-stats-row">
          <div className="rv-stat-card glass-card">
            <div className="rv-stat-icon">📞</div>
            <div className="rv-stat-value">0</div>
            <div className="rv-stat-label">Panggilan Hari Ini</div>
          </div>
          <div className="rv-stat-card glass-card">
            <div className="rv-stat-icon">⭐</div>
            <div className="rv-stat-value">5.0</div>
            <div className="rv-stat-label">Rating Anda</div>
          </div>
          <div className="rv-stat-card glass-card">
            <div className="rv-stat-icon">🤝</div>
            <div className="rv-stat-value">0</div>
            <div className="rv-stat-label">Total Bantuan</div>
          </div>
        </div>

        {/* Info Cards */}
        <div className="rv-info-grid">
          <div className="rv-info-card glass-card">
            <div className="rv-info-icon">📱</div>
            <div className="rv-info-content">
              <h4>Cara Kerja</h4>
              <p>Aktifkan status online, lalu tunggu panggilan video atau permintaan bantuan fisik langsung ke lokasi tunanetra.</p>
            </div>
          </div>
          <div className="rv-info-card glass-card">
            <div className="rv-info-icon">🎯</div>
            <div className="rv-info-content">
              <h4>Misi Anda</h4>
              <p>Bantu tunanetra secara online (Video Call) maupun fisik (Navigasi lokasi) sesuai kebutuhan mereka.</p>
            </div>
          </div>
        </div>

        {/* Tips Banner */}
        <div className="rv-tips-banner glass-card">
          <div className="rv-tips-icon">💡</div>
          <div className="rv-tips-content">
            <h4>Tips Relawan</h4>
            <p>Pastikan GPS di HP/perangkat Anda aktif agar rute navigasi Google Maps menuju lokasi tunanetra lebih akurat.</p>
          </div>
        </div>

      </main>
    </div>
  );
}
