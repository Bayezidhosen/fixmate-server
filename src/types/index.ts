/** Roles supported by the platform. Admin is never granted via registration. */
export type UserRole = 'customer' | 'technician' | 'admin';

export const SERVICE_CATEGORIES = [
  'Smartphone',
  'Laptop & PC',
  'AC',
  'Refrigerator',
  'TV',
  'Washing Machine',
  'Electrical',
] as const;
export type ServiceCategory = (typeof SERVICE_CATEGORIES)[number];

export const SERVICE_MODES = ['Home Visit', 'Shop Drop-off'] as const;
export type ServiceMode = (typeof SERVICE_MODES)[number];

export type ApprovalStatus = 'pending' | 'approved' | 'rejected';

export const BOOKING_STATUSES = [
  'requested',
  'accepted',
  'rejected',
  'in-progress',
  'completed',
  'cancelled',
] as const;
export type BookingStatus = (typeof BOOKING_STATUSES)[number];

export type PaymentStatus = 'unpaid' | 'paid';

/** Shape of the authenticated user attached to requests (password-free). */
export interface PublicUser {
  _id: string;
  name: string;
  email: string;
  image: string;
  role: UserRole;
  phone: string;
  area: string;
  bio: string;
  emailVerified?: boolean;
  createdAt?: Date | string;
  updatedAt?: Date | string;
}
