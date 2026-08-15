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

module.exports = { enquiryRateLimiter };
