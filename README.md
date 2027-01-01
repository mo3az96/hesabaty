# حساباتي (Hesabaty)

A private, single-user money notebook in Egyptian Arabic: write what it was and how much, and it is done. Laravel 12 API, React SPA,
installable on a phone, and lines can be written without a connection.

- **الدفتر**: what I have now, mine and the household's; a line is a description and an amount.
- **ممتلكات**: what I own outside the notebook, zakat, and spending by month.

```bash
# backend (PHP 8.3, MariaDB with databases hesabaty and hesabaty_test)
cd backend && composer install && cp .env.example .env && php artisan key:generate
php artisan migrate && php artisan app:owner
composer dev            # :8010
vendor/bin/pest && composer lint

# frontend
cd frontend && npm install && npm run dev   # :5183
npm test && npm run lint && npm run build
```

- [Decisions](docs/DECISIONS.md) · [Deploying](docs/DEPLOY.md)
- Earlier versions: the accounting app is under the tag `v5-full`, the one on Google Sheets under `v4-sheets`.
