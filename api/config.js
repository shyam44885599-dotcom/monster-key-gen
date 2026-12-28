const { KEY_HOURS, getEnvConfig, sendJson } = require("./_shared");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    return sendJson(res, 405, { ok: false, error: "Method not allowed" });
  }

  const { lvUid, lvDirectUrl } = getEnvConfig();
  return sendJson(res, 200, {
    ok: true,
    userId: lvUid,
    directUrl: lvDirectUrl,
    hours: KEY_HOURS,
    deviceLimit: 1
  });
};
