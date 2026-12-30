<?php

namespace App\Http\Controllers;

use App\Services\NfcLiveFeed;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class NfcDisplayController extends Controller
{
    private function parameters(Request $request): array
    {
        abort_unless((int) $request->user()?->role === 1, 403);

        return $request->validate(['reader_id' => 'nullable|string|max:40|exists:nfc_readers,id', 'after' => 'nullable|integer|min:0']);
    }

    public function feed(Request $request, NfcLiveFeed $feed)
    {
        $data = $this->parameters($request);
        $reader = $data['reader_id'] ?? null;
        $batch = isset($data['after']) ? $feed->changes((int) $data['after'], $reader) : $feed->initial($reader);

        return response()->json([...$batch, 'readers' => DB::table('nfc_readers')->select('id', 'name', 'enabled')->orderBy('name')->get(), 'transport' => $feed->supportsSse() ? 'sse' : 'polling'])->header('Cache-Control', 'no-store, private');
    }

    public function stream(Request $request, NfcLiveFeed $feed)
    {
        $data = $this->parameters($request);
        // Long streams would block all scans on PHP's single-worker dev server.
        if (! $feed->supportsSse()) {
            return response('', 204);
        }
        $after = (int) ($data['after'] ?? 0);
        $last = $request->header('Last-Event-ID', '');
        if (ctype_digit($last) && strlen($last) < 19) {
            $after = max($after, (int) $last);
        }
        $reader = $data['reader_id'] ?? null;
        $seconds = max(0, min(25, (int) config('nfc.display_stream_seconds', 20)));

        return response()->stream(function () use ($feed, $after, $reader, $seconds) {
            @set_time_limit(35);
            @ini_set('zlib.output_compression', '0');
            $emit = function (string $event, array $payload, ?int $id = null) {
                echo ($id !== null ? 'id: '.$id."\n" : '').'event: '.$event."\n".'data: '.json_encode($payload, JSON_THROW_ON_ERROR)."\n\n";
                if (ob_get_level() > 0) {
                    @ob_flush();
                }
                flush();
            };
            echo "retry: 1000\n\n";
            $emit('ready', ['cursor' => $after]);
            $end = microtime(true) + $seconds;
            $heartbeat = microtime(true);
            do {
                if (connection_aborted() || !\App\Models\AppSetting::nfcFeatures()['nfc_display']) {
                    break;
                }
                $batch = $feed->changes($after, $reader);
                if ($batch['reset'] ?? false) {
                    $emit('reset', $batch, $batch['cursor']);
                } else {
                    foreach ($batch['events'] as $event) {
                        $emit('change', $event, $event['id']);
                    }
                }
                $after = $batch['cursor'];
                if (microtime(true) - $heartbeat >= 5) {
                    $emit('heartbeat', ['cursor' => $after], $after);
                    $heartbeat = microtime(true);
                }
                if ($batch['has_more']) {
                    continue;
                }
                if (microtime(true) >= $end) {
                    break;
                }
                usleep(200000);
            } while (microtime(true) < $end);
            $emit('reconnect', ['cursor' => $after], $after);
        }, 200, ['Content-Type' => 'text/event-stream', 'Cache-Control' => 'no-cache, no-store, private', 'X-Accel-Buffering' => 'no']);
    }
}
