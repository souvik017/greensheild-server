const { Enquiry } = require('../models/Enquiry');
const { Appointment } = require('../models/Appointment');
const { Service } = require('../models/Service');
const { getISTDayRange } = require('../utils/dateRange');

function getStats(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const totalEnquiries = await Enquiry.countDocuments();
      const newEnquiries = await Enquiry.countDocuments({ status: 'new' });
      const confirmedAppointments = await Appointment.countDocuments({
        status: { $in: ['scheduled', 'in-progress', 'completed'] },
      });

      const conversionRate = totalEnquiries > 0 ? (confirmedAppointments / totalEnquiries) * 100 : 0;

      const enquiriesByCategory = await Enquiry.aggregate([
        { $group: { _id: '$category', count: { $sum: 1 } } },
        { $project: { category: '$_id', count: 1, _id: 0 } },
        { $sort: { count: -1 } },
      ]);

      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const enquiriesOverTime = await Enquiry.aggregate([
        { $match: { createdAt: { $gte: thirtyDaysAgo } } },
        {
          $group: {
            _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } },
            count: { $sum: 1 },
          },
        },
        { $project: { date: '$_id', count: 1, _id: 0 } },
        { $sort: { date: 1 } },
      ]);

      const next7Days = new Date();
      next7Days.setDate(next7Days.getDate() + 7);
      const upcomingAppointments = await Appointment.find({
        scheduledDate: { $gte: new Date(), $lte: next7Days },
        status: 'scheduled',
      })
        .populate('serviceId', 'nameEn')
        .populate('enquiryId', 'fullName phone location category')
        .sort({ scheduledDate: 1 })
        .limit(10);

      const activeServices = await Service.countDocuments({ status: 'active' });
      const lockedServices = await Service.countDocuments({ status: 'locked' });

      res.status(200).json({
        success: true,
        data: {
          totalEnquiries,
          newEnquiries,
          confirmedAppointments,
          conversionRate,
          enquiriesOverTime,
          upcomingAppointments,
          activeServices,
          lockedServices,
        },
      });
    })
    .catch(next);
}

function getAppointmentsForDay(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { start, end } = getISTDayRange(req.query.date);

      const appointments = await Appointment.find({
        scheduledDate: { $gte: start, $lt: end },
      })
        .populate('serviceId', 'nameEn nameHi nameBn category')
        .populate('serviceIds', 'nameEn nameHi nameBn category')
        .populate('enquiryId', 'fullName phone location category')
        .sort({ scheduledTime: 1 });

      res.status(200).json({ success: true, data: appointments });
    })
    .catch(next);
}

module.exports = { getStats, getAppointmentsForDay };
