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

## The old accounting app (v5-full)
The release that brought the notebook emptied the database, except for the user. The backup from just before it is kept for good, outside
the nightly clean-up, in `shared/storage/app/backups/kept/v5-full-<time>.zip`.

It needs the code of the tag `v5-full`; the notebook refuses it. To look inside without touching the live database, on a Mac:
```bash
git worktree add ../hesabaty-v5 v5-full     # then install and configure its backend as its README says
mkdir -p storage/app/backups/hesabaty       # in its backend folder; copy the zip there
php artisan app:restore v5-full-<time>.zip --database=<an empty database>
```
To bring the old app back for good (everything written in the notebook is lost, so download a backup of it first):
1. Set `DEPLOY_ENABLED` to `false`. From a checkout of `v5-full`, run `deploy/deploy.sh`. It uploads the release and then stops at the
   seeding step, because the old tables are not there yet. The notebook stays live.
2. On the server:
   ```bash
   cd ~/apps/hesabaty
   cp shared/storage/app/backups/kept/v5-full-<time>.zip shared/storage/app/backups/hesabaty/
   cd releases/<the new one> && PHP artisan app:restore v5-full-<time>.zip && PHP artisan optimize
   ln -sfn ~/apps/hesabaty/releases/<the new one> ~/apps/hesabaty/current
   ```

If the release that brought the notebook had failed its health check, the old code would have returned to an emptied database: run
step 2 in the old release then.

## Notes
After editing `shared/.env`, run `PHP artisan optimize` in `current`.
