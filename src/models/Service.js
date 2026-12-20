const mongoose = require('mongoose');

const enquiryFieldSchema = new mongoose.Schema({
  name: { type: String, required: true },
  label: { type: String, required: true },
  type: { type: String, enum: ['text', 'tel', 'email', 'select', 'textarea'], required: true },
  required: { type: Boolean, required: true },
  placeholder: { type: String },
  options: [{ type: String }],
});

const serviceSchema = new mongoose.Schema(
  {
    nameEn: { type: String, required: true },
    nameHi: { type: String, required: true },
    nameBn: { type: String, required: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    category: {
      type: String,
      required: true,
      enum: [
        'electrical-electronics',
        'pest-control',
        'home-repair',
        'cleaning',
        'gardening',
        'interior-furniture',
        'shifting-logistics',
        'health-wellness',
        'salon-beauty',
        'home-helpers',
        'maintenance',
      ],
    },
    hsnSac: { type: String, trim: true, default: '' },
    icon: { type: String, required: true },
    shortDescription: { type: String, required: true },
    shortDescriptionBn: { type: String },
    shortDescriptionHi: { type: String },
    longDescription: { type: String },
    image: { type: String },
    status: {
      type: String,
      enum: ['active', 'inactive', 'comingSoon', 'locked', 'disabled'],
      default: 'active',
    },
    isFeatured: { type: Boolean, default: false },
    needsTranslation: { type: Boolean, default: false },
    enquiryFields: [enquiryFieldSchema],
  },
  { timestamps: true }
);

const Service = mongoose.model('Service', serviceSchema);

module.exports = { Service };
