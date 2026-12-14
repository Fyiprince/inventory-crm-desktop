const XLSX = require('xlsx');
const prisma = require('../prisma');

function cleanValue(value) {
  return value === undefined || value === null
    ? ''
    : String(value).trim();
}

function normalizeKey(value) {
  return cleanValue(value)
    .toLowerCase()
    .replace(/[\s_-]+/g, '')
    .replace(/[^\w]/g, '');
}

function convertSupplierRow(row) {
  const normalized = {};
  for (const [key, value] of Object.entries(row || {})) {
    normalized[normalizeKey(key)] = value;
  }

  const getField = (keys) => {
    for (const key of keys) {
      const value = cleanValue(normalized[normalizeKey(key)]);
      if (value) return value;
    }
    return '';
  };

  return {
    name: getField([
      'name',
      'supplier',
      'suppliername',
      'vendor',
      'vendorname',
      'company',
      'companyname',
      'suppliervendor',
      'firm',
      'firmname',
    ]),
    contact: getField([
      'contact',
      'contactperson',
      'contactpersonname',
      'contactname',
      'person',
      'representative',
      'primarycontact',
    ]),
    phone: getField([
      'phone',
      'mobile',
      'mobilenumber',
      'mobileno',
      'phoneno',
      'phonenumber',
      'contactnumber',
      'supplierphone',
      'telephone',
    ]),
    email: getField(['email', 'emailaddress', 'mail']),
    gstNumber: getField([
      'gstin',
      'gstnumber',
      'gstnumbergstin',
      'gstregistrationnumber',
      'gst',
      'taxid',
    ]),
    address: getField([
      'address',
      'supplieraddress',
      'vendoraddress',
      'billingaddress',
    ]),
  };
}

function parseSpreadsheet(buffer) {
  const workbook = XLSX.read(buffer, {
    type: 'buffer',
    cellDates: true,
  });
  const sheetName = workbook.SheetNames[0];
  if (!sheetName) {
    throw new Error('Supplier file does not contain a worksheet');
  }

  return XLSX.utils.sheet_to_json(workbook.Sheets[sheetName], {
    defval: '',
    raw: false,
  });
}

async function importSuppliers(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    throw new Error('No suppliers found in the imported file');
  }

  const result = {
    totalRows: rows.length,
    imported: 0,
    updated: 0,
    skipped: 0,
    errors: [],
  };

  await prisma.$transaction(async (tx) => {
    const suppliers = await tx.supplier.findMany();

    for (let index = 0; index < rows.length; index += 1) {
      const rowNumber = index + 2;
      try {
        const supplier = convertSupplierRow(rows[index]);
        if (!supplier.name) {
          result.skipped += 1;
          result.errors.push({
            row: rowNumber,
            message: 'Supplier name is missing',
          });
          continue;
        }

        if (
          supplier.email &&
          !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(supplier.email)
        ) {
          result.skipped += 1;
          result.errors.push({
            row: rowNumber,
            message: 'Email address is invalid',
          });
          continue;
        }

        const existing = suppliers.find(
          (item) =>
            item.name.trim().toLocaleLowerCase() ===
            supplier.name.toLocaleLowerCase()
        );
        const data = Object.fromEntries(
          Object.entries(supplier)
            .filter(([key, value]) => key !== 'name' && value)
            .map(([key, value]) => [key, value])
        );

        if (existing) {
          const updated = await tx.supplier.update({
            where: { id: existing.id },
            data,
          });
          Object.assign(existing, updated);
          result.updated += 1;
        } else {
          const created = await tx.supplier.create({
            data: {
              name: supplier.name,
              contact: supplier.contact || null,
              phone: supplier.phone || null,
              email: supplier.email || null,
              gstNumber: supplier.gstNumber || null,
              address: supplier.address || null,
            },
          });
          suppliers.push(created);
          result.imported += 1;
        }
      } catch (error) {
        result.skipped += 1;
        result.errors.push({
          row: rowNumber,
          message: error.message || 'Failed to import supplier',
        });
      }
    }
  });

  return result;
}

async function importFromFile(buffer, filename) {
  if (!Buffer.isBuffer(buffer)) {
    throw new Error('Invalid uploaded file');
  }

  const extension = String(filename || '').toLowerCase().split('.').pop();
  if (!['xlsx', 'xls', 'csv'].includes(extension)) {
    throw new Error('Please upload an Excel (.xlsx, .xls) or CSV (.csv) file');
  }

  return importSuppliers(parseSpreadsheet(buffer));
}

module.exports = {
  convertSupplierRow,
  parseSpreadsheet,
  importSuppliers,
  importFromFile,
};
