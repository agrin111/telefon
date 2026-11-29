import type { ContactField, ContactInput, FieldErrors } from './types';

export const EMPTY_CONTACT: ContactInput = {
  group: 'PARTNER',
  firstName: null,
  lastName: null,
  company: null,
  title: null,
  trade: null,
  phone: null,
  mobile: null,
  email: null,
  cardNumber: null,
  city: null,
  address: null,
  notes: null,
  isFavorite: false,
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

/** فیلد خالی را null می‌کند و فاصله‌های اضافی را می‌زداید. */
export function cleanText(value: string | null | undefined): string | null {
  const trimmed = (value ?? '').trim();
  return trimmed === '' ? null : trimmed;
}

/**
 * اعتبارسنجی فرم مخاطب؛ همان قواعدی که فرایند اصلی هم اعمال می‌کند.
 * پیام‌ها برای نمایش مستقیم در فرم آماده‌اند.
 */
export function validateContact(input: ContactInput): { errors: FieldErrors; cleaned: ContactInput } {
  const cleaned: ContactInput = {
    ...input,
    id: input.id,
    firstName: cleanText(input.firstName),
    lastName: cleanText(input.lastName),
    company: cleanText(input.company),
    title: cleanText(input.title),
    trade: cleanText(input.trade),
    phone: cleanText(input.phone),
    mobile: cleanText(input.mobile),
    email: cleanText(input.email),
    cardNumber: cleanText(input.cardNumber),
    city: cleanText(input.city),
    address: cleanText(input.address),
    notes: cleanText(input.notes),
  };

  const errors: FieldErrors = {};
  const set = (field: ContactField, message: string) => {
    errors[field] = message;
  };

  if (!cleaned.phone && !cleaned.mobile) {
    set('mobile', 'حداقل یک شماره تماس (تلفن یا موبایل) لازم است.');
  }
  if (!cleaned.firstName && !cleaned.lastName && !cleaned.company && !cleaned.trade) {
    set('lastName', 'نام، نام خانوادگی، شرکت یا صنف را وارد کنید.');
  }
  if (cleaned.email && !EMAIL_PATTERN.test(cleaned.email)) {
    set('email', 'ایمیل معتبر نیست.');
  }
  if (cleaned.mobile && !/^[\d\s+()\-/]+$/.test(cleaned.mobile)) {
    set('mobile', 'شماره موبایل فقط می‌تواند شامل رقم، فاصله، خط تیره و اسلش باشد.');
  }
  if (cleaned.phone && !/^[\d\s+()\-/]+$/.test(cleaned.phone)) {
    set('phone', 'شماره تلفن فقط می‌تواند شامل رقم، فاصله، خط تیره و اسلش باشد.');
  }

  return { errors, cleaned };
}

export function hasErrors(errors: FieldErrors): boolean {
  return Object.keys(errors).length > 0;
}
