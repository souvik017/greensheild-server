const { Enquiry } = require('../models/Enquiry');
const { Appointment } = require('../models/Appointment');
const { Invoice } = require('../models/Invoice');
const { Service } = require('../models/Service');
const { DEFAULT_COMPANY_ID, getCompany, companyQuery } = require('../utils/companies');
const { Customer } = require('../models/Customer');
const { getISTDayRange } = require('../utils/dateRange');

const applyCompanyFilter = (query, companyId) => {
  Object.assign(query, companyQuery(companyId));
};

function createEnquiry(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { fullName, phone, location } = req.body;
      if (!fullName || !phone || !location) {
        res.status(400).json({ success: false, message: 'Missing required fields' });
        return;
      }

      if (req.body.companyId && !getCompany(req.body.companyId)) {
        res.status(400).json({ success: false, message: 'Invalid companyId' });
        return;
      }

      let serviceId = req.body.serviceId;
      if (!serviceId && req.body.serviceSlug) {
        const service = await Service.findOne({ slug: req.body.serviceSlug });
        if (service) serviceId = service._id;
      }

      const serviceIds = Array.isArray(req.body.serviceIds)
        ? req.body.serviceIds.filter(Boolean)
        : serviceId
        ? [serviceId]
        : [];

      const companyId = getCompany(req.body.companyId)?.id || DEFAULT_COMPANY_ID;

      const newEnquiry = await Enquiry.create({
        companyId,
        fullName,
        phone,
        email: req.body.email,
        location,
        serviceId: serviceId || serviceIds[0],
        serviceIds,
        category: req.body.category,
        message: req.body.message,
        formData: req.body.formData,
        source: req.body.source || 'website',
        activityLog: [{ status: 'new', note: 'Enquiry submitted' }],
      });

      // Keep enquiry submission reliable even if the optional customer summary cannot be updated.
      try {
        await Customer.findOneAndUpdate(
          { companyId, phone: String(phone).trim() },
          {
            $set: { fullName, email: req.body.email, location, lastContactAt: new Date() },
            $inc: { enquiryCount: 1 },
            $setOnInsert: { phone: String(phone).trim() },
          },
          { upsert: true, new: true, setDefaultsOnInsert: true, runValidators: true }
        );
      } catch (customerError) {
        req.log?.warn?.({ err: customerError }, 'Customer summary update failed after enquiry creation');
      }

      res.status(201).json({ success: true, data: newEnquiry });
    })
    .catch(next);
}

function getEnquiries(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { status, category, serviceId, dateFrom, dateTo, search, page = '1', limit = '10' } = req.query;
      const query = {};
      applyCompanyFilter(query, req.query.companyId);

      if (status && !['new', 'follow-up', 'confirmed', 'cancelled'].includes(status)) {
        res.status(400).json({ success: false, message: 'Invalid enquiry status' });
        return;
      }
      if (status) query.status = status;
      if (category) query.category = category;
      if (serviceId) query.serviceId = serviceId;
      if (dateFrom || dateTo) {
        query.createdAt = {};
        if (dateFrom) query.createdAt.$gte = getISTDayRange(dateFrom).start;
        if (dateTo) query.createdAt.$lt = getISTDayRange(dateTo).end;
      }
      if (search) {
        const safeSearch = String(search).slice(0, 100).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        query.$or = [
          { fullName: { $regex: safeSearch, $options: 'i' } },
          { phone: { $regex: safeSearch, $options: 'i' } },
          { email: { $regex: safeSearch, $options: 'i' } },
        ];
      }

      const pageNum = Math.max(1, Number.parseInt(String(page), 10) || 1);
      const limitNum = Math.min(100, Math.max(1, Number.parseInt(String(limit), 10) || 10));
      const startIndex = (pageNum - 1) * limitNum;

      const enquiries = await Enquiry.find(query)
        .populate('serviceId', 'nameEn nameHi nameBn category')
        .populate('serviceIds', 'nameEn nameHi nameBn category')
        .sort({ createdAt: -1 })
        .skip(startIndex)
        .limit(limitNum);

      const total = await Enquiry.countDocuments(query);

      res.status(200).json({
        success: true,
        count: enquiries.length,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum),
        },
        data: enquiries,
      });
    })
    .catch(next);
}

function getEnquiryById(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const enquiry = await Enquiry.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) })
        .populate('serviceId')
        .populate('serviceIds');
      if (!enquiry) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }
      if (req.query.companyId && req.query.companyId !== 'all' && enquiry.companyId && enquiry.companyId !== req.query.companyId) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }

      const appointment = await Appointment.findOne({ enquiryId: enquiry._id })
        .populate('serviceId', 'nameEn nameHi nameBn category')
        .populate('serviceIds', 'nameEn nameHi nameBn category')
        .sort({ createdAt: 1 });

      const payload = enquiry.toObject();
      payload.appointment = appointment ? appointment.toObject() : null;

      res.status(200).json({ success: true, data: payload });
    })
    .catch(next);
}

