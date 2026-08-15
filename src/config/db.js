const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const { env } = require('./env');

async function ensureAdminAccount() {
  if (!env.ADMIN_EMAIL || !env.ADMIN_PASSWORD) {
    return;
  }

  const { Admin } = require('../models/Admin');
  const email = env.ADMIN_EMAIL.trim().toLowerCase();
  const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, 10);

  await Admin.findOneAndUpdate(
    { email },
    {
      $set: {
        name: env.ADMIN_NAME,
        email,
        passwordHash,
        role: 'superadmin',
      },
    },
    {
      upsert: true,
      new: true,
      setDefaultsOnInsert: true,
    }
  );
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
