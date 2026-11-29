/**
 * فرایند اصلی برنامه دفتر تلفن آهن آگرین.
 *
 * داده‌ها در پروفایل کاربر ویندوز ذخیره می‌شوند:
 *   %APPDATA%\Agrin Telefon\phonebook.json
 * هیچ سرور، دیتابیس یا اینترنتی لازم نیست؛ برنامه کاملاً آفلاین کار می‌کند.
 */
const { app, BrowserWindow, Menu, clipboard, dialog, ipcMain, shell } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');

const { parseSeed } = require('./seed-data.cjs');

// داده اولیه ۱۴۴ مخاطب، هم‌ترتیب با برگه‌های فایل اکسل شرکت.
const SEED = parseSeed(fs.readFileSync(path.join(__dirname, 'seed.tsv'), 'utf8'));

const GROUPS = ['PARTNER', 'CUSTOMER', 'CONTRACTOR'];
const STORE_VERSION = 1;
const APP_TITLE = 'دفتر تلفن آهن آگرین';

/** @type {string} */
let storeFile = '';
/** @type {{version:number, contacts:any[]} | null} */
let store = null;
/** @type {BrowserWindow | null} */
let mainWindow = null;

// ---------------------------------------------------------------- ابزار داده

function dataFile() {
  return path.join(app.getPath('userData'), 'phonebook.json');
}

function text(value, max = 400) {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  return trimmed.slice(0, max);
}

function bool(value) {
  return value === true;
}

function stamp(value) {
  if (typeof value !== 'string') return new Date().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? new Date().toISOString() : date.toISOString();
}

/**
 * اعتبارسنجی و پاک‌سازی یک مخاطب.
 */
function normalizeContact(raw, previous) {
  if (!raw || typeof raw !== 'object') {
    throw new Error('داده مخاطب نامعتبر است.');
  }

  const group = GROUPS.includes(raw.group) ? raw.group : previous ? previous.group : 'PARTNER';
  const firstName = text(raw.firstName, 120);
  const lastName = text(raw.lastName, 120);
  const company = text(raw.company, 200);
  const trade = text(raw.trade, 120);
  const phone = text(raw.phone, 120);
  const mobile = text(raw.mobile, 120);

  if (!phone && !mobile) {
    throw new Error('حداقل یک شماره تماس (تلفن یا موبایل) لازم است.');
  }
  if (!firstName && !lastName && !company && !trade) {
    throw new Error('نام، نام خانوادگی، شرکت یا صنف را وارد کنید.');
  }

  const now = new Date().toISOString();
  return {
    id: previous ? previous.id : crypto.randomUUID(),
    group,
    firstName,
    lastName,
    company,
    title: text(raw.title, 120),
    trade,
    phone,
    mobile,
    email: text(raw.email, 200),
    cardNumber: text(raw.cardNumber, 120),
    city: text(raw.city, 120),
    address: text(raw.address, 300),
    notes: text(raw.notes, 600),
    isFavorite: typeof raw.isFavorite === 'boolean' ? raw.isFavorite : previous ? previous.isFavorite : false,
    createdAt: previous ? previous.createdAt : stamp(raw.createdAt),
    updatedAt: now,
  };
}

function seedContacts() {
  const now = Date.now();
  return SEED.map((contact, index) =>
    normalizeContact(
      {
        ...contact,
        // ترتیب ورودی اکسل به‌عنوان تاریخ ثبت حفظ می‌شود تا مرتب‌سازی «جدیدترین» معنادار باشد.
        createdAt: new Date(now - (SEED.length - index) * 60_000).toISOString(),
      },
      null,
    ),
  );
}

function writeStore() {
  const target = storeFile || dataFile();
  fs.mkdirSync(path.dirname(target), { recursive: true });
  const temp = `${target}.tmp`;
  fs.writeFileSync(temp, `${JSON.stringify(store, null, 2)}\n`, 'utf8');
  fs.renameSync(temp, target);
}

