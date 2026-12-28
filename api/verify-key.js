const {
  KEY_HOURS,
  MIN_VPLINK_WAIT_MS,
  getEnvConfig,
  firebaseRequest,
  verifySessionToken,
  generateKeyCode,
  buildFirebaseKeyPayload,
  sendJson
} = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  let token = req.query?.token;
  if (!token && req.method === "POST") {
    try {
      const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : (req.body || {});
      token = body.token;
    } catch {
      return sendJson(res, 400, { ok: false, error: "Invalid request JSON" });
    }
  }

  token = typeof token === "string" ? token.trim() : "";
  const cfg = getEnvConfig();
  const payload = verifySessionToken(token, cfg.signingSecret);
  if (!payload) {
    return sendJson(res, 403, {
      ok: false,
      error: "Invalid or tampered verification token. Please start again from Home."
    });
  }

  const nowMs = Date.now();
  if (nowMs > Number(payload.exp || 0)) {
    return sendJson(res, 403, {
      ok: false,
      error: "Verification link expired (30 min limit). Please start again."
    });
  }

  const elapsedMs = nowMs - Number(payload.iat || 0);
  if (elapsedMs < MIN_VPLINK_WAIT_MS) {
    return sendJson(res, 403, {
      ok: false,
      error: "Verification completed too quickly (anti-bypass active). Please pass VPLink normally."
    });
  }

  try {
    const sessionPath = `/shortener_sessions/${payload.nonce}.json`;
    const sessionData = await firebaseRequest(cfg, sessionPath, "GET");

    if (!sessionData || sessionData.used === true) {
      return sendJson(res, 403, {
        ok: false,
        error: "This verification session was already used or does not exist."
      });
    }

    const keyStr = generateKeyCode("MM6H");
    const keyPayload = buildFirebaseKeyPayload(nowMs);

    // Mark session used before saving key to block concurrent replay requests
    await firebaseRequest(cfg, sessionPath, "PATCH", {
      used: true,
      usedAt: nowMs,
      key: keyStr
    });

    await firebaseRequest(cfg, `/keys/${encodeURIComponent(keyStr)}.json`, "PUT", keyPayload);

    return sendJson(res, 200, {
      ok: true,
      key: keyStr,
      hours: KEY_HOURS,
      deviceLimit: 1,
      expiresAt: keyPayload.expiresAt
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err?.message || "Unexpected server error while creating key"
    });
  }
};
