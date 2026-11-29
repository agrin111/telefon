import type { ContactGroupKey } from './contacts';

export const CONTACT_GROUP_ORDER: ContactGroupKey[] = ['PARTNER', 'CUSTOMER', 'CONTRACTOR'];

export const CONTACT_GROUP_LABEL: Record<ContactGroupKey, string> = {
  PARTNER: 'همکار',
  CUSTOMER: 'مشتری',
  CONTRACTOR: 'پیمانکار',
};

export const CONTACT_GROUP_HINT: Record<ContactGroupKey, string> = {
  PARTNER: 'تأمین‌کننده، بنگاه و همکار تجاری',
  CUSTOMER: 'خریدار و مشتری شرکت',
  CONTRACTOR: 'پیمانکار اجرایی و کارگاهی',
};
