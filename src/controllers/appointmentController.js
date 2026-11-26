const { Appointment } = require('../models/Appointment');
const { Enquiry } = require('../models/Enquiry');
const { Invoice } = require('../models/Invoice');
const { getISTDayRange } = require('../utils/dateRange');
const { companyQuery } = require('../utils/companies');

function getAppointments(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { dateFrom, dateTo, status, category } = req.query;
      const query = {};
      Object.assign(query, companyQuery(req.query.companyId));

      if (dateFrom || dateTo) {
        query.scheduledDate = {};
        if (dateFrom) {
          query.scheduledDate.$gte = getISTDayRange(dateFrom).start;
        }
        if (dateTo) {
          const { end } = getISTDayRange(dateTo);
          query.scheduledDate.$lt = end;
        }
      }
      if (status) {
        if (!['scheduled', 'in-progress', 'completed', 'no-show', 'cancelled'].includes(status)) {
          res.status(400).json({ success: false, message: 'Invalid appointment status' });
          return;
        }
        query.status = status;
      }

      const appointmentsQuery = Appointment.find(query)
        .populate('enquiryId', 'fullName phone email location category')
        .populate('serviceIds', 'nameEn nameHi nameBn category')
        .populate({
          path: 'serviceId',
          select: 'nameEn category',
          match: category ? { category } : {},
        })
        .sort({ scheduledDate: -1 });

      const appointments = await appointmentsQuery.exec();

      const filteredAppointments = category
        ? appointments.filter((app) => app.serviceId !== null || app.serviceIds?.some((service) => service.category === category))
        : appointments;

      res.status(200).json({ success: true, data: filteredAppointments });
    })
    .catch(next);
}

function getAppointmentById(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const appointment = await Appointment.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) })
        .populate('enquiryId', 'fullName phone email location category status notes followUpDate message')
        .populate('serviceId', 'nameEn nameHi nameBn category shortDescription longDescription icon')
        .populate('serviceIds', 'nameEn nameHi nameBn category shortDescription longDescription icon');

      if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }
      if (req.query.companyId && req.query.companyId !== 'all' && appointment.companyId && appointment.companyId !== req.query.companyId) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }

      const invoices = await Invoice.find({ appointmentId: appointment._id }).sort({ generatedAt: -1 });

      const payload = appointment.toObject();
      payload.invoices = invoices;

      res.status(200).json({ success: true, data: payload });
    })
    .catch(next);
}

function updateAppointment(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { notes, scheduledDate, scheduledTime } = req.body;
      const updates = {};
      if (notes !== undefined) updates.notes = notes;
      if (scheduledDate !== undefined) {
        const date = new Date(scheduledDate);
        if (Number.isNaN(date.getTime())) {
          res.status(400).json({ success: false, message: 'Invalid scheduledDate' });
          return;
        }
        updates.scheduledDate = date;
      }
      if (scheduledTime !== undefined) {
        if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(scheduledTime))) {
          res.status(400).json({ success: false, message: 'scheduledTime must use HH:mm format' });
          return;
        }
        updates.scheduledTime = scheduledTime;
      }
      if (Object.keys(updates).length === 0) {
        res.status(400).json({ success: false, message: 'Provide at least one appointment field to update' });
        return;
      }

      const appointment = await Appointment.findOneAndUpdate(
        { _id: req.params.id, ...companyQuery(req.query.companyId) },
        { $set: updates },
        { new: true, runValidators: true }
      );

      if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }
      if (req.query.companyId && req.query.companyId !== 'all' && appointment.companyId && appointment.companyId !== req.query.companyId) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }

      if (appointment.enquiryId && (scheduledDate || scheduledTime)) {
        const changes = [];
        if (scheduledDate) changes.push(`date to ${String(scheduledDate).slice(0, 10)}`);
        if (scheduledTime) changes.push(`time to ${scheduledTime}`);
        await Enquiry.findByIdAndUpdate(appointment.enquiryId, {
          $push: {
            activityLog: {
              status: appointment.status,
              note: `Appointment rescheduled (${changes.join(', ')})`,
              changedAt: new Date(),
            },
          },
        });
      }

      res.status(200).json({ success: true, data: appointment });
    })
    .catch(next);
}

function updateAppointmentStatus(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { status } = req.body;
      if (!status) {
        res.status(400).json({ success: false, message: 'Status is required' });
        return;
      }

      const appointment = await Appointment.findOneAndUpdate(
        { _id: req.params.id, ...companyQuery(req.query.companyId) },
        { status },
        { new: true, runValidators: true }
      );

      if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }
      res.status(200).json({ success: true, data: appointment });
    })
    .catch(next);
}

function deleteAppointment(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const appointment = await Appointment.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) });
      if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }

      await Invoice.deleteMany({ appointmentId: appointment._id });
      await appointment.deleteOne();

      res.status(200).json({ success: true, data: {} });
    })
    .catch(next);
}

module.exports = {
  getAppointments,
  getAppointmentById,
  updateAppointment,
  updateAppointmentStatus,
  deleteAppointment,
};
