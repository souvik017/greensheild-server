const rateLimit = require('express-rate-limit');

const enquiryRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  message: {
    success: false,
    message: 'Too many enquiries submitted. Please try again later.',
  },
  standardHeaders: true,
  legacyHeaders: false,
});

const adminLoginRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  skipSuccessfulRequests: true,
  message: { success: false, message: 'Too many login attempts. Please try again later.' },
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { enquiryRateLimiter, adminLoginRateLimiter };
