import 'dotenv/config';
import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { initAuth } from './config/auth.js';
import { createApp } from './app.js';
async function start() {
    await connectDatabase();
    initAuth();
    const app = createApp();
    const server = app.listen(env.PORT, () => {
        console.log(`[fixmate-server] API listening on http://localhost:${env.PORT}`);
    });
    const shutdown = async (signal) => {
        console.log(`[fixmate-server] Received ${signal}, shutting down...`);
        server.close(async () => {
            await disconnectDatabase();
            process.exit(0);
        });
    };
    process.on('SIGINT', () => void shutdown('SIGINT'));
    process.on('SIGTERM', () => void shutdown('SIGTERM'));
}
start().catch((err) => {
    console.error('[fixmate-server] Fatal startup error:', err);
    process.exit(1);
});
