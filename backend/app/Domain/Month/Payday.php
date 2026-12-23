<?php

declare(strict_types=1);

namespace App\Domain\Month;

use App\Domain\Ledger\Balances;
use App\Domain\Ledger\Chart;
use App\Domain\Ledger\Ledger;
use App\Domain\Ledger\Months;
use App\Domain\Ledger\OperationData;
use App\Enums\OperationType as T;
use App\Models\Account;
use App\Models\Category;
use App\Models\Operation;
use App\Support\Amount;
use App\Support\Decimal;
use Brick\Math\BigDecimal;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\DB;
use Ramsey\Uuid\Uuid;

/** Salary in, then my household share, savings and pocket money out of the same wallet: all of it or none. */
final class Payday
{
    public function __construct(private readonly Ledger $ledger, private readonly Balances $balances, private readonly Months $months) {}

    /**
     * @param  array{uuid: string, date: string, account_id: int, salary: string, contribution?: string|null, savings?: string|null, pocket?: string|null, start_month?: bool}  $input
     * @return list<Operation>
     */
    public function save(array $input, bool $acceptNegative = false, bool $acceptSecond = false): array
    {
        return DB::transaction(function () use ($input, $acceptNegative, $acceptSecond): array {
            $chart = Chart::locked();
            $wallet = $input['account_id'];
            $step = fn (string $name, T $type, array $more): OperationData => OperationData::from([
                'uuid' => Uuid::uuid5($input['uuid'], $name)->toString(), 'type' => $type, 'date' => $input['date'], 'account_id' => $wallet, 'amount' => $input[$name], ...$more,
            ]);
            $given = fn (string $name): bool => isset($input[$name]) && BigDecimal::of($input[$name])->isPositive();

            $steps = [$step('salary', T::Income, ['category_id' => $chart->category(Category::SALARY), 'description' => __('ledger.salary')])];
            if ($given('contribution')) {
                $steps[] = $step('contribution', T::MyContribution, ['to_account_id' => $chart->system(Account::HOUSE_DRAWER)->id, 'as_loan' => false]);
            }
            foreach (['savings', 'pocket'] as $name) {
                $to = $chart->system($name)->id;
                if ($given($name) && $to !== $wallet) {
                    $steps[] = $step($name, T::Transfer, ['to_account_id' => $to]);
                }
            }
            if ($input['start_month'] ?? false) {
                $this->months->start($input['date']);
            }
            // After the month is settled, so a new one starts without a salary. A repeated send is not a second salary.
            if (! $acceptSecond && Operation::withTrashed()->where('uuid', $steps[0]->uuid)->doesntExist()) {
                $this->refuseSecond($input['date'], $chart);
            }

            return $this->ledger->recordTogether($steps, $acceptNegative);
        });
    }

    /** Any salary counts, also one entered as an ordinary income. */
    private function refuseSecond(string $date, Chart $chart): void
    {
        $month = $this->months->on($date);
        if ($month === null) {
            return;
        }
        $found = $this->salaries()->where('date', '>=', $month->start_date->format('Y-m-d'))
            ->when($this->months->lastDay($month), fn (Builder $query, string $last) => $query->where('date', '<=', $last))->orderBy('date')->get();
        if ($found->isNotEmpty()) {
            throw new SecondSalary($found->map(fn (Operation $o): string => __('ledger.salary_exists', [
                'amount' => Amount::text(Decimal::money($o->payload['amount']), $chart->account($o->payload['account_id'])->currency),
                'date' => $o->date->locale('ar')->translatedFormat('j F Y'),
            ]))->values()->all());
        }
    }

    /** @return Builder<Operation> */
    private function salaries(): Builder
    {
        return Operation::query()->where('type', T::Income)->whereIn('category_id', Category::query()->select('id')->where('system_key', Category::SALARY));
    }

    /**
     * The balances it would leave behind.
     *
     * @param  array{uuid: string, date: string, account_id: int, salary: string, contribution?: string|null, savings?: string|null, pocket?: string|null, start_month?: bool}  $input
     * @return array<int, BigDecimal> by account id
     */
    public function preview(array $input): array
    {
        DB::beginTransaction();
        try {
            $after = [];
            foreach ($this->save($input, acceptNegative: true, acceptSecond: true) as $operation) {
                foreach ($operation->movements()->pluck('account_id') as $id) {
                    $after[$id] = $this->balances->of($id);
                }
            }

            return $after;
        } finally {
            DB::rollBack();
        }
    }

    /** The last salary, to start from. */
    public function lastSalary(): ?string
    {
        $salary = $this->salaries()->orderByDesc('date')->orderByDesc('id')->first();

        return isset($salary->payload['amount']) ? (string) Decimal::money($salary->payload['amount']) : null;
    }
}
