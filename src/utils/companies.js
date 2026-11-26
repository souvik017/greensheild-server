const COMPANIES = [
  {
    id: 'greenshield',
    name: 'GreenShield Home Solutions',
    website: 'www.greenshieldhomesolutions.in',
    phone: '+91 8282050022',
    email: 'greenshieldhomesolutions@gmail.com',
    address: 'Kolkata, West Bengal, India',
    gstin: '',
  },
  {
    id: 'greenshield-pest',
    name: 'GreenShield Pest Control',
    website: 'greenshieldhomesolutions.in/pest-control',
    phone: '+91 8282050022',
    email: 'greenshieldhomesolutions@gmail.com',
    address: 'Kolkata, West Bengal, India',
    gstin: '',
  },
];

const DEFAULT_COMPANY_ID = COMPANIES[0].id;
const getCompany = (id) => COMPANIES.find((company) => company.id === id);
const companyQuery = (companyId) => {
  if (!companyId || companyId === 'all') return {};
  if (!getCompany(companyId)) {
    const error = new Error(`Unknown companyId: ${companyId}`);
    error.statusCode = 400;
    throw error;
  }
  if (companyId === DEFAULT_COMPANY_ID) return { companyId: { $in: [companyId, null] } };
  return { companyId };
};

module.exports = { COMPANIES, DEFAULT_COMPANY_ID, getCompany, companyQuery };
