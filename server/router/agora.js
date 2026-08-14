import { Router } from "express";
import pkg from "agora-token";
const { RtcTokenBuilder, RtcRole } = pkg;

const router = Router();

// GET /agora/rtc-token?channelName=room1&uid=12345
router.get("/rtc-token", (req, res) => {
  try {
    const { channelName, uid, role } = req.query;

    if (!channelName) {
      return res.status(400).json({ error: "channelName is required" });
    }

    const appId = process.env.AGORA_APP_ID;
    const appCertificate = process.env.AGORA_APP_CERTIFICATE;

    if (!appId || appId === "your_agora_app_id") {
      return res.status(400).json({
        error:
          "Agora APP_ID belum diatur di server/.env. Silakan isi terlebih dahulu dari console.agora.io.",
      });
    }

    const userRole =
      role === "subscriber" ? RtcRole.SUBSCRIBER : RtcRole.PUBLISHER;
    const userUid = uid ? parseInt(uid, 10) || 0 : 0;
    const expirationTimeInSeconds = 3600;
    const currentTimestamp = Math.floor(Date.now() / 1000);
    const privilegeExpiredTs = currentTimestamp + expirationTimeInSeconds;

    let token = null;
    if (appCertificate && appCertificate !== "your_agora_app_certificate") {
      try {
        token = RtcTokenBuilder.buildTokenWithUid(
          appId,
          appCertificate,
          channelName,
          userUid,
          userRole,
          privilegeExpiredTs
        );
      } catch (err) {
        console.warn("Agora token build warning:", err);
      }
    }

    return res.json({
      token,
      appId,
      channelName,
      uid: userUid,
      expiresIn: expirationTimeInSeconds,
    });
  } catch (error) {
    console.error("Error generating Agora token:", error);
    return res
      .status(500)
      .json({ error: "Failed to generate Agora RTC token" });
  }
});

export default router;
