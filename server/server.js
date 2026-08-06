//server.js

import "dotenv/config";
import app from "./app.js";
import { connecttodb } from "./config/connection.js"; // Cukup import di sini sekali saja

app.get("/", (req, res) => {
  res.send("Server is active");
});

app.listen(process.env.PORT || 5000, async () => {
  try {
    await connecttodb(); // Langsung panggil fungsinya di sini
    console.log(`Server is running on port ${process.env.PORT || 5000}`);
  } catch (error) {
    console.error("Error starting server:", error);
  }
});
