const letters: Record<string, string> = {
  أ: 'ا',
  إ: 'ا',
  آ: 'ا',
  ٱ: 'ا',
  ى: 'ي',
  ئ: 'ي',
  ؤ: 'و',
  ة: 'ه',
  ء: '',
};

/** Arabic-Indic and Persian digits as 0-9, with the Arabic decimal and thousands marks. */
export function latinDigits(text: string): string {
  return text
    .replace(/[٠-٩]/g, (d) => String(d.charCodeAt(0) - 0x660))
    .replace(/[۰-۹]/g, (d) => String(d.charCodeAt(0) - 0x6f0))
    .replace(/٫/g, '.')
    .replace(/٬/g, '');
}

/** The same folding as the server's ArabicText::key: hamza, taa marbuta, yaa and diacritics do not matter. */
export function searchKey(text: string): string {
  return latinDigits(text)
    .replace(/[\u064B-\u065F\u0670\u0640]/g, '')
    .replace(/[أإآٱىئؤةء]/g, (c) => letters[c]!)
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}
