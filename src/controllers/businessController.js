const { Customer } = require('../models/Customer');
const { Quotation } = require('../models/Quotation');
const { InventoryItem } = require('../models/InventoryItem');
const { InventoryMovement } = require('../models/InventoryMovement');
const { Expense } = require('../models/Expense');
const { CompanyProfile } = require('../models/CompanyProfile');
const { Enquiry } = require('../models/Enquiry');
const { Appointment } = require('../models/Appointment');
const { COMPANIES, companyQuery, getCompany } = require('../utils/companies');

const fail = (statusCode, message) => Object.assign(new Error(message), { statusCode });
const allowedCompany = (req) => {
  const id = req.body.companyId || req.query.companyId;
  if (!id || id === 'all') return null;
  if (!getCompany(id)) throw fail(400, 'Choose a valid company');
  return id;
};
const makeNumber = async (Model, field, prefix) => {
  const year = new Date().getFullYear();
  const base = `${prefix}-${year}-`;
  const count = await Model.countDocuments({ [field]: { $regex: `^${base}` } });
  return `${base}${String(count + 1).padStart(5, '0')}`;
};

async function getCompanies(req, res, next) {
  try {
    const saved = await CompanyProfile.find().lean();
    const byId = new Map(saved.map((profile) => [profile.companyId, profile]));
    res.json({ success: true, data: COMPANIES.map((company) => ({ ...company, ...(byId.get(company.id) || {}), ...(company.id === 'greenshield-pest' ? { email: company.email } : {}) })) });
  } catch (error) { next(error); }
}

