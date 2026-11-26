const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const expenseSchema = new mongoose.Schema({
  companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
  direction: { type: String, enum: ['debit', 'credit'], required: true },
  category: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  amount: { type: Number, min: 0.01, required: true },
  transactionDate: { type: Date, default: Date.now },
  counterparty: String,
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
}, { timestamps: true });

const Expense = mongoose.model('Expense', expenseSchema);
module.exports = { Expense };
