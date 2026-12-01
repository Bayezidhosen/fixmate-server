import { z } from 'zod';
const passwordSchema = z
    .string()
    .min(6, 'Password must be at least 6 characters.')
    .max(128, 'Password must be at most 128 characters.')
    .regex(/[A-Z]/, 'Password must contain at least one uppercase letter.')
    .regex(/[a-z]/, 'Password must contain at least one lowercase letter.');
const nameSchema = z
    .string()
    .trim()
    .min(2, 'Name must be at least 2 characters.')
    .max(100, 'Name must be at most 100 characters.');
const emailSchema = z
    .string()
    .trim()
    .toLowerCase()
    .min(5, 'Please enter a valid email address.')
    .max(254, 'Email must be at most 254 characters.')
    .regex(/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email address.');
/** Registration: customers and technicians only - admin can never be requested. */
export const registerSchema = z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
    role: z.enum(['customer', 'technician'], {
        message: 'Role must be either customer or technician.',
    }),
    phone: z.string().trim().max(30, 'Phone must be at most 30 characters.').optional().default(''),
    area: z.string().trim().max(120, 'Area must be at most 120 characters.').optional().default(''),
});
export const loginSchema = z.object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required.').max(128),
});
export const bootstrapAdminSchema = z.object({
    name: nameSchema,
    email: emailSchema,
    password: passwordSchema,
});
