
const express = require("express");
const { Pool } = require("pg");
const crypto = require("crypto");
const path = require("path");

const app = express();
const port = process.env.PORT || 3000;

if (!process.env.DATABASE_URL || !process.env.IP_HASH_SECRET) {
  console.error("Нужно задать DATABASE_URL и IP_HASH_SECRET");
  process.exit(1);
}

app.set("trust proxy", 1);
app.use(express.json());
app.use(express.static(path.join(__dirname, "public")));

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

async function initializeDatabase() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS votes (
      id BIGSERIAL PRIMARY KEY,
      ip_hash TEXT NOT NULL UNIQUE,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `);
}

function hashIp(ip) {
  return crypto.createHmac("sha256", process.env.IP_HASH_SECRET)
    .update(ip || "unknown")
    .digest("hex");
}

app.get("/api/count", async (_req, res) => {
  try {
    const result = await pool.query("SELECT COUNT(*)::int AS count FROM votes");
    res.json({ count: result.rows[0].count });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось получить счетчик" });
  }
});

app.post("/api/join", async (req, res) => {
  try {
    const ip = (req.get("cf-connecting-ip") || req.ip || req.socket.remoteAddress || "unknown").trim();
    const result = await pool.query(
      "INSERT INTO votes (ip_hash) VALUES ($1) ON CONFLICT (ip_hash) DO NOTHING RETURNING id",
      [hashIp(ip)]
    );
    const count = await pool.query("SELECT COUNT(*)::int AS count FROM votes");
    res.json({
      joined: result.rowCount === 1,
      count: count.rows[0].count
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Не удалось сохранить голос" });
  }
});

app.get("*", (_req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

initializeDatabase()
  .then(() => app.listen(port, () => console.log(`Сайт запущен на порту ${port}`)))
  .catch(error => {
    console.error("Не удалось подключиться к Neon:", error);
    process.exit(1);
  });

process.on("SIGTERM", async () => {
  await pool.end();
  process.exit(0);
});
