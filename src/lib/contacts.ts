/**
 * منطق خالص دفتر تلفن — بدون وابستگی به سرور، دیتابیس یا React.
 * در سمت کلاینت (فیلتر و مرتب‌سازی زنده) و سمت سرور (خروجی CSV) استفاده می‌شود.
 */

export type ContactGroupKey = 'PARTNER' | 'CUSTOMER' | 'CONTRACTOR';

export const CONTACT_GROUP_ORDER: ContactGroupKey[] = ['PARTNER', 'CUSTOMER', 'CONTRACTOR'];

/** حداقل شکل داده‌ای که برای جستجو/مرتب‌سازی لازم است (سازگار با ردیف دیتابیس و ردیف رابط کاربری). */
export interface ContactLike {
  group: string;
  firstName?: string | null;
  lastName?: string | null;
  company?: string | null;
  title?: string | null;
  trade?: string | null;
  phone?: string | null;
  mobile?: string | null;
  email?: string | null;
  cardNumber?: string | null;
  city?: string | null;
  address?: string | null;
  notes?: string | null;
  isFavorite?: boolean | null;
  createdAt?: Date | string | null;
}

const FA_DIGITS = '۰۱۲۳۴۵۶۷۸۹';
const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';

/** ارقام فارسی/عربی را به لاتین تبدیل می‌کند. */
export function toLatinDigits(value: string): string {
  return value
    .replace(/[۰-۹]/g, (digit) => String(FA_DIGITS.indexOf(digit)))
    .replace(/[٠-٩]/g, (digit) => String(AR_DIGITS.indexOf(digit)));
}

/**
 * یکسان‌سازی نوشتاری متن فارسی برای جستجو:
 * حذف نیم‌فاصله، یکسان‌سازی «ي/ك»، ارقام لاتین و فاصله‌های تکراری.
 */
