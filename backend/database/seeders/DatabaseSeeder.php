<?php

declare(strict_types=1);

namespace Database\Seeders;

use App\Enums\AccountKind;
use App\Enums\Direction;
use App\Models\Account;
use App\Models\Category;
use Illuminate\Database\Seeder;

/** The accounts and categories the app starts with. Safe to run again: what exists is left as it is. */
class DatabaseSeeder extends Seeder
{
    private const ACCOUNTS = [
        ['pocket', AccountKind::Wallet, 'EGP', 'المحفظة'],
        ['drawer', AccountKind::Wallet, 'EGP', 'الدرج'],
        ['savings', AccountKind::Savings, 'EGP', 'مدخرات الحساب'],
        ['usd_bank', AccountKind::Wallet, 'USD', 'دولار الحساب'],
        ['usd_drawer', AccountKind::Wallet, 'USD', 'دولار الدرج'],
        [Account::HOUSE_WEEK, AccountKind::House, 'EGP', 'بيت: الأسبوع'],
        [Account::HOUSE_DRAWER, AccountKind::House, 'EGP', 'بيت: الدرج'],
        [Account::PROJECT, AccountKind::Project, 'EGP', 'المشروع'],
        [Account::PROFIT_DUE, AccountKind::ProfitDue, 'EGP', 'ربح مستحق'],
        [Account::FUND_LOAN, AccountKind::FundLoan, 'EGP', 'صندوق البيت'],
    ];

    private const EXPENSES = [
        'food' => 'أكل', 'transport' => 'مواصلات', 'bills' => 'فواتير واشتراكات', 'health' => 'صحة', 'clothes' => 'هدوم', 'home' => 'البيت',
        'gifts' => 'هدايا وعيديات', 'charity' => 'صدقات', 'personal' => 'شخصي', Category::UNRECORDED => 'متنوعات غير مسجلة',
        Category::HOUSEHOLD => 'مصاريف البيت', Category::FEES => 'رسوم', Category::BAD_DEBT => 'ديون معدومة', Category::ZAKAT => 'زكاة',
    ];

    private const INCOMES = [
        Category::SALARY => 'مرتب', Category::PROJECT_PROFIT => 'أرباح المشروع', Category::DEBT_FORGIVEN => 'ديون اتسامحت فيها',
        Category::UNRECORDED_INCOME => 'متنوعات غير مسجلة', 'other_income' => 'دخل تاني',
    ];

    public function run(): void
    {
        foreach (self::ACCOUNTS as $i => [$key, $kind, $currency, $name]) {
            Account::query()->firstOrCreate(['system_key' => $key], ['kind' => $kind, 'currency' => $currency, 'name' => $name, 'sort' => $i]);
        }
        foreach ([[self::EXPENSES, Direction::Expense], [self::INCOMES, Direction::Income]] as [$names, $direction]) {
            foreach (array_keys($names) as $i => $key) {
                Category::query()->firstOrCreate(['system_key' => $key], ['name' => $names[$key], 'direction' => $direction, 'sort' => $i]);
            }
        }
    }
}
