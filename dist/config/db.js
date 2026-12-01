import mongoose from 'mongoose';
import { env } from './env.js';
import { User } from '../models/User.js';
let connected = false;
/**
 * Connect to MongoDB with Mongoose. Also exposes the underlying native
 * driver client/db so Better Auth can share the same connection.
 */
export async function connectDatabase() {
    if (connected)
        return;
    mongoose.set('strictQuery', true);
    // Defence-in-depth against query operator injection ($where, $gt, ...)
    // reaching MongoDB through request payloads.
    mongoose.set('sanitizeFilter', true);
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 10000 });
    connected = true;
    // Wait for our index builds (unique `email`, `role`) to finish before any
    // request is served. An in-flight index build changes the collection
    // catalog and makes concurrent Better Auth transactions fail with
    // WriteConflict (code 112, "catalog changes ... please retry").
    await User.init();
    console.log('[fixmate-server] Connected to MongoDB');
}
export function getNativeDb() {
    const db = mongoose.connection.db;
    if (!db)
        throw new Error('Database connection has not been established.');
    return db;
}
export function getNativeClient() {
    const client = mongoose.connection.getClient();
    if (!client)
        throw new Error('Database connection has not been established.');
    return client;
}
export async function disconnectDatabase() {
    if (!connected)
        return;
    await mongoose.disconnect();
    connected = false;
}
