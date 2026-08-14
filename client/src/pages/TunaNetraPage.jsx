import React, { useState, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { getSocket, registerSocketUser } from "../services/socket.js";
import { startRingtone, stopRingtone, playChime, unlockAudioContext } from "../services/sound.js";
import { reverseGeocode, renderMap } from "../services/maps.js";
import "./TunaNetraPage.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : "http://localhost:5000");
const GOOGLE_MAPS_KEY = import.meta.env.VITE_GOOGLE_MAPS_API_KEY || "";

export default function TunaNetraPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [calling, setCalling] = useState(false);
  const [callMessage, setCallMessage] = useState("");
  const [activeCallId, setActiveCallId] = useState(null);
  const [onlineRelawanCount, setOnlineRelawanCount] = useState(null);
  const [statusNotification, setStatusNotification] = useState("");

  // Physical Assistance Request States
  const [showPhysicalModal, setShowPhysicalModal] = useState(false);
  const [physicalLoading, setPhysicalLoading] = useState(false);
  const [gpsLocation, setGpsLocation] = useState({ lat: -6.175392, lng: 106.827153 }); // Default Jakarta
  const [addressText, setAddressText] = useState("Mendeteksi lokasi...");
  const [notesText, setNotesText] = useState("");
  const [physicalStatus, setPhysicalStatus] = useState(null); // null | PENDING | ACCEPTED | ARRIVED | COMPLETED
  const [assignedRelawan, setAssignedRelawan] = useState("");
  const [activePhysicalRequestId, setActivePhysicalRequestId] = useState(null);

  const mapRef = useRef(null);

  useEffect(() => {
    window.addEventListener("pointerdown", unlockAudioContext);
    window.addEventListener("keydown", unlockAudioContext);

    const token = localStorage.getItem("bantunetra_token");
    const raw = localStorage.getItem("bantunetra_user");
    let currentUser = null;

    if (raw) {
      currentUser = JSON.parse(raw);
      setUser(currentUser);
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
            localStorage.setItem("bantunetra_user", JSON.stringify(data.data));
            registerSocketUser(data.data);
          }
        })
        .catch((err) => console.error("Error fetching user profile:", err));

      fetch(`${API_URL}/relawan/online`, {
        headers: { Authorization: `Bearer ${token}` },
        credentials: "include",
      })
        .then((res) => res.json())
        .then((data) => {
          if (data?.success) {
            setOnlineRelawanCount(data.count ?? 0);
          }
        })
        .catch((err) => console.error("Error fetching online relawans:", err));
    }

    const socket = getSocket();
    if (currentUser) {
      registerSocketUser(currentUser);
    }

    const handleCountUpdate = ({ count }) => {
      setOnlineRelawanCount(count);
    };

    const handleCallInitiated = ({ callId, message }) => {
      setActiveCallId(callId);
      setCallMessage(message || "Memanggil relawan...");
      startRingtone();
    };

    const handleCallAccepted = ({ callId, relawanName, channelName }) => {
      stopRingtone();
      playChime("success");
      setCallMessage(`Diterima oleh relawan ${relawanName}! Menghubungkan video...`);

      setTimeout(() => {
        setCalling(false);
        navigate(`/call?channel=${encodeURIComponent(channelName)}&partner=${encodeURIComponent(relawanName)}`);
      }, 1000);
    };

    const handleCallNoRelawan = ({ message }) => {
      stopRingtone();
      playChime("error");
      setCalling(false);
      setStatusNotification(message || "Tidak ada relawan yang online.");
      setTimeout(() => setStatusNotification(""), 5000);
    };

    const handleCallRejected = ({ message }) => {
      stopRingtone();
      playChime("error");
      setCalling(false);
      setStatusNotification(message || "Relawan sedang sibuk. Silakan coba lagi.");
      setTimeout(() => setStatusNotification(""), 5000);
    };

    const handlePhysicalInitiated = ({ requestId, message }) => {
      setActivePhysicalRequestId(requestId);
      setPhysicalStatus("PENDING");
      playChime("success");
    };

    const handlePhysicalAccepted = ({ relawanName, message }) => {
      setPhysicalStatus("ACCEPTED");
      setAssignedRelawan(relawanName || "Relawan BANTU NETRA");
      playChime("success");
    };

    const handlePhysicalStatusChanged = ({ status, message }) => {
      setPhysicalStatus(status);
      playChime(status === "COMPLETED" ? "success" : "info");
      if (message) {
        setStatusNotification(message);
        setTimeout(() => setStatusNotification(""), 6000);
      }
    };

    socket.on("online-relawan-count", handleCountUpdate);
    socket.on("call-initiated", handleCallInitiated);
    socket.on("call-accepted", handleCallAccepted);
    socket.on("call-no-relawan", handleCallNoRelawan);
    socket.on("call-rejected", handleCallRejected);

    socket.on("physical-request-initiated", handlePhysicalInitiated);
    socket.on("physical-request-accepted", handlePhysicalAccepted);
    socket.on("physical-status-changed", handlePhysicalStatusChanged);

    return () => {
      stopRingtone();
      window.removeEventListener("pointerdown", unlockAudioContext);
      window.removeEventListener("keydown", unlockAudioContext);

      socket.off("online-relawan-count", handleCountUpdate);
      socket.off("call-initiated", handleCallInitiated);
      socket.off("call-accepted", handleCallAccepted);
      socket.off("call-no-relawan", handleCallNoRelawan);
      socket.off("call-rejected", handleCallRejected);
      socket.off("physical-request-initiated", handlePhysicalInitiated);
      socket.off("physical-request-accepted", handlePhysicalAccepted);
      socket.off("physical-status-changed", handlePhysicalStatusChanged);
    };
  }, [navigate]);

  useEffect(() => {
    if (showPhysicalModal && mapRef.current) {
      renderMap(mapRef.current, {
        lat: gpsLocation.lat,
        lng: gpsLocation.lng,
        title: user?.name ? `Lokasi ${user.name}` : "Lokasi Tunanetra",
        apiKey: GOOGLE_MAPS_KEY,
      });
    }
  }, [showPhysicalModal, gpsLocation, user]);

  const handleTeleponRelawan = () => {
    if (!user) return;
    playChime("success");
    setCalling(true);
    setCallMessage("Menghubungkan ke server...");
    setStatusNotification("");

    const socket = getSocket();
    socket.emit("call-relawan", {
      callerId: user.id,
      callerName: user.name,
    });
  };

  const handleCancelCall = () => {
    stopRingtone();
    setCalling(false);
    if (activeCallId) {
      const socket = getSocket();
      socket.emit("cancel-call", { callId: activeCallId });
    }
  };

  const handleOpenPanggilModal = () => {
    playChime("success");
    setShowPhysicalModal(true);
    setPhysicalLoading(true);
    setAddressText("Mendeteksi koordinat GPS lokasi Anda...");

    if ("geolocation" in navigator) {
      navigator.geolocation.getCurrentPosition(
        async (position) => {
          const lat = position.coords.latitude;
          const lng = position.coords.longitude;
          setGpsLocation({ lat, lng });

          const addr = await reverseGeocode(lat, lng, GOOGLE_MAPS_KEY);
          setAddressText(addr);
          setPhysicalLoading(false);
        },
        async (error) => {
          console.warn("Geolocation error/denied:", error);
          const fallbackLat = -6.175392;
          const fallbackLng = 106.827153;
          setGpsLocation({ lat: fallbackLat, lng: fallbackLng });
          const addr = await reverseGeocode(fallbackLat, fallbackLng, GOOGLE_MAPS_KEY);
          setAddressText(addr + " (Lokasi Default)");
          setPhysicalLoading(false);
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
      );
    } else {
      setPhysicalLoading(false);
      setAddressText("GPS tidak didukung di peramban ini.");
    }
  };

  const handleSendPhysicalRequest = () => {
    if (!user) return;
    playChime("success");
    setPhysicalStatus("PENDING");

    const socket = getSocket();
    socket.emit("request-physical-assistance", {
      callerId: user.id,
      callerName: user.name,
      lat: gpsLocation.lat,
      lng: gpsLocation.lng,
      address: addressText,
      notes: notesText,
    });
  };

  const handleCancelPhysicalRequest = () => {
    if (activePhysicalRequestId) {
      const socket = getSocket();
      socket.emit("cancel-physical-request", { requestId: activePhysicalRequestId });
    }
    setPhysicalStatus(null);
    setShowPhysicalModal(false);
  };

  const handleLogout = async () => {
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
    <div className="tn-page">
      {/* Header */}
      <header className="tn-header">
        <div className="tn-brand">
          <span className="tn-brand-icon">👁️</span>
          <span className="tn-brand-name">BANTU NETRA</span>
        </div>
        <div className="tn-header-right">
          {user && <span className="tn-user-name">Halo, {user.name}</span>}
          <button id="tn-logout" className="tn-logout-btn" onClick={handleLogout} title="Keluar">
            <span>🚪 KELUAR</span>
          </button>
        </div>
      </header>

      {/* Toast Notification */}
      {statusNotification && (
        <div className="tn-toast tn-toast-error animate-fade" style={{ background: "#2563EB", color: "#FFF", zIndex: 99999, fontSize: "1.2rem", padding: "18px 28px", fontWeight: "800" }}>
          ℹ️ {statusNotification}
        </div>
      )}

      {/* Video Call Outgoing Modal Overlay */}
      {calling && (
        <div className="tn-calling-overlay animate-fade" style={{
          position: "fixed",
          inset: 0,
          background: "rgba(9, 13, 22, 0.95)",
          backdropFilter: "blur(16px)",
          zIndex: 9999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "24px"
        }}>
          <div style={{
            background: "#0F172A",
            border: "4px solid #10B981",
            borderRadius: "32px",
            padding: "48px 32px",
            textAlign: "center",
            maxWidth: "480px",
            width: "100%",
            boxShadow: "0 25px 60px rgba(0, 0, 0, 0.8)",
            color: "#FFF"
          }}>
            <div style={{
              width: "120px",
              height: "120px",
              borderRadius: "50%",
              background: "#10B981",
              margin: "0 auto 28px",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              fontSize: "3.5rem",
              boxShadow: "0 0 40px rgba(16, 185, 129, 0.6)"
            }}>
              📞
            </div>

            <h2 style={{ color: "#FFF", fontSize: "2.2rem", fontWeight: "900", marginBottom: "12px", textTransform: "uppercase" }}>
              Memanggil Relawan
            </h2>
            <p style={{ color: "#CBD5E1", fontSize: "1.3rem", fontWeight: "600", marginBottom: "36px" }}>
              {callMessage}
            </p>

            <button
              onClick={handleCancelCall}
              style={{
                width: "100%",
                padding: "22px",
                borderRadius: "20px",
                background: "#DC2626",
                border: "3px solid #F87171",
                color: "#FFF",
                fontWeight: "900",
                fontSize: "1.5rem",
                cursor: "pointer",
                boxShadow: "0 10px 25px rgba(220, 38, 38, 0.5)"
              }}
            >
              ❌ BATALKAN PANGGILAN
            </button>
          </div>
        </div>
      )}

      {/* ─── Physical Request Modal Overlay ─── */}
      {showPhysicalModal && (
        <div className="tn-physical-overlay animate-fade" style={{
          position: "fixed",
          inset: 0,
          background: "rgba(9, 13, 22, 0.92)",
          backdropFilter: "blur(14px)",
          zIndex: 9998,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: "20px"
        }}>
          <div style={{
            background: "#0F172A",
            border: "4px solid #2563EB",
            borderRadius: "32px",
            padding: "32px 24px",
            maxWidth: "520px",
            width: "100%",
            boxShadow: "0 25px 60px rgba(0, 0, 0, 0.8)",
            color: "#FFF"
          }}>
            {/* Modal Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "12px" }}>
                <span style={{ fontSize: "2.2rem" }}>📍</span>
                <h2 style={{ fontSize: "1.8rem", fontWeight: "900", margin: 0, textTransform: "uppercase", color: "#60A5FA" }}>
                  Panggil ke Lokasi
                </h2>
              </div>
              <button
                onClick={() => setShowPhysicalModal(false)}
                style={{ background: "none", border: "none", color: "#F8FAFC", fontSize: "2.2rem", fontWeight: "900", cursor: "pointer", padding: "8px" }}
                aria-label="Tutup"
              >
                ✕
              </button>
            </div>

            {/* Map Preview Box Container */}
            <div style={{
              position: "relative",
              width: "100%",
              height: "220px",
              borderRadius: "20px",
              overflow: "hidden",
              background: "#020617",
              marginBottom: "16px",
              border: "2px solid rgba(255, 255, 255, 0.2)"
            }}>
              <div ref={mapRef} style={{ width: "100%", height: "100%" }} />

              {physicalLoading && (
                <div style={{
                  position: "absolute",
                  inset: 0,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  background: "rgba(15,23,42,0.85)",
                  zIndex: 10
                }}>
                  <span className="tn-btn-spinner" style={{ width: "32px", height: "32px" }} />
                  <span style={{ marginLeft: "12px", color: "#38BDF8", fontSize: "1.2rem", fontWeight: "700" }}>Mendeteksi GPS...</span>
                </div>
              )}
            </div>

            {/* Address Display Box */}
            <div style={{
              background: "#1E293B",
              padding: "16px 20px",
              borderRadius: "16px",
              marginBottom: "16px",
              border: "2px solid rgba(255,255,255,0.1)"
            }}>
              <div style={{ fontSize: "0.9rem", color: "#94A3B8", textTransform: "uppercase", fontWeight: "900", marginBottom: "6px" }}>
                📍 Lokasi Anda (GPS Presisi)
              </div>
              <div style={{ fontSize: "1.1rem", color: "#FFFFFF", fontWeight: "700", lineHeight: "1.4" }}>
                {addressText}
              </div>
            </div>

            {/* Notes Input */}
            <div style={{ marginBottom: "24px" }}>
              <label style={{ display: "block", fontSize: "1rem", color: "#E2E8F0", marginBottom: "8px", fontWeight: "800" }}>
                ✏️ Patokan Tambahan (Opsional)
              </label>
              <input
                type="text"
                placeholder="Misal: Di dekat Pos Satpam / Halte..."
                value={notesText}
                onChange={(e) => setNotesText(e.target.value)}
                disabled={physicalStatus !== null}
                style={{
                  width: "100%",
                  padding: "16px",
                  borderRadius: "14px",
                  background: "#1E293B",
                  border: "2px solid rgba(255,255,255,0.2)",
                  color: "#FFF",
                  fontSize: "1.1rem",
                  fontWeight: "600"
                }}
              />
            </div>

            {/* Dynamic Status Badges & Buttons */}
            {physicalStatus === null && (
              <button
                onClick={handleSendPhysicalRequest}
                disabled={physicalLoading}
                className="tn-giant-btn"
                style={{
                  background: "#2563EB",
                  borderColor: "#60A5FA",
                  padding: "22px",
                  fontSize: "1.5rem"
                }}
              >
                📍 KIRIM LOKASI SEKARANG
              </button>
            )}

            {physicalStatus === "PENDING" && (
              <div style={{ textAlign: "center" }}>
                <div style={{ background: "rgba(245, 158, 11, 0.2)", border: "2px solid #F59E0B", color: "#FBBF24", padding: "18px", borderRadius: "16px", marginBottom: "16px", fontSize: "1.2rem", fontWeight: "800" }}>
                  🟡 Mencari relawan fisik terdekat... Mohon tunggu.
                </div>
                <button
                  onClick={handleCancelPhysicalRequest}
                  style={{ width: "100%", padding: "18px", borderRadius: "16px", background: "#DC2626", border: "2px solid #F87171", color: "#FFF", fontWeight: "900", fontSize: "1.3rem", cursor: "pointer" }}
                >
                  ❌ BATALKAN PERMINTAAN
                </button>
              </div>
            )}

            {physicalStatus === "ACCEPTED" && (
              <div style={{ background: "rgba(16, 185, 129, 0.2)", border: "2px solid #10B981", color: "#34D399", padding: "20px", borderRadius: "18px", textAlign: "center", fontSize: "1.3rem", fontWeight: "900" }}>
                🟢 Relawan <strong>{assignedRelawan}</strong> telah menerima permintaan & sedang menuju lokasi Anda! 🏃‍♂️💨
              </div>
            )}

            {physicalStatus === "ARRIVED" && (
              <div style={{ background: "rgba(59, 130, 246, 0.25)", border: "2px solid #3B82F6", color: "#60A5FA", padding: "20px", borderRadius: "18px", textAlign: "center", fontSize: "1.4rem", fontWeight: "900" }}>
                🙋 Relawan telah TIBADI LOKASI Anda!
              </div>
            )}

            {physicalStatus === "COMPLETED" && (
              <div style={{ background: "rgba(16, 185, 129, 0.25)", border: "2px solid #10B981", color: "#34D399", padding: "20px", borderRadius: "18px", textAlign: "center", fontSize: "1.4rem", fontWeight: "900" }}>
                ✅ Bantuan fisik telah selesai diselesaikan. Terima kasih!
              </div>
            )}

          </div>
        </div>
      )}

      {/* ─── Main Screen: 2 Giant Accessible Touch Panels ─── */}
      <main className="tn-split">

        {/* Panel 1: TELEPON RELAWAN (VIDEO CALL) */}
        <button
          className="tn-panel tn-panel-left"
          onClick={handleTeleponRelawan}
          disabled={calling}
          aria-label="Telepon Relawan secara Video Call"
        >
          <div className="tn-panel-inner">
            <div className="tn-giant-icon">
              📞
            </div>

            <h1 className="tn-giant-title">
              TELEPON<br />RELAWAN
            </h1>

            {onlineRelawanCount !== null && (
              <div className="tn-giant-badge">
                {onlineRelawanCount > 0 ? `🟢 ${onlineRelawanCount} RELAWAN ONLINE` : "🟡 BELUM ADA RELAWAN ONLINE"}
              </div>
            )}

            <div className="tn-giant-btn">
              {calling ? (
                <>
                  <span className="tn-btn-spinner" style={{ width: "32px", height: "32px" }} />
                  MENGHUBUNGKAN...
                </>
              ) : (
                <>
                  📞 TELEPON SEKARANG
                </>
              )}
            </div>
          </div>
        </button>

        {/* Panel 2: PANGGIL RELAWAN FISIK (LOKASI) */}
        <button
          className="tn-panel tn-panel-right"
          onClick={handleOpenPanggilModal}
          aria-label="Panggil Relawan ke Lokasi Secara Fisik"
        >
          <div className="tn-panel-inner">
            <div className="tn-giant-icon">
              📍
            </div>

            <h1 className="tn-giant-title">
              PANGGIL<br />RELAWAN
            </h1>

            <div className="tn-giant-badge" style={{ background: "rgba(0,0,0,0.4)" }}>
              🚶‍♂️ RELAWAN DATANG KE LOKASI
            </div>

            <div className="tn-giant-btn" style={{ background: "rgba(255,255,255,0.25)" }}>
              📍 PANGGIL KE LOKASI
            </div>
          </div>
        </button>

      </main>
    </div>
  );
}
