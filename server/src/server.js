import 'dotenv/config';
import mongoose from 'mongoose';
import { connectDatabase } from './config/database.js';
import { createApp } from './app.js';

const { PORT = 5000, MONGODB_URI, JWT_SECRET, CLIENT_URL } = process.env;
if (!MONGODB_URI || !JWT_SECRET || !CLIENT_URL) {
  console.error('Missing environment variables. See server/.env.example');
  process.exit(1);
}

const app = createApp(CLIENT_URL);
let server;

async function shutdown(signal) {
  console.log(`Received ${signal}, shutting down gracefully...`);
  if (server) {
    server.closeAllConnections?.();
    await new Promise((resolve) => server.close(resolve));
  }
  await mongoose.disconnect();
  process.exit(0);
}

process.on('SIGTERM', () => shutdown('SIGTERM'));
process.on('SIGINT', () => shutdown('SIGINT'));

connectDatabase(MONGODB_URI)
  .then(() => {
    server = app.listen(PORT, () => console.log(`API listening on ${PORT}`));
  })
  .catch((err) => {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  });
