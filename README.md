# حساباتي (Hesabaty)

A private, single-user personal finance app: Laravel 12 API, React SPA, installable on a phone.

```bash
# backend (PHP 8.3, MariaDB with databases hesabaty and hesabaty_test)
cd backend && composer install && cp .env.example .env && php artisan key:generate
php artisan migrate --seed && php artisan db:seed --class=DemoSeeder   # invented data
composer dev            # :8010
vendor/bin/pest && composer lint

# frontend
cd frontend && npm install && npm run dev   # :5183
npm test && npm run lint && npm run build
```

- [Decisions](docs/DECISIONS.md) · [Progress](docs/PROGRESS.md) · [Deploying](docs/DEPLOY.md)
- The earlier version, on Google Sheets, is under the tag `v4-sheets`.
