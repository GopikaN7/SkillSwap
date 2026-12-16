
// Lightweight in-memory rate limiter.
// It keeps the OTP endpoints protected without adding a new dependency.
// If you deploy multiple backend instances, replace the Map with a shared
// store (for example Redis) so limits are enforced across instances.

const buckets = new Map();

const SWEEP_INTERVAL_MS = 60 * 1000;
let lastSweepAt = Date.now();

function sweepExpired(now) {
    if (now - lastSweepAt < SWEEP_INTERVAL_MS) {
        return;
    }

    lastSweepAt = now;

    for (const [key, bucket] of buckets.entries()) {
        if (bucket.resetAt <= now) {
            buckets.delete(key);
        }
    }
}

/**
 * createRateLimiter({
 *   windowMs, max, message, keyGenerator, keyPrefix
 * })
 *
 * keyGenerator returns the identifier for the current request, or a falsy
 * value to skip this limiter (for example when an email is missing).
 */
function createRateLimiter({
    windowMs,
    max,
    message,
    keyGenerator,
    keyPrefix = "rate-limit"
}) {
    if (!windowMs || !max) {
        throw new Error("Rate limiter requires windowMs and max");
    }

    return function rateLimiter(req, res, next) {
        const now = Date.now();

        sweepExpired(now);

        const identifier = keyGenerator
            ? keyGenerator(req)
            : req.ip;

        if (!identifier) {
            return next();
        }

        const key = `${keyPrefix}:${identifier}`;

        let bucket = buckets.get(key);

        if (!bucket || bucket.resetAt <= now) {
            bucket = {
                count: 0,
                resetAt: now + windowMs
            };
            buckets.set(key, bucket);
        }

        bucket.count += 1;

        const remaining = Math.max(0, max - bucket.count);
        const resetAtSeconds = Math.ceil(bucket.resetAt / 1000);

        res.setHeader("RateLimit-Limit", String(max));
        res.setHeader("RateLimit-Remaining", String(remaining));
        res.setHeader("RateLimit-Reset", String(resetAtSeconds));

        if (bucket.count > max) {
            const retryAfter = Math.max(
                1,
                Math.ceil((bucket.resetAt - now) / 1000)
            );

            res.setHeader("Retry-After", String(retryAfter));

            return res.status(429).json({
                message,
                retryAfter
            });
        }

        next();
    };
}

module.exports = { createRateLimiter };
