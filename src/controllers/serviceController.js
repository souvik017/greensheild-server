const { Service } = require('../models/Service');
const { translateText, slugify } = require('../utils/translate');

// Inactive, locked, and disabled services are admin-only records.
const PUBLIC_STATUSES = ['active', 'comingSoon'];

async function ensureUniqueSlug(body, existingId) {
  const base = body.slug || slugify(body.nameEn || 'service');
  let slug = base;
  let i = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await Service.exists({ slug, _id: { $ne: existingId } })) {
    slug = `${base}-${i}`;
    i += 1;
  }
  body.slug = slug;
}

async function applyDescriptionFields(body) {
  const description = body.description || body.shortDescription;
  if (description) {
    const [bn, hi] = await Promise.all([
      translateText(description, 'bn'),
      translateText(description, 'hi'),
    ]);
    body.shortDescription = description;
    body.shortDescriptionBn = bn || description;
    body.shortDescriptionHi = hi || description;
  }
  delete body.description;
}

function getPublicServices(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const services = await Service.find({ status: { $in: PUBLIC_STATUSES } }).sort({
        isFeatured: -1,
        nameEn: 1,
      });
      res.status(200).json({ success: true, data: services });
    })
    .catch(next);
}

function getPublicServiceBySlug(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const service = await Service.findOne({
        slug: req.params.slug,
        status: { $in: PUBLIC_STATUSES },
      });
      if (!service) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }
      res.status(200).json({ success: true, data: service });
    })
    .catch(next);
}

function getAllServicesAdmin(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { category, status } = req.query;
      const query = {};
      if (category) query.category = category;
      if (status) query.status = status;
      const services = await Service.find(query).sort({ createdAt: -1 });
      res.status(200).json({ success: true, data: services });
    })
    .catch(next);
}

function getServiceByIdAdmin(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const service = await Service.findById(req.params.id);
      if (!service) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }
      res.status(200).json({ success: true, data: service });
    })
    .catch(next);
}

function createService(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const body = { ...req.body };
      await applyDescriptionFields(body);
      await ensureUniqueSlug(body);
      if (!body.icon) body.icon = 'Box';
      if (!body.status) body.status = 'active';

      const service = await Service.create(body);
      res.status(201).json({ success: true, data: service });
    })
    .catch(next);
}

function updateService(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const existing = await Service.findById(req.params.id);
      if (!existing) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }

      const body = { ...req.body };
      if (body.slug && body.slug !== existing.slug) {
        await ensureUniqueSlug(body, existing._id);
      }
      if (body.description || body.shortDescription) {
        await applyDescriptionFields(body);
      }

      const service = await Service.findByIdAndUpdate(req.params.id, body, {
        new: true,
        runValidators: true,
      });
      res.status(200).json({ success: true, data: service });
    })
    .catch(next);
}

function updateServiceStatus(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const { status } = req.body;
      if (!status) {
        res.status(400).json({ success: false, message: 'Please provide status' });
        return;
      }
      const service = await Service.findByIdAndUpdate(
        req.params.id,
        { status },
        { new: true, runValidators: true }
      );
      if (!service) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }
      res.status(200).json({ success: true, data: service });
    })
    .catch(next);
}

function deleteService(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const service = await Service.findByIdAndDelete(req.params.id);
      if (!service) {
        res.status(404).json({ success: false, message: 'Service not found' });
        return;
      }
      res.status(200).json({ success: true, data: {} });
    })
    .catch(next);
}

function bulkCreateServices(req, res, next) {
  Promise.resolve()
    .then(async () => {
      const items = Array.isArray(req.body)
        ? req.body
        : req.body.services || req.body.data || [];

      if (!Array.isArray(items) || items.length === 0) {
        res.status(400).json({ success: false, message: 'Provide a non-empty array of services' });
        return;
      }

      const created = [];
      const errors = [];

      for (const item of items) {
        try {
          const body = { ...item };
          await applyDescriptionFields(body);
          await ensureUniqueSlug(body);
          if (!body.icon) body.icon = 'Box';
          if (!body.status) body.status = 'active';
          const service = await Service.create(body);
          created.push(service);
        } catch (err) {
          errors.push({ nameEn: item && item.nameEn, message: err.message });
        }
      }

      res.status(201).json({ success: true, data: { created, errors } });
    })
    .catch(next);
}

module.exports = {
  getPublicServices,
  getPublicServiceBySlug,
  getAllServicesAdmin,
  getServiceByIdAdmin,
  createService,
  updateService,
  updateServiceStatus,
  deleteService,
  bulkCreateServices,
};
