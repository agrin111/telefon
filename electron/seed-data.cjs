/**
 * خواندن داده اولیه دفتر تلفن از فایل TSV.
 *
 * هر ردیف با نام گروه شروع می‌شود و ستون‌های بعدی بر اساس همان گروه تفسیر می‌شوند
 * (هم‌ترتیب با برگه‌های فایل «دفتر تلفن.xlsx»):
 *   PARTNER    → نام‌خانوادگی، شرکت، صنف، تلفن، موبایل، توضیحات، شهر، نشانی
 *   CUSTOMER   → نام، نام‌خانوادگی، شرکت، سمت، تلفن، موبایل، ایمیل، شهر، نشانی
 *   CONTRACTOR → نام، نام‌خانوادگی، صنف، تلفن، موبایل، شماره کارت، شهر، نشانی
 */

const COLUMNS = {
  PARTNER: ['lastName', 'company', 'trade', 'phone', 'mobile', 'notes', 'city', 'address'],
  CUSTOMER: ['firstName', 'lastName', 'company', 'title', 'phone', 'mobile', 'email', 'city', 'address'],
  CONTRACTOR: ['firstName', 'lastName', 'trade', 'phone', 'mobile', 'cardNumber', 'city', 'address'],
};

const FIELD_ORDER = [
  'firstName',
  'lastName',
  'company',
  'title',
  'trade',
  'phone',
  'mobile',
  'email',
  'cardNumber',
  'city',
  'address',
  'notes',
];

/** @returns {Array<Record<string, string | null> & {id: string, group: string, isFavorite: boolean}>} */
function parseSeed(text) {
  if (typeof text !== 'string' || text.trim() === '') {
    throw new Error('داده اولیه دفتر تلفن خالی است.');
  }

  const counters = { PARTNER: 0, CUSTOMER: 0, CONTRACTOR: 0 };

  return text
    .split(/\r?\n/)
    // فاصله انتهایی نباید حذف شود، چون ستون‌های خالی انتهای ردیف را از بین می‌برد.
    .map((line) => line.replace(/\r$/, ''))
    .filter((line) => line.trim() !== '')
    .map((line, index) => {
      const cells = line.split('\t');
      const group = (cells.shift() ?? '').trim();
      const columns = COLUMNS[group];
      if (!columns) {
        throw new Error(`گروه ناشناخته در ردیف ${index + 1} داده اولیه: ${group}`);
      }
      if (cells.length !== columns.length) {
        throw new Error(
          `ردیف ${index + 1} داده اولیه ${columns.length} ستون لازم دارد اما ${cells.length} ستون دارد.`,
        );
      }

      const row = { id: '', group, isFavorite: false };
      for (const field of FIELD_ORDER) row[field] = null;
      columns.forEach((field, columnIndex) => {
        const value = cells[columnIndex].trim();
        row[field] = value === '' ? null : value;
      });

      counters[group] += 1;
      row.id = `pb-${group.toLowerCase()}-${String(counters[group]).padStart(3, '0')}`;
      return row;
    });
}

module.exports = { parseSeed, COLUMNS, FIELD_ORDER };
