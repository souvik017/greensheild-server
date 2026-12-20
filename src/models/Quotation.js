const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const quotationSchema = new mongoose.Schema({
  quoteNumber: { type: String, required: true, unique: true },
  documentHtml: { type: String, maxlength: 1000000 },
  companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
  companySnapshot: { name: String, phone: String, email: String, address: String, gstin: String, website: String, proprietorName: String, authorizedSignatory: String, signatureImageUrl: String, stampImageUrl: String },
  customerSnapshot: {
    name: String, phone: String, email: String, location: String,
    address: String, city: String, district: String, pinCode: String,
    propertyType: String, mapsLink: String,
  },
  enquiryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enquiry' },
  appointmentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Appointment' },
  items: [{ description: { type: String, required: true }, quantity: { type: Number, min: 1, default: 1 }, unitPrice: { type: Number, min: 0, required: true }, amount: { type: Number, min: 0, required: true } }],
  subtotal: { type: Number, min: 0, default: 0 },
  discount: { type: Number, min: 0, default: 0 },
  gstRate: { type: Number, min: 0, max: 100, default: 0 },
  gstAmount: { type: Number, min: 0, default: 0 },
  totalAmount: { type: Number, min: 0, default: 0 },
  status: { type: String, enum: ['draft', 'sent', 'accepted', 'declined'], default: 'draft' },
  notes: String,
  validUntil: Date,
  quoteType: { type: String, enum: ['simple', 'detailed'], default: 'detailed' },
  subject: String,
  introduction: String,
  properties: { type: [mongoose.Schema.Types.Mixed], default: [] },
  pricingOptions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  gstApplicable: { type: Boolean, default: true },
  gstDisplay: { type: String, enum: ['with-gst', 'without-gst', 'both'], default: 'both' },
  gstNumber: String,
  totalWithoutGst: { type: Number, min: 0, default: 0 },
  warranty: { type: mongoose.Schema.Types.Mixed, default: {} },
  scopeItems: { type: [mongoose.Schema.Types.Mixed], default: [] },
  termsAndConditions: { type: [mongoose.Schema.Types.Mixed], default: [] },
  payment: { type: mongoose.Schema.Types.Mixed, default: {} },
  closingMessage: String,
  proprietorName: String,
  includeClientAcceptance: { type: Boolean, default: true },
  includeTerms: { type: Boolean, default: true },
  includeWarranty: { type: Boolean, default: true },
}, { timestamps: true });

const Quotation = mongoose.model('Quotation', quotationSchema);
module.exports = { Quotation };
