import mysql from "mysql2/promise";
import { readFileSync } from "node:fs";

const sslCaPath = process.env["DB_SSL_CA_PATH"];

const pool = mysql.createPool({
  host: process.env["DB_HOST"],
  port: Number(process.env["DB_PORT"] || 3306),
  user: process.env["DB_USER"],
  password: process.env["DB_PASSWORD"],
  database: process.env["DB_NAME"],
  ...(sslCaPath
    ? {
        ssl: {
          ca: readFileSync(sslCaPath),
          rejectUnauthorized: true,
        },
      }
    : {}),
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
});

export default pool;
