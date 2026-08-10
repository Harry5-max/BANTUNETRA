import React, { useState, useEffect, useRef } from "react";
import AgoraRTC from "agora-rtc-sdk-ng";
import { Mic, MicOff, Video, VideoOff, PhoneOff, Users } from "lucide-react";
import "./App.css";

// Create Agora Client instance
const client = AgoraRTC.createClient({ mode: "rtc", codec: "vp8" });

export default function App() {
  const [joined, setJoined] = useState(false);
  const [channelName, setChannelName] = useState("BantuNetra-Room");
  const [localAudioTrack, setLocalAudioTrack] = useState(null);
  const [localVideoTrack, setLocalVideoTrack] = useState(null);
  const [remoteUsers, setRemoteUsers] = useState([]);
  
  // Media Controls State
  const [isAudioMuted, setIsAudioMuted] = useState(false);
  const [isVideoMuted, setIsVideoMuted] = useState(false);

  const localVideoRef = useRef(null);

  // 1. Join Video Call
  const handleJoin = async () => {
    try {
      // Fetch dynamic RTC Token from Backend (Port 5000)
      const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000";
      const response = await fetch(`${API_URL}/agora/rtc-token?channelName=${encodeURIComponent(channelName)}`);
      const data = await response.json();

      if (!response.ok) {
        alert(data.error || `Server returned error (${response.status})`);
        return;
      }
      if (!data.token) {
        alert("Agora token missing in server response. Make sure AGORA_APP_ID and AGORA_APP_CERTIFICATE are set in server/.env");
        return;
      }

      // Initialize Camera & Microphone
      const audioTrack = await AgoraRTC.createMicrophoneAudioTrack();
      const videoTrack = await AgoraRTC.createCameraVideoTrack();

      setLocalAudioTrack(audioTrack);
      setLocalVideoTrack(videoTrack);

      // Register Remote User Event Listeners
      client.on("user-published", async (user, mediaType) => {
        await client.subscribe(user, mediaType);
        if (mediaType === "video") {
          setRemoteUsers((prev) => {
            if (!prev.find((u) => u.uid === user.uid)) {
              return [...prev, user];
            }
            return prev;
          });
        }
        if (mediaType === "audio") {
          user.audioTrack?.play();
        }
      });

      client.on("user-unpublished", (user) => {
        setRemoteUsers((prev) => prev.filter((u) => u.uid !== user.uid));
      });

      client.on("user-left", (user) => {
        setRemoteUsers((prev) => prev.filter((u) => u.uid !== user.uid));
      });

      // Join Channel using Server Token & App ID
      await client.join(data.appId, data.channelName, data.token, data.uid);
      await client.publish([audioTrack, videoTrack]);

      setJoined(true);
    } catch (err) {
      console.error("Failed to join call:", err);
      alert("Error starting call: " + err.message);
    }
  };

  // Play local video stream
  useEffect(() => {
    if (joined && localVideoTrack && localVideoRef.current) {
      localVideoTrack.play(localVideoRef.current);
    }
  }, [joined, localVideoTrack]);

  // Leave Video Call
  const handleLeave = async () => {
    if (localAudioTrack) {
      localAudioTrack.close();
      setLocalAudioTrack(null);
    }
    if (localVideoTrack) {
      localVideoTrack.close();
      setLocalVideoTrack(null);
    }

    await client.leave();
    setJoined(false);
    setRemoteUsers([]);
    setIsAudioMuted(false);
    setIsVideoMuted(false);
  };

  // Toggle Mute Audio
  const toggleAudio = async () => {
    if (localAudioTrack) {
      await localAudioTrack.setEnabled(isAudioMuted);
      setIsAudioMuted(!isAudioMuted);
    }
  };

  // Toggle Mute Video
  const toggleVideo = async () => {
    if (localVideoTrack) {
      await localVideoTrack.setEnabled(isVideoMuted);
      setIsVideoMuted(!isVideoMuted);
    }
  };

  return (
    <div className="app-container">
      <header className="header">
        <h1>BantuNetra Video Call</h1>
        {joined && (
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <Users size={18} color="#94a3b8" />
            <span style={{ color: "#94a3b8" }}>{remoteUsers.length + 1} Active</span>
          </div>
        )}
      </header>

      {!joined ? (
        <div className="join-card">
          <h3>Join Call Room</h3>
          <div className="input-group">
            <label>Room Name</label>
            <input
              type="text"
              value={channelName}
              onChange={(e) => setChannelName(e.target.value)}
              placeholder="e.g. BantuNetra-Room"
            />
          </div>
          <button className="btn-primary" onClick={handleJoin}>
            Start Video Call
          </button>
        </div>
      ) : (
        <>
          <div className="video-grid">
            {/* Local View */}
            <div className="video-card">
              <div ref={localVideoRef} className="video-container"></div>
              <div className="user-badge">You (Local)</div>
            </div>

            {/* Remote Views */}
            {remoteUsers.map((user) => (
              <RemoteUserCard key={user.uid} user={user} />
            ))}
          </div>

          {/* Call Controls */}
          <div className="controls-bar">
            <button
              className={`control-btn ${isAudioMuted ? "active-off" : ""}`}
              onClick={toggleAudio}
              title={isAudioMuted ? "Unmute Audio" : "Mute Audio"}
            >
              {isAudioMuted ? <MicOff size={20} /> : <Mic size={20} />}
            </button>

            <button
              className={`control-btn ${isVideoMuted ? "active-off" : ""}`}
              onClick={toggleVideo}
              title={isVideoMuted ? "Turn On Camera" : "Turn Off Camera"}
            >
              {isVideoMuted ? <VideoOff size={20} /> : <Video size={20} />}
            </button>

            <button className="control-btn btn-end" onClick={handleLeave} title="End Call">
              <PhoneOff size={20} />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

// Subcomponent for rendering remote user stream
function RemoteUserCard({ user }) {
  const remoteRef = useRef(null);

  useEffect(() => {
    if (user.videoTrack && remoteRef.current) {
      user.videoTrack.play(remoteRef.current);
    }
  }, [user]);

  return (
    <div className="video-card">
      <div ref={remoteRef} className="video-container"></div>
      <div className="user-badge">User #{user.uid}</div>
    </div>
  );
}
