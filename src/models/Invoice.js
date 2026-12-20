const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const customerSnapshotSchema = new mongoose.Schema({
  name: { type: String },
  phone: { type: String },
  email: { type: String },
  location: { type: String },
  gstin: { type: String },
});

const serviceSnapshotSchema = new mongoose.Schema({
  name: { type: String },
  category: { type: String },
  description: { type: String },
});

const invoiceItemSchema = new mongoose.Schema({
  description: { type: String, required: true, trim: true },
  quantity: { type: Number, default: 1, min: 1 },
  unitPrice: { type: Number, required: true, min: 0 },
  amount: { type: Number, default: 0 },
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
  hsnSac: { type: String, trim: true },
});

const invoiceSchema = new mongoose.Schema(
  {
    companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
    companySnapshot: {
      name: String,
      phone: String,
      email: String,
      address: String,
      gstin: String,
      website: String,
      bankDetails: {
        bankName: String,
        branch: String,
        accountName: String,
        accountNumber: String,
        ifsc: String,
      },
    },
    invoiceNumber: { type: String, required: true, unique: true },
    invoiceFormat: { type: String, enum: ['home-solutions', 'pest-control', 'general'], default: 'home-solutions' },
    appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
    customerSnapshot: { type: customerSnapshotSchema },
    serviceSnapshot: { type: serviceSnapshotSchema },
    items: { type: [invoiceItemSchema], default: [] },
    subtotal: { type: Number, default: 0, min: 0 },
    gstRate: { type: Number, default: 0, min: 0 },
    gstAmount: { type: Number, default: 0, min: 0 },
    gstNumber: { type: String },
    totalAmount: { type: Number, required: true, min: 0 },
    payments: [{ date: { type: Date, required: true }, mode: { type: String, required: true, trim: true }, amount: { type: Number, required: true, min: 0.01 } }],
    notes: { type: String },
    terms: { type: [String] },
    dueDate: { type: Date },
    paymentStatus: {
      type: String,
      enum: ['UNPAID', 'PAID'],
      default: 'UNPAID',
    },
    status: {
      type: String,
      enum: ['issued', 'paid'],
      default: 'issued',
    },
    generatedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const Invoice = mongoose.model('Invoice', invoiceSchema);

module.exports = { Invoice };
