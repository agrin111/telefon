import type { Contact } from './types';
import { CONTACT_GROUP_LABEL } from './labels';
import { contactNumbers } from './contacts';

const COLUMNS = [
  'گروه',
  'نام',
  'نام خانوادگی',
  'شرکت',
  'سمت',
  'صنف',
  'موبایل',
  'تلفن',
  'شماره‌های تماس',
  'ایمیل',
  'شماره کارت',
  'شهر',
  'نشانی',
  'توضیحات',
  'ستاره‌دار',
  'تاریخ ثبت',
] as const;

/** جلوگیری از اجرای فرمول هنگام باز کردن CSV در اکسل. */
export function sanitizeCsvCell(value: string | number | null | undefined): string {
  const text = String(value ?? '');
  if (/^[=+\-@\t\r]/.test(text)) return `'${text}`;
  return text;
}

function quote(value: string | number | null | undefined): string {
  const safe = sanitizeCsvCell(value);
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

function isoDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toISOString().slice(0, 10);
}

/**
 * CSV سازگار با اکسل (با BOM و CRLF) از فهرست مخاطبان.
 * تابع خالص است تا در تست هم قابل استفاده باشد.
 */
export function buildContactsCsv(contacts: Contact[]): string {
  const rows: string[] = [];
  rows.push(COLUMNS.map((column) => quote(column)).join(','));

  for (const contact of contacts) {
    const numbers = contactNumbers(contact)
      .map((number) => `${number.label}: ${number.value}`)
      .join(' | ');
    rows.push(
      [
        CONTACT_GROUP_LABEL[contact.group],
        contact.firstName,
        contact.lastName,
        contact.company,
        contact.title,
        contact.trade,
        contact.mobile,
        contact.phone,
        numbers,
        contact.email,
        contact.cardNumber,
        contact.city,
        contact.address,
        contact.notes,
        contact.isFavorite ? 'بله' : 'خیر',
        isoDate(contact.createdAt),
      ]
        .map((value) => quote(value))
        .join(','),
    );
  }

  // BOM لازم است تا اکسل فارسی ویندوز متن را درست بخواند.
  return `\uFEFF${rows.join('\r\n')}\r\n`;
}

/** فایل پشتیبان JSON با ساختار نسخه‌دار. */
export function buildBackupJson(contacts: Contact[]): string {
  return `${JSON.stringify(
    {
      app: 'Agrin Telefon',
      version: 1,
      exportedAt: new Date().toISOString(),
      count: contacts.length,
      contacts,
    },
    null,
    2,
  )}\n`;
}

/** نام فایل پیشنهادی بر اساس تاریخ میلادی (نام فایل فارسی در ویندوز مشکل‌ساز است). */
export function exportBaseName(prefix: string): string {
  const now = new Date();
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${prefix}-${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}`;
}
