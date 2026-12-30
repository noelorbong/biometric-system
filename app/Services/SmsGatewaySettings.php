<?php
namespace App\Services;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\Storage;
class SmsGatewaySettings
{
    public function read(): array
    {
        $disk = Storage::disk('local');
        return $disk->exists('sms-gateway-settings.enc') ? json_decode(Crypt::decryptString($disk->get('sms-gateway-settings.enc')), true, 512, JSON_THROW_ON_ERROR) : ['url' => (string) config('services.sms_gateway.url'), 'token' => (string) config('services.sms_gateway.token')];
    }
    public function save(array $settings): void
    {
        abort_unless(Storage::disk('local')->put('sms-gateway-settings.enc', Crypt::encryptString(json_encode($settings, JSON_THROW_ON_ERROR))), 500, 'Unable to save settings.');
    }
}
