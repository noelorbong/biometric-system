<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('nfc_readers', function (Blueprint $table) {
            $table->boolean('sms_api_enabled')->nullable();
            $table->text('sms_gateway_settings')->nullable();
        });
        Schema::table('nfc_notifications', function (Blueprint $table) {
            $table->text('gateway_settings')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('nfc_notifications', fn (Blueprint $table) => $table->dropColumn('gateway_settings'));
        Schema::table('nfc_readers', fn (Blueprint $table) => $table->dropColumn(['sms_api_enabled', 'sms_gateway_settings']));
    }
};
