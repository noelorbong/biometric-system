<?php

namespace App\Console\Commands;

use App\Services\SmsGateway;
use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;

class NfcNotifications extends Command
{
    protected $signature = 'nfc:notifications {--limit=50 : Maximum notifications per run}';

    protected $description = 'Submit pending NFC notifications and refresh gateway status';

    public function handle(SmsGateway $gateway): int
    {
        $limit = max(1, min(500, (int) $this->option('limit')));
        for ($i = 0; $i < $limit; $i++) {
            $job = DB::transaction(function () {
                $job = DB::table('nfc_notifications')->where('delivery', 'server')->whereIn('status', ['pending', 'sending', 'queued', 'retrying'])->where('available_at', '<=', now())->orderBy('available_at')->lockForUpdate()->first();
                if ($job) {
                    DB::table('nfc_notifications')->where('id', $job->id)->update(['status' => 'sending', 'available_at' => now()->addMinutes(2), 'updated_at' => now()]);
                }

                return $job;
            });
            if (! $job) {
                break;
            }
            try {
                if (! $job->gateway_id) {
                    $scan = DB::table('nfc_scans')->where('id', $job->scan_id)->first();
                    $reader = DB::table('nfc_readers')->where('id', $scan->reader_id)->first();
                    $card = DB::table('nfc_cards')->where('uid', $scan->uid)->first();
                    $user = $card ? \App\Models\User::find($card->user_id) : null;
                    $preference = $user ? DB::table('nfc_user_preferences')->where('user_id', $user->id)->first() : null;
                    $contact = $preference?->contact_id ? $user->contacts()->find($preference->contact_id) : null;
                    if (! $reader || ! $reader->enabled || ($reader->sms_api_enabled !== null && ! $reader->sms_api_enabled) || ! DB::table('nfc_settings')->where('id', 1)->value('sms_enabled') || ! $card || ! $card->enabled || ! $preference?->sms_enabled || ! $user || ! $user->status || $user->id !== $scan->user_id || ! $contact || $contact->value !== $job->recipient) {
                        DB::table('nfc_notifications')->where('id', $job->id)->update(['status' => 'skipped', 'error' => 'Notification settings, card assignment, or recipient changed before submission.', 'updated_at' => now()]);

                        continue;
                    }
                }
                $method = $job->gateway_id ? 'GET' : 'POST';
                $path = $job->gateway_id ? '/api/messages/'.rawurlencode($job->gateway_id) : '/api/messages';
                $payload = $job->gateway_id ? [] : ['to' => $job->recipient, 'message' => $job->message, 'modem_id' => 'auto'];
                $result = $job->gateway_settings
                    ? $gateway->requestUsing(json_decode(\Illuminate\Support\Facades\Crypt::decryptString($job->gateway_settings), true, 512, JSON_THROW_ON_ERROR), $method, $path, $payload, 'nfc-'.$job->id)
                    : $gateway->request($method, $path, $payload, 'nfc-'.$job->id);
                if (! isset($result['id'], $result['status'])) {
                    throw new \RuntimeException('Unexpected gateway response.');
                }
                $status = in_array($result['status'], ['submitted', 'failed', 'unknown'], true) ? $result['status'] : 'queued';
                DB::table('nfc_notifications')->where('id', $job->id)->update(['gateway_id' => $result['id'], 'status' => $status, 'available_at' => now()->addSeconds(15), 'error' => $result['last_error'] ?? $result['error'] ?? null, 'updated_at' => now()]);
            } catch (\Throwable $e) {
                $permanent = $e instanceof HttpExceptionInterface && in_array($e->getStatusCode(), [409, 422], true);
                DB::table('nfc_notifications')->where('id', $job->id)->update(['status' => $permanent ? 'failed' : 'retrying', 'attempts' => $job->attempts + 1, 'available_at' => now()->addSeconds(min(3600, 15 * (2 ** min($job->attempts, 8)))), 'error' => mb_substr($e->getMessage(), 0, 1000), 'updated_at' => now()]);
            } finally {
                app(\App\Services\NfcLiveFeed::class)->publish($job->scan_id, 'sms');
            }
        }

        return self::SUCCESS;
    }
}
