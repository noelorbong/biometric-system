<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\NfcScanService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class NfcController extends Controller
{
    private function authenticateReader(Request $request): string
    {
        $readerId = (string) $request->header('X-Reader-ID');
        $reader = DB::table('nfc_readers')->where('id', $readerId)->first();
        abort_unless($reader && $reader->enabled && $request->bearerToken() && hash_equals($reader->token_hash, hash('sha256', $request->bearerToken())), 401);

        return $readerId;
    }

    public function readerSettings(Request $request)
    {
        $readerId = $this->authenticateReader($request);
        $data = $request->validate(['sms_api_enabled' => 'required|boolean', 'sms_api_url' => 'nullable|url:http,https|max:2048', 'sms_api_token' => 'nullable|string|min:32|max:512|regex:/^[!-~]+$/']);
        $url = rtrim($data['sms_api_url'] ?? '', '/');
        $token = $data['sms_api_token'] ?? '';
        abort_if(($url === '') !== ($token === ''), 422, 'Set both SMS API URL and token, or leave both empty to use server settings.');
        if ($url !== '') {
            $parts = parse_url($url);
            abort_if(isset($parts['user']) || isset($parts['pass']) || isset($parts['query']) || isset($parts['fragment']), 422, 'Use an API base URL without credentials, query, or fragment.');
            abort_if($parts['scheme'] === 'http' && ! in_array($parts['host'], ['localhost', '127.0.0.1', '::1', '[::1]'], true), 422, 'Use HTTPS for remote SMS APIs.');
        }
        DB::table('nfc_readers')->where('id', $readerId)->update(['sms_api_enabled' => $data['sms_api_enabled'], 'sms_gateway_settings' => $url !== '' ? Crypt::encryptString(json_encode(['url' => $url, 'token' => $token], JSON_THROW_ON_ERROR)) : null, 'updated_at' => now()]);

        return response()->json(['saved' => true]);
    }

    public function scan(Request $request, NfcScanService $service)
    {
        $readerId = $this->authenticateReader($request);
        $data = $request->validate(['event_id' => 'required|uuid', 'uid' => 'required|string|max:40', 'sms_enabled' => 'sometimes|boolean', 'sms_delivery' => 'sometimes|in:reader,server', 'scanned_at' => 'required|date|before_or_equal:'.now()->addMinutes(5)->toIso8601String()]);
        DB::table('nfc_readers')->where('id', $readerId)->update(['last_seen_at' => now()]);

        return response()->json($service->record($data, $readerId));
    }

    public function notificationStatus(Request $request)
    {
        $reader = $this->authenticateReader($request);
        $data = $request->validate(['event_id' => 'required|uuid', 'status' => 'required|in:pending,queued,submitted,failed,unknown,skipped,retrying', 'gateway_id' => 'nullable|string|max:100', 'error' => 'nullable|string|max:1000']);
        $scan = DB::table('nfc_scans')->where('id', $data['event_id'])->where('reader_id', $reader)->first();
        abort_unless($scan, 404);
        $job = DB::table('nfc_notifications')->where('scan_id', $scan->id)->where('delivery', 'reader')->first();
        abort_unless($job, 404);
        DB::transaction(function () use ($job, $data) {
            $gatewayId = $data['gateway_id'] ?? null;
            $error = $data['error'] ?? null;
            $current = DB::table('nfc_notifications')->where('id', $job->id)->lockForUpdate()->first();
            if ($current->status === $data['status'] && $current->gateway_id === $gatewayId && $current->error === $error) {
                return;
            }
            DB::table('nfc_notifications')->where('id', $job->id)->update(['status' => $data['status'], 'gateway_id' => $gatewayId, 'error' => $error, 'updated_at' => now()]);
            app(\App\Services\NfcLiveFeed::class)->publish($job->scan_id, 'sms');
        }, 3);

        return response()->json(['saved' => true]);
    }

    public function admin(Request $request, string $action)
    {
        abort_unless((int) $request->user()?->role === 1, 403);
        if ($action === 'overview') {
            $search = trim((string) $request->query('search', ''));
            $selectedUserId = $request->validate(['selected_user_id' => 'nullable|integer|min:1'])['selected_user_id'] ?? null;

            return response()->json([
                'user_cards' => $selectedUserId ? DB::table('nfc_cards')->where('user_id', $selectedUserId)->orderByDesc('id')->get() : [],
                'settings' => DB::table('nfc_settings')->where('id', 1)->first(),
                'readers' => DB::table('nfc_readers')->select('id', 'name', 'enabled', 'last_seen_at')->get(),
                'cards' => DB::table('nfc_cards')->join('users', 'users.id', '=', 'nfc_cards.user_id')->leftJoin('nfc_user_preferences', 'nfc_user_preferences.user_id', '=', 'nfc_cards.user_id')->select('nfc_cards.*', 'users.name', 'nfc_user_preferences.sms_enabled', 'nfc_user_preferences.contact_id')->orderByDesc('nfc_cards.id')->paginate(50, ['*'], 'cards_page'),
                'scans' => DB::table('nfc_scans')->leftJoin('users', 'users.id', '=', 'nfc_scans.user_id')->leftJoin('nfc_notifications', 'nfc_notifications.scan_id', '=', 'nfc_scans.id')->select('nfc_scans.*', 'users.name', 'nfc_notifications.status as sms_status', 'nfc_notifications.error as sms_error')->orderByDesc('nfc_scans.created_at')->paginate(50, ['*'], 'scans_page'),
                'users' => ($search !== '' || $selectedUserId) ? User::where('status', true)->when($selectedUserId, fn ($q) => $q->where('users.id', $selectedUserId))->where(function ($q) use ($search, $selectedUserId) {
                    if ($selectedUserId) {
                        return;
                    }
                    $q->where('name', 'like', '%'.$search.'%')->orWhere('email', 'like', '%'.$search.'%');
                })->leftJoin('nfc_user_preferences', 'nfc_user_preferences.user_id', '=', 'users.id')->with('contacts')->limit(30)->get(['users.id', 'users.name', 'nfc_user_preferences.sms_enabled', 'nfc_user_preferences.contact_id']) : [],
            ]);
        }
        if ($action === 'delete-card') {
            $data = $request->validate(['id' => 'required|integer', 'user_id' => 'required|integer']);
            abort_unless(DB::table('nfc_cards')->where('id', $data['id'])->where('user_id', $data['user_id'])->delete(), 404, 'Card not found for this user.');
        } elseif ($action === 'settings') {
            $data = $request->validate(['sms_enabled' => 'required|boolean', 'cooldown_seconds' => 'required|integer|min:0|max:3600', 'message_template' => 'required|string|max:160']);
            DB::table('nfc_settings')->where('id', 1)->update($data);
        } elseif ($action === 'reader') {
            $data = $request->validate(['id' => ['required', 'regex:/^[a-z0-9][a-z0-9_-]{0,39}$/'], 'name' => 'required|string|max:100', 'enabled' => 'required|boolean', 'rotate_token' => 'sometimes|boolean']);
            $current = DB::table('nfc_readers')->where('id', $data['id'])->first();
            $token = ! $current || ($data['rotate_token'] ?? false) ? bin2hex(random_bytes(32)) : null;
            unset($data['rotate_token']);
            if ($token) {
                $data['token_hash'] = hash('sha256', $token);
            }
            $data['updated_at'] = now();
            if (! $current) {
                $data['created_at'] = now();
            }
            DB::table('nfc_readers')->updateOrInsert(['id' => $data['id']], $data);

            return response()->json(['token' => $token]);
        } elseif ($action === 'card') {
            $data = $request->validate(['id' => 'nullable|integer|exists:nfc_cards,id', 'uid' => 'required|string|max:40', 'user_id' => ['required', Rule::exists('users', 'id')->whereNull('deleted_at')], 'enabled' => 'required|boolean', 'sms_enabled' => 'required|boolean', 'contact_id' => 'nullable|integer']);
            $data['uid'] = NfcScanService::uid($data['uid']);
            abort_if(DB::table('nfc_cards')->where('uid', $data['uid'])->when($data['id'] ?? null, fn ($q, $id) => $q->where('id', '!=', $id))->exists(), 422, 'This card is already enrolled. Edit its existing assignment.');
            if ($data['contact_id'] ?? null) {
                $contact = User::findOrFail($data['user_id'])->contacts()->find($data['contact_id']);
                abort_unless($contact && preg_match('/^\+[1-9][0-9]{6,14}$/', $contact->value), 422, 'Choose a contact belonging to this user with an international number, e.g. +639171234567.');
            }
            abort_if($data['sms_enabled'] && empty($data['contact_id']), 422, 'Select an SMS recipient.');
            DB::transaction(function () use ($data) {
                $id = $data['id'] ?? null;
                $preference = ['sms_enabled' => $data['sms_enabled'], 'contact_id' => $data['contact_id'] ?? null, 'updated_at' => now()];
                if (! DB::table('nfc_user_preferences')->where('user_id', $data['user_id'])->exists()) {
                    $preference['created_at'] = now();
                }
                DB::table('nfc_user_preferences')->updateOrInsert(['user_id' => $data['user_id']], $preference);
                unset($data['id'], $data['sms_enabled'], $data['contact_id']);
                $data['updated_at'] = now();
                if ($id) {
                    DB::table('nfc_cards')->where('id', $id)->update($data);
                } else {
                    $data['created_at'] = now();
                    DB::table('nfc_cards')->insert($data);
                }
            });
        }

        return response()->json(['saved' => true]);
    }
}
