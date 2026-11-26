const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const movementSchema = new mongoose.Schema({
  companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
  itemId: { type: mongoose.Schema.Types.ObjectId, ref: 'InventoryItem', required: true },
  type: { type: String, enum: ['stock-in', 'stock-out'], required: true },
  quantity: { type: Number, min: 1, required: true },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  notes: String,
}, { timestamps: true });

const InventoryMovement = mongoose.model('InventoryMovement', movementSchema);
module.exports = { InventoryMovement };