function updateCompanyProfile(req, res, next) {
  Promise.resolve().then(async () => {
    if (!getCompany(req.params.id)) throw fail(404, 'Company not found');
    const name = String(req.body.name || '').trim();
    if (name.length < 2) throw fail(400, 'Company name is required');
    const profile = await CompanyProfile.findOneAndUpdate(
      { companyId: req.params.id },
      { $set: {
        companyId: req.params.id,
        name,
        address: req.body.address || '',
        phone: req.body.phone || '',
        email: req.body.email || '',
        website: req.body.website || '',
        gstin: req.body.gstin || '',
        proprietorName: req.body.proprietorName || '',
        authorizedSignatory: req.body.authorizedSignatory || '',
        signatureImageUrl: req.body.signatureImageUrl || '',
        stampImageUrl: req.body.stampImageUrl || '',
        bankDetails: {
          bankName: req.body.bankDetails?.bankName || '',
          branch: req.body.bankDetails?.branch || '',
          accountName: req.body.bankDetails?.accountName || '',
          accountNumber: req.body.bankDetails?.accountNumber || '',
          ifsc: req.body.bankDetails?.ifsc || '',
        },
      } },
      { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
    );
    res.json({ success: true, data: profile });
  }).catch(next);
}

async function companySnapshot(companyId) {
  const defaults = getCompany(companyId);
  const saved = await CompanyProfile.findOne({ companyId }).lean();
  return { ...defaults, ...(saved || {}), ...(companyId === 'greenshield-pest' ? { email: defaults.email } : {}) };
}

function getCustomers(req, res, next) {
  Promise.all([
    Customer.find(companyQuery(req.query.companyId)).sort({ lastContactAt: -1 }).lean(),
    Enquiry.aggregate([
      { $match: companyQuery(req.query.companyId) },
      { $sort: { createdAt: -1 } },
      { $group: { _id: { companyId: { $ifNull: ['$companyId', 'greenshield'] }, phone: '$phone' }, fullName: { $first: '$fullName' }, email: { $first: '$email' }, location: { $first: '$location' }, enquiryCount: { $sum: 1 }, lastContactAt: { $max: '$createdAt' } } },
    ]),
  ]).then(([customers, enquiries]) => {
    const byKey = new Map(customers.map((item) => [`${item.companyId}:${item.phone}`, item]));
    enquiries.forEach((item) => {
      const key = `${item._id.companyId}:${item._id.phone}`;
      if (!byKey.has(key)) byKey.set(key, { ...item, companyId: item._id.companyId, phone: item._id.phone, _id: key });
    });
    res.json({ success: true, data: [...byKey.values()].sort((a, b) => new Date(b.lastContactAt) - new Date(a.lastContactAt)) });
  }).catch(next);
}

function getQuotations(req, res, next) {
  Quotation.find(companyQuery(req.query.companyId)).sort({ createdAt: -1 }).then((data) => res.json({ success: true, data })).catch(next);
}

function createQuotation(req, res, next) {
  Promise.resolve().then(async () => {
    const companyId = allowedCompany(req) || 'greenshield';
    const company = await companySnapshot(companyId);
    if (typeof req.body.documentHtml === 'string') {
      const documentHtml = req.body.documentHtml;
      if (!documentHtml.trim() || documentHtml.length > 1000000) throw fail(400, 'Enter quotation content within the size limit');
      const data = await Quotation.create({ quoteNumber: await makeNumber(Quotation, 'quoteNumber', 'QUO'), companyId, companySnapshot: company, documentHtml, subtotal: 0, totalAmount: 0 });
      res.status(201).json({ success: true, data });
      return;
    }
    const customer = req.body.customer || {};
    if (!customer.name || !customer.phone) throw fail(400, 'Customer name and phone are required');
    const requestedOptions = Array.isArray(req.body.pricingOptions) ? req.body.pricingOptions : [];
    const rawItems = Array.isArray(req.body.items) && req.body.items.length ? req.body.items : requestedOptions.map((option) => ({
      description: option.optionName || 'Treatment package', quantity: option.quantity || 1,
      unitPrice: option.rate || 0,
    }));
    if (!rawItems.length) throw fail(400, 'Add at least one pricing option');
    const items = rawItems.map((item) => {
      const description = String(item.description || '').trim();
      const quantity = Math.max(1, Number(item.quantity) || 1);
      const unitPrice = Number(item.unitPrice);
      if (!description || !Number.isFinite(unitPrice) || unitPrice < 0) throw fail(400, 'Enter valid quotation items and prices');
      return { description, quantity, unitPrice, amount: Math.round(quantity * unitPrice * 100) / 100 };
    });
    const options = requestedOptions.map((option) => {
      const quantity = Math.max(0, Number(option.quantity) || 0);
      const rate = Math.max(0, Number(option.rate) || 0);
      const subtotal = Math.max(0, quantity * rate - (Number(option.discount) || 0) + (Number(option.additionalCharges) || 0));
      const applicable = req.body.gstApplicable !== false;
      const gstAmount = applicable ? Math.round(subtotal * Math.max(0, Math.min(100, Number(req.body.gstRate) || 0)) / 100 * 100) / 100 : 0;
      return { ...option, quantity, rate, subtotal, gstAmount, totalWithoutGst: subtotal, totalWithGst: subtotal + gstAmount };
    });
    const subtotal = options.length ? options[0].subtotal : items.reduce((sum, item) => sum + item.amount, 0);
    const discount = Math.min(subtotal, Math.max(0, Number(req.body.discount) || 0));
    const taxable = Math.max(0, subtotal - discount);
    const gstRate = req.body.gstApplicable === false ? 0 : Math.max(0, Math.min(100, Number(req.body.gstRate) || 0));
    const gstAmount = Math.round((taxable * gstRate / 100) * 100) / 100;
    const customerSnapshot = { ...customer, location: customer.location || [customer.address, customer.city, customer.district, customer.pinCode].filter(Boolean).join(', ') };
    const data = await Quotation.create({
      quoteNumber: await makeNumber(Quotation, 'quoteNumber', 'QUO'), companyId,
      companySnapshot: company, customerSnapshot, items, subtotal, discount,
      gstRate, gstAmount, totalAmount: taxable + gstAmount,
      status: req.body.status || 'draft', notes: req.body.notes,
      validUntil: req.body.validUntil || undefined,
      enquiryId: req.body.enquiryId || undefined, appointmentId: req.body.appointmentId || undefined,
      quoteType: req.body.quoteType || 'detailed', subject: req.body.subject, introduction: req.body.introduction,
      properties: req.body.properties || [], pricingOptions: options,
      gstApplicable: req.body.gstApplicable !== false, gstDisplay: req.body.gstDisplay || 'both', gstNumber: req.body.gstNumber,
      totalWithoutGst: options.length ? options[0].totalWithoutGst : taxable,
      warranty: req.body.warranty || {}, scopeItems: req.body.scopeItems || [],
      termsAndConditions: req.body.termsAndConditions || [], payment: req.body.payment || {},
      closingMessage: req.body.closingMessage, proprietorName: req.body.proprietorName,
      includeClientAcceptance: req.body.includeClientAcceptance !== false,
      includeTerms: req.body.includeTerms !== false, includeWarranty: req.body.includeWarranty !== false,
    });
    res.status(201).json({ success: true, data });
  }).catch(next);
}

function deleteQuotation(req, res, next) {
  Quotation.findOneAndDelete({ _id: req.params.id, ...companyQuery(req.query.companyId) })
    .then((data) => data ? res.json({ success: true, data }) : res.status(404).json({ success: false, message: 'Quotation not found' })).catch(next);
}

function updateQuotationDocument(req, res, next) {
  Promise.resolve().then(async () => {
    const documentHtml = req.body.documentHtml;
    if (typeof documentHtml !== 'string' || !documentHtml.trim() || documentHtml.length > 1000000) throw fail(400, 'Enter quotation content within the size limit');
    const quotation = await Quotation.findOneAndUpdate({ _id: req.params.id, ...companyQuery(req.query.companyId) }, { documentHtml }, { new: true, runValidators: true });
    if (!quotation) throw fail(404, 'Quotation not found');
    res.json({ success: true, data: quotation });
  }).catch(next);
}

function updateQuotationStatus(req, res, next) {
  Promise.resolve().then(async () => {
    const status = String(req.body.status || '');
    if (!['draft', 'sent', 'accepted', 'declined'].includes(status)) throw fail(400, 'Choose a valid quotation status');
    const quotation = await Quotation.findOneAndUpdate(
      { _id: req.params.id, ...companyQuery(req.query.companyId) },
      { status },
      { new: true, runValidators: true }
    );
    if (!quotation) throw fail(404, 'Quotation not found');
    res.json({ success: true, data: quotation });
  }).catch(next);
}

function getInventory(req, res, next) {
  InventoryItem.find(companyQuery(req.query.companyId)).sort({ name: 1 }).lean().then(async (items) => {
    const movements = await InventoryMovement.find(companyQuery(req.query.companyId)).populate('itemId', 'name unit').sort({ createdAt: -1 }).limit(100).lean();
    res.json({ success: true, data: items, movements });
  }).catch(next);
}

function createInventoryItem(req, res, next) {
  Promise.resolve().then(async () => {
    const companyId = allowedCompany(req) || 'greenshield';
    const item = await InventoryItem.create({ ...req.body, companyId });
    if (item.quantity > 0) await InventoryMovement.create({ companyId, itemId: item._id, type: 'stock-in', quantity: item.quantity, notes: 'Opening stock' });
    res.status(201).json({ success: true, data: item });
  }).catch(next);
}

function updateInventoryItem(req, res, next) {
  Promise.resolve().then(async () => {
    const companyId = allowedCompany(req);
    const updates = {};
    ['name', 'category', 'unit', 'supplier'].forEach((field) => {
      if (req.body[field] !== undefined) updates[field] = String(req.body[field]).trim();
    });
    ['purchasePrice', 'lowStockAt'].forEach((field) => {
      if (req.body[field] !== undefined) {
        const value = Number(req.body[field]);
        if (!Number.isFinite(value) || value < 0) throw fail(400, `${field} must be a non-negative number`);
        updates[field] = value;
      }
    });
    if (!Object.keys(updates).length) throw fail(400, 'Provide inventory fields to update');
    if (updates.name !== undefined && !updates.name) throw fail(400, 'Item name is required');
    const item = await InventoryItem.findOneAndUpdate(
      { _id: req.params.id, ...(companyId ? { companyId } : {}) },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!item) throw fail(404, 'Inventory item not found');
    res.json({ success: true, data: item });
  }).catch(next);
}

function addInventoryMovement(req, res, next) {
  Promise.resolve().then(async () => {
    const companyId = allowedCompany(req) || 'greenshield';
    const quantity = Math.floor(Number(req.body.quantity));
    const type = req.body.type;
    if (!Number.isInteger(quantity) || quantity < 1 || !['stock-in', 'stock-out'].includes(type)) throw fail(400, 'Enter a valid stock movement');
    if (req.body.appointmentId && !require('mongoose').isValidObjectId(req.body.appointmentId)) throw fail(400, 'Enter a valid appointment ID');
    if (req.body.appointmentId && !(await Appointment.exists({ _id: req.body.appointmentId, ...companyQuery(companyId) }))) throw fail(404, 'Appointment not found for this company');
    const delta = type === 'stock-in' ? quantity : -quantity;
    const item = await InventoryItem.findOneAndUpdate(
      { _id: req.params.id, companyId, ...(delta < 0 ? { quantity: { $gte: quantity } } : {}) },
      { $inc: { quantity: delta } }, { new: true, runValidators: true }
    );
    if (!item) throw fail(409, 'Item not found for this company or there is not enough stock');
    const movement = await InventoryMovement.create({ companyId, itemId: item._id, type, quantity, appointmentId: req.body.appointmentId || undefined, notes: req.body.notes });
    res.status(201).json({ success: true, data: { item, movement } });
  }).catch(next);
}

function createExpense(req, res, next) {
  Promise.resolve().then(async () => {
    const companyId = allowedCompany(req) || 'greenshield';
    const amount = Number(req.body.amount);
    if (!Number.isFinite(amount) || amount <= 0) throw fail(400, 'Enter an amount greater than zero');
    const record = await Expense.create({ ...req.body, companyId, amount });
    res.status(201).json({ success: true, data: record });
  }).catch(next);
}

function getExpenses(req, res, next) {
  Expense.find(companyQuery(req.query.companyId)).sort({ transactionDate: -1 }).then((data) => res.json({ success: true, data })).catch(next);
}

function updateExpense(req, res, next) {
  Promise.resolve().then(async () => {
    const companyId = allowedCompany(req);
    const updates = {};
    if (req.body.direction !== undefined) {
      if (!['debit', 'credit'].includes(req.body.direction)) throw fail(400, 'Choose debit or credit');
      updates.direction = req.body.direction;
    }
    for (const field of ['category', 'description', 'counterparty']) {
      if (req.body[field] !== undefined) updates[field] = String(req.body[field]).trim();
    }
    if (req.body.amount !== undefined) {
      updates.amount = Number(req.body.amount);
      if (!Number.isFinite(updates.amount) || updates.amount <= 0) throw fail(400, 'Enter an amount greater than zero');
    }
    if (req.body.transactionDate !== undefined) {
      updates.transactionDate = new Date(req.body.transactionDate);
      if (Number.isNaN(updates.transactionDate.getTime())) throw fail(400, 'Enter a valid transaction date');
    }
    if (!Object.keys(updates).length) throw fail(400, 'Provide transaction fields to update');
    if (updates.category !== undefined && !updates.category) throw fail(400, 'Category is required');
    if (updates.description !== undefined && !updates.description) throw fail(400, 'Description is required');
    const record = await Expense.findOneAndUpdate(
      { _id: req.params.id, ...(companyId ? companyQuery(companyId) : {}) },
      { $set: updates },
      { new: true, runValidators: true }
    );
    if (!record) throw fail(404, 'Transaction not found');
    res.json({ success: true, data: record });
  }).catch(next);
}

function deleteExpense(req, res, next) {
  Expense.findOneAndDelete({ _id: req.params.id, ...companyQuery(req.query.companyId) })
    .then((data) => data ? res.json({ success: true, data }) : res.status(404).json({ success: false, message: 'Transaction not found' })).catch(next);
}

module.exports = { getCompanies, updateCompanyProfile, getCustomers, getQuotations, createQuotation, updateQuotationDocument, updateQuotationStatus, deleteQuotation, getInventory, createInventoryItem, updateInventoryItem, addInventoryMovement, createExpense, getExpenses, updateExpense, deleteExpense, companySnapshot };
