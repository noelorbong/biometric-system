<?php

namespace App\Http\Controllers;

use App\Services\SmsGateway;
use Illuminate\Http\Request;

class SmsController extends Controller
{
    public function handle(Request $request, SmsGateway $gateway, string $action)
    {
        abort_unless((int) $request->user()?->role === 1, 403);
        if ($action === 'settings') {
            $settings = app(\App\Services\SmsGatewaySettings::class);
            $current = $settings->read();
            if ($request->isMethod('post')) {
                $data = $request->validate(['url' => ['required', 'url:http,https', 'max:2048'], 'token' => ['nullable', 'string', 'min:32', 'max:512', 'regex:/^[!-~]+$/']]);
                $current = ['url' => rtrim($data['url'], '/'), 'token' => $data['token'] ?? $current['token']];
                $settings->save($current);
            }
            return response()->json(['url' => $current['url'], 'token_configured' => $current['token'] !== '']);
        }

        $data = match ($action) {
            'send' => $request->validate([
                'to' => ['required', 'string', 'regex:/^\+[1-9][0-9]{6,14}$/'],
                'message' => ['required', 'string', 'max:160'],
                'modem_id' => ['required', 'string', 'regex:/^[a-z0-9][a-z0-9_-]{0,39}$/'],
                'idempotency_key' => ['required', 'uuid'],
            ]),
            'incoming' => $request->validate([
                'after' => ['sometimes', 'integer', 'min:0'],
                'limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
            ]),
            'messages' => $request->validate([
                'offset' => ['sometimes', 'integer', 'min:0'],
                'limit' => ['sometimes', 'integer', 'min:1', 'max:100'],
            ]),
            default => [],
        };

        $key = null;
        if ($action === 'send') {
            // Scope request IDs to the authenticated sender, including across retries.
            $key = 'user-'.$request->user()->id.'-'.$data['idempotency_key'];
            unset($data['idempotency_key']);
        }
        $path = match ($action) {
            'send', 'messages' => '/api/messages',
            'incoming' => '/api/incoming-messages',
            'modems' => '/api/modems',
        };

        return response()->json($gateway->request($action === 'send' ? 'POST' : 'GET', $path, $data, $key));
    }
}
