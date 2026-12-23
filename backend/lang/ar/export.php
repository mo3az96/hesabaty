<?php

declare(strict_types=1);

return [
    'columns' => ['التاريخ', 'النوع', 'الوصف', 'التصنيف', 'الشخص', 'من', 'إلى', 'المبلغ', 'العملة', 'المبلغ المستلم', 'سعر الدولار', 'الرسوم', 'ملاحظة'],
    'types' => [
        'expense' => 'مصروف',
        'income' => 'دخل',
        'house_expense' => 'مصروف بيت',
        'house_contribution' => 'مساهمة في البيت',
        'adjustment' => 'ظبط رصيد',
        'opening' => 'رصيد أول المدة',
        'write_off' => 'دين معدوم',
        'profit' => 'ربح المشروع',
        'distribution' => 'توزيع أرباح',
        'zakat_payment' => 'زكاة',
        'gold_buy' => 'شراء دهب',
        'gold_sell' => 'بيع دهب',
        'transfer' => 'تحويل',
        'exchange' => 'تحويل عملة',
        'person_out' => 'فلوس لحد',
        'person_in' => 'فلوس من حد',
        'my_contribution' => 'مساهمتي في البيت',
        'fund_loan' => 'سلفة صندوق البيت',
        'house_move' => 'جوه البيت',
        'jamiya_instalment' => 'قسط جمعية',
        'jamiya_payout' => 'قبض جمعية',
        'profit_to_jamiya' => 'ربح للجمعية',
        'profit_received' => 'استلام ربح',
        'project_deposit' => 'زيادة في المشروع',
        'project_withdrawal' => 'سحب من المشروع',
    ],
];
