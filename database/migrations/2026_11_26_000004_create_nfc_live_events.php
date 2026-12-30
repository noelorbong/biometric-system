<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('nfc_live_events', function (Blueprint $table) {
            $table->bigIncrements('id');
            $table->foreignUuid('scan_id')->constrained('nfc_scans')->cascadeOnDelete();
            $table->string('reader_id', 40)->index();
            $table->string('kind', 10);
            $table->json('payload');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nfc_live_events');
    }
};
