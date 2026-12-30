<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use Illuminate\Support\Facades\DB;

class NfcSetupReader extends Command
{
    protected $signature = 'nfc:setup-reader {reader=front-desk} {--name=Front desk} {--config= : Path to a new reader config.json}';

    protected $description = 'Create a reader and write its private local configuration without displaying the token';

    public function handle(): int
    {
        $id = (string) $this->argument('reader');
        $path = $this->option('config') ?: base_path('../nfc-reader/config.json');
        if (! preg_match('/^[a-z0-9][a-z0-9_-]{0,39}$/', $id)) {
            $this->error('Invalid reader ID. Use lowercase letters, digits, underscores, or hyphens.');

            return self::FAILURE;
        }
        if (file_exists($path) || DB::table('nfc_readers')->where('id', $id)->exists()) {
            $this->error('Reader or configuration already exists. Use the NFC admin screen to edit it; existing tokens are never overwritten by this command.');

            return self::FAILURE;
        }
        $token = bin2hex(random_bytes(32));
        $content = json_encode(['server_url' => rtrim(config('app.url'), '/'), 'reader_id' => $id, 'token' => $token, 'reader_name' => 'ACR122', 'database' => 'data/scans.sqlite3'], JSON_PRETTY_PRINT | JSON_UNESCAPED_SLASHES | JSON_THROW_ON_ERROR).PHP_EOL;
        $created = false;
        try {
            DB::transaction(function () use ($id, $token, $path, $content, &$created) {
                DB::table('nfc_readers')->insert(['id' => $id, 'name' => $this->option('name'), 'token_hash' => hash('sha256', $token), 'created_at' => now(), 'updated_at' => now()]);
                $file = fopen($path, 'x');
                if (! $file) {
                    throw new \RuntimeException('Unable to create reader configuration.');
                }
                $created = true;
                try {
                    if (fwrite($file, $content) !== strlen($content)) {
                        throw new \RuntimeException('Unable to write complete reader configuration.');
                    }
                } finally {
                    fclose($file);
                }
            });
        } catch (\Throwable $e) {
            if ($created) {
                unlink($path);
            }
            $this->error('Unable to provision reader: '.$e->getMessage());

            return self::FAILURE;
        }
        $this->info('Reader '.$id.' configured. Private token saved to '.$path.'. Automatic SMS remains controlled by NFC settings.');

        return self::SUCCESS;
    }
}
