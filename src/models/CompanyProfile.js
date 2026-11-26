const mongoose = require('mongoose');

const companyProfileSchema = new mongoose.Schema({
  companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], required: true, unique: true },
  name: { type: String, required: true, trim: true },
  address: { type: String, trim: true },
  phone: { type: String, trim: true },
  email: { type: String, trim: true },
  website: { type: String, trim: true },
  gstin: { type: String, trim: true },
  proprietorName: { type: String, trim: true },
  authorizedSignatory: { type: String, trim: true },
  signatureImageUrl: { type: String, trim: true },
  stampImageUrl: { type: String, trim: true },
  bankDetails: {
    bankName: { type: String, trim: true },
    branch: { type: String, trim: true },
    accountName: { type: String, trim: true },
    accountNumber: { type: String, trim: true },
    ifsc: { type: String, trim: true },
  },
}, { timestamps: true });

const CompanyProfile = mongoose.model('CompanyProfile', companyProfileSchema);
module.exports = { CompanyProfile };
