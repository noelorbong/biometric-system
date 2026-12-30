<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\SoftDeletes;

class AppSetting extends Model
{
    use HasFactory, SoftDeletes;
    use \App\Traits\LogsActivity;
    use \App\Traits\UserAuditTrait;

    public const NFC_FEATURES = ['messages', 'nfc_cards', 'nfc_display'];

    public static function nfcFeatures(): array
    {
        $keys = array_map(fn ($name) => 'feature_'.$name, self::NFC_FEATURES);
        $values = static::whereIn('setting_key', $keys)->pluck('setting_value', 'setting_key');
        $features = [];
        foreach (self::NFC_FEATURES as $name) {
            $features[$name] = $values->get('feature_'.$name) === '1';
        }

        return $features;
    }

    protected $fillable = [
        'setting_key',
        'setting_value',
        'user_add',
        'user_last_modify',
    ];

    public function addedBy()
    {
        return $this->belongsTo(User::class, 'user_add');
    }

    public function modifiedBy()
    {
        return $this->belongsTo(User::class, 'user_last_modify');
    }
}
