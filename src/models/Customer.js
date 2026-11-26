const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const customerSchema = new mongoose.Schema({
  companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true },
  email: { type: String, trim: true },
  location: { type: String, trim: true },
  enquiryCount: { type: Number, default: 1 },
  lastContactAt: { type: Date, default: Date.now },
}, { timestamps: true });

customerSchema.index({ companyId: 1, phone: 1 }, { unique: true });
const Customer = mongoose.model('Customer', customerSchema);
module.exports = { Customer };
