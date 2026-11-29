/**
 * تبدیل آیکن SVG به PNG برای پنجره برنامه و نصب‌کننده ویندوز.
 * electron-builder همین PNG را به ICO تبدیل می‌کند؛ به همین دلیل فایل باینری
 * در مخزن نگهداری نمی‌شود.
 */
import sharp from 'sharp';

await sharp('build/icon.svg', { density: 384 })
  .resize(512, 512)
  .png({ compressionLevel: 9 })
  .toFile('build/icon.png');

console.log('build/icon.png ساخته شد.');
