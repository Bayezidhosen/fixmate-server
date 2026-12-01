import { User } from '../models/User.js';
import { asyncHandler } from '../utils/errors.js';
import { clearSessionCookie, setSessionCookie } from '../utils/cookies.js';
import { parseBody } from '../validators/validate.js';
import { bootstrapAdminSchema, loginSchema, registerSchema, } from '../validators/auth.validator.js';
import { bootstrapAdmin, loginUser, registerUser } from '../services/auth.service.js';
/**
 * POST /api/auth/register
 * Body: { name, email, password, role: 'customer'|'technician', phone?, area? }
 * Response: { user, token }
 */
export const register = asyncHandler(async (req, res) => {
    // Never allow public admin registration, regardless of payload.
    if (req.body?.role === 'admin') {
        res.status(403).json({ error: 'Public admin registration is not permitted.' });
        return;
    }
    const input = parseBody(registerSchema, req.body);
    const { user, token } = await registerUser(input);
    setSessionCookie(req, res, token);
    res.status(201).json({ user, token });
});
/** POST /api/auth/login -> { user, token } */
export const login = asyncHandler(async (req, res) => {
    const input = parseBody(loginSchema, req.body);
    const { user, token } = await loginUser(input);
    setSessionCookie(req, res, token);
    res.json({ user, token });
});
/** POST /api/auth/logout -> { success: true } */
export const logout = asyncHandler(async (req, res) => {
    clearSessionCookie(req, res);
    res.json({ success: true });
});
/**
 * GET /api/auth/session
 * Response: { user: User|null, adminClaimRequired: boolean }
 * `adminClaimRequired` drives the frontend's first-run admin setup form.
 */
export const session = asyncHandler(async (req, res) => {
    const user = req.user ?? null;
    const adminExists = await User.exists({ role: 'admin' });
    res.json({ user, adminClaimRequired: !adminExists });
});
/** POST /api/auth/bootstrap-admin -> { user, token } (only while no admin exists) */
export const bootstrap = asyncHandler(async (req, res) => {
    const input = parseBody(bootstrapAdminSchema, req.body);
    const { user, token } = await bootstrapAdmin(input);
    setSessionCookie(req, res, token);
    res.status(201).json({ user, token });
});
