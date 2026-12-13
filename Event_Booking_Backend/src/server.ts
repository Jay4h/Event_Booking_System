import "dotenv/config";
import mongoose from "mongoose";
import { createApp } from "./app.js";
import { env } from "./config/env.js";

async function start() {
  // Fail fast at startup rather than on the first login.
  void env.jwtSecret;

  if (env.mongoUri) {
    await mongoose.connect(env.mongoUri);
    console.log("Connected to MongoDB");
  } else {
    console.warn("MONGODB_URI is not set; starting without a database connection");
  }

  createApp().listen(env.port, () => {
    console.log(`Server listening on http://localhost:${env.port}`);
  });
}

start().catch((err) => {
  console.error("Failed to start server", err);
  process.exit(1);
});
