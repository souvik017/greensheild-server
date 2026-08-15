const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const { Admin } = require('../models/Admin');
const { env } = require('../config/env');

function login(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const identifier = String(
        req.body.email || req.body.username || req.body.identifier || ''
      )
        .trim()
        .toLowerCase();
      const password = String(req.body.password || '');

      if (!identifier || !password) {
        res.status(400).json({ success: false, message: 'Please provide email/username and password' });
        return;
      }

      const admin = await Admin.findOne({
        $or: [{ email: identifier }, { username: identifier }],
      });
      if (!admin) {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
        return;
      }

      const isMatch = await admin.comparePassword(password);
      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Invalid credentials' });
        return;
      }

      const token = jwt.sign(
        { id: String(admin._id), email: admin.email, username: admin.username, role: admin.role },
        env.JWT_SECRET,
        {
          expiresIn: env.JWT_EXPIRES_IN,
        }
      );

      res.cookie('token', token, {
        httpOnly: true,
        secure: env.NODE_ENV === 'production',
        sameSite: 'lax',
        maxAge: 30 * 24 * 60 * 60 * 1000,
      });

      res.status(200).json({
        success: true,
        data: {
          admin: {
            id: admin._id,
            name: admin.name,
            email: admin.email,
            username: admin.username,
            role: admin.role,
          },
          token,
        },
      });
    })
    .catch(next);
}

function logout(req, res, next) {
  try {
    res.cookie('token', 'none', {
      expires: new Date(Date.now() + 10 * 1000),
      httpOnly: true,
    });
    res.status(200).json({ success: true, message: 'Logged out successfully' });
  } catch (error) {
    next(error);
  }
}

function me(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const admin = await Admin.findById(req.user.id).select('-passwordHash');
      if (!admin) {
        res.status(404).json({ success: false, message: 'Admin not found' });
        return;
      }
      res.status(200).json({
        success: true,
        data: {
          id: admin._id,
          name: admin.name,
          email: admin.email,
          username: admin.username,
          role: admin.role,
        },
      });
    })
    .catch(next);
}

function changePassword(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const currentPassword = String(req.body.currentPassword || '');
      const newPassword = String(req.body.newPassword || '');

      if (!currentPassword || !newPassword) {
        res.status(400).json({ success: false, message: 'Please provide current and new password' });
        return;
      }

      if (newPassword.length < 6) {
        res.status(400).json({ success: false, message: 'New password must be at least 6 characters long' });
        return;
      }

      const admin = await Admin.findById(req.user.id);
      if (!admin) {
        res.status(404).json({ success: false, message: 'Admin not found' });
        return;
      }

      const isMatch = await admin.comparePassword(currentPassword);
      if (!isMatch) {
        res.status(401).json({ success: false, message: 'Current password is incorrect' });
        return;
      }

      if (currentPassword === newPassword) {
        res.status(400).json({ success: false, message: 'New password must be different from the current password' });
        return;
      }

      admin.passwordHash = await bcrypt.hash(newPassword, 10);
      await admin.save();

      res.status(200).json({ success: true, message: 'Password updated successfully' });
    })
    .catch(next);
}

module.exports = { login, logout, me, changePassword };
