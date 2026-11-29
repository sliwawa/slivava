const express = require("express");
const Database = require("better-sqlite3");
const crypto = require("crypto");
const path = require("path");

const app = express();
const db = new Database(process.env.DB_FILE || "slivy.db");
const PORT = process.env.PORT || 3000;
const IP_SECRET = process.env.IP_HASH_SECRET;

if (!IP_SECRET) {
  console.error("Set IP_HASH_SECRET to a long random secret before starting.");
  process.exit(1);
}

// If deploying behind a trusted reverse proxy, configure this for your host.
// Do not blindly trust arbitrary forwarded headers on a public server.
app.set("trust proxy", 1);
app.use(express.json({ limit: "10kb" }));
app.use(express.static(path.join(__dirname, "public")));

db.exec(`
  CREATE TABLE IF NOT EXISTS slivy (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    ip_hash TEXT NOT NULL UNIQUE,
    created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP
  );
`);

function getClientIp(req) {
  return req.ip || req.socket.remoteAddress || "unknown";
}
function hashIp(ip) {
  return crypto.createHmac("sha256", IP_SECRET).update(ip).digest("hex");
}

app.get("/api/count", (req, res) => {
  const row = db.prepare("SELECT COUNT(*) AS count FROM slivy").get();
  res.json({ count: row.count });
});

app.post("/api/join", (req, res) => {
  const ipHash = hashIp(getClientIp(req));
  try {
    db.prepare("INSERT INTO slivy (ip_hash) VALUES (?)").run(ipHash);
    const row = db.prepare("SELECT COUNT(*) AS count FROM slivy").get();
    res.status(201).json({ ok: true, count: row.count });
  } catch (error) {
    if (String(error.code).startsWith("SQLITE_CONSTRAINT")) {
      const row = db.prepare("SELECT COUNT(*) AS count FROM slivy").get();
      return res.status(409).json({
        ok: false,
        alreadyJoined: true,
        count: row.count,
        message: "с этого IP уже нажимали"
      });
    }
    console.error(error);
    res.status(500).json({ ok: false, message: "что-то сломалось на сервере" });
  }
});

app.listen(PORT, () => console.log(`Slivava is running on port ${PORT}`));
