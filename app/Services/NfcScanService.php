<?php

namespace App\Services;

use App\Models\User;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class NfcScanService
{
    public static function photoUrls(User $user): array
    {
        $profile = $user->profile;
        $photos = [];
        foreach ([[$profile?->thumbnail, 'storage/profiles/'], [$profile?->image, 'storage/profiles/'], [$user->avatar, 'storage/avatars/']] as [$path, $legacyDirectory]) {
            if (! is_string($path) || trim($path) === '') {
                continue;
            }
            $path = trim($path);
            // Uploaded photos already contain their public path (or full URL).
            // Only legacy bare filenames need a directory prefix.
            $photos[] = asset(str_contains($path, '/') ? $path : $legacyDirectory.$path);
        }

        return array_values(array_unique($photos));
    }

    public static function uid(string $uid): string
    {
        $uid = strtoupper(preg_replace('/[ :\-]/', '', trim($uid)));
        abort_unless((bool) preg_match('/^(?:[0-9A-F]{8}|[0-9A-F]{14}|[0-9A-F]{20})$/', $uid), 422, 'Card UID must contain 4, 7, or 10 hexadecimal bytes.');

        return $uid;
    }

    public function record(array $data, string $reader): array
    {
        $data['uid'] = self::uid($data['uid']);

        return DB::transaction(function () use ($data, $reader) {
            // Serialize events for each reader, including concurrent retries of unknown cards.
            $readerSettings = DB::table('nfc_readers')->where('id', $reader)->lockForUpdate()->first();
            $existing = DB::table('nfc_scans')->where('id', $data['event_id'])->first();
            if ($existing) {
                abort_unless($existing->reader_id === $reader && $existing->uid === $data['uid'] && Carbon::parse($existing->scanned_at, 'UTC')->timestamp === Carbon::parse($data['scanned_at'])->timestamp, 409, 'Event ID already used for a different scan.');

                return json_decode($existing->response, true);
            }
            $settings = DB::table('nfc_settings')->where('id', 1)->first();
            $card = DB::table('nfc_cards')->where('uid', $data['uid'])->lockForUpdate()->first();
            $user = $card ? User::find($card->user_id) : null;
            $result = ! $card ? 'unknown_card' : ((! $card->enabled || ! $user || ! $user->status) ? 'disabled' : 'accepted');
            if ($result === 'accepted' && $card->last_accepted_at && Carbon::parse($card->last_accepted_at)->addSeconds($settings->cooldown_seconds)->isFuture()) {
                $result = 'duplicate';
            }
            $photos = in_array($result, ['accepted', 'duplicate'], true) ? self::photoUrls($user) : [];
            $response = ['event_id' => $data['event_id'], 'result' => $result, 'user' => in_array($result, ['accepted', 'duplicate'], true) ? ['id' => $user->id, 'name' => $user->name, 'avatar_url' => $photos[0] ?? null, 'photo_urls' => $photos] : null, 'notification' => 'skipped'];
            $delivery = $data['sms_delivery'] ?? 'server';
            $response['sms_delivery'] = $delivery;
            $response['sms'] = null;
            $response['messaging_enabled'] = false;
            $preference = $user ? DB::table('nfc_user_preferences')->where('user_id', $user->id)->first() : null;
            $contact = $preference?->contact_id ? $user->contacts()->find($preference->contact_id) : null;
            if ($response['user']) {
                $response['user']['mobile'] = $contact?->value;
            }
            $notification = null;
            if ($result === 'accepted') {
                DB::table('nfc_cards')->where('id', $card->id)->update(['last_accepted_at' => now(), 'updated_at' => now()]);
                if (($data['sms_enabled'] ?? true) && ($delivery === 'reader' || $readerSettings->sms_api_enabled === null || (bool) $readerSettings->sms_api_enabled) && $settings->sms_enabled && $preference?->sms_enabled && $contact && preg_match('/^\+[1-9][0-9]{6,14}$/', $contact->value)) {
                    // Snapshot the payload so every retry uses exactly the same recipient and text.
                    $message = strtr($settings->message_template, ['{name}' => $user->name, '{time}' => Carbon::parse($data['scanned_at'])->timezone(config('app.timezone'))->format('F j, Y \a\t g:i A'), '{reader}' => $reader]);
                    $notification = ['id' => $data['event_id'], 'scan_id' => $data['event_id'], 'recipient' => $contact->value, 'message' => $message, 'status' => 'pending', 'available_at' => now(), 'created_at' => now(), 'updated_at' => now()];
                    $notification['gateway_settings'] = $readerSettings->sms_gateway_settings;
                    $notification['delivery'] = $delivery;
                    if ($delivery === 'reader') {
                        $notification['gateway_settings'] = null;
                        $response['sms'] = ['to' => $contact->value, 'message' => $message, 'idempotency_key' => 'nfc-'.$data['event_id']];
                    }
                    $response['messaging_enabled'] = true;
                    $response['user']['message'] = $message;
                    $response['notification'] = 'pending';
                }
            }
            if ($response['user'] && ! isset($response['user']['message'])) {
                $response['user']['message'] = null;
            }
            DB::table('nfc_scans')->insert(['id' => $data['event_id'], 'reader_id' => $reader, 'uid' => $data['uid'], 'user_id' => $user?->id, 'scanned_at' => Carbon::parse($data['scanned_at'])->utc(), 'result' => $result, 'response' => json_encode($response, JSON_THROW_ON_ERROR), 'created_at' => now(), 'updated_at' => now()]);
            if ($notification) {
                DB::table('nfc_notifications')->insert($notification);
            }
            app(NfcLiveFeed::class)->publish($data['event_id'], 'scan');

            return $response;
        }, 3);
    }
}
