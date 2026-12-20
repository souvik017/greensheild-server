const { Invoice } = require('../models/Invoice');
const { Service } = require('../models/Service');
const mongoose = require('mongoose');
const { Appointment } = require('../models/Appointment');
const { companyQuery } = require('../utils/companies');
const { companySnapshot: getCompanySnapshot } = require('./businessController');
const { getISTDayRange } = require('../utils/dateRange');

function generateInvoiceNumber(sequence) {
  const year = new Date().getFullYear();
  return `INV-${year}-${String(sequence).padStart(6, '0')}`;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function normalizePayments(raw, total) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > 2) throw Object.assign(new Error('An invoice can have at most two payments'), { statusCode: 400 });
  const payments = raw.map((payment) => {
    const date = new Date(payment.date);
    const mode = String(payment.mode || '').trim();
    const amount = round2(Number(payment.amount));
    if (!payment.date || Number.isNaN(date.getTime()) || !mode || !Number.isFinite(amount) || amount <= 0) {
      throw Object.assign(new Error('Each payment needs a valid date, mode and positive amount'), { statusCode: 400 });
    }
    return { date, mode, amount };
  });
  if (round2(payments.reduce((sum, payment) => sum + payment.amount, 0)) > total) {
    throw Object.assign(new Error('Payments cannot exceed the invoice total'), { statusCode: 400 });
  }
  return payments;
}

async function buildInvoiceItems(req) {
  const raw = Array.isArray(req.body.items) ? req.body.items : [];

  if (raw.length === 0) return null;

  const serviceIds = [...new Set(raw.map((item) => item.serviceId).filter((id) => id && mongoose.isValidObjectId(id)).map(String))];
  const services = serviceIds.length ? await Service.find({ _id: { $in: serviceIds } }).select('hsnSac').lean() : [];
  const serviceCodes = new Map(services.map((service) => [String(service._id), service.hsnSac]));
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
      hsnSac: item.serviceId ? serviceCodes.get(String(item.serviceId)) || undefined : undefined,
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

function normalizeTerms(termsRaw) {
  if (Array.isArray(termsRaw)) return termsRaw.map((line) => String(line).trim()).filter(Boolean);
  if (typeof termsRaw === 'string' && termsRaw.trim()) return termsRaw.split('\n').map((line) => line.trim()).filter(Boolean);
  return undefined;
}

async function saveInvoiceWithUniqueNumber(invoiceBody) {
  const year = new Date().getFullYear();
  const yearPrefix = `INV-${year}-`;
  for (let attempt = 0; attempt < 5; attempt += 1) {
    const latestInvoice = await Invoice.findOne({ invoiceNumber: { $regex: `^${yearPrefix}` } })
      .sort({ invoiceNumber: -1 })
      .select('invoiceNumber')
      .lean();
    const latestSequence = Number(latestInvoice?.invoiceNumber?.slice(yearPrefix.length)) || 0;
    try {
      return await Invoice.create({ ...invoiceBody, invoiceNumber: generateInvoiceNumber(latestSequence + 1) });
    } catch (error) {
      if (error.code !== 11000) throw error;
      if (attempt === 4) {
        throw Object.assign(new Error('Could not allocate a unique invoice number. Please try again.'), { statusCode: 409 });
      }
    }
  }
  throw Object.assign(new Error('Could not allocate a unique invoice number. Please try again.'), { statusCode: 409 });
}

function invoiceFormatFor(companyId, requestedFormat) {
  if (['home-solutions', 'pest-control', 'general'].includes(requestedFormat)) return requestedFormat;
  return companyId === 'greenshield-pest' ? 'pest-control' : 'home-solutions';
}

function createInvoice(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const appointment = await Appointment.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) })
        .populate('enquiryId', 'fullName phone email location')
        .populate('serviceId', 'nameEn category shortDescription longDescription')
        .populate('serviceIds', 'nameEn nameHi nameBn category shortDescription longDescription');

      if (!appointment) {
        res.status(404).json({ success: false, message: 'Appointment not found' });
        return;
      }
      const appointmentCompanyId = appointment.companyId || 'greenshield';
      const invoiceCompanyId = req.body.companyId || appointmentCompanyId;
      companyQuery(invoiceCompanyId);

      let itemsData;
      try {
        itemsData = await buildInvoiceItems(req);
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
        companyId: invoiceCompanyId,
        companySnapshot: await getCompanySnapshot(invoiceCompanyId),
        invoiceFormat: invoiceFormatFor(invoiceCompanyId, req.body.invoiceFormat),
        appointmentId: appointment._id,
        customerSnapshot,
        serviceSnapshot,
        totalAmount,
        notes: req.body.notes,
        status: req.body.paymentStatus === 'PAID' ? 'paid' : req.body.status || 'issued',
        paymentStatus: req.body.paymentStatus === 'PAID' ? 'PAID' : 'UNPAID',
        dueDate: req.body.dueDate ? new Date(String(req.body.dueDate)) : undefined,
      };
      invoiceBody.payments = normalizePayments(req.body.payments, totalAmount);
      if (invoiceBody.payments.length) {
        const paid = round2(invoiceBody.payments.reduce((sum, payment) => sum + payment.amount, 0)) >= totalAmount;
        invoiceBody.paymentStatus = paid ? 'PAID' : 'UNPAID';
        invoiceBody.status = paid ? 'paid' : 'issued';
      }

      if (itemsData) {
        invoiceBody.items = itemsData.items;
        invoiceBody.subtotal = itemsData.subtotal;
        invoiceBody.gstRate = itemsData.gstRate;
        invoiceBody.gstAmount = itemsData.gstAmount;
        invoiceBody.gstNumber = String(req.body.gstNumber || '').trim() || undefined;
        invoiceBody.terms = normalizeTerms(req.body.terms);
      }

      const invoice = await saveInvoiceWithUniqueNumber(invoiceBody);

      await Appointment.findByIdAndUpdate(appointment._id, { status: 'completed' }, { new: true });

      res.status(201).json({ success: true, data: invoice });
    })
    .catch(next);
}

