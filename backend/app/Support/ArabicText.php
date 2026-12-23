<?php

declare(strict_types=1);

namespace App\Support;

/** Arabic compared the way people read it: hamza forms, taa marbuta, alef maqsura and diacritics do not matter. */
final class ArabicText
{
    private const DIGITS = [
        '٠' => '0', '١' => '1', '٢' => '2', '٣' => '3', '٤' => '4', '٥' => '5', '٦' => '6', '٧' => '7', '٨' => '8', '٩' => '9',
        '۰' => '0', '۱' => '1', '۲' => '2', '۳' => '3', '۴' => '4', '۵' => '5', '۶' => '6', '۷' => '7', '۸' => '8', '۹' => '9',
    ];

    private const LETTERS = ['أ' => 'ا', 'إ' => 'ا', 'آ' => 'ا', 'ٱ' => 'ا', 'ى' => 'ي', 'ئ' => 'ي', 'ؤ' => 'و', 'ة' => 'ه', 'ء' => ''];

    public static function key(string $text): string
    {
        // Diacritics, the small alef and tatweel.
        $text = preg_replace('/[\x{064B}-\x{065F}\x{0670}\x{0640}]/u', '', $text) ?? $text;
        $text = strtr($text, self::LETTERS + self::DIGITS);

        return mb_strtolower(trim(preg_replace('/\s+/u', ' ', $text) ?? $text));
    }

    public static function digits(string $text): string
    {
        return strtr($text, self::DIGITS + ['٫' => '.', '٬' => '']);
    }
}
