const { Invoice } = require('../models/Invoice');
const { Appointment } = require('../models/Appointment');

function generateInvoiceNumber(sequence) {
  const year = new Date().getFullYear();
  return `INV-${year}-${String(sequence).padStart(6, '0')}`;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function buildInvoiceItems(req) {
  const raw = Array.isArray(req.body.items) ? req.body.items : [];

  if (raw.length === 0) return null;

  const items = raw.map((item) => {
    const description = String(item.description || '').trim();
    const quantity = Math.max(1, Math.floor(Number(item.quantity) || 1));
    const unitPrice = round2(Number(item.unitPrice));
    if (!description) throw Object.assign(new Error('Each invoice item needs a description'), { statusCode: 400 });
    if (Number.isNaN(unitPrice) || unitPrice < 0) {
      throw Object.assign(new Error('Each invoice item needs a valid unit price'), { statusCode: 400 });
    }
    return {
      description,
      quantity,
      unitPrice,
      amount: round2(quantity * unitPrice),
      serviceId: item.serviceId || undefined,
    };
  });

  const subtotal = round2(items.reduce((sum, item) => sum + item.amount, 0));
  const gstRate = round2(Number(req.body.gstRate) || 0);
  if (gstRate < 0 || gstRate > 100) {
    throw Object.assign(new Error('GST rate must be between 0 and 100'), { statusCode: 400 });
  }
  const gstAmount = round2(subtotal * (gstRate / 100));

  return {
    items,
    subtotal,
    gstRate,
    gstAmount,
    totalAmount: round2(subtotal + gstAmount),
  };
}

function createInvoice(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const appointment = await Appointment.findById(req.params.id)
        .populate('enquiryId', 'fullName phone email location')
        .populate('serviceId', 'nameEn category shortDescription longDescription');

      if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }

      let itemsData;
      try {
        itemsData = buildInvoiceItems(req);
      } catch (err) {
        res.status(err.statusCode || 400).json({ success: false, message: err.message });
        return;
      }

      let totalAmount;
      if (itemsData) {
        totalAmount = itemsData.totalAmount;
      } else {
        totalAmount = Number(req.body.totalAmount);
        if (Number.isNaN(totalAmount) || totalAmount < 0) {
          res.status(400).json({ success: false, message: 'Valid totalAmount is required' });
          return;
        }
      }

      const year = new Date().getFullYear();
      const yearPrefix = `INV-${year}-`;
      const existingInYear = await Invoice.countDocuments({
        invoiceNumber: { $regex: `^${yearPrefix}` },
      });
      let sequence = existingInYear + 1;

            const bodyCustomer = req.body.customer && typeof req.body.customer === 'object' ? req.body.customer : {};
      const customerSnapshot = {
        name: String(bodyCustomer.name || '').trim() || appointment.customerSnapshot?.name || appointment.enquiryId?.fullName,
        phone: String(bodyCustomer.phone || '').trim() || appointment.customerSnapshot?.phone || appointment.enquiryId?.phone,
        email: String(bodyCustomer.email || '').trim() || appointment.enquiryId?.email,
        location: String(bodyCustomer.location || '').trim() || appointment.customerSnapshot?.location || appointment.enquiryId?.location,
        gstin: String(bodyCustomer.gstin || '').trim() || undefined,
      };

      const serviceSnapshot = {
        name: appointment.serviceId?.nameEn,
        category: appointment.serviceId?.category,
        description: appointment.serviceId?.longDescription || appointment.serviceId?.shortDescription,
      };

      const invoiceBody = {
        invoiceNumber: generateInvoiceNumber(sequence),
        appointmentId: appointment._id,
        customerSnapshot,
        serviceSnapshot,
        totalAmount,
        notes: req.body.notes,
        status: req.body.status || 'issued',
        paymentStatus: req.body.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
        dueDate: req.body.dueDate ? new Date(String(req.body.dueDate)) : undefined,
      };

      if (itemsData) {
        invoiceBody.items = itemsData.items;
        invoiceBody.subtotal = itemsData.subtotal;
        invoiceBody.gstRate = itemsData.gstRate;
        invoiceBody.gstAmount = itemsData.gstAmount;
        invoiceBody.gstNumber = String(req.body.gstNumber || '').trim() || undefined;
        const termsRaw = req.body.terms;
        let termsArr;
        if (Array.isArray(termsRaw)) {
          termsArr = termsRaw.map((line) => String(line).trim()).filter(Boolean);
        } else if (typeof termsRaw === 'string' && termsRaw.trim()) {
          termsArr = termsRaw.split('\n').map((line) => line.trim()).filter(Boolean);
        }
        invoiceBody.terms = termsArr && termsArr.length > 0 ? termsArr : undefined;
      }

      let invoice = await Invoice.create(invoiceBody).catch((err) => {
        if (err.code === 11000) {
          return null;
        }
        throw err;
      });

      if (!invoice) {
        const retryCount = await Invoice.countDocuments({
          invoiceNumber: { $regex: `^${yearPrefix}` },
        });
        invoice = await Invoice.create({
          ...invoiceBody,
          invoiceNumber: generateInvoiceNumber(retryCount + 1),
        });
      }

      await Appointment.findByIdAndUpdate(appointment._id, { status: 'completed' }, { new: true });

      res.status(201).json({ success: true, data: invoice });
    })
    .catch(next);
}

function getInvoices(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { appointmentId, status, dateFrom, dateTo } = req.query;
      const query = {};
      if (appointmentId) query.appointmentId = appointmentId;
      if (status) query.status = status;
      if (dateFrom || dateTo) {
        query.generatedAt = {};
        if (dateFrom) query.generatedAt.$gte = new Date(String(dateFrom));
        if (dateTo) query.generatedAt.$lte = new Date(String(dateTo));
      }

      const invoices = await Invoice.find(query)
        .populate('appointmentId', 'scheduledDate scheduledTime status')
        .sort({ generatedAt: -1 });

      res.status(200).json({ success: true, data: invoices });
    })
    .catch(next);
}

function getInvoiceById(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const invoice = await Invoice.findById(req.params.id).populate({
        path: 'appointmentId',
        select: 'scheduledDate scheduledTime status enquiryId serviceId',
        populate: [
          { path: 'enquiryId', select: 'fullName phone email location' },
          { path: 'serviceId', select: 'nameEn category' },
        ],
      });

      if (!invoice) {
        res.status(404).json({ success: false, message: 'Invoice not found' });
        return;
      }

      res.status(200).json({ success: true, data: invoice });
    })
    .catch(next);
}

function deleteInvoice(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const invoice = await Invoice.findByIdAndDelete(req.params.id);
      if (!invoice) {
        res.status(404).json({ success: false, message: 'Invoice not found' });
        return;
      }
      res.status(200).json({ success: true, data: {} });
    })
    .catch(next);
}

module.exports = {
  createInvoice,
  getInvoices,
  getInvoiceById,
  deleteInvoice,
};
