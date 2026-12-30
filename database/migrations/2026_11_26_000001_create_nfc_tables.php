<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nfc_settings', function (Blueprint $t) {
            $t->id();
            $t->boolean('sms_enabled')->default(false);
            $t->unsignedInteger('cooldown_seconds')->default(30);
            $t->string('message_template')->default('{name} scanned their ID at {time}.');
        });
        \Illuminate\Support\Facades\DB::table('nfc_settings')->insert(['id' => 1]);
        Schema::create('nfc_readers', function (Blueprint $t) {
            $t->string('id', 40)->primary();
            $t->string('name');
            $t->string('token_hash', 64);
            $t->boolean('enabled')->default(true);
            $t->timestamp('last_seen_at')->nullable();
            $t->timestamps();
        });
        Schema::create('nfc_cards', function (Blueprint $t) {
            $t->id();
            $t->string('uid', 20)->unique();
            $t->foreignId('user_id')->constrained()->cascadeOnDelete();
            $t->boolean('enabled')->default(true);
            $t->timestamp('last_accepted_at')->nullable();
            $t->timestamps();
        });
        Schema::create('nfc_user_preferences', function (Blueprint $t) {
            $t->foreignId('user_id')->primary()->constrained()->cascadeOnDelete();
            $t->boolean('sms_enabled')->default(false);
            $t->foreignId('contact_id')->nullable()->constrained('user_contacts')->nullOnDelete();
            $t->timestamps();
        });
        Schema::create('nfc_scans', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->string('reader_id', 40)->index();
            $t->string('uid', 20);
            $t->foreignId('user_id')->nullable()->constrained()->nullOnDelete();
            $t->timestamp('scanned_at');
            $t->string('result');
            $t->json('response');
            $t->timestamps();
        });
        Schema::create('nfc_notifications', function (Blueprint $t) {
            $t->uuid('id')->primary();
            $t->foreignUuid('scan_id')->unique()->constrained('nfc_scans')->cascadeOnDelete();
            $t->string('recipient', 16);
            $t->string('message', 640);
            $t->string('status')->default('pending')->index();
            $t->unsignedInteger('attempts')->default(0);
            $t->timestamp('available_at')->nullable()->index();
            $t->string('gateway_id')->nullable();
            $t->text('error')->nullable();
            $t->timestamps();
        });
    }

    public function down(): void
    {
        foreach (['nfc_notifications', 'nfc_scans', 'nfc_user_preferences', 'nfc_cards', 'nfc_readers', 'nfc_settings'] as $table) {
            Schema::dropIfExists($table);
        }
    }
};