function createInvoiceForCustomer(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const companyId = req.body.companyId || 'greenshield';
      companyQuery(companyId); // validates the requested company before saving.
      const customer = req.body.customer && typeof req.body.customer === 'object' ? req.body.customer : {};
      const customerSnapshot = {
        name: String(customer.name || '').trim(),
        phone: String(customer.phone || '').trim(),
        email: String(customer.email || '').trim(),
        location: String(customer.location || '').trim(),
        gstin: String(customer.gstin || '').trim(),
      };
      if (!customerSnapshot.name || !customerSnapshot.phone) {
        res.status(400).json({ success: false, message: 'Customer name and phone are required' });
        return;
      }

      let itemsData;
      try {
        itemsData = await buildInvoiceItems(req);
      } catch (error) {
        res.status(error.statusCode || 400).json({ success: false, message: error.message });
        return;
      }
      if (!itemsData) {
        res.status(400).json({ success: false, message: 'Add at least one invoice item' });
        return;
      }

      const paymentStatus = String(req.body.paymentStatus || 'UNPAID').toUpperCase() === 'PAID' ? 'PAID' : 'UNPAID';
      const payments = normalizePayments(req.body.payments, itemsData.totalAmount);
      const effectiveStatus = payments.length ? (round2(payments.reduce((sum, payment) => sum + payment.amount, 0)) >= itemsData.totalAmount ? 'PAID' : 'UNPAID') : paymentStatus;
      const invoice = await saveInvoiceWithUniqueNumber({
        companyId,
        companySnapshot: await getCompanySnapshot(companyId),
        invoiceFormat: invoiceFormatFor(companyId, req.body.invoiceFormat),
        customerSnapshot,
        serviceSnapshot: { name: itemsData.items[0]?.description },
        items: itemsData.items,
        subtotal: itemsData.subtotal,
        gstRate: itemsData.gstRate,
        gstAmount: itemsData.gstAmount,
        totalAmount: itemsData.totalAmount,
        gstNumber: String(req.body.gstNumber || '').trim() || undefined,
        notes: req.body.notes,
        terms: normalizeTerms(req.body.terms),
        dueDate: req.body.dueDate ? new Date(String(req.body.dueDate)) : undefined,
        payments,
        paymentStatus: effectiveStatus,
        status: effectiveStatus === 'PAID' ? 'paid' : 'issued',
      });
      res.status(201).json({ success: true, data: invoice });
    })
    .catch(next);
}

function getInvoices(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { appointmentId, status, dateFrom, dateTo } = req.query;
      const query = {};
      Object.assign(query, companyQuery(req.query.companyId));
      if (appointmentId) query.appointmentId = appointmentId;
      if (status) query.status = status;
      if (dateFrom || dateTo) {
        query.generatedAt = {};
        if (dateFrom) query.generatedAt.$gte = getISTDayRange(dateFrom).start;
        if (dateTo) query.generatedAt.$lt = getISTDayRange(dateTo).end;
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
      const invoice = await Invoice.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) }).populate({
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
      if (req.query.companyId && req.query.companyId !== 'all' && invoice.companyId && invoice.companyId !== req.query.companyId) {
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
      const invoice = await Invoice.findOneAndDelete({ _id: req.params.id, ...companyQuery(req.query.companyId) });
      if (!invoice) {
        res.status(404).json({ success: false, message: 'Invoice not found' });
        return;
      }
      res.status(200).json({ success: true, data: {} });
    })
    .catch(next);
}

function updateInvoicePaymentStatus(req, res, next) {
  Promise.resolve()
    .then(async () => {
      if (Array.isArray(req.body.payments)) {
        const invoice = await Invoice.findOne({ _id: req.params.id, ...companyQuery(req.query.companyId) });
        if (!invoice) return res.status(404).json({ success: false, message: 'Invoice not found' });
        const payments = normalizePayments(req.body.payments, invoice.totalAmount);
        const paid = round2(payments.reduce((sum, payment) => sum + payment.amount, 0));
        invoice.payments = payments;
        invoice.paymentStatus = paid >= invoice.totalAmount ? 'PAID' : 'UNPAID';
        invoice.status = invoice.paymentStatus === 'PAID' ? 'paid' : 'issued';
        await invoice.save();
        return res.json({ success: true, data: invoice });
      }
      const paymentStatus = String(req.body.paymentStatus || '').toUpperCase();
      if (!['PAID', 'UNPAID'].includes(paymentStatus)) {
        res.status(400).json({ success: false, message: 'Payment status must be PAID or UNPAID' });
        return;
      }
      const invoice = await Invoice.findOneAndUpdate(
        { _id: req.params.id, ...companyQuery(req.query.companyId) },
        { paymentStatus, status: paymentStatus === 'PAID' ? 'paid' : 'issued' },
        { new: true, runValidators: true }
      );
      if (!invoice) {
        res.status(404).json({ success: false, message: 'Invoice not found' });
        return;
      }
      res.status(200).json({ success: true, data: invoice });
    })
    .catch(next);
}

module.exports = {
  createInvoice,
  createInvoiceForCustomer,
  getInvoices,
  getInvoiceById,
  deleteInvoice,
  updateInvoicePaymentStatus,
};
