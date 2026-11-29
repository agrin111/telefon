import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Copy,
  Database,
  FileSpreadsheet,
  HardHat,
  Handshake,
  Info,
  MapPin,
  Pencil,
  Phone,
  PhoneCall,
  Plus,
  Printer,
  RotateCcw,
  Search,
  ShoppingCart,
  Star,
  StickyNote,
  Trash2,
  Upload,
  Users,
} from 'lucide-react';

import { ContactForm } from './components/ContactForm';
import { Modal } from './components/Modal';
import { buildBackupJson, buildContactsCsv, exportBaseName } from './lib/csv';
import {
  PERSIAN_ALPHABET,
  contactClipboardText,
  contactDisplayName,
  contactInitial,
  contactNumbers,
  countByGroup,
  matchesContactLetter,
  matchesContactQuery,
  sortContacts,
  uniqueSorted,
  type ContactGroupKey,
  type ContactSortMode,
} from './lib/contacts';
import { faCount, faDate, faNum } from './lib/format';
import { CONTACT_GROUP_LABEL, CONTACT_GROUP_ORDER } from './lib/labels';
import type { Contact, ContactInput } from './lib/types';
import { EMPTY_CONTACT } from './lib/validate';

type GroupFilter = 'ALL' | ContactGroupKey;

type Editing = { mode: 'new' } | { mode: 'edit'; contact: Contact };

type Toast = { id: number; text: string; kind: 'ok' | 'err' | 'info' };

const api = window.phonebook;

const SORT_OPTIONS: { value: ContactSortMode; label: string }[] = [
  { value: 'NAME', label: 'ترتیب نام' },
  { value: 'COMPANY', label: 'ترتیب شرکت' },
  { value: 'TRADE', label: 'ترتیب صنف' },
  { value: 'CITY', label: 'ترتیب شهر' },
  { value: 'RECENT', label: 'تازه‌ترین ثبت' },
];

function errorMessage(error: unknown): string {
  if (error instanceof Error && error.message) {
    return error.message.replace(/^Error invoking remote method '[^']+': (Error: )?/, '');
  }
  return 'عملیات انجام نشد. دوباره تلاش کنید.';
}

