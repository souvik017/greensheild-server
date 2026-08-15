const bcrypt = require('bcryptjs');
const { env } = require('../config/env');
const { Admin } = require('../models/Admin');
const { Service } = require('../models/Service');
const { connectDB } = require('../config/db');

const electricalFields = [
  { name: 'applianceBrand', label: 'Appliance Brand', type: 'text', required: false, placeholder: 'e.g. Samsung, LG, Daikin' },
  { name: 'issueType', label: 'Issue Type', type: 'select', required: true, options: ['Not Working', 'Installation', 'Uninstallation', 'Maintenance', 'Other'] },
  { name: 'preferredVisitTime', label: 'Preferred Visit Time', type: 'select', required: false, options: ['Morning (8am–12pm)', 'Afternoon (12pm–4pm)', 'Evening (4pm–8pm)', 'Any Time'] }
];

const pestControlFields = [
  { name: 'propertyType', label: 'Type of Property', type: 'select', required: true, options: ['Apartment', 'Independent House', 'Office', 'Restaurant', 'Warehouse', 'Other'] },
  { name: 'pestProblem', label: 'Pest Problem', type: 'select', required: true, options: ['Cockroaches', 'Termites', 'Rodents', 'Mosquitoes', 'Bed Bugs', 'Ants', 'Flies', 'Multiple Pests', 'Other'] },
  { name: 'urgency', label: 'Urgency', type: 'select', required: false, options: ['Same Day', 'Within 2 Days', 'This Week', 'Flexible'] }
];

const homeRepairFields = [
  { name: 'workType', label: 'Work Type', type: 'select', required: true, options: ['Repair', 'New Installation', 'Maintenance', 'Inspection', 'Other'] },
  { name: 'propertyType', label: 'Type of Property', type: 'select', required: false, options: ['Apartment', 'Independent House', 'Office', 'Commercial', 'Other'] }
];

const cleaningFields = [
  { name: 'propertySize', label: 'Property Size', type: 'select', required: false, options: ['1 BHK', '2 BHK', '3 BHK', '4+ BHK', 'Office/Commercial'] },
  { name: 'preferredDate', label: 'Preferred Date', type: 'text', required: false, placeholder: 'DD/MM/YYYY' }
];

const gardeningFields = [
  { name: 'gardenSize', label: 'Garden/Lawn Size', type: 'select', required: false, options: ['Small (< 500 sq ft)', 'Medium (500–1500 sq ft)', 'Large (> 1500 sq ft)'] }
];

const interiorFields = [
  { name: 'projectType', label: 'Project Type', type: 'select', required: true, options: ['New Project', 'Renovation', 'Repair', 'Consultation'] },
  { name: 'budget', label: 'Approximate Budget Range', type: 'select', required: false, options: ['Under ₹50,000', '₹50,000–₹2,00,000', '₹2,00,000–₹5,00,000', 'Above ₹5,00,000', 'Prefer Not to Say'] }
];

const shiftingFields = [
  { name: 'fromLocation', label: 'Moving From', type: 'text', required: true, placeholder: 'Current address / area' },
  { name: 'toLocation', label: 'Moving To', type: 'text', required: true, placeholder: 'Destination address / area' },
  { name: 'moveDate', label: 'Preferred Move Date', type: 'text', required: false, placeholder: 'DD/MM/YYYY' }
];

const healthFields = [
  { name: 'patientName', label: 'Patient Name', type: 'text', required: true, placeholder: "Patient's full name" },
  { name: 'condition', label: 'Medical Condition / Requirement', type: 'textarea', required: false, placeholder: 'Briefly describe the condition or care needed' },
  { name: 'duration', label: 'Care Duration Required', type: 'select', required: false, options: ['One-time visit', 'Daily', 'Weekly', 'Long-term care'] }
];

