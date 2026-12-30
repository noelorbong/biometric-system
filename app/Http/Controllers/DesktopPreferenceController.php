<?php

namespace App\Http\Controllers;

use Illuminate\Http\Request;
use Native\Laravel\Client\Client;

class DesktopPreferenceController extends Controller
{
    public function __invoke(Request $request)
    {
        abort_unless(config('nativephp-internal.running'), 404);
        abort_unless((int) $request->user()->role === 1, 403);

        $data = $request->isMethod('post') ? $request->validate([
            'setting' => ['required', 'string', 'in:startup,background'],
            'enabled' => ['required', 'boolean'],
        ]) : null;

        try {
            $client = new Client;
            $response = $data
                ? $client->post('desktop-preferences', $data)
                : $client->get('desktop-preferences');
            if ($response->successful() && is_bool($response->json('background'))) {
                return response()->json($response->json())->header('Cache-Control', 'no-store');
            }
        } catch (\Throwable $exception) {
            report($exception);
        }

        return response()->json(['message' => 'Desktop settings unavailable.'], 503);
    }
}
