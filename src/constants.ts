export const APP_VERSION = '4.0';
/** بند الثوابت المربوط بمساهمتك في صندوق البيت */
export const HOUSE_FIXED = 'مصاريف البيت';
export const TITLES = { add: 'إضافة', search: 'بحث', db: 'السجل', sav: 'المدخرات', zakat: 'الزكاة', rep: 'التقارير' } as const;
export type Tab = keyof typeof TITLES;