const salonFields = [
  { name: 'serviceFor', label: 'Service For', type: 'select', required: true, options: ['Individual', 'Group', 'Bridal/Event'] },
  { name: 'preferredDate', label: 'Preferred Date & Time', type: 'text', required: false, placeholder: 'e.g. 15 Aug, Morning' }
];

const helperFields = [
  { name: 'helperGender', label: 'Preferred Gender', type: 'select', required: false, options: ['Male', 'Female', 'No Preference'] },
  { name: 'startDate', label: 'Required From', type: 'text', required: false, placeholder: 'DD/MM/YYYY' },
  { name: 'workHours', label: 'Working Hours Required', type: 'select', required: false, options: ['2–4 hours/day', '4–6 hours/day', 'Full Day', 'Live-In'] }
];

const maintenanceFields = [
  { name: 'propertyType', label: 'Property Type', type: 'select', required: false, options: ['Residential', 'Commercial', 'Industrial', 'Society/Housing Complex'] },
  { name: 'contractDuration', label: 'Contract Duration', type: 'select', required: false, options: ['1 Month', '3 Months', '6 Months', '1 Year', 'One-time'] }
];

const slugify = (text) => text.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)+/g, '');

const createServiceObj = (
  name,
  category,
  icon,
  imageId,
  fields,
  isFeatured = false,
  status = 'active'
) => ({
  nameEn: name,
  nameHi: name,
  nameBn: name,
  slug: slugify(name),
  category,
  icon,
  shortDescription: `Professional ${name} services for your home and office.`,
  longDescription: `Get the best and most reliable ${name} services from GreenShieldHomeSolutions. We provide verified professionals to ensure top quality service delivery at your convenience.`,
  image: `https://images.unsplash.com/photo-${imageId}?w=800&q=80`,
  status,
  isFeatured,
  needsTranslation: true,
  enquiryFields: fields,
});

