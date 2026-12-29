const crypto = require("crypto");

const DEFAULT_FIREBASE_URL = "https://monster-mod-ad654-default-rtdb.firebaseio.com";
const DEFAULT_FIREBASE_API_KEY = "AIzaSyCkuEqUs5Oi0nUm2Je1Dq-9HpS02BBCSUk";

const KEY_HOURS = 6;
const KEY_DURATION_MS = KEY_HOURS * 60 * 60 * 1000;
const MIN_VPLINK_WAIT_MS = 10 * 1000;
const SESSION_TTL_MS = 30 * 60 * 1000;
const KEY_CHARSET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let cachedAdminAuth = { idToken: "", expiresAt: 0 };

function getEnvConfig() {
  const fbUrl = (process.env.FIREBASE_DB_URL || DEFAULT_FIREBASE_URL).replace(/\/+$/, "");
  const fbSecret = (process.env.FIREBASE_DB_SECRET || "").trim();
  const fbApiKey = (
    process.env.FIREBASE_API_KEY ||
    (fbSecret.startsWith("AIza") ? fbSecret : DEFAULT_FIREBASE_API_KEY)
  ).trim();
  const fbAdminEmail = (process.env.FIREBASE_ADMIN_EMAIL || "").trim();
  const fbAdminPass = (process.env.FIREBASE_ADMIN_PASSWORD || "").trim();
  const vplinkApiKey = (process.env.VPLINK_API_KEY || "").trim();
  const signingSecret = (
    process.env.TOKEN_SIGNING_SECRET ||
    `${vplinkApiKey}:${fbAdminPass || fbSecret || fbApiKey}:mm6h`
  ).trim();

  return {
    fbUrl,
    fbSecret,
    fbApiKey,
    fbAdminEmail,
    fbAdminPass,
    vplinkApiKey,
    signingSecret
  };
}

function getFirebaseAuthMode(cfg) {
  if (cfg.fbAdminEmail && cfg.fbAdminPass && cfg.fbApiKey) return "admin-login";
  if (cfg.fbSecret && !cfg.fbSecret.startsWith("AIza")) return "db-secret";
  return "public";
}

async function getFirebaseAuthToken(cfg) {
  if (cfg.fbAdminEmail && cfg.fbAdminPass && cfg.fbApiKey) {
    if (cachedAdminAuth.idToken && Date.now() < cachedAdminAuth.expiresAt - 60000) {
      return cachedAdminAuth.idToken;
    }

    const authUrl =
      "https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword" +
      `?key=${encodeURIComponent(cfg.fbApiKey)}`;

    const resp = await fetch(authUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: cfg.fbAdminEmail,
        password: cfg.fbAdminPass,
        returnSecureToken: true
      })
    });
    const data = await resp.json();
    if (!resp.ok || !data?.idToken) {
      throw new Error(`Firebase admin login failed: ${data?.error?.message || resp.status}`);
    }

    const expiresSec = Math.max(300, Number(data.expiresIn || 3600));
    cachedAdminAuth = {
      idToken: data.idToken,
      expiresAt: Date.now() + expiresSec * 1000
    };
    return data.idToken;
  }

  if (cfg.fbSecret && !cfg.fbSecret.startsWith("AIza")) {
    return cfg.fbSecret;
  }

  return "";
}

async function firebaseRequest(cfg, path, method = "GET", bodyObj = undefined, extraHeaders = {}) {
  const token = await getFirebaseAuthToken(cfg);
  const authQuery = token ? `?auth=${encodeURIComponent(token)}` : "";
  const url = `${cfg.fbUrl}${path}${authQuery}`;

  const headers = { ...extraHeaders };
  if (bodyObj !== undefined && !headers["Content-Type"]) {
    headers["Content-Type"] = "application/json";
  }

  const opts = { method, headers };
  if (bodyObj !== undefined) {
    opts.body = JSON.stringify(bodyObj);
  }

  const resp = await fetch(url, opts);
  const text = await resp.text();
  if (!resp.ok) {
    if (resp.status === 401) {
      cachedAdminAuth = { idToken: "", expiresAt: 0 };
      if (getFirebaseAuthMode(cfg) === "public") {
        const err = new Error("Firebase Permission denied: add FIREBASE_DB_SECRET (or FIREBASE_ADMIN_EMAIL + FIREBASE_ADMIN_PASSWORD) in Vercel Env Vars.");
        err.statusCode = 401;
        throw err;
      }
    }
    const err = new Error(`Firebase ${method} failed (${resp.status}): ${text}`);
    err.statusCode = resp.status;
    throw err;
  }

  return {
    data: text ? JSON.parse(text) : null,
    etag: resp.headers.get("etag") || ""
  };
}

function buildPendingSessionPayload(nowMs, expMs) {
  return {
    status: "PENDING",
    keyStatus: "PENDING",
    is_banned: true,
    active: false,
    blocked: true,
    deviceLimit: 1,
    unlimited: false,
    duration: "Session",
    durationValue: 0,
    durationUnit: "hours",
    expiresAt: expMs,
    createdBy: "vplink-session",
    iat: nowMs,
    used: false
  };
}

async function consumeVplinkSession(cfg, nonce) {
  const sessionPath = `/keys/_vp_${nonce}.json`;
  const { data, etag } = await firebaseRequest(cfg, sessionPath, "GET", undefined, {
    "X-Firebase-ETag": "true"
  });

  if (!data || data.used === true || data.createdBy !== "vplink-session" || !etag) {
    return false;
  }

  try {
    await firebaseRequest(cfg, sessionPath, "DELETE", undefined, {
      "If-Match": etag
    });
    return true;
  } catch (err) {
    if (err.statusCode === 412 || err.statusCode === 404) {
      return false;
    }
    throw err;
  }
}

function signSessionToken(payloadObj, signingSecret) {
  const encoded = Buffer.from(JSON.stringify(payloadObj)).toString("base64url");
  const sig = crypto
    .createHmac("sha256", signingSecret)
    .update(encoded)
    .digest("base64url");
  return `${encoded}.${sig}`;
}

function verifySessionToken(tokenStr, signingSecret) {
  if (typeof tokenStr !== "string" || !tokenStr.includes(".")) {
    return null;
  }
  const parts = tokenStr.split(".");
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;

  const expectedSig = crypto
    .createHmac("sha256", signingSecret)
    .update(encoded)
    .digest("base64url");

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8"));
    if (!parsed || typeof parsed.nonce !== "string" || !/^[a-f0-9]{16,64}$/.test(parsed.nonce)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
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
    createdBy: "vplink-free",
    // MonsterLoginCore.java compatibility fields
    active: true,
    blocked: false,
    expiry: expiryMs,
    max_devices: 1,
    redirect: false,
    redirect_url: "",
    note: "Free 6H Key (VPLink)",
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
  MIN_VPLINK_WAIT_MS,
  SESSION_TTL_MS,
  getEnvConfig,
  getFirebaseAuthMode,
  firebaseRequest,
  buildPendingSessionPayload,
  consumeVplinkSession,
  signSessionToken,
  verifySessionToken,
  generateKeyCode,
  buildFirebaseKeyPayload,
  sendJson
};
