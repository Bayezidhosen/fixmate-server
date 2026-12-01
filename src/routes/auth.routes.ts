import { Router } from 'express';
import { optionalAuth, requireAuth, requireRole } from '../middleware/auth.js';
import {
  bootstrap,
  login,
  logout,
  register,
  session,
} from '../controllers/auth.controller.js';
import rateLimit from 'express-rate-limit';

const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 50,
  standardHeaders: true,
  legacyHeaders: false,
  skip: () => process.env.NODE_ENV === 'test',
  handler: (_req, res) => {
    res.status(429).json({ error: 'Too many attempts. Please try again later.' });
  },
});

const router = Router();

router.post('/register', authRateLimiter, register);
router.post('/login', authRateLimiter, login);
router.post('/logout', logout);
router.get('/session', optionalAuth, session);
router.post('/bootstrap-admin', authRateLimiter, bootstrap);

export default router;