function readStore() {
  if (store) return store;

  storeFile = dataFile();
  try {
    const raw = fs.readFileSync(storeFile, 'utf8');
    const parsed = JSON.parse(raw);
    const list = Array.isArray(parsed) ? parsed : parsed && parsed.contacts;
    if (!Array.isArray(list)) throw new Error('ساختار فایل دفتر تلفن شناسایی نشد.');
    store = {
      version: STORE_VERSION,
      contacts: list.map((contact) => normalizeContact(contact, contact)),
    };
  } catch (error) {
    if (error && error.code === 'ENOENT') {
      store = { version: STORE_VERSION, contacts: seedContacts() };
      writeStore();
      return store;
    }
    // فایل خراب: کنار گذاشته می‌شود تا داده از دست نرود و برنامه با نسخه اولیه بالا بیاید.
    const backupName = `${storeFile}.broken-${Date.now()}.json`;
    try {
      fs.renameSync(storeFile, backupName);
    } catch {
      /* ignore */
    }
    store = { version: STORE_VERSION, contacts: seedContacts() };
    writeStore();
  }
  return store;
}

function publicResult() {
  const data = readStore();
  return { contacts: data.contacts, dataFile: storeFile, version: app.getVersion() };
}

// ------------------------------------------------------------ پنجره و منو

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1380,
    height: 880,
    minWidth: 1040,
    minHeight: 660,
    backgroundColor: '#f3f5f8',
    title: APP_TITLE,
    icon: path.join(__dirname, '..', 'build', 'icon.png'),
    autoHideMenuBar: true,
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      spellcheck: false,
    },
  });

  mainWindow.once('ready-to-show', () => mainWindow?.show());

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    mainWindow.loadURL(devUrl);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }

  // همه لینک‌های بیرونی در مرورگر پیش‌فرض ویندوز باز می‌شوند، نه داخل برنامه.
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:/i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  mainWindow.webContents.on('will-navigate', (event, url) => {
    const current = mainWindow?.webContents.getURL() ?? '';
    if (url !== current && /^https?:/i.test(url)) {
      event.preventDefault();
      shell.openExternal(url);
    }
  });

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

function send(action) {
  mainWindow?.webContents.send('menu:action', action);
}

function buildMenu() {
  const template = [
    {
      label: 'پرونده',
      submenu: [
        { label: 'مخاطب جدید', accelerator: 'CmdOrCtrl+N', click: () => send('new') },
        { type: 'separator' },
        { label: 'خروجی اکسل (CSV)', accelerator: 'CmdOrCtrl+E', click: () => send('export-csv') },
        { label: 'پشتیبان‌گیری (JSON)', click: () => send('backup') },
        { label: 'بازگردانی پشتیبان', click: () => send('import') },
        { type: 'separator' },
        { label: 'چاپ فهرست', accelerator: 'CmdOrCtrl+P', click: () => send('print') },
        { type: 'separator' },
        { label: 'خروج', role: 'quit' },
      ],
    },
    {
      label: 'ویرایش',
      submenu: [
        { label: 'واگرد', role: 'undo' },
        { label: 'از نو', role: 'redo' },
        { type: 'separator' },
        { label: 'برش', role: 'cut' },
        { label: 'کپی', role: 'copy' },
        { label: 'چسباندن', role: 'paste' },
        { label: 'انتخاب همه', role: 'selectAll' },
        { type: 'separator' },
        { label: 'جستجو', accelerator: 'CmdOrCtrl+F', click: () => send('focus-search') },
      ],
    },
    {
      label: 'نمایش',
      submenu: [
        { label: 'بزرگ‌نمایی', role: 'zoomIn' },
        { label: 'کوچک‌نمایی', role: 'zoomOut' },
        { label: 'اندازه عادی', role: 'resetZoom' },
        { type: 'separator' },
        { label: 'تمام‌صفحه', role: 'togglefullscreen' },
      ],
    },
    {
      label: 'راهنما',
      submenu: [
        { label: 'محل ذخیره داده', click: () => send('reveal-data') },
        { type: 'separator' },
        {
          label: `درباره ${APP_TITLE}`,
          click: () => {
            dialog.showMessageBox({
              type: 'info',
              title: `درباره ${APP_TITLE}`,
              message: APP_TITLE,
              detail:
                `نسخه ${app.getVersion()}\nشرکت آهن آگرین\n\n` +
                `داده‌ها به‌صورت محلی ذخیره می‌شوند:\n${dataFile()}`,
              buttons: ['باشه'],
              noLink: true,
            });
          },
        },
      ],
    },
  ];
  Menu.setApplicationMenu(Menu.buildFromTemplate(template));
}

// ------------------------------------------------------------------ IPC

