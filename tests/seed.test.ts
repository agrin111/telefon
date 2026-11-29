import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { contactDisplayName, countByGroup, type ContactGroupKey } from '../src/lib/contacts';

const require = createRequire(import.meta.url);
const { parseSeed } = require('../electron/seed-data.cjs') as {
  parseSeed: (text: string) => SeedRow[];
};

interface SeedRow {
  id: string;
  group: ContactGroupKey;
  firstName: string | null;
  lastName: string | null;
  company: string | null;
  title: string | null;
  trade: string | null;
  phone: string | null;
  mobile: string | null;
  isFavorite: boolean;
}

const seedText = readFileSync(fileURLToPath(new URL('../electron/seed.tsv', import.meta.url)), 'utf8');
const contacts = parseSeed(seedText);

describe('داده اولیه دفتر تلفن', () => {
  it('هر ۱۴۴ مخاطب اکسل را در سه گروه دارد', () => {
    expect(contacts).toHaveLength(144);
    const counts = countByGroup(contacts);
    expect(counts.PARTNER).toBe(137);
    expect(counts.CUSTOMER).toBe(2);
    expect(counts.CONTRACTOR).toBe(5);
    expect(counts.PARTNER + counts.CUSTOMER + counts.CONTRACTOR).toBe(contacts.length);
  });

  it('شناسه‌ها یکتا هستند', () => {
    expect(new Set(contacts.map((contact) => contact.id)).size).toBe(contacts.length);
  });

  it('ستون‌های هر گروه در جای درست خوانده می‌شوند', () => {
    const partner = contacts.find((contact) => contact.id === 'pb-partner-001');
    expect(partner?.lastName).toBe('محمدی');
    expect(partner?.company).toBe('آکام صنعت');
    expect(partner?.mobile).toBe('09377545887-09121121524');

    const customer = contacts.find((contact) => contact.id === 'pb-customer-001');
    expect(customer?.lastName).toBe('افشاری');
    expect(customer?.company).toBe('کرج سازه');
    expect(customer?.title).toBe('مدیر');

    const contractor = contacts.find((contact) => contact.id === 'pb-contractor-001');
    expect(contractor?.firstName).toBe('میلاد');
    expect(contractor?.lastName).toBe('غلامی');
    expect(contractor?.trade).toBe('عرشه کار');
  });

  it('هر مخاطب حداقل یک شماره و یک نام نمایشی دارد', () => {
    for (const contact of contacts) {
      expect(contact.phone || contact.mobile, contact.id).toBeTruthy();
      expect(contactDisplayName(contact).trim().length, contact.id).toBeGreaterThan(0);
    }
  });

  it('موبایل‌ها فقط رقم و خط تیره دارند', () => {
    for (const contact of contacts) {
      if (!contact.mobile) continue;
      expect(contact.mobile, contact.id).toMatch(/^\d+(-\d+)*$/);
      for (const number of contact.mobile.split('-')) {
        expect(number.length, `${contact.id}: ${number}`).toBeGreaterThanOrEqual(4);
      }
    }
  });

  it('شماره‌های ۱۰ رقمی بدون صفر با صفر نرمال شده‌اند', () => {
    expect(contacts.some((contact) => contact.mobile === '09377545887-09121121524')).toBe(true);
    expect(contacts.every((contact) => !/^9\d{9}(-|$)/.test(contact.mobile ?? ''))).toBe(true);
  });

  it('ردیف با تعداد ستون نامناسب را رد می‌کند', () => {
    expect(() => parseSeed('PARTNER\tفقط\tدو\n')).toThrow();
    expect(() => parseSeed('UNKNOWN\tx\n')).toThrow();
    expect(() => parseSeed('')).toThrow();
  });
});
