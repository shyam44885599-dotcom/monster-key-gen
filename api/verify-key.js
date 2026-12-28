const {
  KEY_HOURS,
  getEnvConfig,
  generateKeyCode,
  buildFirebaseKeyPayload,
  sendJson
} = require("./_shared");

function isValidHashFormat(hash) {
  return typeof hash === "string" && /^[a-zA-Z0-9_-]{16,128}$/.test(hash);
}

async function verifyLinkvertiseHash(token, hash) {
  const url =
    "https://publisher.linkvertise.com/api/v1/anti_bypassing" +
    `?token=${encodeURIComponent(token)}&hash=${encodeURIComponent(hash)}`;

  const resp = await fetch(url, {
    method: "POST",
    headers: { Accept: "application/json, text/plain, */*" }
  });

  const rawText = (await resp.text()).trim();
  if (!resp.ok) {
    return { valid: false, reason: `Linkvertise API HTTP ${resp.status}: ${rawText}` };
  }

  if (rawText.toUpperCase() === "TRUE") {
    return { valid: true };
  }

  try {
    const parsed = JSON.parse(rawText);
    if (parsed === true || parsed?.status === true || String(parsed?.result).toUpperCase() === "TRUE") {
      return { valid: true };
    }
  } catch {
    // Plain text response already checked above
  }

  return {
    valid: false,
    reason: rawText === "FALSE"
      ? "Linkvertise hash expired or bypassed. Please start again."
      : `Verification failed: ${rawText || "UNKNOWN"}`
  };
}

let cachedAdminAuth = { idToken: "", expiresAt: 0 };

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

async function saveKeyToFirebase(cfg, keyStr, payload) {
  const authToken = await getFirebaseAuthToken(cfg);
  const authQuery = authToken ? `?auth=${encodeURIComponent(authToken)}` : "";
  const target = `${cfg.fbUrl}/keys/${encodeURIComponent(keyStr)}.json${authQuery}`;

  const resp = await fetch(target, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });

  if (!resp.ok) {
    if (resp.status === 401) {
      cachedAdminAuth = { idToken: "", expiresAt: 0 };
    }
    const errBody = await resp.text();
    throw new Error(`Firebase write failed (${resp.status}): ${errBody}`);
  }
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  let hash = req.query?.hash;
  if (!hash && req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      hash = body.hash;
    } catch {
      return sendJson(res, 400, { ok: false, error: "Invalid request JSON" });
    }
  }

  hash = typeof hash === "string" ? hash.trim() : "";
  if (!isValidHashFormat(hash)) {
    return sendJson(res, 400, {
      ok: false,
      error: "Missing or invalid Linkvertise verification hash. Complete the ad link first."
    });
  }

  const cfg = getEnvConfig();
  if (!cfg.lvToken) {
    return sendJson(res, 500, { ok: false, error: "Server missing LINKVERTISE_AUTH_TOKEN" });
  }

  try {
    const check = await verifyLinkvertiseHash(cfg.lvToken, hash);
    if (!check.valid) {
      return sendJson(res, 403, { ok: false, error: check.reason });
    }

    const nowMs = Date.now();
    const keyStr = generateKeyCode("MM6H");
    const payload = buildFirebaseKeyPayload(nowMs);

    await saveKeyToFirebase(cfg, keyStr, payload);

    return sendJson(res, 200, {
      ok: true,
      key: keyStr,
      hours: KEY_HOURS,
      deviceLimit: 1,
      expiresAt: payload.expiresAt
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err?.message || "Unexpected server error while creating key"
    });
  }
};