function registerIpc() {
  ipcMain.handle('store:load', () => publicResult());

  ipcMain.handle('contact:save', (_event, payload) => {
    const data = readStore();
    const id = payload && typeof payload.id === 'string' ? payload.id : null;
    const previous = id ? data.contacts.find((contact) => contact.id === id) : null;
    if (id && !previous) throw new Error('مخاطب مورد نظر پیدا نشد.');

    const contact = normalizeContact(payload, previous);
    if (previous) {
      data.contacts = data.contacts.map((item) => (item.id === contact.id ? contact : item));
    } else {
      data.contacts = [contact, ...data.contacts];
    }
    writeStore();
    return contact;
  });

  ipcMain.handle('contact:remove', (_event, id) => {
    const data = readStore();
    const before = data.contacts.length;
    data.contacts = data.contacts.filter((contact) => contact.id !== id);
    if (data.contacts.length === before) throw new Error('مخاطب مورد نظر پیدا نشد.');
    writeStore();
    return true;
  });

  ipcMain.handle('contact:favorite', (_event, { id, isFavorite }) => {
    const data = readStore();
    const contact = data.contacts.find((item) => item.id === id);
    if (!contact) throw new Error('مخاطب مورد نظر پیدا نشد.');
    contact.isFavorite = bool(isFavorite);
    contact.updatedAt = new Date().toISOString();
    writeStore();
    return contact;
  });

  ipcMain.handle('store:replace', (_event, contacts) => {
    if (!Array.isArray(contacts)) throw new Error('فایل پشتیبان معتبر نیست.');
    const data = readStore();
    data.contacts = contacts.map((contact) => normalizeContact(contact, null));
    writeStore();
    return publicResult();
  });

  ipcMain.handle('file:save-text', async (_event, { defaultName, content, filters }) => {
    const result = await dialog.showSaveDialog(mainWindow ?? undefined, {
      title: 'ذخیره فایل',
      defaultPath: path.join(app.getPath('documents'), defaultName || 'phonebook.txt'),
      filters: Array.isArray(filters) && filters.length ? filters : [{ name: 'همه فایل‌ها', extensions: ['*'] }],
    });
    if (result.canceled || !result.filePath) return { saved: false };
    fs.writeFileSync(result.filePath, content, 'utf8');
    return { saved: true, path: result.filePath };
  });

  ipcMain.handle('file:pick-backup', async () => {
    const result = await dialog.showOpenDialog(mainWindow ?? undefined, {
      title: 'انتخاب فایل پشتیبان',
      properties: ['openFile'],
      filters: [{ name: 'پشتیبان دفتر تلفن', extensions: ['json'] }],
      defaultPath: app.getPath('documents'),
    });
    if (result.canceled || !result.filePaths[0]) return null;
    const filePath = result.filePaths[0];
    let parsed;
    try {
      parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    } catch {
      throw new Error('فایل انتخاب‌شده یک JSON معتبر نیست.');
    }
    const list = Array.isArray(parsed) ? parsed : parsed && parsed.contacts;
    if (!Array.isArray(list) || list.length === 0) {
      throw new Error('در این فایل مخاطبی پیدا نشد.');
    }
    const contacts = list.map((contact) => normalizeContact(contact, null));
    return { path: filePath, contacts };
  });

  ipcMain.handle('contact:call', async (_event, number) => {
    const digits = String(number || '').replace(/[^\d+]/g, '');
    if (!digits) return false;
    await shell.openExternal(`tel:${digits}`);
    return true;
  });

  ipcMain.handle('clipboard:write', (_event, value) => {
    clipboard.writeText(String(value ?? ''));
    return true;
  });

  ipcMain.handle('app:print', async () => {
    if (!mainWindow) return false;
    return new Promise((resolve) => {
      mainWindow.webContents.print({ printBackground: true }, (success) => resolve(success));
    });
  });

  ipcMain.handle('app:reveal-data', () => {
    readStore();
    shell.showItemInFolder(storeFile);
    return storeFile;
  });

  ipcMain.handle('app:info', () => ({ version: app.getVersion(), dataFile: dataFile() }));
}

// --------------------------------------------------------------- چرخه عمر

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (!mainWindow) return;
    if (mainWindow.isMinimized()) mainWindow.restore();
    mainWindow.focus();
  });

  app.whenReady().then(() => {
    registerIpc();
    buildMenu();
    createWindow();

    app.on('activate', () => {
      if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
  });

  app.on('window-all-closed', () => {
    if (process.platform !== 'darwin') app.quit();
  });
}
