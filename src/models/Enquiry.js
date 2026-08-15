const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema({
  status: { type: String, required: true },
  note: { type: String },
  changedAt: { type: Date, default: Date.now },
});

const enquirySchema = new mongoose.Schema(
  {
    fullName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String },
    location: { type: String, required: true },
    serviceId: { type: mongoose.Schema.Types.ObjectId, ref: 'Service' },
    serviceIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Service' }],
    category: { type: String },
    message: { type: String },
    formData: { type: mongoose.Schema.Types.Mixed },
    status: {
      type: String,
      enum: ['new', 'follow-up', 'confirmed', 'cancelled'],
      default: 'new',
    },
    notes: { type: String },
    followUpDate: { type: Date },
    source: { type: String, default: 'website' },
    activityLog: [activityLogSchema],
  },
  { timestamps: true }
);

const Enquiry = mongoose.model('Enquiry', enquirySchema);

module.exports = { Enquiry };
