const crypto = require("crypto");

const DEFAULT_FIREBASE_URL = "https://config-zoon-default-rtdb.firebaseio.com";
const DEFAULT_FIREBASE_API_KEY = "AIzaSyCffxXHPuA7SG75YrxHJLA4NSwYZ2MvLJ8";
const DEFAULT_LINKVERTISE_UID = "11571064";
const DEFAULT_LINKVERTISE_TOKEN =
  "6be6e602121ae8d18a8db6be50423c6d1602a657c6279fd951ec004d37383b5e";
const DEFAULT_LINKVERTISE_POST_URL = "https://direct-link.net/11571064/IAjDlnMUuwOG";

const KEY_HOURS = 6;
const KEY_DURATION_MS = KEY_HOURS * 60 * 60 * 1000;
const KEY_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function getEnvConfig() {
  const fbUrl = (process.env.FIREBASE_DB_URL || DEFAULT_FIREBASE_URL).replace(/\/+$/, "");
  const fbSecret = (process.env.FIREBASE_DB_SECRET || "").trim();
  const fbApiKey = (
    process.env.FIREBASE_API_KEY ||
    (fbSecret.startsWith("AIza") ? fbSecret : DEFAULT_FIREBASE_API_KEY)
  ).trim();
  const fbAdminEmail = (process.env.FIREBASE_ADMIN_EMAIL || "").trim();
  const fbAdminPass = (process.env.FIREBASE_ADMIN_PASSWORD || "").trim();
  const lvUid = (process.env.LINKVERTISE_USER_ID || DEFAULT_LINKVERTISE_UID).trim();
  const lvToken = (process.env.LINKVERTISE_AUTH_TOKEN || DEFAULT_LINKVERTISE_TOKEN).trim();
  const lvDirectUrl = (process.env.LINKVERTISE_POST_URL || DEFAULT_LINKVERTISE_POST_URL).trim();
  return { fbUrl, fbSecret, fbApiKey, fbAdminEmail, fbAdminPass, lvUid, lvToken, lvDirectUrl };
}

function getFirebaseAuthMode(cfg) {
  if (cfg.fbAdminEmail && cfg.fbAdminPass && cfg.fbApiKey) return "admin-login";
  if (cfg.fbSecret && !cfg.fbSecret.startsWith("AIza")) return "db-secret";
  return "public";
}

function generateKeyCode(prefix = "MM6H") {
  const segment = (len) => {
    const bytes = crypto.randomBytes(len);
    let out = "";
    for (let i = 0; i < len; i++) {
      out += KEY_CHARSET[bytes[i] % KEY_CHARSET.length];
    }
    return out;
  };
  return `${prefix}-${segment(4)}-${segment(4)}-${segment(4)}`;
}

function buildFirebaseKeyPayload(nowMs) {
  const expiryMs = nowMs + KEY_DURATION_MS;
  return {
    // Firebase Rules & Admin Panel fields
    status: "ACTIVE",
    keyStatus: "ACTIVE",
    is_banned: false,
    deviceLimit: 1,
    unlimited: false,
    duration: "6 Hours",
    durationValue: KEY_HOURS,
    durationUnit: "hours",
    expiresAt: expiryMs,
    createdBy: "linkvertise-free",
    // MonsterLoginCore.java compatibility fields
    active: true,
    blocked: false,
    expiry: expiryMs,
    max_devices: 1,
    redirect: false,
    redirect_url: "",
    note: "Free 6H Key (Linkvertise Anti-Bypass)",
    created_at: nowMs
  };
}

function sendJson(res, statusCode, body) {
  res.statusCode = statusCode;
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.end(JSON.stringify(body));
}

module.exports = {
  KEY_HOURS,
  KEY_DURATION_MS,
  getEnvConfig,
  getFirebaseAuthMode,
  generateKeyCode,
  buildFirebaseKeyPayload,
  sendJson
};
