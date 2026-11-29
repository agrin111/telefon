import { describe, expect, it } from 'vitest';
import {
  contactClipboardText,
  contactDisplayName,
  contactInitial,
  contactNumbers,
  matchesContactLetter,
  matchesContactQuery,
  normalizeMobileString,
  normalizeSearchText,
  primaryDialNumber,
  sortContacts,
  uniqueSorted,
} from '../src/lib/contacts';
import { buildContactsCsv, sanitizeCsvCell } from '../src/lib/csv';
import type { Contact } from '../src/lib/types';

const sample = {
  group: 'PARTNER',
  firstName: 'رضا',
  lastName: 'محمدی',
  company: 'فولاد پارسه هیراد',
  trade: 'ورق گالوانیزه',
  mobile: '09121234567',
  phone: '66674052/66674053',
  city: 'تهران',
  address: 'شاد آباد بلوک ۷',
};

describe('نرمال‌سازی شماره‌ها', () => {
  it('موبایل بدون صفر را با صفر می‌نویسد', () => {
    expect(normalizeMobileString('9377545887')).toBe('09377545887');
  });

  it('چند شماره با خط تیره را جدا نرمال می‌کند', () => {
    expect(normalizeMobileString('9377545887-9121121524')).toBe('09377545887-09121121524');
  });

  it('پیش‌شماره بین‌المللی را به قالب داخلی تبدیل می‌کند', () => {
    expect(normalizeMobileString('00989121234567')).toBe('09121234567');
  });

  it('شماره ثابت با پیش‌شماره شهر را یک شماره می‌شناسد', () => {
    const numbers = contactNumbers({ ...sample, mobile: null, phone: '021-36056031' });
    expect(numbers).toHaveLength(1);
    expect(numbers[0].value).toBe('021-36056031');
    expect(numbers[0].dial).toBe('02136056031');
  });
});

describe('نمایش و تماس', () => {
  it('نام نمایشی از نام و نام خانوادگی ساخته می‌شود', () => {
    expect(contactDisplayName(sample)).toBe('رضا محمدی');
  });

  it('در نبود نام، شرکت و سپس شماره نمایش داده می‌شود', () => {
    expect(contactDisplayName({ group: 'PARTNER', company: 'آکام صنعت' })).toBe('آکام صنعت');
    expect(contactDisplayName({ group: 'PARTNER', mobile: '09120000000' })).toBe('09120000000');
  });

  it('شماره‌های دارای بازه و اسلش درست تفکیک می‌شوند', () => {
    const numbers = contactNumbers(sample);
    expect(numbers.map((item) => item.value)).toEqual(['09121234567', '66674052', '66674053']);
    expect(numbers[0].label).toBe('موبایل');
    expect(numbers[1].label).toBe('تلفن');
  });

  it('پسوند کوتاه شماره، شماره مستقل شمرده نمی‌شود', () => {
    const numbers = contactNumbers({ ...sample, mobile: null, phone: '22145604-5' });
    expect(numbers).toHaveLength(1);
    expect(numbers[0].value).toBe('22145604-5');
    expect(numbers[0].dial).toBe('22145604');
  });

  it('شماره اصلی برای تماس، موبایل است', () => {
    expect(primaryDialNumber(sample)).toBe('09121234567');
    expect(primaryDialNumber({ ...sample, mobile: null })).toBe('66674052');
  });

  it('متن کپی‌شده همه فیلدهای پرشده را دارد', () => {
    const text = contactClipboardText(sample);
    expect(text).toContain('رضا محمدی');
    expect(text).toContain('فولاد پارسه هیراد');
    expect(text).toContain('09121234567');
  });
});

describe('جستجو و فیلتر', () => {
  it('ارقام فارسی و لاتین را معادل می‌بیند', () => {
    expect(matchesContactQuery(sample, '۰۹۱۲۱۲۳')).toBe(true);
    expect(matchesContactQuery(sample, '0912123')).toBe(true);
  });

  it('جستجوی چندکلمه‌ای همه کلمه‌ها را می‌خواهد', () => {
    expect(matchesContactQuery(sample, 'محمدی گالوانیزه')).toBe(true);
    expect(matchesContactQuery(sample, 'محمدی ایزوگام')).toBe(false);
  });

  it('«ي/ك» عربی و نیم‌فاصله در جستجو نادیده گرفته می‌شوند', () => {
    expect(normalizeSearchText('فولاد يك‌طرفه')).toBe(normalizeSearchText('فولاد یکطرفه'));
    expect(matchesContactQuery({ ...sample, company: 'پارس‌فلز' }, 'پارس فلز')).toBe(true);
  });

  it('نمای الفبایی «آ» و «ا» را جدا می‌کند', () => {
    expect(contactInitial({ group: 'PARTNER', company: 'آکام صنعت' })).toBe('آ');
    expect(contactInitial({ group: 'PARTNER', lastName: 'ابراهیمی' })).toBe('ا');
    expect(contactInitial({ group: 'PARTNER', company: '115' })).toBe('#');
    expect(matchesContactLetter({ group: 'PARTNER', lastName: 'كریمی' }, 'ک')).toBe(true);
  });

  it('ستاره‌دارها همیشه بالای فهرست مرتب می‌شوند', () => {
    const list = [
      { group: 'PARTNER', lastName: 'ب', isFavorite: false },
      { group: 'PARTNER', lastName: 'الف', isFavorite: true },
      { group: 'PARTNER', lastName: 'پ', isFavorite: false },
    ];
    const sorted = sortContacts(list, 'NAME');
    expect(sorted[0].lastName).toBe('الف');
    expect(sorted[1].lastName).toBe('ب');
  });

  it('شهرهای یکتا مرتب و بدون خالی برمی‌گردند', () => {
    expect(uniqueSorted(['تهران', '', 'کرج', 'تهران', null])).toEqual(['تهران', 'کرج']);
  });
});

describe('خروجی CSV', () => {
  const contact = {
    ...sample,
    id: 'c1',
    title: null,
    email: null,
    cardNumber: null,
    notes: 'توضیح، با ویرگول',
    isFavorite: true,
    createdAt: '2026-01-02T00:00:00.000Z',
    updatedAt: '2026-01-02T00:00:00.000Z',
  } as Contact;

  it('ستون‌های فارسی و شماره‌های تفکیک‌شده را تولید می‌کند', () => {
    const csv = buildContactsCsv([contact]);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('شماره‌های تماس');
    expect(csv).toContain('موبایل: 09121234567');
    expect(csv).toContain('توضیح، با ویرگول');
    expect(csv.split('\r\n').filter(Boolean)).toHaveLength(2);
  });

  it('سلول دارای ویرگول لاتین را داخل گیومه می‌گذارد', () => {
    const csv = buildContactsCsv([{ ...contact, notes: 'توضیح, با ویرگول' }]);
    expect(csv).toContain('"توضیح, با ویرگول"');
  });

  it('از اجرای فرمول در اکسل جلوگیری می‌کند', () => {
    expect(sanitizeCsvCell('=HYPERLINK("x")')).toBe('\'=HYPERLINK("x")');
    expect(sanitizeCsvCell('عادی')).toBe('عادی');
  });
});
