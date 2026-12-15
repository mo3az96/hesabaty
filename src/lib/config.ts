// الإعدادات العامة. الاتنين دول مش أسرار:
// الـ Client ID معمول عشان يبقى في كود المتصفح، والشيت private ومحدش يفتحه غير حسابك.
export const CLIENT_ID = '1087509996426-0k1a1aet5d2s3a6tnar1hu549qnongbl.apps.googleusercontent.com';
export const SPREADSHEET_ID = '12_RlWDjZ7VbPf4w7a5bKiHFP6xTYeLEsY5Xke-IIt5I';

export const SCOPES = [
  'https://www.googleapis.com/auth/spreadsheets', // قراية وكتابة الشيت
  'https://www.googleapis.com/auth/drive.file'    // الملفات اللي الأبلكيشن نفسه بيعملها بس (الصور والنسخ الاحتياطية)
].join(' ');
