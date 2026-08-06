// config/connection.js
import dotenv from "dotenv";
import pg from "pg";
const { Client } = pg;

dotenv.config();

const client = new Client({
  user: process.env.DB_USER,
  password: process.env.DB_PASS,
  host: process.env.DB_HOST,
  port: process.env.DB_PORT || 5432,
  database: process.env.DB_DATA,
});

const connecttodb = async () => {
  try {
    await client.connect();
    const result = await client.query("SELECT NOW() as current_time");
    console.log(`Connected to the database: ${result.rows[0].current_time}`);
  } catch (error) {
    console.error("Database connection error:", error);
  }
};

export { client, connecttodb };
