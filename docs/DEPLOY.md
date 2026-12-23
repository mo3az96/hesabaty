# Deploying

A push to `main` runs all tests and then releases, if the repository variable `DEPLOY_ENABLED` is `true`.
On the server:

```
apps/hesabaty/releases/<time>   the code, five newest kept
apps/hesabaty/shared            .env and storage (logs, backups); never overwritten
apps/hesabaty/current           link to the live release; the web root is current/public
```

Each release: maintenance mode, database backup, migrations, switch, health check. A failed health check returns to the previous
release. **Migrations are not undone by that**; the backup taken just before them is in `shared/storage/app/backups/hesabaty`.

`PHP` below stands for `/opt/cpanel/ea-php83/root/usr/bin/php`. The shell's plain `php` is an older version.

## First install
1. cPanel: subdomain with web root `apps/hesabaty/current/public`, PHP 8.3 (ea-php83), a certificate, an empty database, and a new
   database user with all privileges on that database only.
2. On the Mac, a key for this app only:
   ```bash
   ssh-keygen -t ed25519 -f ~/.ssh/hesabaty_deploy -N "" -C hesabaty-deploy
   pbcopy < ~/.ssh/hesabaty_deploy.pub
   ```
   cPanel > SSH Access > Manage SSH Keys > Import Key, paste the public key, then Manage > Authorize.
3. GitHub secrets, in the `production` environment:
   ```bash
   gh secret set DEPLOY_HOST --env production
   gh secret set DEPLOY_USER --env production
   gh secret set DEPLOY_SSH_KEY --env production < ~/.ssh/hesabaty_deploy
   ssh-keyscan <host> 2>/dev/null | gh secret set DEPLOY_KNOWN_HOSTS --env production
   gh variable set DEPLOY_URL --body https://<address>
   gh variable set DEPLOY_ENABLED --body true
   ```
4. Run the workflow. It stops after creating `shared/.env`: fill in `DB_DATABASE`, `DB_USERNAME` and `DB_PASSWORD`, then re-run it.
5. Create the owner, over SSH: `cd ~/apps/hesabaty/current && PHP artisan app:owner`
6. cPanel > Cron Jobs, every minute:
   ```
   cd ~/apps/hesabaty/current && /opt/cpanel/ea-php83/root/usr/bin/php artisan schedule:run >> /dev/null 2>&1
   ```

## Going back to an earlier release
```bash
cd ~/apps/hesabaty && ls releases
ln -sfn ~/apps/hesabaty/releases/<time> current
```

## Forgotten password
`cd ~/apps/hesabaty/current && PHP artisan app:owner --reset-password`

## Restore
Backups are made every night at 2:00 and before every release. They can be downloaded from the app's settings. They live on the same
server as the app, so download one now and then.
```bash
cd ~/apps/hesabaty/current
PHP artisan app:restore --list
PHP artisan app:restore <file>.zip                        # asks first, and backs up the present state first
PHP artisan app:restore <file>.zip --database=<another>   # into another, empty database, to try a backup; it is overwritten
```

## Clearing the trial data
Deletes all operations and balances, after a backup and after asking. Keeps the login, wallets, categories, people's names,
contributors, fixed items, budget and prices.
```bash
cd ~/apps/hesabaty/current && PHP artisan app:clear-data
PHP artisan app:clear-data --lists   # those lists too, but not wallets, categories and prices
```

## Notes
After editing `shared/.env`, run `PHP artisan optimize` in `current`.
