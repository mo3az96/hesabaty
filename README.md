# حساباتي (Hesabaty)

أبلكيشن حسابات شخصي (RTL، للموبايل) بيستخدم Google Sheets كـ database.
مفيش سيرفر: الصفحة بتتنشر على GitHub Pages، والمتصفح بيكلّم Google Sheets API مباشرة بعد تسجيل الدخول بحساب Google.

**الرابط:** https://mo3az96.github.io/hesabaty/

## التشغيل محلياً

```bash
pnpm install
pnpm dev   # http://localhost:5173/hesabaty/
```

لازم يكون `http://localhost:5173` مضاف في **Authorized JavaScript origins** في الـ OAuth client.

## النشر

أي push على `main` بيبني المشروع وينشره لوحده (`.github/workflows/deploy.yml`).
من إعدادات الـ repo: **Settings → Pages → Source: GitHub Actions**.

## الأوامر

```bash
pnpm dev         # تشغيل محلي
pnpm test        # التستات (Vitest، على نسخة مزيفة من Google APIs)
pnpm typecheck   # TypeScript
pnpm build       # typecheck + build
```

الـ CI بيشغّل typecheck والتستات قبل أي نشر، فلو حاجة اتكسرت مش هتتنشر.

## الملفات

| الملف | الوظيفة |
|---|---|
| `src/lib/config.ts` | الـ OAuth Client ID ورقم الشيت (مش أسرار) |
| `src/lib/auth.ts` | تسجيل الدخول بـ Google Identity Services |
| `src/lib/api.ts` | القراية والكتابة في الشيت، الصور، والنسخ الاحتياطي على Drive |
| `src/lib/queue.ts` | طابور الكتابة لما مفيش نت |
| `src/lib/sheets.ts` | أسماء التابات وتحويل الصفوف لـ objects |
| `src/lib/calc.ts` | الحسابات (صافي الثروة، الأسابيع، الديون، الجمعيات...) |
| `src/store.tsx` | الحالة العامة، الكاش، المزامنة، النسخ الاحتياطي الأسبوعي |
| `src/tabs/*` | التابات الستة |
| `src/sheets/*` | النوافذ اللي بتطلع من تحت (تعديل وإضافة) |
| `tests/*` | التستات + `fakeGoogle.ts` (Sheets و Drive مزيفين في الذاكرة) |

## الأمان

- الشيت private، ومفيش حد يقدر يقراه غير الحساب اللي سجّل دخول.
- الصلاحيات: `spreadsheets` و `drive.file` (الصور اللي الأبلكيشن رفعها بس).
- الـ token بيتخزن في المتصفح بس، وبيخلص بعد ساعة.
