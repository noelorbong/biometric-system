<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Tests\TestCase;

class NfcIntegrationTest extends TestCase
{
    protected function setUp(): void
    {
        parent::setUp();
        config(['database.default' => 'nfc_test', 'database.connections.nfc_test' => ['driver' => 'sqlite', 'database' => ':memory:', 'prefix' => '', 'foreign_key_constraints' => true], 'cache.default' => 'array', 'app.timezone' => 'Asia/Manila']);
        Schema::create('users', function (Blueprint $t) {
            $t->id();
            $t->string('name');
            $t->string('email')->nullable();
            $t->boolean('status')->default(true);
            $t->string('avatar')->nullable();
            $t->softDeletes();
        });
        Schema::create('user_contacts', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('value');
            $t->string('type')->default('mobile');
            $t->softDeletes();
        });
        Schema::create('user_profiles', function (Blueprint $t) {
            $t->id();
            $t->foreignId('user_id')->constrained();
            $t->string('thumbnail')->nullable();
            $t->string('image')->nullable();
            $t->softDeletes();
        });
        (require base_path('database/migrations/2026_03_17_000105_create_app_settings_table.php'))->up();
        foreach (\App\Models\AppSetting::NFC_FEATURES as $key) {
            DB::table('app_settings')->insert(['setting_key' => 'feature_'.$key, 'setting_value' => '1']);
        }
        (require base_path('database/migrations/2026_11_26_000001_create_nfc_tables.php'))->up();
        (require base_path('database/migrations/2026_11_26_000002_add_nfc_reader_api_settings.php'))->up();
        (require base_path('database/migrations/2026_11_26_000003_add_nfc_notification_delivery.php'))->up();
        (require base_path('database/migrations/2026_11_26_000004_create_nfc_live_events.php'))->up();
        DB::table('users')->insert(['id' => 1, 'name' => 'Juan']);
        DB::table('user_contacts')->insert(['id' => 1, 'user_id' => 1, 'value' => '+639171234567']);
        DB::table('nfc_readers')->insert(['id' => 'front-desk', 'name' => 'Front desk', 'token_hash' => hash('sha256', str_repeat('a', 64))]);
        DB::table('nfc_cards')->insert(['uid' => '00112233', 'user_id' => 1]);
        DB::table('nfc_user_preferences')->insert(['user_id' => 1, 'sms_enabled' => true, 'contact_id' => 1]);
        DB::table('nfc_settings')->where('id', 1)->update(['sms_enabled' => true]);
        // Bind a fake gateway; never read real gateway credentials or contact a modem.
        $this->app->bind(\App\Services\SmsGateway::class, fn () => new class extends \App\Services\SmsGateway
        {
            public function request(string $method, string $path, array $data = [], ?string $key = null): array
            {
                return Http::withHeaders(['Idempotency-Key' => $key ?? ''])->send($method, 'https://nfc-gateway.test'.$path, ['json' => $data])->throw()->json();
            }
        });
        Http::preventStrayRequests();
    }

    protected function tearDown(): void
    {
        DB::purge('nfc_test');
        parent::tearDown();
    }

    private function event(string $uid = '00112233'): array
    {
        return ['event_id' => (string) Str::uuid(), 'uid' => $uid, 'scanned_at' => now()->utc()->toIso8601String()];
    }

    public function test_feature_access_defaults_off_and_is_independent(): void
    {
        (require base_path('database/migrations/2026_02_09_082436_create_activity_logs_table.php'))->up();
        DB::table('app_settings')->delete();
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 0]));
        $toggle = ['feature' => 'nfc_display', 'enabled' => true];
        $this->postJson('/api/settings/nfc', $toggle)->assertForbidden();
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 1]));
        $this->getJson('/api/settings/nfc')->assertExactJson(['messages' => false, 'nfc_cards' => false, 'nfc_display' => false]);
        foreach (['sms/messages', 'nfc/overview', 'nfc/display', 'nfc/display/stream'] as $path) {
            $this->getJson('/api/'.$path)->assertForbidden();
        }
        $this->postJson('/api/nfc/card')->assertForbidden();
        $this->postJson('/api/sms/send')->assertForbidden();
        $this->postJson('/api/settings/nfc', $toggle)->assertOk()->assertJsonPath('nfc_display', true);
        $this->getJson('/api/nfc/display')->assertOk();
        $this->getJson('/api/nfc/overview')->assertForbidden();
        $this->getJson('/api/sms/messages')->assertForbidden();
        $toggle['enabled'] = false;
        $this->postJson('/api/settings/nfc', $toggle)->assertOk();
        $this->getJson('/api/nfc/display')->assertForbidden();
    }

    public function test_scans_return_uploaded_profile_photos_for_accepted_and_duplicate_taps(): void
    {
        DB::table('user_profiles')->insert(['user_id' => 1, 'thumbnail' => '/uploads/thumbnails/photo.png', 'image' => '/uploads/library_files/photo.jpg']);
        DB::table('users')->update(['avatar' => '/uploads/thumbnails/photo.png']);
        foreach (['accepted', 'duplicate'] as $result) {
            $response = $this->scan($this->event())->assertOk()->assertJsonPath('result', $result);
            $photos = $response->json('user.photo_urls');
            $this->assertCount(2, $photos);
            $this->assertStringEndsWith('/uploads/thumbnails/photo.png', $response->json('user.avatar_url'));
            $this->assertStringEndsWith('/uploads/library_files/photo.jpg', $photos[1]);
            $this->assertStringNotContainsString('/storage/avatars/', $photos[0]);
        }
    }

    public function test_original_photo_and_legacy_avatar_are_available_without_a_thumbnail(): void
    {
        DB::table('user_profiles')->insert(['user_id' => 1, 'image' => '/uploads/library_files/photo.jpg']);
        DB::table('users')->update(['avatar' => 'old-avatar.png']);
        $response = $this->scan($this->event())->assertOk();
        $this->assertStringEndsWith('/uploads/library_files/photo.jpg', $response->json('user.avatar_url'));
        $this->assertStringEndsWith('/storage/avatars/old-avatar.png', $response->json('user.photo_urls.1'));
    }

    public function test_users_without_photos_return_no_image_instead_of_an_invalid_url(): void
    {
        $this->scan($this->event())->assertOk()->assertJsonPath('user.avatar_url', null)->assertJsonPath('user.photo_urls', []);
    }

    private function scan(array $event)
    {
        return $this->withHeaders(['X-Reader-ID' => 'front-desk', 'Authorization' => 'Bearer '.str_repeat('a', 64)])->postJson('/api/nfc/scans', $event);
    }

    private function displayAdmin(): void
    {
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 1]));
    }

    public function test_live_display_requires_administrator_authentication(): void
    {
        $this->getJson('/api/nfc/display')->assertUnauthorized();
        $this->getJson('/api/nfc/display/stream')->assertUnauthorized();
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 0]));
        $this->getJson('/api/nfc/display')->assertForbidden();
        $this->getJson('/api/nfc/display/stream')->assertForbidden();
    }

    public function test_live_feed_contains_display_fields_without_contacts_or_message_payloads(): void
    {
        $this->scan([...$this->event(), 'sms_delivery' => 'reader'])->assertOk();
        $this->displayAdmin();
        $response = $this->getJson('/api/nfc/display')->assertOk()->assertJsonPath('events.0.scan.user.name', 'Juan')->assertJsonPath('events.0.scan.sms_status', 'pending');
        $scan = $response->json('events.0.scan');
        $this->assertArrayNotHasKey('uid', $scan);
        $this->assertSame(['name', 'photo_urls'], array_keys($scan['user']));
        $this->assertStringNotContainsString('+639171234567', $response->getContent());
        $this->assertStringNotContainsString('idempotency_key', $response->getContent());
        $this->assertStringNotContainsString('gateway_settings', $response->getContent());
    }

    public function test_live_cursor_replays_new_scans_and_sms_updates_without_republishing_retries(): void
    {
        $event = [...$this->event(), 'sms_delivery' => 'reader'];
        $this->scan($event)->assertOk();
        $this->scan($event)->assertOk();
        $this->assertDatabaseCount('nfc_live_events', 1);
        $first = DB::table('nfc_live_events')->max('id');
        $this->postJson('/api/nfc/notification-status', ['event_id' => $event['event_id'], 'status' => 'submitted', 'gateway_id' => 'one'])->assertOk();
        $this->postJson('/api/nfc/notification-status', ['event_id' => $event['event_id'], 'status' => 'submitted', 'gateway_id' => 'one'])->assertOk();
        $this->assertDatabaseCount('nfc_live_events', 2);
        $this->scan($this->event())->assertOk();
        $this->displayAdmin();
        $response = $this->getJson('/api/nfc/display?after='.$first)->assertOk()->assertJsonCount(2, 'events')->assertJsonPath('events.0.kind', 'sms')->assertJsonPath('events.0.scan.sms_status', 'submitted')->assertJsonPath('events.1.kind', 'scan');
        $this->getJson('/api/nfc/display?after='.$response->json('cursor'))->assertOk()->assertJsonCount(0, 'events');
        // A fresh screen gets the current SMS state, not the original pending snapshot.
        $this->getJson('/api/nfc/display')->assertOk()->assertJsonPath('events.0.scan.sms_status', 'submitted');
    }

    public function test_live_reader_filter_and_invalid_reader_validation(): void
    {
        $this->scan($this->event())->assertOk();
        DB::table('nfc_readers')->insert(['id' => 'other', 'name' => 'Other', 'token_hash' => hash('sha256', str_repeat('b', 64))]);
        $this->withHeaders(['X-Reader-ID' => 'other', 'Authorization' => 'Bearer '.str_repeat('b', 64)])->postJson('/api/nfc/scans', $this->event('AABBCCDD'))->assertOk();
        $this->displayAdmin();
        $this->getJson('/api/nfc/display?after=0&reader_id=front-desk')->assertOk()->assertJsonCount(1, 'events')->assertJsonPath('events.0.scan.reader_id', 'front-desk')->assertJsonPath('cursor', 2);
        $this->getJson('/api/nfc/display?reader_id=missing')->assertUnprocessable();
    }

    public function test_live_feed_can_reset_after_database_restore_and_show_older_scans(): void
    {
        $this->scan($this->event())->assertOk();
        DB::table('nfc_live_events')->delete();
        $this->displayAdmin();
        $this->getJson('/api/nfc/display?after=99')->assertOk()->assertJsonPath('reset', true)->assertJsonPath('cursor', 0)->assertJsonPath('events.0.scan.user.name', 'Juan');
    }

    public function test_sse_frames_and_disabled_stream_fallback(): void
    {
        $this->scan($this->event())->assertOk();
        $this->displayAdmin();
        config(['nfc.display_stream_seconds' => 0, 'nfc.display_sse_enabled' => true]);
        $response = $this->get('/api/nfc/display/stream?after=0')->assertOk()->assertHeader('Content-Type', 'text/event-stream; charset=UTF-8')->assertHeader('X-Accel-Buffering', 'no');
        $content = $response->streamedContent();
        $this->assertStringContainsString("event: ready\n", $content);
        $this->assertStringContainsString("event: change\n", $content);
        $this->assertStringContainsString("id: 1\n", $content);
        $this->assertStringContainsString("event: reconnect\n", $content);
        config(['nfc.display_sse_enabled' => false]);
        $this->getJson('/api/nfc/display')->assertOk()->assertJsonPath('transport', 'polling');
        $this->get('/api/nfc/display/stream')->assertNoContent();
    }

    public function test_reader_flow_returns_mobile_and_message_without_server_delivery(): void
    {
        $event = [...$this->event(), 'sms_delivery' => 'reader', 'sms_enabled' => true];
        $this->scan($event)->assertOk()->assertJsonPath('user.name', 'Juan')->assertJsonPath('user.mobile', '+639171234567')->assertJsonPath('messaging_enabled', true)->assertJsonPath('sms.idempotency_key', 'nfc-'.$event['event_id']);
        $this->assertDatabaseHas('nfc_notifications', ['scan_id' => $event['event_id'], 'delivery' => 'reader', 'status' => 'pending']);
        Http::fake();
        $this->artisan('nfc:notifications')->assertSuccessful();
        Http::assertNothingSent();
        $this->postJson('/api/nfc/notification-status', ['event_id' => $event['event_id'], 'status' => 'submitted', 'gateway_id' => 'reader-gateway-1'])->assertOk();
        $this->assertDatabaseHas('nfc_notifications', ['scan_id' => $event['event_id'], 'status' => 'submitted', 'gateway_id' => 'reader-gateway-1']);
    }

    public function test_reader_flow_has_no_message_when_messaging_is_disabled(): void
    {
        DB::table('nfc_user_preferences')->update(['sms_enabled' => false]);
        $this->scan([...$this->event(), 'sms_delivery' => 'reader'])->assertOk()->assertJsonPath('user.name', 'Juan')->assertJsonPath('user.mobile', '+639171234567')->assertJsonPath('user.message', null)->assertJsonPath('messaging_enabled', false)->assertJsonPath('sms', null);
        $this->assertDatabaseCount('nfc_notifications', 0);
    }

    public function test_reader_cannot_report_status_for_another_readers_notification(): void
    {
        $event = [...$this->event(), 'sms_delivery' => 'reader'];
        $this->scan($event)->assertOk();
        DB::table('nfc_readers')->insert(['id' => 'other', 'name' => 'Other', 'token_hash' => hash('sha256', str_repeat('b', 64))]);
        $this->withHeaders(['X-Reader-ID' => 'other', 'Authorization' => 'Bearer '.str_repeat('b', 64)])->postJson('/api/nfc/notification-status', ['event_id' => $event['event_id'], 'status' => 'submitted'])->assertNotFound();
    }

    public function test_reader_can_configure_its_own_sms_api_and_credentials_are_encrypted(): void
    {
        $this->postJson('/api/nfc/reader-settings', ['sms_api_enabled' => false])->assertUnauthorized();
        $headers = ['X-Reader-ID' => 'front-desk', 'Authorization' => 'Bearer '.str_repeat('a', 64)];
        $this->withHeaders($headers)->postJson('/api/nfc/reader-settings', ['sms_api_enabled' => true, 'sms_api_url' => 'https://sms.example', 'sms_api_token' => str_repeat('s', 64)])->assertOk()->assertExactJson(['saved' => true]);
        $encrypted = DB::table('nfc_readers')->where('id', 'front-desk')->value('sms_gateway_settings');
        $this->assertStringNotContainsString(str_repeat('s', 64), $encrypted);
        $settings = json_decode(\Illuminate\Support\Facades\Crypt::decryptString($encrypted), true);
        $this->assertSame('https://sms.example', $settings['url']);
        $this->scan($this->event())->assertOk()->assertJsonPath('notification', 'pending');
        Http::fake(['sms.example/*' => Http::response(['id' => 'custom-1', 'status' => 'submitted'])]);
        $this->artisan('nfc:notifications')->assertSuccessful();
        Http::assertSent(fn ($r) => $r->url() === 'https://sms.example/api/messages' && $r->hasHeader('Authorization', 'Bearer '.str_repeat('s', 64)));
        $this->assertDatabaseHas('nfc_notifications', ['gateway_id' => 'custom-1', 'status' => 'submitted']);
    }

    public function test_reader_sms_checkbox_and_scan_preference_suppress_sms_without_disabling_lookup(): void
    {
        $this->withHeaders(['X-Reader-ID' => 'front-desk', 'Authorization' => 'Bearer '.str_repeat('a', 64)])->postJson('/api/nfc/reader-settings', ['sms_api_enabled' => false])->assertOk();
        $this->scan($this->event())->assertOk()->assertJsonPath('user.name', 'Juan')->assertJsonPath('notification', 'skipped');
        DB::table('nfc_cards')->update(['last_accepted_at' => null]);
        DB::table('nfc_readers')->update(['sms_api_enabled' => true]);
        $this->scan([...$this->event(), 'sms_enabled' => false])->assertOk()->assertJsonPath('notification', 'skipped');
        $this->assertDatabaseCount('nfc_notifications', 0);
    }

    public function test_disabling_reader_sms_skips_pending_notifications(): void
    {
        $this->scan($this->event())->assertOk();
        DB::table('nfc_readers')->update(['sms_api_enabled' => false]);
        Http::fake();
        $this->artisan('nfc:notifications')->assertSuccessful();
        $this->assertDatabaseHas('nfc_notifications', ['status' => 'skipped']);
        Http::assertNothingSent();
    }

    public function test_scans_are_authenticated_and_regular_users_cannot_administer_cards(): void
    {
        $this->postJson('/api/nfc/scans', $this->event())->assertUnauthorized();
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 0]));
        $this->getJson('/api/nfc/overview')->assertForbidden();
    }

    public function test_accepted_scan_and_retry_create_only_one_notification_even_in_non_utc_timezone(): void
    {
        $event = $this->event();
        $this->scan($event)->assertOk()->assertJsonPath('result', 'accepted')->assertJsonPath('user.name', 'Juan')->assertJsonPath('notification', 'pending');
        $this->scan($event)->assertOk()->assertJsonPath('result', 'accepted');
        $this->assertDatabaseCount('nfc_scans', 1);
        $this->assertDatabaseCount('nfc_notifications', 1);
        $this->scan($this->event())->assertOk()->assertJsonPath('result', 'duplicate')->assertJsonPath('user.name', 'Juan');
        $this->assertDatabaseCount('nfc_notifications', 1);
        $event['uid'] = 'AABBCCDD';
        $this->scan($event)->assertConflict();
    }

    public function test_unknown_disabled_and_inactive_users_never_generate_notifications(): void
    {
        $this->scan($this->event('AABBCCDD'))->assertOk()->assertJsonPath('result', 'unknown_card');
        DB::table('nfc_cards')->update(['enabled' => false]);
        $this->scan($this->event())->assertOk()->assertJsonPath('result', 'disabled');
        DB::table('nfc_cards')->update(['enabled' => true]);
        DB::table('users')->update(['status' => false]);
        $this->scan($this->event())->assertOk()->assertJsonPath('result', 'disabled');
        $this->assertDatabaseCount('nfc_notifications', 0);
    }

    public function test_missing_recipient_and_sms_off_still_save_accepted_scans(): void
    {
        DB::table('nfc_settings')->update(['sms_enabled' => false, 'cooldown_seconds' => 0]);
        $this->scan($this->event())->assertOk()->assertJsonPath('result', 'accepted')->assertJsonPath('notification', 'skipped');
        DB::table('nfc_settings')->update(['sms_enabled' => true]);
        DB::table('user_contacts')->update(['deleted_at' => now()]);
        $this->scan($this->event())->assertOk()->assertJsonPath('notification', 'skipped');
        $this->assertDatabaseCount('nfc_scans', 2);
        $this->assertDatabaseCount('nfc_notifications', 0);
    }

    public function test_worker_retries_with_same_key_and_polls_without_resending_unknown(): void
    {
        $event = $this->event();
        $this->scan($event)->assertOk();
        Http::fake(['nfc-gateway.test/*' => Http::sequence()->pushStatus(503)->push(['id' => 'gateway-1', 'status' => 'queued'])->push(['id' => 'gateway-1', 'status' => 'unknown', 'last_error' => 'Submission uncertain'])]);
        $this->artisan('nfc:notifications')->assertSuccessful();
        $this->assertDatabaseHas('nfc_notifications', ['status' => 'retrying']);
        DB::table('nfc_notifications')->update(['available_at' => now()->subMinute()]);
        $this->artisan('nfc:notifications')->assertSuccessful();
        $this->assertDatabaseHas('nfc_notifications', ['status' => 'queued', 'gateway_id' => 'gateway-1']);
        DB::table('nfc_notifications')->update(['available_at' => now()->subMinute()]);
        $this->artisan('nfc:notifications')->assertSuccessful();
        $this->assertDatabaseHas('nfc_notifications', ['status' => 'unknown']);
        $this->artisan('nfc:notifications')->assertSuccessful();
        Http::assertSentCount(3);
        Http::assertSent(fn ($r) => $r->method() === 'POST' && $r->header('Idempotency-Key')[0] === 'nfc-'.$event['event_id']);
    }

    public function test_turning_sms_off_cancels_unsent_notifications(): void
    {
        $this->scan($this->event())->assertOk();
        DB::table('nfc_settings')->update(['sms_enabled' => false]);
        Http::fake();
        $this->artisan('nfc:notifications')->assertSuccessful();
        $this->assertDatabaseHas('nfc_notifications', ['status' => 'skipped']);
        Http::assertNothingSent();
    }

    public function test_enrollment_rejects_another_users_contact_and_duplicate_card(): void
    {
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 1]));
        DB::table('users')->insert(['id' => 2, 'name' => 'Maria']);
        $card = ['uid' => 'AABBCCDD', 'user_id' => 2, 'contact_id' => 1, 'enabled' => true, 'sms_enabled' => true];
        $this->postJson('/api/nfc/card', $card)->assertUnprocessable();
        $card['user_id'] = 1;
        $this->postJson('/api/nfc/card', $card)->assertOk();
        $this->postJson('/api/nfc/card', $card)->assertUnprocessable();
        $this->postJson('/api/nfc/reader', ['id' => 'back-desk', 'name' => 'Back desk', 'enabled' => true])->assertOk()->assertJsonStructure(['token']);
    }

    public function test_overview_search_returns_contacts_and_user_preferences_without_reader_secrets(): void
    {
        $this->actingAs((new User)->forceFill(['id' => 1, 'role' => 1]));
        $response = $this->getJson('/api/nfc/overview?search=Juan')->assertOk()
            ->assertJsonPath('users.0.name', 'Juan')->assertJsonPath('users.0.contacts.0.value', '+639171234567')
            ->assertJsonPath('cards.data.0.contact_id', 1)->assertJsonPath('readers.0.id', 'front-desk');
        $this->assertArrayNotHasKey('token_hash', $response->json('readers.0'));
    }

    public function test_user_preferences_apply_to_multiple_cards_and_recipient_changes_skip_unsent_sms(): void
    {
        DB::table('nfc_cards')->insert(['uid' => 'AABBCCDD', 'user_id' => 1]);
        $this->scan($this->event('AABBCCDD'))->assertOk()->assertJsonPath('notification', 'pending');
        DB::table('user_contacts')->update(['value' => '+639181234567']);
        Http::fake();
        $this->artisan('nfc:notifications')->assertSuccessful();
        $this->assertDatabaseHas('nfc_notifications', ['status' => 'skipped']);
        Http::assertNothingSent();
    }

    public function test_local_setup_writes_config_without_overwriting_existing_credentials(): void
    {
        $path = sys_get_temp_dir().'/nfc-'.Str::uuid().'.json';
        try {
            $this->artisan('nfc:setup-reader', ['reader' => 'new-reader', '--config' => $path])->assertSuccessful();
            $config = json_decode(file_get_contents($path), true, 512, JSON_THROW_ON_ERROR);
            $this->assertSame('new-reader', $config['reader_id']);
            $this->assertSame(hash('sha256', $config['token']), DB::table('nfc_readers')->where('id', 'new-reader')->value('token_hash'));
            $this->artisan('nfc:setup-reader', ['reader' => 'new-reader', '--config' => $path])->assertFailed();
            $this->assertSame($config['token'], json_decode(file_get_contents($path), true)['token']);
        } finally {
            if (file_exists($path)) {
                unlink($path);
            }
        }
    }
}
