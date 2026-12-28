const crypto = require("crypto");
const {
  SESSION_TTL_MS,
  getEnvConfig,
  firebaseRequest,
  signSessionToken,
  sendJson
} = require("./_shared");

function resolveBaseOrigin(req) {
  const proto = String(req.headers["x-forwarded-proto"] || "https").split(",")[0].trim();
  const host = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim();
  if (!host) {
    throw new Error("Unable to resolve request host");
  }
  return `${proto}://${host}`;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST" && req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  const cfg = getEnvConfig();
  if (!cfg.vplinkApiKey) {
    return sendJson(res, 500, { ok: false, error: "Server missing VPLINK_API_KEY" });
  }

  try {
    const now = Date.now();
    const nonce = crypto.randomBytes(12).toString("hex");
    const tokenPayload = {
      nonce,
      iat: now,
      exp: now + SESSION_TTL_MS
    };
    const signedToken = signSessionToken(tokenPayload, cfg.signingSecret);

    // Record session in Firebase so every VPLink completion can only mint 1 key
    await firebaseRequest(cfg, `/shortener_sessions/${nonce}.json`, "PUT", {
      iat: now,
      exp: tokenPayload.exp,
      used: false,
      provider: "vplink"
    });

    const origin = resolveBaseOrigin(req);
    const callbackUrl = `${origin}/claim?token=${encodeURIComponent(signedToken)}`;
    const vpEndpoint =
      `https://vplink.in/api?api=${encodeURIComponent(cfg.vplinkApiKey)}` +
      `&url=${encodeURIComponent(callbackUrl)}`;

    const vpResp = await fetch(vpEndpoint, {
      method: "GET",
      headers: { Accept: "application/json, text/plain, */*" }
    });
    const vpData = await vpResp.json();

    if (!vpResp.ok || vpData?.status !== "success" || !vpData?.shortenedUrl) {
      throw new Error(
        vpData?.message || `VPLink API error (${vpResp.status})`
      );
    }

    return sendJson(res, 200, {
      ok: true,
      shortUrl: vpData.shortenedUrl
    });
  } catch (err) {
    return sendJson(res, 500, {
      ok: false,
      error: err?.message || "Failed to create VPLink verification link"
    });
  }
};
