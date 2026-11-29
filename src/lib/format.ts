const FA_DIGITS = ['۰', '۱', '۲', '۳', '۴', '۵', '۶', '۷', '۸', '۹'];

/** ارقام لاتین را برای نمایش به فارسی تبدیل می‌کند (شماره تلفن‌ها لاتین می‌مانند). */
export function faNum(value: string | number): string {
  return String(value).replace(/\d/g, (digit) => FA_DIGITS[Number(digit)]);
}

export function faCount(value: number): string {
  return faNum(value.toLocaleString('en-US'));
}

/** تاریخ شمسی کوتاه برای ستون «آخرین ویرایش/ثبت». */
export function faDate(value: string): string {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  try {
    return new Intl.DateTimeFormat('fa-IR', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(date);
  } catch {
    return '';
  }
}