function updateEnquiryStatus(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { status, followUpDate, note, notes } = req.body;
      if (!status) {
        res.status(400).json({ success: false, message: 'Status is required' });
        return;
      }

      if (!['new', 'follow-up', 'confirmed', 'cancelled'].includes(status)) {
        res.status(400).json({ success: false, message: 'Invalid status value' });
        return;
      }

      const updateData = { status };
      if (followUpDate !== undefined) updateData.followUpDate = followUpDate || null;
      if (notes !== undefined) updateData.notes = notes;

      const activityNote = note || notes || `Status updated to ${status}`;

      const enquiry = await Enquiry.findOneAndUpdate(
        { _id: req.params.id, ...companyQuery(req.query.companyId) },
        {
          $set: updateData,
          $push: { activityLog: { status, note: activityNote } },
        },
        { new: true, runValidators: true }
      );

      if (!enquiry) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }

      res.status(200).json({ success: true, data: enquiry });
    })
    .catch(next);
}

function deleteEnquiry(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const enquiry = await Enquiry.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) });
      if (!enquiry) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }
      if (req.query.companyId && req.query.companyId !== 'all' && enquiry.companyId && enquiry.companyId !== req.query.companyId) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }

      const appointments = await Appointment.find({ enquiryId: enquiry._id }).select('_id');
      const appointmentIds = appointments.map((appointment) => appointment._id);

      if (appointmentIds.length > 0) {
        await Invoice.deleteMany({ appointmentId: { $in: appointmentIds } });
        await Appointment.deleteMany({ _id: { $in: appointmentIds } });
      }

      await enquiry.deleteOne();

      res.status(200).json({ success: true, data: {} });
    })
    .catch(next);
}

function confirmEnquiry(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { scheduledDate, scheduledTime, followUpDate, notes } = req.body;
      if (!scheduledDate || !scheduledTime) {
        res.status(400).json({ success: false, message: 'Scheduled date and time are required' });
        return;
      }
      if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(scheduledTime))) {
        res.status(400).json({ success: false, message: 'scheduledTime must use HH:mm format' });
        return;
      }

      const enquiry = await Enquiry.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) });
      if (!enquiry) {
        res.status(404).json({ success: false, message: 'Enquiry not found' });
        return;
      }

      const existingAppointment = await Appointment.findOne({ enquiryId: enquiry._id });
      if (existingAppointment) {
        res.status(409).json({ success: false, message: 'An appointment already exists for this enquiry' });
        return;
      }

      const serviceIds = Array.isArray(req.body.serviceIds)
        ? req.body.serviceIds.filter(Boolean)
        : enquiry.serviceIds && enquiry.serviceIds.length > 0
        ? enquiry.serviceIds
        : enquiry.serviceId
        ? [enquiry.serviceId]
        : [];

      let serviceSnapshot = [];
      if (serviceIds.length > 0) {
        const services = await Service.find({ _id: { $in: serviceIds } }).lean();
        const serviceById = new Map(services.map((service) => [String(service._id), service]));
        serviceSnapshot = serviceIds
          .map((id) => serviceById.get(String(id)))
          .filter(Boolean)
          .map((service) => ({
            serviceId: service._id,
            name: service.nameEn,
            nameEn: service.nameEn,
            nameHi: service.nameHi,
            nameBn: service.nameBn,
            category: service.category,
            slug: service.slug,
            icon: service.icon,
          }));
      }
      if (serviceSnapshot.length === 0 && enquiry.category) {
        serviceSnapshot = [{ category: enquiry.category }];
      }

      const appointment = await Appointment.create({
        companyId: enquiry.companyId || DEFAULT_COMPANY_ID,
        enquiryId: enquiry._id,
        customerSnapshot: {
          name: enquiry.fullName,
          phone: enquiry.phone,
          location: enquiry.location,
        },
        serviceId: serviceIds[0],
        serviceIds,
        serviceSnapshot,
        scheduledDate,
        scheduledTime,
        notes,
      });

      enquiry.status = 'confirmed';
      if (followUpDate !== undefined) enquiry.followUpDate = followUpDate || null;
      if (notes !== undefined) enquiry.notes = notes;
      enquiry.activityLog.push({
        status: 'confirmed',
        note: `Appointment confirmed for ${scheduledDate} at ${scheduledTime}`,
        changedAt: new Date(),
      });
      await enquiry.save();

      res.status(200).json({
        success: true,
        data: { enquiry, appointment },
      });
    })
    .catch(next);
}

module.exports = {
  createEnquiry,
  getEnquiries,
  getEnquiryById,
  updateEnquiryStatus,
  confirmEnquiry,
  deleteEnquiry,
};
