import type { ContactGroupKey } from './contacts';

/** یک مخاطب ذخیره‌شده در فایل محلی برنامه. */
export interface Contact {
  id: string;
  group: ContactGroupKey;
  firstName: string | null;
  lastName: string | null;
  company: string | null;
  title: string | null;
  trade: string | null;
  phone: string | null;
  mobile: string | null;
  email: string | null;
  cardNumber: string | null;
  city: string | null;
  address: string | null;
  notes: string | null;
  isFavorite: boolean;
  createdAt: string;
  updatedAt: string;
}

/** ورودی فرم ثبت/ویرایش مخاطب. */
export type ContactInput = Omit<Contact, 'id' | 'createdAt' | 'updatedAt'> & { id?: string };

export type ContactField = keyof Omit<ContactInput, 'id'>;

export type FieldErrors = Partial<Record<ContactField, string>>;

export interface StoreSnapshot {
  contacts: Contact[];
  dataFile: string;
  version: string;
}

export interface SaveFileResult {
  saved: boolean;
  path?: string;
}

export interface BackupPreview {
  path: string;
  contacts: Contact[];
}

export interface PhonebookApi {
  load(): Promise<StoreSnapshot>;
  saveContact(payload: ContactInput): Promise<Contact>;
  removeContact(id: string): Promise<boolean>;
  setFavorite(id: string, isFavorite: boolean): Promise<Contact>;
  replaceAll(contacts: Contact[]): Promise<StoreSnapshot>;
  saveTextFile(options: {
    defaultName: string;
    content: string;
    filters?: { name: string; extensions: string[] }[];
  }): Promise<SaveFileResult>;
  pickBackup(): Promise<BackupPreview | null>;
  call(number: string): Promise<boolean>;
  copy(value: string): Promise<boolean>;
  print(): Promise<boolean>;
  revealData(): Promise<string>;
  info(): Promise<{ version: string; dataFile: string }>;
  onMenuAction(callback: (action: string) => void): () => void;
}

declare global {
  interface Window {
    phonebook?: PhonebookApi;
  }
}