export function App() {
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [loading, setLoading] = useState(true);
  const [query, setQuery] = useState('');
  const [group, setGroup] = useState<GroupFilter>('ALL');
  const [city, setCity] = useState('ALL');
  const [trade, setTrade] = useState('ALL');
  const [letter, setLetter] = useState('ALL');
  const [sortMode, setSortMode] = useState<ContactSortMode>('NAME');
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [editing, setEditing] = useState<Editing | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<Contact | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [restorePreview, setRestorePreview] = useState<{ path: string; contacts: Contact[] } | null>(null);
  const [restoring, setRestoring] = useState(false);
  const [meta, setMeta] = useState<{ dataFile: string; version: string } | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchRef = useRef<HTMLInputElement | null>(null);

  const notify = useCallback((text: string, kind: Toast['kind'] = 'ok') => {
    setToast({ id: Date.now(), text, kind });
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 3800);
  }, []);

  useEffect(
    () => () => {
      if (toastTimer.current) clearTimeout(toastTimer.current);
    },
    [],
  );

  const load = useCallback(async () => {
    if (!api) {
      // پیش‌نمایش مرورگری: دسترسی به فایل محلی وجود ندارد.
      setLoading(false);
      return;
    }
    try {
      const snapshot = await api.load();
      setContacts(snapshot.contacts);
      setMeta({ dataFile: snapshot.dataFile, version: snapshot.version });
    } catch (error) {
      notify(errorMessage(error), 'err');
    } finally {
      setLoading(false);
    }
  }, [notify]);

  useEffect(() => {
    void load();
  }, [load]);

  // ------------------------------------------------------------ فهرست‌ها

  const counts = useMemo(() => countByGroup(contacts), [contacts]);
  const favoriteCount = useMemo(() => contacts.filter((contact) => contact.isFavorite).length, [contacts]);
  const cities = useMemo(() => uniqueSorted(contacts.map((contact) => contact.city)), [contacts]);
  const trades = useMemo(() => uniqueSorted(contacts.map((contact) => contact.trade)), [contacts]);

  const letterCounts = useMemo(() => {
    const map = new Map<string, number>();
    for (const contact of contacts) {
      const initial = contactInitial(contact);
      map.set(initial, (map.get(initial) ?? 0) + 1);
    }
    return map;
  }, [contacts]);

  const filtered = useMemo(() => {
    const list = contacts.filter((contact) => {
      if (group !== 'ALL' && contact.group !== group) return false;
      if (favoritesOnly && !contact.isFavorite) return false;
      if (city !== 'ALL' && contact.city !== city) return false;
      if (trade !== 'ALL' && contact.trade !== trade) return false;
      if (!matchesContactLetter(contact, letter)) return false;
      return matchesContactQuery(contact, query);
    });
    return sortContacts(list, sortMode);
  }, [contacts, group, favoritesOnly, city, trade, letter, query, sortMode]);

  const hasActiveFilter =
    group !== 'ALL' ||
    city !== 'ALL' ||
    trade !== 'ALL' ||
    letter !== 'ALL' ||
    favoritesOnly ||
    query.trim() !== '';

  const activeFilterLabel = useMemo(() => {
    const parts: string[] = [];
    if (group !== 'ALL') parts.push(CONTACT_GROUP_LABEL[group]);
    if (city !== 'ALL') parts.push(`شهر ${city}`);
    if (trade !== 'ALL') parts.push(`صنف ${trade}`);
    if (letter !== 'ALL') parts.push(`حرف ${letter}`);
    if (favoritesOnly) parts.push('ستاره‌دار');
    if (query.trim()) parts.push(`جستجوی «${query.trim()}»`);
    return parts.join(' • ');
  }, [group, city, trade, letter, favoritesOnly, query]);

  // ------------------------------------------------------------- عملیات

  function resetFilters() {
    setQuery('');
    setGroup('ALL');
    setCity('ALL');
    setTrade('ALL');
    setLetter('ALL');
    setFavoritesOnly(false);
    setSortMode('NAME');
  }

  async function submitContact(input: ContactInput) {
    if (!api) {
      notify('در پیش‌نمایش مرورگر امکان ذخیره نیست؛ نسخه ویندوزی را اجرا کنید.', 'err');
      return;
    }
    const isEdit = editing?.mode === 'edit';
    const saved = await api.saveContact(input);
    setContacts((previous) =>
      isEdit ? previous.map((item) => (item.id === saved.id ? saved : item)) : [saved, ...previous],
    );
    setEditing(null);
    notify(isEdit ? 'تغییرات مخاطب ذخیره شد.' : 'مخاطب جدید به دفتر تلفن اضافه شد.');
  }

  async function confirmDelete() {
    if (!api || !deleteTarget || deleting) return;
    setDeleting(true);
    try {
      await api.removeContact(deleteTarget.id);
      setContacts((previous) => previous.filter((item) => item.id !== deleteTarget.id));
      notify('مخاطب از دفتر تلفن حذف شد.');
      setDeleteTarget(null);
    } catch (error) {
      notify(errorMessage(error), 'err');
    } finally {
      setDeleting(false);
    }
  }

  async function toggleFavorite(contact: Contact) {
    if (!api) {
      notify('در پیش‌نمایش مرورگر تغییرات ذخیره نمی‌شوند.', 'err');
      return;
    }
    const next = !contact.isFavorite;
    setContacts((previous) =>
      previous.map((item) => (item.id === contact.id ? { ...item, isFavorite: next } : item)),
    );
    try {
      const updated = await api.setFavorite(contact.id, next);
      setContacts((previous) => previous.map((item) => (item.id === updated.id ? updated : item)));
    } catch (error) {
      setContacts((previous) =>
        previous.map((item) => (item.id === contact.id ? { ...item, isFavorite: !next } : item)),
      );
      notify(errorMessage(error), 'err');
    }
  }

  async function copyText(text: string, message: string) {
    try {
      if (api) await api.copy(text);
      else await navigator.clipboard.writeText(text);
      notify(message);
    } catch {
      notify('کپی در حافظه انجام نشد.', 'err');
    }
  }

  async function placeCall(number: string) {
    if (!api) {
      notify('در پیش‌نمایش مرورگر تماس ممکن نیست.', 'info');
      return;
    }
    try {
      await api.call(number);
    } catch {
      notify('برنامه تلفن ویندوز باز نشد.', 'err');
    }
  }

  async function exportCsv() {
    if (!api) {
      notify('خروجی اکسل فقط در نسخه ویندوزی فعال است.', 'err');
      return;
    }
    try {
      const result = await api.saveTextFile({
        defaultName: `${exportBaseName('agrin-phonebook')}.csv`,
        content: buildContactsCsv(filtered),
        filters: [{ name: 'فایل CSV (اکسل)', extensions: ['csv'] }],
      });
      if (result.saved) notify(`خروجی ${faCount(filtered.length)} مخاطب ذخیره شد.`);
    } catch (error) {
      notify(errorMessage(error), 'err');
    }
  }

  async function exportBackup() {
    if (!api) {
      notify('پشتیبان‌گیری فقط در نسخه ویندوزی فعال است.', 'err');
      return;
    }
    try {
      const result = await api.saveTextFile({
        defaultName: `${exportBaseName('agrin-phonebook-backup')}.json`,
        content: buildBackupJson(contacts),
        filters: [{ name: 'پشتیبان JSON', extensions: ['json'] }],
      });
      if (result.saved) notify('فایل پشتیبان با موفقیت ذخیره شد.');
    } catch (error) {
      notify(errorMessage(error), 'err');
    }
  }

  async function pickBackup() {
    if (!api) {
      notify('بازگردانی پشتیبان فقط در نسخه ویندوزی فعال است.', 'err');
      return;
    }
    try {
      const preview = await api.pickBackup();
      if (preview) setRestorePreview(preview);
    } catch (error) {
      notify(errorMessage(error), 'err');
    }
  }

  async function confirmRestore() {
    if (!api || !restorePreview || restoring) return;
    setRestoring(true);
    try {
      const snapshot = await api.replaceAll(restorePreview.contacts);
      setContacts(snapshot.contacts);
      setRestorePreview(null);
      notify(`${faCount(snapshot.contacts.length)} مخاطب از پشتیبان بازگردانی شد.`);
    } catch (error) {
      notify(errorMessage(error), 'err');
    } finally {
      setRestoring(false);
    }
  }

  async function revealData() {
    if (!api) return;
    try {
      await api.revealData();
    } catch (error) {
      notify(errorMessage(error), 'err');
    }
  }

  // میان‌برهای منوی ویندوز از همین‌جا به عملیات جاری وصل می‌شوند.
  const actionsRef = useRef<Record<string, (() => void) | undefined>>({});
  actionsRef.current = {
    new: () => setEditing({ mode: 'new' }),
    'export-csv': () => void exportCsv(),
    backup: () => void exportBackup(),
    import: () => void pickBackup(),
    print: () => window.print(),
    'focus-search': () => searchRef.current?.focus(),
    'reveal-data': () => void revealData(),
  };

  useEffect(() => {
    if (!api) return;
    return api.onMenuAction((action) => actionsRef.current[action]?.());
  }, []);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'f') {
        event.preventDefault();
        searchRef.current?.focus();
        searchRef.current?.select();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // --------------------------------------------------------------- نمایش

  const stats: { key: GroupFilter | 'FAVORITES'; label: string; value: number; icon: typeof Users; tone: string }[] = [
    { key: 'ALL', label: 'کل مخاطبان', value: contacts.length, icon: Users, tone: 'navy' },
    { key: 'PARTNER', label: 'همکاران', value: counts.PARTNER, icon: Handshake, tone: 'blue' },
    { key: 'CUSTOMER', label: 'مشتریان', value: counts.CUSTOMER, icon: ShoppingCart, tone: 'green' },
    { key: 'CONTRACTOR', label: 'پیمانکاران', value: counts.CONTRACTOR, icon: HardHat, tone: 'amber' },
    { key: 'FAVORITES', label: 'ستاره‌دار', value: favoriteCount, icon: Star, tone: 'gold' },
  ];

  return (
    <div className="app">
      <header className="topbar">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <PhoneCall size={22} />
          </div>
          <div className="brand-text">
            <h1>دفتر تلفن آهن آگرین</h1>
            <p>همکاران، مشتریان و پیمانکاران — {faCount(contacts.length)} مخاطب</p>
          </div>
        </div>

        <div className="topbar-actions">
          <button type="button" className="btn ghost" onClick={exportCsv} title="خروجی اکسل از فهرست نمایش‌داده‌شده">
            <FileSpreadsheet size={16} />
            خروجی اکسل
          </button>
          <button type="button" className="btn ghost" onClick={exportBackup} title="پشتیبان کامل به فرمت JSON">
            <Database size={16} />
            پشتیبان
          </button>
          <button type="button" className="btn ghost" onClick={pickBackup} title="بازگردانی فایل پشتیبان">
            <Upload size={16} />
            بازگردانی
          </button>
          <button type="button" className="btn ghost icon-only" onClick={() => window.print()} title="چاپ فهرست">
            <Printer size={17} />
          </button>
          <button type="button" className="btn primary" onClick={() => setEditing({ mode: 'new' })}>
            <Plus size={17} />
            مخاطب جدید
          </button>
        </div>
      </header>

      <main className="content">
        {!api ? (
          <div className="banner banner-info">
            <Info size={16} />
            <span>
              این نسخه فقط پیش‌نمایش مرورگری است و تغییرات ذخیره نمی‌شوند. برای استفاده واقعی، نسخه ویندوزی
              (نصب‌کننده یا نسخه پرتابل) را اجرا کنید.
            </span>
          </div>
        ) : null}

        <section className="stats" aria-label="خلاصه دفتر تلفن">
          {stats.map((stat) => {
            const Icon = stat.icon;
            const active =
              stat.key === 'FAVORITES' ? favoritesOnly : stat.key === 'ALL' ? group === 'ALL' && !favoritesOnly : group === stat.key;
            return (
              <button
                key={stat.key}
                type="button"
                className={`stat ${active ? 'active' : ''}`}
                onClick={() => {
                  if (stat.key === 'FAVORITES') {
                    setFavoritesOnly((value) => !value);
                    return;
                  }
                  setFavoritesOnly(false);
                  setGroup(stat.key);
                }}
              >
                <span className={`stat-icon tone-${stat.tone}`}>
                  <Icon size={19} />
                </span>
                <span className="stat-text">
                  <strong>{faCount(stat.value)}</strong>
                  <small>{stat.label}</small>
                </span>
              </button>
            );
          })}
        </section>

        <section className="card toolbar">
          <div className="search-box">
            <Search size={17} />
            <input
              ref={searchRef}
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="جستجوی نام، شرکت، شماره، شهر، صنف…"
              aria-label="جستجو در دفتر تلفن"
            />
            {query ? (
              <button type="button" className="search-clear" onClick={() => setQuery('')} aria-label="پاک کردن جستجو">
                ×
              </button>
            ) : null}
          </div>

          <div className="segmented" role="group" aria-label="فیلتر گروه">
            <button
              type="button"
              className={group === 'ALL' && !favoritesOnly ? 'active' : ''}
              onClick={() => {
                setGroup('ALL');
                setFavoritesOnly(false);
              }}
            >
              همه
            </button>
            {CONTACT_GROUP_ORDER.map((key) => (
              <button
                key={key}
                type="button"
                className={group === key && !favoritesOnly ? 'active' : ''}
                onClick={() => {
                  setGroup(key);
                  setFavoritesOnly(false);
                }}
              >
                {CONTACT_GROUP_LABEL[key]}
              </button>
            ))}
          </div>

          <select value={city} onChange={(event) => setCity(event.target.value)} aria-label="فیلتر شهر">
            <option value="ALL">همه شهرها</option>
            {cities.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select value={trade} onChange={(event) => setTrade(event.target.value)} aria-label="فیلتر صنف">
            <option value="ALL">همه صنف‌ها</option>
            {trades.map((item) => (
              <option key={item} value={item}>
                {item}
              </option>
            ))}
          </select>

          <select
            value={sortMode}
            onChange={(event) => setSortMode(event.target.value as ContactSortMode)}
            aria-label="ترتیب نمایش"
          >
            {SORT_OPTIONS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>

          <button
            type="button"
            className={`btn surface compact ${favoritesOnly ? 'is-active' : ''}`}
            onClick={() => setFavoritesOnly((value) => !value)}
            title="فقط مخاطبان ستاره‌دار"
          >
            <Star size={15} fill={favoritesOnly ? 'currentColor' : 'none'} />
            ستاره‌دار
          </button>

          {hasActiveFilter ? (
            <button type="button" className="btn surface compact" onClick={resetFilters}>
              <RotateCcw size={15} />
              پاک کردن فیلترها
            </button>
          ) : null}
        </section>

        <section className="alphabet" aria-label="نمای الفبایی">
          <button
            type="button"
            className={`letter ${letter === 'ALL' ? 'active' : ''}`}
            onClick={() => setLetter('ALL')}
          >
            همه
          </button>
          {PERSIAN_ALPHABET.map((item) => {
            const count = letterCounts.get(item) ?? 0;
            return (
              <button
                key={item}
                type="button"
                className={`letter ${letter === item ? 'active' : ''}`}
                onClick={() => setLetter(item)}
                disabled={count === 0}
                title={count ? `${faCount(count)} مخاطب` : 'مخاطبی نیست'}
              >
                {item}
              </button>
            );
          })}
          {letterCounts.get('#') ? (
            <button
              type="button"
              className={`letter ${letter === '#' ? 'active' : ''}`}
              onClick={() => setLetter('#')}
              title={`${faCount(letterCounts.get('#') ?? 0)} مخاطب`}
            >
              #
            </button>
          ) : null}
        </section>

        <section className="card table-card">
          {!api ? (
            <div className="empty">
              <Info size={26} />
              <strong>پیش‌نمایش مرورگری</strong>
              <span>
                مخاطبان از فایل محلی ویندوز خوانده می‌شوند. برنامه را با <code>npm run dev</code> یا نسخه
                نصب‌شده ویندوز اجرا کنید.
              </span>
            </div>
          ) : loading ? (
            <div className="empty">
              <strong>در حال بارگذاری دفتر تلفن…</strong>
            </div>
          ) : filtered.length === 0 ? (
            <div className="empty">
              <Search size={26} />
              <strong>مخاطبی با این مشخصات پیدا نشد.</strong>
              <span>عبارت جستجو یا فیلترها را تغییر دهید.</span>
              {hasActiveFilter ? (
                <button type="button" className="btn surface" onClick={resetFilters}>
                  <RotateCcw size={15} />
                  پاک کردن فیلترها
                </button>
              ) : null}
            </div>
          ) : (
            <div className="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th className="col-contact">مخاطب</th>
                    <th>گروه</th>
                    <th>صنف</th>
                    <th>شماره تماس</th>
                    <th className="col-city">شهر</th>
                    <th className="col-address">نشانی</th>
                    <th className="col-actions">عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((contact) => {
                    const displayName = contactDisplayName(contact);
                    const numbers = contactNumbers(contact);
                    const sub = [contact.company && contact.company !== displayName ? contact.company : null, contact.title]
                      .filter(Boolean)
                      .join(' • ');
                    return (
                      <tr key={contact.id} className={contact.isFavorite ? 'favorite' : ''}>
                        <td>
                          <div className="contact-cell">
                            <span className="avatar" aria-hidden="true">
                              {contactInitial(contact)}
                            </span>
                            <span className="contact-main">
                              <span className="contact-name">
                                {displayName}
                                {contact.isFavorite ? (
                                  <Star size={13} className="star-mark" fill="currentColor" aria-label="ستاره‌دار" />
                                ) : null}
                                {contact.notes ? (
                                  <span className="note-mark" title={contact.notes}>
                                    <StickyNote size={12} />
                                  </span>
                                ) : null}
                              </span>
                              {sub ? <span className="contact-sub">{sub}</span> : null}
                            </span>
                          </div>
                        </td>
                        <td>
                          <span className={`badge badge-${contact.group.toLowerCase()}`}>
                            {CONTACT_GROUP_LABEL[contact.group]}
                          </span>
                        </td>
                        <td className="cell-muted">{contact.trade ?? '—'}</td>
                        <td>
                          <div className="numbers">
                            {numbers.length === 0 ? <span className="cell-muted">—</span> : null}
                            {numbers.map((number) => (
                              <button
                                key={`${number.label}-${number.value}`}
                                type="button"
                                className="number-chip"
                                onClick={() => void placeCall(number.dial)}
                                title={`تماس با ${number.value}`}
                              >
                                <Phone size={12} />
                                <span className="number-value" dir="ltr">
                                  {number.value}
                                </span>
                                <small>{number.label}</small>
                              </button>
                            ))}
                          </div>
                        </td>
                        <td className="cell-muted col-city">
                          {contact.city ? (
                            <span className="city">
                              <MapPin size={13} />
                              {contact.city}
                            </span>
                          ) : (
                            '—'
                          )}
                        </td>
                        <td className="cell-address col-address">{contact.address ?? '—'}</td>
                        <td>
                          <div className="row-actions">
                            <button
                              type="button"
                              className={`icon-btn ${contact.isFavorite ? 'is-star' : ''}`}
                              onClick={() => void toggleFavorite(contact)}
                              title={contact.isFavorite ? 'حذف از ستاره‌دارها' : 'افزودن به ستاره‌دارها'}
                              aria-label={contact.isFavorite ? 'حذف از ستاره‌دارها' : 'افزودن به ستاره‌دارها'}
                            >
                              <Star size={15} fill={contact.isFavorite ? 'currentColor' : 'none'} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => void copyText(contactClipboardText(contact), 'اطلاعات مخاطب کپی شد.')}
                              title="کپی کامل اطلاعات"
                              aria-label="کپی کامل اطلاعات"
                            >
                              <Copy size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn"
                              onClick={() => setEditing({ mode: 'edit', contact })}
                              title="ویرایش مخاطب"
                              aria-label="ویرایش مخاطب"
                            >
                              <Pencil size={15} />
                            </button>
                            <button
                              type="button"
                              className="icon-btn danger"
                              onClick={() => setDeleteTarget(contact)}
                              title="حذف مخاطب"
                              aria-label="حذف مخاطب"
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}

          <footer className="table-footer">
            <span>
              نمایش <strong>{faCount(filtered.length)}</strong> از <strong>{faCount(contacts.length)}</strong> مخاطب
              {activeFilterLabel ? <span className="filter-note"> — {activeFilterLabel}</span> : null}
            </span>
            {meta ? (
              <button type="button" className="data-path" onClick={() => void revealData()} title={meta.dataFile}>
                <Database size={13} />
                محل ذخیره داده — نسخه {faNum(meta.version)}
              </button>
            ) : (
              <span className="data-path muted">پیش‌نمایش بدون ذخیره‌سازی</span>
            )}
          </footer>
        </section>
      </main>

      {editing ? (
        <Modal
          title={editing.mode === 'edit' ? 'ویرایش مخاطب' : 'ثبت مخاطب جدید'}
          subtitle={
            editing.mode === 'edit'
              ? `${contactDisplayName(editing.contact)} — آخرین ویرایش ${faDate(editing.contact.updatedAt)}`
              : 'شماره تماس و دست‌کم یکی از نام، شرکت یا صنف لازم است.'
          }
          onClose={() => setEditing(null)}
          size="lg"
        >
          <ContactForm
            initial={editing.mode === 'edit' ? { ...editing.contact } : { ...EMPTY_CONTACT }}
            submitLabel={editing.mode === 'edit' ? 'ذخیره تغییرات' : 'ثبت مخاطب'}
            onCancel={() => setEditing(null)}
            onSubmit={submitContact}
          />
        </Modal>
      ) : null}

      {deleteTarget ? (
        <Modal
          title="حذف مخاطب"
          subtitle="این عملیات قابل بازگشت نیست؛ برای اطمینان از پشتیبان‌گیری استفاده کنید."
          tone="danger"
          size="sm"
          onClose={() => (deleting ? undefined : setDeleteTarget(null))}
          footer={
            <>
              <button type="button" className="btn surface" onClick={() => setDeleteTarget(null)} disabled={deleting}>
                انصراف
              </button>
              <button type="button" className="btn danger" onClick={() => void confirmDelete()} disabled={deleting}>
                <Trash2 size={15} />
                {deleting ? 'در حال حذف…' : 'حذف قطعی'}
              </button>
            </>
          }
        >
          <div className="confirm-row">
            <span className="confirm-icon">
              <AlertTriangle size={20} />
            </span>
            <p>
              مخاطب <strong>{contactDisplayName(deleteTarget)}</strong>
              {deleteTarget.company ? ` (${deleteTarget.company})` : ''} از دفتر تلفن حذف شود؟
            </p>
          </div>
        </Modal>
      ) : null}

      {restorePreview ? (
        <Modal
          title="بازگردانی پشتیبان"
          subtitle="کل دفتر تلفن فعلی با محتوای فایل پشتیبان جایگزین می‌شود."
          size="md"
          onClose={() => (restoring ? undefined : setRestorePreview(null))}
          footer={
            <>
              <button type="button" className="btn surface" onClick={() => setRestorePreview(null)} disabled={restoring}>
                انصراف
              </button>
              <button type="button" className="btn primary" onClick={() => void confirmRestore()} disabled={restoring}>
                <Upload size={15} />
                {restoring ? 'در حال بازگردانی…' : 'جایگزینی با پشتیبان'}
              </button>
            </>
          }
        >
          <div className="restore-summary">
            <p>
              فایل انتخاب‌شده شامل <strong>{faCount(restorePreview.contacts.length)}</strong> مخاطب است.
            </p>
            <p className="path" dir="ltr">
              {restorePreview.path}
            </p>
            <div className="banner banner-warn">
              <AlertTriangle size={15} />
              پیش از جایگزینی، از دفتر تلفن فعلی ({faCount(contacts.length)} مخاطب) پشتیبان بگیرید.
            </div>
          </div>
        </Modal>
      ) : null}

      {toast ? (
        <div className={`toast toast-${toast.kind}`} role="status">
          {toast.text}
        </div>
      ) : null}

      <PrintView contacts={filtered} filterLabel={activeFilterLabel} />
    </div>
  );
}

/** نسخه چاپی فهرست؛ فقط هنگام چاپ دیده می‌شود. */
function PrintView({ contacts, filterLabel }: { contacts: Contact[]; filterLabel: string }) {
  const today = new Intl.DateTimeFormat('fa-IR', { dateStyle: 'full' }).format(new Date());
  return (
    <section className="print-area">
      <header>
        <h1>دفتر تلفن آهن آگرین</h1>
        <p>
          {today} — {faCount(contacts.length)} مخاطب
          {filterLabel ? ` — ${filterLabel}` : ''}
        </p>
      </header>
      <table>
        <thead>
          <tr>
            <th>نام / شرکت</th>
            <th>گروه</th>
            <th>صنف</th>
            <th>موبایل</th>
            <th>تلفن</th>
            <th>شهر</th>
            <th>نشانی</th>
            <th>توضیحات</th>
          </tr>
        </thead>
        <tbody>
          {contacts.map((contact) => (
            <tr key={contact.id}>
              <td>{contactDisplayName(contact)}</td>
              <td>{CONTACT_GROUP_LABEL[contact.group]}</td>
              <td>{contact.trade ?? ''}</td>
              <td dir="ltr">{contact.mobile ?? ''}</td>
              <td dir="ltr">{contact.phone ?? ''}</td>
              <td>{contact.city ?? ''}</td>
              <td>{contact.address ?? ''}</td>
              <td>{contact.notes ?? ''}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