export function normalizeSearchText(value: string | null | undefined): string {
  if (!value) return '';
  return toLatinDigits(String(value))
    .replace(/[\u064A\u0649]/g, 'ی')
    .replace(/\u0643/g, 'ک')
    .replace(/[\u200B-\u200F\uFEFF]/g, '')
    .replace(/\u0640/g, '')
    .replace(/[\u064B-\u065F]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
}

/** تنها ارقام لاتین یک شماره — برای ساخت لینک تماس و جستجوی عددی. */
export function digitsOnly(value: string | null | undefined): string {
  return toLatinDigits(String(value ?? '')).replace(/[^\d]/g, '');
}

/**
 * نرمال‌سازی موبایل: حذف فاصله و خط تیره، تبدیل پیش‌شماره ۰۰۹۸/۹۸ به ۰.
 * چند شماره با «-» از هم جدا می‌مانند و هر کدام جداگانه نرمال می‌شوند.
 */
export function normalizeMobileString(value: string | null | undefined): string {
  if (!value) return '';
  const parts = toLatinDigits(String(value))
    .split(/[\/,\u060C\s]+/)
    .flatMap((part) => part.split('-'))
    .map((part) => digitsOnly(part))
    .filter(Boolean)
    .map((part) => {
      if (part.startsWith('0098')) return `0${part.slice(4)}`;
      if (part.startsWith('98') && part.length >= 12) return `0${part.slice(2)}`;
      // اکسل صفر ابتدای شماره ۱۰ رقمی را حذف می‌کند. شماره‌های ۱۱ رقمی دست‌نخورده می‌مانند
      // تا شماره‌های مشکوک داده اصلی (مثل 91216061674) به شماره نامعتبر ۱۲ رقمی تبدیل نشوند.
      if (/^9\d{9}$/.test(part)) return `0${part}`;
      return part;
    });
  return parts.join('-');
}

/**
 * تفکیک یک فیلد شماره به شماره‌های مستقل.
 * «66674052/66674053» → دو شماره، «22145604-5» → یک شماره با پسوند بازه،
 * «021-36056031» → یک شماره با پیش‌شماره شهر.
 */
function splitNumberField(raw: string): { value: string; dial: string }[] {
  const pieces = String(raw)
    .split(/[-\/,\u060C\s]+/)
    .map((piece) => piece.trim())
    .filter(Boolean);

  const out: { value: string; dial: string }[] = [];
  for (const piece of pieces) {
    const digits = digitsOnly(piece);
    if (!digits) continue;
    const last = out[out.length - 1];
    if (!last) {
      out.push({ value: piece, dial: digits });
      continue;
    }
    // شماره کوتاه بعد از یک شماره کامل (مانند «-5» یا «-400») پسوند بازه است و
    // بخشی از شماره قابل تماس نیست؛ اما پیش‌شماره شهر («021-36056031») به آن می‌پیوندد.
    if (digits.length >= 6 && last.dial.length >= 5) {
      out.push({ value: piece, dial: digits });
    } else {
      last.value = `${last.value}-${piece}`;
      if (digits.length >= 6) last.dial = `${last.dial}${digits}`;
    }
  }
  return out;
}

/** نخستین شماره قابل تماس یک مخاطب (موبایل در اولویت) برای لینک tel:. */
export function primaryDialNumber(contact: ContactLike): string {
  const first = contactNumbers(contact)[0];
  return first ? first.dial : '';
}

/** همه شماره‌های تماس یک مخاطب، آماده نمایش، کپی و تماس. */
export function contactNumbers(contact: ContactLike): { label: string; value: string; dial: string }[] {
  const out: { label: string; value: string; dial: string }[] = [];
  if (contact.mobile) {
    for (const part of splitNumberField(String(contact.mobile))) {
      out.push({ label: 'موبایل', ...part });
    }
  }
  if (contact.phone) {
    for (const part of splitNumberField(String(contact.phone))) {
      out.push({ label: 'تلفن', ...part });
    }
  }
  return out;
}

/** نام نمایشی: نام و نام خانوادگی، سپس شرکت، سپس صنف، و در نهایت شماره تماس. */
export function contactDisplayName(contact: ContactLike): string {
  const fullName = [contact.firstName, contact.lastName]
    .map((part) => (part ?? '').trim())
    .filter(Boolean)
    .join(' ');
  if (fullName) return fullName;
  if (contact.company?.trim()) return contact.company.trim();
  if (contact.trade?.trim()) return contact.trade.trim();
  const number = contact.mobile || contact.phone;
  return number ? number : 'بدون نام';
}

/** همه متن‌های قابل جستجوی یک مخاطب در یک رشته. */
export function contactSearchBlob(contact: ContactLike): string {
  return normalizeSearchText(
    [
      contact.firstName,
      contact.lastName,
      contact.company,
      contact.title,
      contact.trade,
      contact.phone,
      contact.mobile,
      contact.email,
      contact.cardNumber,
      contact.city,
      contact.address,
      contact.notes,
    ]
      .filter(Boolean)
      .join(' '),
  );
}

/**
 * جستجوی چندکلمه‌ای: هر کلمه باید در یکی از فیلدها باشد (AND).
 * ارقام فارسی و لاتین معادل شمرده می‌شوند.
 */
export function matchesContactQuery(contact: ContactLike, query: string): boolean {
  const tokens = normalizeSearchText(query).split(' ').filter(Boolean);
  if (tokens.length === 0) return true;
  const blob = contactSearchBlob(contact);
  const compactBlob = blob.replace(/[\s\-()]/g, '');
  return tokens.every(
    (token) => blob.includes(token) || compactBlob.includes(token.replace(/[\s\-()]/g, '')),
  );
}

/** حروف الفبای فارسی برای نمای الفبایی دفتر تلفن. */
export const PERSIAN_ALPHABET = [
  'آ',
  'ا',
  'ب',
  'پ',
  'ت',
  'ث',
  'ج',
  'چ',
  'ح',
  'خ',
  'د',
  'ذ',
  'ر',
  'ز',
  'ژ',
  'س',
  'ش',
  'ص',
  'ض',
  'ط',
  'ظ',
  'ع',
  'غ',
  'ف',
  'ق',
  'ک',
  'گ',
  'ل',
  'م',
  'ن',
  'و',
  'ه',
  'ی',
] as const;

const LETTER_ALIASES: Record<string, string> = {
  ا: 'ا',
  أ: 'ا',
  إ: 'ا',
  آ: 'آ',
  ی: 'ی',
  ي: 'ی',
  ك: 'ک',
  ة: 'ه',
  ٱ: 'ا',
};

/** حرف نخست نام نمایشی مخاطب؛ حروف لاتین و ارقام زیر «#» قرار می‌گیرند. */
export function contactInitial(contact: ContactLike): string {
  const name = contactDisplayName(contact).trim();
  const first = name.charAt(0);
  if (!first) return '#';
  const mapped = LETTER_ALIASES[first] ?? first;
  return (PERSIAN_ALPHABET as readonly string[]).includes(mapped) ? mapped : '#';
}

/** آیا مخاطب با حرف انتخاب‌شده شروع می‌شود؟ «آ» و «ا» جدا شمرده می‌شوند. */
export function matchesContactLetter(contact: ContactLike, letter: string): boolean {
  if (!letter || letter === 'ALL') return true;
  return contactInitial(contact) === letter;
}

export type ContactSortMode = 'NAME' | 'COMPANY' | 'CITY' | 'RECENT' | 'TRADE';

const collator = new Intl.Collator('fa-IR', { sensitivity: 'base', numeric: true });

/** مرتب‌سازی پایدار مخاطبان بر اساس حالت انتخاب‌شده. */
export function sortContacts<T extends ContactLike>(list: T[], mode: ContactSortMode): T[] {
  const copy = [...list];
  copy.sort((a, b) => {
    if (Boolean(b.isFavorite) !== Boolean(a.isFavorite)) return b.isFavorite ? 1 : -1;
    switch (mode) {
      case 'COMPANY':
        return (
          collator.compare(a.company ?? '', b.company ?? '') ||
          collator.compare(contactDisplayName(a), contactDisplayName(b))
        );
      case 'CITY':
        return (
          collator.compare(a.city ?? '', b.city ?? '') ||
          collator.compare(contactDisplayName(a), contactDisplayName(b))
        );
      case 'TRADE':
        return (
          collator.compare(a.trade ?? '', b.trade ?? '') ||
          collator.compare(contactDisplayName(a), contactDisplayName(b))
        );
      case 'RECENT': {
        const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
        const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
        return bt - at;
      }
      case 'NAME':
      default:
        return (
          collator.compare(contactDisplayName(a), contactDisplayName(b)) ||
          collator.compare(a.company ?? '', b.company ?? '')
        );
    }
  });
  return copy;
}

/** فهرست شهرها و صنف‌های یکتای مرتب‌شده برای فیلترهای دفتر تلفن. */
export function uniqueSorted(values: (string | null | undefined)[]): string[] {
  const set = new Set<string>();
  for (const value of values) {
    const trimmed = (value ?? '').trim();
    if (trimmed) set.add(trimmed);
  }
  return [...set].sort((a, b) => collator.compare(a, b));
}

/** متن کامل یک مخاطب برای کپی در کلیپ‌بورد. */
export function contactClipboardText(contact: ContactLike): string {
  const lines = [
    contactDisplayName(contact),
    contact.company ? `شرکت: ${contact.company}` : '',
    contact.trade ? `صنف: ${contact.trade}` : '',
    contact.title ? `سمت: ${contact.title}` : '',
    contact.mobile ? `موبایل: ${contact.mobile}` : '',
    contact.phone ? `تلفن: ${contact.phone}` : '',
    contact.email ? `ایمیل: ${contact.email}` : '',
    contact.cardNumber ? `شماره کارت: ${contact.cardNumber}` : '',
    contact.city ? `شهر: ${contact.city}` : '',
    contact.address ? `نشانی: ${contact.address}` : '',
    contact.notes ? `توضیحات: ${contact.notes}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}

/** شمارنده‌های خلاصه دفتر تلفن. */
export function countByGroup(list: ContactLike[]): Record<ContactGroupKey, number> {
  const counts: Record<ContactGroupKey, number> = { PARTNER: 0, CUSTOMER: 0, CONTRACTOR: 0 };
  for (const contact of list) {
    if (contact.group === 'PARTNER' || contact.group === 'CUSTOMER' || contact.group === 'CONTRACTOR') {
      counts[contact.group] += 1;
    }
  }
  return counts;
}
