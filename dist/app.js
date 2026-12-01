import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import rateLimit from 'express-rate-limit';
import { env } from './config/env.js';
import { csrfGuard } from './middleware/security.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import authRoutes from './routes/auth.routes.js';
import userRoutes from './routes/user.routes.js';
export function createApp() {
    const app = express();
    app.set('trust proxy', 1);
    // Security headers. The API serves JSON only, so cross-origin reads are
    // explicitly allowed for the configured frontend origin.
    app.use(helmet({
        crossOriginResourcePolicy: { policy: 'cross-origin' },
    }));
    // Strict CORS allowlist from environment (no wildcard with credentials).
    app.use(cors({
        origin: (origin, callback) => {
            // Allow same-origin / non-browser requests (no Origin header).
            if (!origin)
                return callback(null, true);
            const allowed = origin === env.FRONTEND_URL;
            callback(null, allowed);
        },
        credentials: true,
        methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
        allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    }));
    // Global API rate limiting.
    app.use('/api', rateLimit({
        windowMs: 15 * 60 * 1000,
        limit: 500,
        standardHeaders: true,
        legacyHeaders: false,
        skip: () => process.env.NODE_ENV === 'test',
        handler: (_req, res) => {
            res.status(429).json({ error: 'Too many requests. Please try again later.' });
        },
    }));
    app.use(cookieParser());
    app.use(express.json({ limit: '2mb' }));
    app.use(csrfGuard);
    app.get('/api/health', (_req, res) => {
        res.json({ status: 'ok', service: 'fixmate-api' });
    });
    app.use('/api/auth', authRoutes);
    app.use('/api', userRoutes);
    app.use('/api', notFoundHandler);
    app.use(errorHandler);
    return app;
}
