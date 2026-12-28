const { KEY_HOURS, getEnvConfig, getFirebaseAuthMode, sendJson } = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  const cfg = getEnvConfig();
  return sendJson(res, 200, {
    ok: true,
    provider: "vplink",
    vplinkReady: Boolean(cfg.vplinkApiKey),
    hours: KEY_HOURS,
    deviceLimit: 1,
    firebaseAuthMode: getFirebaseAuthMode(cfg)
  });
};
