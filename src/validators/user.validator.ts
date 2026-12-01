import { z } from 'zod';

const optionalTrimmed = (max: number, label: string) =>
  z.string().trim().max(max, `${label} must be at most ${max} characters.`);

/** Profile update - all fields optional; role/email are never accepted here. */
export const updateProfileSchema = z.object({
  name: optionalTrimmed(100, 'Name').min(2, 'Name must be at least 2 characters.').optional(),
  phone: optionalTrimmed(30, 'Phone').optional(),
  area: optionalTrimmed(120, 'Area').optional(),
  bio: optionalTrimmed(1000, 'Bio').optional(),
  image: optionalTrimmed(2048, 'Image URL').optional(),
});

/** Admin-only role change. */
export const updateRoleSchema = z.object({
  role: z.enum(['customer', 'technician', 'admin'], {
    message: 'Role must be customer, technician, or admin.',
  }),
});
