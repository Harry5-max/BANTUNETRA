import React, { useState, useEffect, useRef, useCallback } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import AgoraRTC from "agora-rtc-sdk-ng";
import { getSocket } from "../services/socket.js";
import { stopRingtone, playChime } from "../services/sound.js";
import "./CallPage.css";

const API_URL =
  import.meta.env.VITE_API_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:5000`
    : "http://localhost:5000");
const DEFAULT_CHANNEL = "bantunetra-room";

export default function CallPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const channelName = searchParams.get("channel") || DEFAULT_CHANNEL;
  const partnerName = searchParams.get("partner") || "";

  const [user] = useState(() => {
    const raw = localStorage.getItem("bantunetra_user");
    return raw ? JSON.parse(raw) : null;
  });

  // Call state
  const [callStatus, setCallStatus] = useState("connecting"); // connecting | active | ended | error
  const [callDuration, setCallDuration] = useState(0);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isSpeakerOff, setIsSpeakerOff] = useState(false);
  const [remoteUser, setRemoteUser] = useState(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [isFullscreen, setIsFullscreen] = useState(false);

  // Agora refs
  const clientRef = useRef(null);
  const localTracksRef = useRef({ audio: null, video: null });
  const timerRef = useRef(null);
  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  // Format duration
  const formatDuration = (secs) => {
    const m = Math.floor(secs / 60).toString().padStart(2, "0");
    const s = (secs % 60).toString().padStart(2, "0");
    return `${m}:${s}`;
  };

  // Start timer
  const startTimer = useCallback(() => {
    if (!timerRef.current) {
      timerRef.current = setInterval(() => {
        setCallDuration((prev) => prev + 1);
      }, 1000);
    }
  }, []);

  // Join Agora channel
  const joinChannel = useCallback(async () => {
    stopRingtone();
    try {
      const token = localStorage.getItem("bantunetra_token");
      if (!token) {
        throw new Error("Sesi login berakhir. Silakan login kembali.");
      }
      const uid = Math.floor(Math.random() * 100000);

      // Fetch token from server
      const res = await fetch(
        `${API_URL}/agora/rtc-token?channelName=${encodeURIComponent(channelName)}&uid=${uid}`,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || data.message || "Gagal mendapatkan token Agora");
      }

      const { token: agoraToken, appId } = data;

      // Create client
      const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });
      clientRef.current = client;

      // Handle remote user events
      client.on("user-published", async (remUser, mediaType) => {
        await client.subscribe(remUser, mediaType);
        setRemoteUser(remUser);
        if (mediaType === "video") {
          setTimeout(() => {
            if (remoteVideoRef.current) {
              remUser.videoTrack?.play(remoteVideoRef.current);
            }
          }, 100);
        }
        if (mediaType === "audio") {
          remUser.audioTrack?.play();
        }
        setCallStatus("active");
        startTimer();
      });

      client.on("user-unpublished", (remUser, mediaType) => {
        if (mediaType === "video") {
          setRemoteUser((prev) => (prev?.uid === remUser.uid ? null : prev));
        }
      });

      client.on("user-left", () => {
        setRemoteUser(null);
        setCallStatus("ended");
        clearInterval(timerRef.current);
        playChime("error");
      });

      // Join channel
      await client.join(appId, channelName, agoraToken, uid);

      // Create local tracks with graceful fallback
      let audioTrack = null;
      let videoTrack = null;

      try {
        const tracks = await AgoraRTC.createMicrophoneAndCameraTracks(
          {},
          { encoderConfig: "720p_2" }
        );
        audioTrack = tracks[0];
        videoTrack = tracks[1];
      } catch (trackErr) {
        console.warn("Track gabungan gagal, mencoba fallback terpisah...", trackErr);

        try {
          audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
        } catch (aErr) {
          console.error("Gagal membuat audio track:", aErr);
        }

        try {
          videoTrack = await AgoraRTC.createCameraVideoTrack({ encoderConfig: "720p_2" });
        } catch (vErr) {
          console.warn("Kamera tidak dapat diakses:", vErr);
          setIsCameraOff(true);
        }

        if (!audioTrack && !videoTrack) {
          const isDeviceInUse =
            trackErr?.code === "NOT_READABLE" ||
            trackErr?.name === "NotReadableError" ||
            (trackErr?.message && trackErr.message.includes("Device in use"));

          if (isDeviceInUse) {
            throw new Error(
              "Kamera atau mikrofon sedang digunakan oleh aplikasi lain. Silakan tutup aplikasi/tab lain lalu coba lagi."
            );
          }
          throw trackErr;
        }
      }

      localTracksRef.current = { audio: audioTrack, video: videoTrack };

      if (videoTrack) {
        setTimeout(() => {
          if (localVideoRef.current) {
            videoTrack.play(localVideoRef.current);
          }
        }, 100);
      }

      const tracksToPublish = [audioTrack, videoTrack].filter(Boolean);
      if (tracksToPublish.length > 0) {
        await client.publish(tracksToPublish);
      }

      setCallStatus("active");
      startTimer();
    } catch (err) {
      console.error("Agora join error:", err);
      setErrorMsg(err.message || "Gagal terhubung ke video call.");
      setCallStatus("error");
    }
  }, [channelName, startTimer]);

  useEffect(() => {
    joinChannel();

    // Socket signaling listener for call end
    const socket = getSocket();
    const handleSocketCallEnded = () => {
      setCallStatus("ended");
      playChime("error");
      cleanup();
    };

    socket.on("call-ended", handleSocketCallEnded);

    return () => {
      cleanup();
      socket.off("call-ended", handleSocketCallEnded);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const cleanup = async () => {
    clearInterval(timerRef.current);
    const { audio, video } = localTracksRef.current;
    audio?.stop();
    audio?.close();
    video?.stop();
    video?.close();
    if (clientRef.current) {
      await clientRef.current.leave().catch(() => {});
    }
  };

  const handleEndCall = async () => {
    setCallStatus("ended");
    playChime("error");

    // Emit socket event so partner ends call as well
    const socket = getSocket();
    socket.emit("end-call", { channelName });

    await cleanup();
    const role = user?.role;
    setTimeout(() => {
      if (role === "TUNANETRA") navigate("/tunanetra");
      else if (role === "RELAWAN") navigate("/relawan");
      else navigate("/login");
    }, 1500);
  };

  const toggleMute = () => {
    const audio = localTracksRef.current.audio;
    if (!audio) return;
    if (isMuted) {
      audio.setMuted(false);
    } else {
      audio.setMuted(true);
    }
    setIsMuted((prev) => !prev);
  };

  const toggleCamera = () => {
    const video = localTracksRef.current.video;
    if (!video) return;
    if (isCameraOff) {
      video.setMuted(false);
    } else {
      video.setMuted(true);
    }
    setIsCameraOff((prev) => !prev);
  };

  const toggleSpeaker = () => {
    setIsSpeakerOff((prev) => !prev);
  };

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen?.();
      setIsFullscreen(false);
    }
  };

  return (
    <div className="call-page">
      <div className="call-bg-mesh" />

      {/* Connecting State */}
      {callStatus === "connecting" && (
        <div className="call-overlay-state animate-fade">
          <div className="call-state-card">
            <div className="call-connecting-ring">
              <div className="cr-ring cr-ring-1" />
              <div className="cr-ring cr-ring-2" />
              <div className="cr-ring cr-ring-3" />
              <div className="cr-icon">📞</div>
            </div>
            <h2 className="call-state-title">Menghubungkan...</h2>
            <p className="call-state-desc">
              {partnerName ? `Menghubungkan dengan ${partnerName}` : "Menyambungkan ke sesi video call..."}
            </p>
            <div className="call-dots">
              <span /><span /><span />
            </div>
            <button className="call-end-early-btn" onClick={handleEndCall}>
              Batalkan
            </button>
          </div>
        </div>
      )}

      {/* Error State */}
      {callStatus === "error" && (
        <div className="call-overlay-state animate-fade">
          <div className="call-state-card call-state-error">
            <div className="call-error-icon">⚠️</div>
            <h2 className="call-state-title">Koneksi Gagal</h2>
            <p className="call-state-desc">{errorMsg}</p>
            <p className="call-state-hint">Pastikan server berjalan dan izin kamera/mikrofon sudah diberikan.</p>
            <button
              className="call-back-btn"
              onClick={() => {
                const role = user?.role;
                if (role === "TUNANETRA") navigate("/tunanetra");
                else if (role === "RELAWAN") navigate("/relawan");
                else navigate("/login");
              }}
            >
              ← Kembali
            </button>
          </div>
        </div>
      )}

      {/* Ended State */}
      {callStatus === "ended" && (
        <div className="call-overlay-state animate-fade">
          <div className="call-state-card call-state-ended">
            <div className="call-ended-icon">✅</div>
            <h2 className="call-state-title">Panggilan Selesai</h2>
            <p className="call-state-desc">
              Durasi: <strong>{formatDuration(callDuration)}</strong>
            </p>
            <p className="call-state-desc">Terima kasih telah menggunakan BANTU NETRA.</p>
            <div className="call-ended-loader" />
          </div>
        </div>
      )}

      {/* Active Call UI */}
      <div className={`call-arena ${callStatus !== "active" && callStatus !== "connecting" ? "call-arena-hidden" : ""}`}>
        {/* Remote Video (Fullscreen) */}
        <div className="call-remote-video-wrap" ref={remoteVideoRef}>
          {!remoteUser && callStatus === "active" && (
            <div className="call-remote-placeholder">
              <div className="call-remote-avatar">
                {user?.role === "TUNANETRA" ? "🙋" : "🦯"}
              </div>
              <p>{partnerName ? `Menunggu video dari ${partnerName}...` : "Menunggu video pihak lain..."}</p>
            </div>
          )}
        </div>

        {/* Local Video (Picture-in-Picture) */}
        <div className={`call-local-pip ${isCameraOff ? "pip-hidden" : ""}`}>
          <div className="call-local-video-wrap" ref={localVideoRef} />
          {isCameraOff && (
            <div className="pip-camera-off">
              <span>📷</span>
            </div>
          )}
          <div className="pip-label">Anda</div>
        </div>

        {/* Top HUD */}
        <div className="call-hud-top">
          <div className="call-brand-mini">
            <span>👁️</span>
            <span>BANTU NETRA</span>
          </div>
          <div className="call-hud-center">
            {callStatus === "active" && (
              <div className="call-live-badge">
                <span className="live-dot" />
                LIVE · {formatDuration(callDuration)}
              </div>
            )}
          </div>
          <button
            className="call-fullscreen-btn"
            onClick={toggleFullscreen}
            title="Layar Penuh"
          >
            {isFullscreen ? (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 0 2-2h3M3 16h3a2 2 0 0 0 2 2v3" />
              </svg>
            ) : (
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
              </svg>
            )}
          </button>
        </div>

        {/* Bottom Controls */}
        <div className="call-controls">
          <div className="call-controls-row">

            {/* Mute */}
            <button
              className={`call-ctrl-btn ${isMuted ? "ctrl-btn-active" : ""}`}
              onClick={toggleMute}
              title={isMuted ? "Aktifkan Mikrofon" : "Matikan Mikrofon"}
            >
              <div className="ctrl-btn-inner">
                {isMuted ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="1" y1="1" x2="23" y2="23" /><path d="M9 9v3a3 3 0 0 0 5.12 2.12M15 9.34V4a3 3 0 0 0-5.94-.6" /><path d="M17 16.95A7 7 0 0 1 5 12v-2m14 0v2a7 7 0 0 1-.11 1.23" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 1a3 3 0 0 0-3 3v8a3 3 0 0 0 6 0V4a3 3 0 0 0-3-3z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="23" /><line x1="8" y1="23" x2="16" y2="23" />
                  </svg>
                )}
              </div>
              <span className="ctrl-btn-label">{isMuted ? "Bisu" : "Mikrofon"}</span>
            </button>

            {/* Camera */}
            <button
              className={`call-ctrl-btn ${isCameraOff ? "ctrl-btn-active" : ""}`}
              onClick={toggleCamera}
              title={isCameraOff ? "Aktifkan Kamera" : "Matikan Kamera"}
            >
              <div className="ctrl-btn-inner">
                {isCameraOff ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M16 16v1a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2h2m5.66 0H14a2 2 0 0 1 2 2v3.34l1 1L23 7v10" /><line x1="1" y1="1" x2="23" y2="23" />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="23 7 16 12 23 17 23 7" /><rect x="1" y="5" width="15" height="14" rx="2" ry="2" />
                  </svg>
                )}
              </div>
              <span className="ctrl-btn-label">{isCameraOff ? "Kamera Off" : "Kamera"}</span>
            </button>

            {/* END CALL */}
            <button
              id="btn-end-call"
              className="call-ctrl-btn ctrl-btn-end"
              onClick={handleEndCall}
              title="Akhiri Panggilan"
            >
              <div className="ctrl-btn-inner ctrl-inner-end">
                <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M10.68 13.31a16 16 0 0 0 3.41 2.6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7 2 2 0 0 1 1.72 2v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.42 19.42 0 0 1 4.69 12 19.79 19.79 0 0 1 1.6 3.38 2 2 0 0 1 3.58 1.2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L7.91 8.27" />
                  <line x1="23" y1="1" x2="1" y2="23" />
                </svg>
              </div>
              <span className="ctrl-btn-label">Akhiri</span>
            </button>

            {/* Speaker */}
            <button
              className={`call-ctrl-btn ${isSpeakerOff ? "ctrl-btn-active" : ""}`}
              onClick={toggleSpeaker}
              title={isSpeakerOff ? "Aktifkan Suara" : "Matikan Suara"}
            >
              <div className="ctrl-btn-inner">
                {isSpeakerOff ? (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><line x1="23" y1="9" x2="17" y2="15" /><line x1="17" y1="9" x2="23" y2="15" />
                  </svg>
                ) : (
                  <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14" />
                  </svg>
                )}
              </div>
              <span className="ctrl-btn-label">{isSpeakerOff ? "Suara Off" : "Pengeras"}</span>
            </button>

            {/* Flip Camera */}
            <button
              className="call-ctrl-btn"
              title="Balik Kamera"
              onClick={() => {
                // flip camera action
              }}
            >
              <div className="ctrl-btn-inner">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M1 4v6h6" /><path d="M3.51 15a9 9 0 1 0 .49-3.79" />
                </svg>
              </div>
              <span className="ctrl-btn-label">Balik</span>
            </button>

          </div>
        </div>
      </div>
    </div>
  );
}
