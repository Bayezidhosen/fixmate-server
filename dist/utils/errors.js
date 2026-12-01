/** Application error carrying an HTTP status code. */
export class ApiError extends Error {
    status;
    constructor(status, message) {
        super(message);
        this.status = status;
        this.name = 'ApiError';
    }
}
/**
 * Wraps an async route handler so rejected promises are forwarded to the
 * centralized error handler (Express 4 does not do this automatically).
 */
export function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}
