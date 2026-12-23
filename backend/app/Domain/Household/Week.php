<?php

declare(strict_types=1);

namespace App\Domain\Household;

use Brick\Math\BigDecimal;

final readonly class Week
{
    public function __construct(
        public string $start,
        public string $end,
        public int $days,
        public string $mode,
        /** Null until a weekly budget has been set. */
        public ?BigDecimal $budget,
        public bool $started,
        public BigDecimal $spent,
        /** What the week's wallet held on its last day, or holds now. Null for a week still to come. */
        public ?BigDecimal $left,
        public bool $current,
    ) {}

    /** @return array<string, mixed> */
    public function toArray(): array
    {
        return [
            'start' => $this->start, 'end' => $this->end, 'days' => $this->days, 'mode' => $this->mode,
            'budget' => $this->budget?->__toString(), 'started' => $this->started, 'spent' => (string) $this->spent,
            'left' => $this->left?->__toString(), 'current' => $this->current,
            'days_left' => $this->current ? (int) today()->diffInDays($this->end) + 1 : null,
        ];
    }
}