const services = [
  createServiceObj('AC Service & Repair', 'electrical-electronics', 'Wind', '1581578731548-c64695cc6952', electricalFields, true),
  createServiceObj('AC Installation', 'electrical-electronics', 'Wind', '1581578731548-c64695cc6952', electricalFields),
  createServiceObj('AC Uninstallation', 'electrical-electronics', 'Wind', '1581578731548-c64695cc6952', electricalFields),
  createServiceObj('Refrigerator Repair', 'electrical-electronics', 'Snow', '1621905251189-08b45d6a269e', electricalFields, true),
  createServiceObj('Washing Machine Repair', 'electrical-electronics', 'Settings', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Microwave Repair', 'electrical-electronics', 'Settings', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Geyser Repair', 'electrical-electronics', 'Thermometer', '1558618072-fcd25c85cd64', electricalFields),
  createServiceObj('RO Water Purifier Service', 'electrical-electronics', 'Droplets', '1558618072-fcd25c85cd64', electricalFields),
  createServiceObj('Kitchen Chimney Service', 'electrical-electronics', 'Fan', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Induction Cooktop Repair', 'electrical-electronics', 'Flame', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Gas Stove Repair', 'electrical-electronics', 'Flame', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Mixer Grinder Repair', 'electrical-electronics', 'Settings', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('TV Repair', 'electrical-electronics', 'Tv', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('LED TV Installation', 'electrical-electronics', 'Tv', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('CCTV Installation', 'electrical-electronics', 'Camera', '1621905251189-08b45d6a269e', electricalFields, true),
  createServiceObj('CCTV Repair', 'electrical-electronics', 'Camera', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Smart Lock Installation', 'electrical-electronics', 'Lock', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Doorbell Installation', 'electrical-electronics', 'Bell', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Electrician', 'electrical-electronics', 'Zap', '1558618072-fcd25c85cd64', electricalFields, true),
  createServiceObj('Computer Repair', 'electrical-electronics', 'Monitor', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Laptop Repair', 'electrical-electronics', 'Laptop', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Mobile Repair', 'electrical-electronics', 'Smartphone', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Printer Repair', 'electrical-electronics', 'Printer', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Wi-Fi Setup', 'electrical-electronics', 'Wifi', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Networking Service', 'electrical-electronics', 'Network', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Solar Panel Installation', 'electrical-electronics', 'Sun', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Inverter Service', 'electrical-electronics', 'Battery', '1621905251189-08b45d6a269e', electricalFields),
  createServiceObj('Generator Service', 'electrical-electronics', 'Zap', '1621905251189-08b45d6a269e', electricalFields),

  createServiceObj('Pest Control', 'pest-control', 'Bug', '1585771724684-38269d6639fd', pestControlFields, true),
  createServiceObj('Termite Control', 'pest-control', 'Bug', '1558618666-fcd25c85cd64', pestControlFields, true),
  createServiceObj('Cockroach Control', 'pest-control', 'Bug', '1585771724684-38269d6639fd', pestControlFields, true),
  createServiceObj('Rodent Control', 'pest-control', 'Bug', '1558618666-fcd25c85cd64', pestControlFields),
  createServiceObj('Mosquito Control', 'pest-control', 'Bug', '1585771724684-38269d6639fd', pestControlFields),
  createServiceObj('Fly Control', 'pest-control', 'Bug', '1558618666-fcd25c85cd64', pestControlFields),
  createServiceObj('Bed Bug Control', 'pest-control', 'Bug', '1585771724684-38269d6639fd', pestControlFields, true),
  createServiceObj('Ant Control', 'pest-control', 'Bug', '1558618666-fcd25c85cd64', pestControlFields),
  createServiceObj('Snake Control', 'pest-control', 'Bug', '1585771724684-38269d6639fd', pestControlFields),
  createServiceObj('Bird Control', 'pest-control', 'Bird', '1558618666-fcd25c85cd64', pestControlFields),
  createServiceObj('Sanitization', 'pest-control', 'Shield', '1585771724684-38269d6639fd', pestControlFields),
  createServiceObj('Disinfection', 'pest-control', 'ShieldAlert', '1558618666-fcd25c85cd64', pestControlFields),

  createServiceObj('Plumber', 'home-repair', 'Droplet', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Carpenter', 'home-repair', 'Hammer', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('Mason', 'home-repair', 'HardHat', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Painter', 'home-repair', 'PaintRoller', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('Welding Service', 'home-repair', 'Zap', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('POP Ceiling', 'home-repair', 'Layout', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('False Ceiling', 'home-repair', 'Layout', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Tile Installation', 'home-repair', 'Grid', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('Marble Polishing', 'home-repair', 'Sparkles', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Flooring Service', 'home-repair', 'LayoutTemplate', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('Window Installation', 'home-repair', 'LayoutGrid', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Door Installation', 'home-repair', 'DoorOpen', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('Aluminium Fabrication', 'home-repair', 'Scissors', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Glass Fitting', 'home-repair', 'Maximize', '1558618666-fcd25c85cd64', homeRepairFields),
  createServiceObj('Lock Repair', 'home-repair', 'Lock', '1504148455-55bf09e1d458', homeRepairFields),
  createServiceObj('Key Making', 'home-repair', 'Key', '1558618666-fcd25c85cd64', homeRepairFields),

  createServiceObj('Sofa Cleaning', 'cleaning', 'Armchair', '1581578731548-c64695cc6952', cleaningFields),
  createServiceObj('Carpet Cleaning', 'cleaning', 'Layers', '1558317699-e7b41c3b11e3', cleaningFields),
  createServiceObj('Mattress Cleaning', 'cleaning', 'Bed', '1581578731548-c64695cc6952', cleaningFields),
  createServiceObj('Curtain Cleaning', 'cleaning', 'List', '1558317699-e7b41c3b11e3', cleaningFields),
  createServiceObj('Bathroom Cleaning', 'cleaning', 'Bath', '1581578731548-c64695cc6952', cleaningFields),
  createServiceObj('Kitchen Cleaning', 'cleaning', 'Utensils', '1558317699-e7b41c3b11e3', cleaningFields),
  createServiceObj('Full Home Cleaning', 'cleaning', 'Home', '1581578731548-c64695cc6952', cleaningFields),
  createServiceObj('Office Cleaning', 'cleaning', 'Building', '1558317699-e7b41c3b11e3', cleaningFields),
  createServiceObj('Deep Cleaning', 'cleaning', 'Sparkles', '1581578731548-c64695cc6952', cleaningFields),
  createServiceObj('Water Tank Cleaning', 'cleaning', 'Droplet', '1558317699-e7b41c3b11e3', cleaningFields),
  createServiceObj('Septic Tank Cleaning', 'cleaning', 'Trash', '1581578731548-c64695cc6952', cleaningFields),

  createServiceObj('Gardening', 'gardening', 'Flower', '1416879595882-3373a0480b5b', gardeningFields),
  createServiceObj('Lawn Mowing', 'gardening', 'Scissors', '1585320806297-9c23e3f1d30b', gardeningFields),
  createServiceObj('Tree Trimming', 'gardening', 'Scissors', '1416879595882-3373a0480b5b', gardeningFields),
  createServiceObj('Planting Service', 'gardening', 'Sprout', '1585320806297-9c23e3f1d30b', gardeningFields),
  createServiceObj('Drip Irrigation', 'gardening', 'Droplet', '1416879595882-3373a0480b5b', gardeningFields),

  createServiceObj('Interior Design', 'interior-furniture', 'PenTool', '1556228453-efd6c1ff04f6', interiorFields),
  createServiceObj('Exterior Design', 'interior-furniture', 'Home', '1586023492125-27272f842541', interiorFields),
  createServiceObj('Modular Kitchen', 'interior-furniture', 'Box', '1556228453-efd6c1ff04f6', interiorFields),
  createServiceObj('Wardrobe Installation', 'interior-furniture', 'Layout', '1586023492125-27272f842541', interiorFields),
  createServiceObj('Furniture Assembly', 'interior-furniture', 'Wrench', '1556228453-efd6c1ff04f6', interiorFields),
  createServiceObj('Furniture Repair', 'interior-furniture', 'Wrench', '1586023492125-27272f842541', interiorFields),
  createServiceObj('Curtain Installation', 'interior-furniture', 'MoreHorizontal', '1556228453-efd6c1ff04f6', interiorFields),
  createServiceObj('Blinds Installation', 'interior-furniture', 'AlignJustify', '1586023492125-27272f842541', interiorFields),
  createServiceObj('Wallpaper Installation', 'interior-furniture', 'Image', '1556228453-efd6c1ff04f6', interiorFields),

  createServiceObj('Home Shifting', 'shifting-logistics', 'Truck', '1504148455-55bf09e1d458', shiftingFields),
  createServiceObj('Office Shifting', 'shifting-logistics', 'Truck', '1504148455-55bf09e1d458', shiftingFields),
  createServiceObj('Packers & Movers', 'shifting-logistics', 'Package', '1504148455-55bf09e1d458', shiftingFields),
  createServiceObj('Delivery Service', 'shifting-logistics', 'Send', '1504148455-55bf09e1d458', shiftingFields),
  createServiceObj('Driver on Demand', 'shifting-logistics', 'Car', '1504148455-55bf09e1d458', shiftingFields),

  createServiceObj('Home Nursing', 'health-wellness', 'Heart', '1576091160550-2173dba999ef', healthFields, false, 'comingSoon'),
  createServiceObj('Caregiver Service', 'health-wellness', 'Users', '1576091160550-2173dba999ef', healthFields, false, 'comingSoon'),
  createServiceObj('Physiotherapy', 'health-wellness', 'Activity', '1576091160550-2173dba999ef', healthFields, false, 'comingSoon'),
  createServiceObj('Doctor at Home', 'health-wellness', 'Stethoscope', '1576091160550-2173dba999ef', healthFields, false, 'comingSoon'),
  createServiceObj('Nurse at Home', 'health-wellness', 'UserPlus', '1576091160550-2173dba999ef', healthFields, false, 'comingSoon'),

  createServiceObj("Men's Salon at Home", 'salon-beauty', 'Scissors', '1560066984-138daab69fe8', salonFields),
  createServiceObj("Women's Salon at Home", 'salon-beauty', 'Scissors', '1522337360429-a3e45ber0bd8', salonFields),
  createServiceObj('Beauty Salon', 'salon-beauty', 'Smile', '1560066984-138daab69fe8', salonFields),
  createServiceObj('Makeup Service', 'salon-beauty', 'Star', '1522337360429-a3e45ber0bd8', salonFields),
  createServiceObj('Bridal Makeup', 'salon-beauty', 'Star', '1560066984-138daab69fe8', salonFields),
  createServiceObj('Spa Service', 'salon-beauty', 'Feather', '1522337360429-a3e45ber0bd8', salonFields),
  createServiceObj('Massage Therapy', 'salon-beauty', 'Activity', '1560066984-138daab69fe8', salonFields),
  createServiceObj('Yoga Trainer', 'salon-beauty', 'Activity', '1522337360429-a3e45ber0bd8', salonFields),
  createServiceObj('Fitness Trainer', 'salon-beauty', 'Activity', '1560066984-138daab69fe8', salonFields),
  createServiceObj('Personal Trainer', 'salon-beauty', 'User', '1522337360429-a3e45ber0bd8', salonFields),

  createServiceObj('Insta Helper', 'home-helpers', 'User', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Hourly Helper', 'home-helpers', 'Clock', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Part-Time Helper', 'home-helpers', 'Clock', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Full-Time Helper', 'home-helpers', 'User', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Housekeeping Staff', 'home-helpers', 'Home', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Cook', 'home-helpers', 'Coffee', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Babysitter', 'home-helpers', 'Smile', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Elder Care', 'home-helpers', 'Heart', '1521791136064-3679b8dbe87b', helperFields),
  createServiceObj('Office Boy / Office Helper', 'home-helpers', 'User', '1521791136064-3679b8dbe87b', helperFields),

  createServiceObj('Handyman Service', 'maintenance', 'Tool', '1521791136064-3679b8dbe87b', maintenanceFields),
  createServiceObj('Emergency Home Service', 'maintenance', 'AlertTriangle', '1521791136064-3679b8dbe87b', maintenanceFields),
  createServiceObj('Annual Maintenance Contract (AMC)', 'maintenance', 'FileText', '1521791136064-3679b8dbe87b', maintenanceFields),
  createServiceObj('Building Maintenance', 'maintenance', 'Building', '1521791136064-3679b8dbe87b', maintenanceFields),
];

async function seedData() {
  try {
    await connectDB();
    console.log('Connected to DB for seeding...');

    const adminExists = await Admin.findOne({ email: env.ADMIN_EMAIL });
    if (!adminExists) {
      const salt = await bcrypt.genSalt(10);
      const passwordHash = await bcrypt.hash(env.ADMIN_PASSWORD, salt);

      await Admin.create({
        name: env.ADMIN_NAME,
        email: env.ADMIN_EMAIL,
        username: env.ADMIN_EMAIL.split('@')[0],
        passwordHash,
        role: 'superadmin',
      });
      console.log('Super Admin user created.');
    } else {
      console.log('Admin user already exists.');
    }

    await Service.deleteMany({});
    console.log('Existing services deleted.');

    await Service.insertMany(services);
    console.log(`Inserted ${services.length} services successfully.`);

    process.exit(0);
  } catch (error) {
    console.error('Seeding failed:', error);
    process.exit(1);
  }
}

seedData();
