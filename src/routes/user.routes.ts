import { Router } from 'express';
import { requireAuth, requireRole } from '../middleware/auth.js';
import {
  getMe,
  listUsers,
  updateMe,
  updateUserRole,
} from '../controllers/user.controller.js';

const router = Router();

// Current user (any authenticated role)
router.get('/users/me', requireAuth, getMe);
router.patch('/users/me', requireAuth, updateMe);
// Frontend alias used by the profile page
router.patch('/users/profile', requireAuth, updateMe);

// Admin only
router.get('/users', requireAuth, requireRole('admin'), listUsers);
router.patch('/users/:id/role', requireAuth, requireRole('admin'), updateUserRole);

// Admin aliases used by the frontend admin dashboard
router.get('/admin/users', requireAuth, requireRole('admin'), listUsers);
router.patch('/admin/users/:id/role', requireAuth, requireRole('admin'), updateUserRole);

export default router;
