import { useState, type FormEvent } from 'react';
import { Star } from 'lucide-react';
import { CONTACT_GROUP_HINT, CONTACT_GROUP_LABEL, CONTACT_GROUP_ORDER } from '../lib/labels';
import { hasErrors, validateContact } from '../lib/validate';
import type { ContactField, ContactInput, FieldErrors } from '../lib/types';

interface ContactFormProps {
  initial: ContactInput;
  submitLabel: string;
  onCancel: () => void;
  onSubmit: (input: ContactInput) => Promise<void>;
}

type TextField = Exclude<ContactField, 'group' | 'isFavorite'>;

const toValue = (value: string | null): string => value ?? '';

/** فرم کامل ثبت و ویرایش مخاطب با اعتبارسنجی فارسی. */
export function ContactForm({ initial, submitLabel, onCancel, onSubmit }: ContactFormProps) {
  const [form, setForm] = useState<ContactInput>({ ...initial });
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const setText = (field: TextField, value: string) => {
    setForm((current) => ({ ...current, [field]: value === '' ? null : value }));
    setErrors((current) => {
      if (!current[field]) return current;
      const next = { ...current };
      delete next[field];
      return next;
    });
  };

  const busy = saving;

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    const result = validateContact(form);
    setErrors(result.errors);
    if (hasErrors(result.errors)) {
      setFormError('برای ذخیره، موارد مشخص‌شده را اصلاح کنید.');
      return;
    }
    setFormError(null);
    setSaving(true);
    try {
      await onSubmit(result.cleaned);
    } catch (error) {
      setFormError(error instanceof Error ? error.message : 'ذخیره مخاطب انجام نشد.');
      setSaving(false);
    }
  }

  const field = (label: string, name: TextField, options?: { placeholder?: string; span?: boolean; type?: string }) => (
    <label className={`field ${errors[name] ? 'invalid' : ''} ${options?.span ? 'span-2' : ''}`}>
      <span>{label}</span>
      <input
        type={options?.type ?? 'text'}
        value={toValue(form[name] as string | null)}
        placeholder={options?.placeholder}
        onChange={(event) => setText(name, event.target.value)}
        autoComplete="off"
        dir={name === 'email' || name === 'cardNumber' ? 'ltr' : undefined}
      />
      {errors[name] ? <em className="field-error">{errors[name]}</em> : null}
    </label>
  );

  return (
    <form className="contact-form" onSubmit={handleSubmit} noValidate>
      {formError ? <div className="banner banner-danger">{formError}</div> : null}

      <div className="form-grid">
        <div className="field span-2">
          <span>گروه مخاطب</span>
          <div className="group-picker">
            {CONTACT_GROUP_ORDER.map((group) => (
              <button
                key={group}
                type="button"
                className={`group-option ${form.group === group ? 'selected' : ''}`}
                onClick={() => setForm((current) => ({ ...current, group }))}
              >
                <strong>{CONTACT_GROUP_LABEL[group]}</strong>
                <small>{CONTACT_GROUP_HINT[group]}</small>
              </button>
            ))}
          </div>
        </div>

        {field('نام', 'firstName', { placeholder: 'مثلاً رضا' })}
        {field('نام خانوادگی', 'lastName', { placeholder: 'مثلاً محمدی' })}
        {field('نام شرکت / بنگاه', 'company', { placeholder: 'مثلاً فولاد پارسه هیراد' })}
        {field('صنف', 'trade', { placeholder: 'مثلاً ورق گالوانیزه' })}
        {field('سمت', 'title', { placeholder: 'مثلاً مدیر فروش' })}
        {field('شهر', 'city', { placeholder: 'مثلاً تهران' })}
        {field('موبایل', 'mobile', { placeholder: '09121234567' })}
        {field('تلفن ثابت', 'phone', { placeholder: '66674052/66674053' })}
        {field('ایمیل', 'email', { placeholder: 'name@example.com', type: 'email' })}
        {field('شماره کارت', 'cardNumber', { placeholder: 'مثلاً 6037…' })}

        <label className="field span-2">
          <span>نشانی</span>
          <input
            type="text"
            value={toValue(form.address)}
            placeholder="خیابان، مجتمع، بلوک و پلاک"
            onChange={(event) => setText('address', event.target.value)}
          />
        </label>

        <label className="field span-2">
          <span>توضیحات</span>
          <textarea
            rows={3}
            value={toValue(form.notes)}
            placeholder="توضیح صنف، شرایط خرید، یادداشت تماس و…"
            onChange={(event) => setText('notes', event.target.value)}
          />
        </label>

        <label className="favorite-toggle span-2">
          <input
            type="checkbox"
            checked={form.isFavorite}
            onChange={(event) => setForm((current) => ({ ...current, isFavorite: event.target.checked }))}
          />
          <span className="favorite-toggle-box">
            <Star size={16} />
          </span>
          <span>
            <strong>مخاطب ستاره‌دار</strong>
            <small>ستاره‌دارها همیشه بالای فهرست نمایش داده می‌شوند.</small>
          </span>
        </label>
      </div>

      <div className="form-actions">
        <button type="button" className="btn surface" onClick={onCancel} disabled={busy}>
          انصراف
        </button>
        <button type="submit" className="btn primary" disabled={busy}>
          {busy ? 'در حال ذخیره…' : submitLabel}
        </button>
      </div>
    </form>
  );
}
