const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const inventoryItemSchema = new mongoose.Schema({
  companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
  name: { type: String, required: true, trim: true },
  category: { type: String, trim: true },
  quantity: { type: Number, min: 0, default: 0 },
  unit: { type: String, default: 'unit' },
  purchasePrice: { type: Number, min: 0, default: 0 },
  supplier: String,
  lowStockAt: { type: Number, min: 0, default: 5 },
}, { timestamps: true });

const InventoryItem = mongoose.model('InventoryItem', inventoryItemSchema);
module.exports = { InventoryItem };
