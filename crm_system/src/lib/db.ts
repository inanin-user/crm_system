// lib/db.ts
import mysql from "mysql2/promise";

const HK_OFFSET = "+08:00"; // Hong Kong has no DST, so a fixed offset is safe

declare global {
  // eslint-disable-next-line no-var
  var __dbPool: mysql.Pool | undefined;
}

function createPool() {
  const pool = mysql.createPool({
    host: process.env.MYSQL_HOST,
    port: Number(process.env.MYSQL_PORT) || 3306,
    user: process.env.MYSQL_USER,
    password: process.env.MYSQL_PASSWORD,
    database: process.env.MYSQL_DATABASE,
    charset: "utf8mb4",
    dateStrings: true,
    connectionLimit: Number(process.env.MYSQL_POOL_SIZE) || 5,
    timezone: HK_OFFSET,
  });

  pool.pool.on("connection", (conn) => {
    conn.query(`SET time_zone = '${HK_OFFSET}'`, (err) => {
      if (err) console.error("[db] failed to set session time_zone", err);
    });
  });

  return pool;
}

export const db = (globalThis.__dbPool ??= createPool());