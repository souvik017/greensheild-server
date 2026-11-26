const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('./env');

async function ensureAdminAccount() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    return;
  }

  const { Admin } = require('../models/Admin');
  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const existingAdmin = await Admin.findOne({ email }).select('_id');
  // Provision the initial account once. Do not silently reset an administrator's
  // password every time the API process restarts.
  if (existingAdmin) return;

  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);
  await Admin.create({
    name: env.ADMIN_NAME,
    email,
    username: email.split('@')[0],
    passwordHash,
    role: 'superadmin',
  });
}

async function connectDB() {
  try {
    if (!env.MONGODB_URI) {
      throw new Error('MONGODB_URI is not defined in environment variables');
    }

    const conn = await mongoose.connect(env.MONGODB_URI);
    console.log(`MongoDB Connected: ${conn.connection.host}`);

    if (env.NODE_ENV !== 'test') {
      await ensureAdminAccount();
    }
  } catch (error) {
    console.error('MongoDB Connection Error:', error);
    process.exit(1);
  }
}

module.exports = { connectDB, ensureAdminAccount };
