import mongoose, { Schema } from 'mongoose';
/**
 * Application `users` collection.
 *
 * This collection is shared with Better Auth, which maps its user model onto
 * `users` (see src/config/auth.ts). Better Auth writes `name`, `email`,
 * `image`, `emailVerified`, `createdAt`, `updatedAt` plus our additional
 * fields (`role`, `phone`, `area`, `bio`). Credentials (password hash) live in
 * Better Auth's own `account` collection and are never exposed here.
 *
 * Better Auth's MongoDB adapter stores `_id` as a MongoDB ObjectId and
 * exposes it to us as a hex string (`user.id`), so this schema keeps the
 * default ObjectId primary key and every API response stringifies it.
 */
const userSchema = new Schema({
    // Better Auth creates this ObjectId on sign-up; declared explicitly so it
    // is part of the inferred document type.
    _id: { type: Schema.Types.ObjectId, auto: true },
    name: { type: String, required: true, trim: true, maxlength: 100 },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, maxlength: 254 },
    image: { type: String, default: '' },
    emailVerified: { type: Boolean, default: false },
    role: {
        type: String,
        enum: ['customer', 'technician', 'admin'],
        default: 'customer',
        required: true,
    },
    phone: { type: String, default: '', maxlength: 30 },
    area: { type: String, default: '', maxlength: 120 },
    bio: { type: String, default: '', maxlength: 1000 },
}, {
    collection: 'users',
    timestamps: true,
    versionKey: false,
});
userSchema.index({ role: 1 });
export const User = mongoose.models.User ?? mongoose.model('User', userSchema);
