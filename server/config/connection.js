// config/connection.js
import dotenv from "dotenv";
import pg from "pg";
import { drizzle } from "drizzle-orm/node-postgres";
import * as schema from "../db/schema.js";

const { Pool } = pg;

dotenv.config();

const pool = new Pool({
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT) || 5432,
  database: process.env.DB_DATA,
});

const db = drizzle(pool, { schema });

const connecttodb = async () => {
  try {
    const client = await pool.connect();
    const result = await client.query("SELECT NOW() as current_time");
    client.release();
    console.log(`Connected to the database via Drizzle: ${result.rows[0].current_time}`);
  } catch (error) {
    console.error("Database connection error:", error);
  }
};

export { db, pool as client, connecttodb };

