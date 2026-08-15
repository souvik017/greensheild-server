const { Appointment } = require('../models/Appointment');
const { Enquiry } = require('../models/Enquiry');
const { Invoice } = require('../models/Invoice');
const { getISTDayRange } = require('../utils/dateRange');

function getAppointments(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { dateFrom, dateTo, status, category } = req.query;
      const query = {};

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
      if (status) query.status = status;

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
        ? appointments.filter((app) => app.serviceId !== null)
        : appointments;

      res.status(200).json({ success: true, data: filteredAppointments });
    })
    .catch(next);
}

function getAppointmentById(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const appointment = await Appointment.findById(req.params.id)
        .populate('enquiryId', 'fullName phone email location category status notes followUpDate message')
        .populate('serviceId', 'nameEn nameHi nameBn category shortDescription longDescription icon')
        .populate('serviceIds', 'nameEn nameHi nameBn category shortDescription longDescription icon');

      if (!appointment) {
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

      const appointment = await Appointment.findByIdAndUpdate(
        req.params.id,
        { notes, scheduledDate, scheduledTime },
        { new: true, runValidators: true }
      );

      if (!appointment) {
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

      const appointment = await Appointment.findByIdAndUpdate(
        req.params.id,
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
      const appointment = await Appointment.findById(req.params.id);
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
