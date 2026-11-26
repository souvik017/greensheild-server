const mongoose = require('mongoose');
const { DEFAULT_COMPANY_ID } = require('../utils/companies');

const customerSnapshotSchema = new mongoose.Schema({
  name: { type: String, required: true },
  phone: { type: String, required: true },
  location: { type: String, required: true },
});

const serviceSnapshotSchema = new mongoose.Schema({
  serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
  name: { type: String },
  nameEn: { type: String },
  nameHi: { type: String },
  nameBn: { type: String },
  category: { type: String },
  slug: { type: String },
  icon: { type: String },
});

const appointmentSchema = new mongoose.Schema(
  {
    companyId: { type: String, enum: ['greenshield', 'greenshield-pest'], default: DEFAULT_COMPANY_ID, index: true },
    enquiryId: { type: mongoose.Schema.Types.ObjectId, ref: 'Enquiry', required: true },
    customerSnapshot: { type: customerSnapshotSchema, required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    serviceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    serviceSnapshot: { type: [serviceSnapshotSchema], default: [] },
    scheduledDate: { type: Date, required: true },
    scheduledTime: { type: String, required: true },
    notes: { type: String },
    status: {
      type: String,
      enum: ['scheduled', 'in-progress', 'completed', 'no-show', 'cancelled'],
      default: 'scheduled',
    },
  },
  { timestamps: true }
);

const Appointment = mongoose.model('Appointment', appointmentSchema);

module.exports = { Appointment };
