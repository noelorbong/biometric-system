<?php

namespace App\Services;

use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

class NfcLiveFeed
{
    public function scan(string $id): array
    {
        $row = DB::table('nfc_scans')->leftJoin('nfc_notifications', 'nfc_notifications.scan_id', '=', 'nfc_scans.id')
            ->leftJoin('nfc_readers', 'nfc_readers.id', '=', 'nfc_scans.reader_id')
            ->where('nfc_scans.id', $id)->select('nfc_scans.*', 'nfc_notifications.status as sms_status', 'nfc_readers.name as reader_name')->first();
        $saved = json_decode($row->response, true, 512, JSON_THROW_ON_ERROR);
        $user = $saved['user'] ?? null;

        // This is the complete display contract. Never forward the raw scan response:
        // it contains mobile numbers, message text, and gateway submission details.
        return [
            'id' => $row->id, 'reader_id' => $row->reader_id, 'reader_name' => $row->reader_name ?? $row->reader_id,
            'scanned_at' => Carbon::parse($row->scanned_at, 'UTC')->toIso8601String(),
            'result' => $row->result,
            'user' => $user ? ['name' => $user['name'], 'photo_urls' => $user['photo_urls'] ?? array_values(array_filter([$user['avatar_url'] ?? null]))] : null,
            'sms_status' => $row->sms_status ?? 'skipped',
        ];
    }

    public function publish(string $scanId, string $kind): void
    {
        DB::transaction(function () use ($scanId, $kind) {
            // Serialize publication until commit so a cursor cannot pass a lower,
            // still-uncommitted event from another reader.
            DB::table('nfc_settings')->where('id', 1)->lockForUpdate()->first();
            $scan = $this->scan($scanId);
            DB::table('nfc_live_events')->insert(['scan_id' => $scanId, 'reader_id' => $scan['reader_id'], 'kind' => $kind, 'payload' => json_encode($scan, JSON_THROW_ON_ERROR), 'created_at' => now(), 'updated_at' => now()]);
        }, 3);
    }

    public function initial(?string $reader): array
    {
        return DB::transaction(function () use ($reader) {
            $cursor = (int) DB::table('nfc_live_events')->max('id');
            $query = DB::table('nfc_scans')->leftJoin('nfc_live_events', function ($join) {
                $join->on('nfc_live_events.scan_id', '=', 'nfc_scans.id')->where('nfc_live_events.kind', 'scan');
            })->when($reader, fn ($q) => $q->where('nfc_scans.reader_id', $reader))
                ->where(fn ($q) => $q->whereNull('nfc_live_events.id')->orWhere('nfc_live_events.id', '<=', $cursor));
            $rows = $query->select('nfc_scans.id', 'nfc_live_events.id as sequence')->orderByDesc('nfc_scans.created_at')->orderByDesc('nfc_live_events.id')->limit(20)->get()->reverse();

            return ['cursor' => $cursor, 'has_more' => false, 'events' => $rows->map(fn ($row) => ['id' => (int) ($row->sequence ?? 0), 'kind' => 'scan', 'scan' => $this->scan($row->id)])->values()->all()];
        });
    }

    public function changes(int $after, ?string $reader): array
    {
        $watermark = (int) DB::table('nfc_live_events')->max('id');
        // A cursor can be invalidated by restoring a database backup.
        if ($after > $watermark) {
            return ['reset' => true, ...$this->initial($reader)];
        }
        $rows = DB::table('nfc_live_events')->where('id', '>', $after)->where('id', '<=', $watermark)
            ->when($reader, fn ($q) => $q->where('reader_id', $reader))->orderBy('id')->limit(100)->get();
        $full = $rows->count() === 100;

        return ['cursor' => $full ? (int) $rows->last()->id : $watermark, 'has_more' => $full,
            'events' => $rows->map(fn ($row) => ['id' => (int) $row->id, 'kind' => $row->kind, 'scan' => json_decode($row->payload, true, 512, JSON_THROW_ON_ERROR)])->all()];
    }

    public function supportsSse(): bool
    {
        return PHP_SAPI !== 'cli-server' && (bool) config('nfc.display_sse_enabled', true);
    }
}
