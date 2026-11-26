const { Router } = require('express');
const { login, logout, me, changePassword } = require('../controllers/authController');
const { authMiddleware } = require('../middleware/authMiddleware');
const { adminLoginRateLimiter } = require('../middleware/rateLimiter');

const router = Router();

router.post('/login', adminLoginRateLimiter, login);
router.post('/logout', logout);
router.get('/me', authMiddleware, me);
router.put('/change-password', authMiddleware, changePassword);

module.exports = router;
