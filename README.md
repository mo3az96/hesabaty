# حساباتي (Hesabaty)

أبلكيشن حسابات شخصي (RTL، للموبايل) بيستخدم Google Sheets كـ database.
مفيش سيرفر: الصفحة بتتنشر على GitHub Pages، والمتصفح بيكلّم Google Sheets API مباشرة بعد تسجيل الدخول بحساب Google.

**الرابط:** https://mo3az96.github.io/hesabaty/

## التشغيل محلياً

```bash
npm install
npm run dev   # http://localhost:5173/hesabaty/
```

لازم يكون `http://localhost:5173` مضاف في **Authorized JavaScript origins** في الـ OAuth client.

## النشر

أي push على `main` بيبني المشروع وينشره لوحده (`.github/workflows/deploy.yml`).
من إعدادات الـ repo: **Settings → Pages → Source: GitHub Actions**.

## الملفات

| الملف | الوظيفة |
|---|---|
| `src/config.js` | الـ OAuth Client ID ورقم الشيت (مش أسرار) |
| `src/auth.js` | تسجيل الدخول بـ Google Identity Services |
| `src/api.js` | القراية والكتابة في الشيت والصور على Drive |
| `src/app.js` | منطق الأبلكيشن والواجهة |
| `src/styles.css` | التصميم |
| `public/sw.js` | Service worker (فتح سريع ومن غير نت) |

## الأمان

- الشيت private، ومفيش حد يقدر يقراه غير الحساب اللي سجّل دخول.
- الصلاحيات: `spreadsheets` و `drive.file` (الصور اللي الأبلكيشن رفعها بس).
- الـ token بيتخزن في المتصفح بس، وبيخلص بعد ساعة.
