<?php

// Standalone regression checks, matching the repository's existing check scripts.
require __DIR__.'/../vendor/autoload.php';

use App\Http\Controllers\SmsController;
use App\Models\User;
use App\Services\SmsGateway;
use Illuminate\Contracts\Http\Kernel;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Http;
use Illuminate\Validation\ValidationException;
use Symfony\Component\HttpKernel\Exception\HttpException;

$app = require __DIR__.'/../bootstrap/app.php';
$app->instance('request', Request::create('http://localhost'));
$app->make(Kernel::class)->bootstrap();
config([
    'services.sms_gateway.url' => 'http://sms-test.invalid:8001',
    'services.sms_gateway.token' => 'test-token-never-used-on-a-real-gateway',
    'session.driver' => 'array', 'cache.default' => 'array',
]);
$check = function ($condition, $message) {
    if (!$condition) {
        throw new RuntimeException($message);
    }
};
$request = function (array $data = [], int $role = 1) {
    $request = Request::create('/api/sms/send', 'POST', $data);
    $request->setUserResolver(fn () => (new User)->forceFill(['id' => 7, 'role' => $role]));
    return $request;
};
$controller = new SmsController;
$gateway = new SmsGateway;
$payload = ['to' => '+639171234567', 'message' => 'Hello', 'modem_id' => 'auto',
    'idempotency_key' => 'bce5df15-041e-4b2d-8aac-f54d84798f31'];
$fake = function (array $responses) {
    Http::swap(new \Illuminate\Http\Client\Factory);
    Http::preventStrayRequests();
    Http::fake($responses);
};
$fake(['sms-test.invalid:8001/*' => Http::response(['id' => 'sms_test', 'status' => 'queued'], 202)]);
foreach (['send', 'incoming', 'messages', 'modems'] as $action) {
    try {
        $controller->handle($request($payload, 0), $gateway, $action);
        throw new RuntimeException('Regular user accessed SMS');
    } catch (HttpException $e) {
        $check($e->getStatusCode() === 403, 'Incorrect role guard');
    }
}
$check(Http::recorded()->isEmpty(), 'Unauthorized request reached gateway');
foreach ([['to' => '09171234567'], ['message' => str_repeat('a', 161)], ['idempotency_key' => ''], ['modem_id' => '../port']] as $invalid) {
    try {
        $controller->handle($request(array_replace($payload, $invalid)), $gateway, 'send');
        throw new RuntimeException('Invalid payload accepted');
    } catch (ValidationException $e) {
        $check(count($e->errors()) > 0, 'Validation error missing');
    }
}
$controller->handle($request($payload), $gateway, 'send');
$controller->handle($request($payload), $gateway, 'send');
$recorded = Http::recorded();
$check($recorded->count() === 2, 'Wrong request count');
foreach ($recorded as [$sent]) {
    $check($sent->url() === 'http://sms-test.invalid:8001/api/messages', 'Wrong send URL');
    $check($sent->header('Authorization')[0] === 'Bearer test-token-never-used-on-a-real-gateway', 'Missing server authentication');
    $check($sent->header('Idempotency-Key')[0] === 'user-7-'.$payload['idempotency_key'], 'Retry key changed');
    $check($sent->data() === array_diff_key($payload, ['idempotency_key' => true]), 'Send payload changed');
}
$fake(['sms-test.invalid:8001/*' => Http::response(['messages' => [['id' => 'in_1', 'message' => 'Reply']], 'next_after' => 42])]);
$inbox = $controller->handle($request(['after' => 41, 'limit' => 20]), $gateway, 'incoming')->getData(true);
$check($inbox['next_after'] === 42 && $inbox['messages'][0]['message'] === 'Reply', 'Inbox/cursor lost');
$last = Http::recorded()->last()[0];
$check(str_contains($last->url(), '/api/incoming-messages?after=41&limit=20'), 'Cursor not forwarded');
foreach ([401 => 503, 409 => 409, 422 => 422, 500 => 502] as $upstream => $expected) {
    $fake(['sms-test.invalid:8001/*' => Http::response(['detail' => [['msg' => 'Invalid encoding']]], $upstream)]);
    try {
        $gateway->request('POST', '/api/messages', $payload);
        throw new RuntimeException('Gateway failure swallowed');
    } catch (HttpException $e) {
        $check($e->getStatusCode() === $expected, 'Incorrect upstream error mapping');
    }
}
$fake(['sms-test.invalid:8001/*' => fn () => throw new \Illuminate\Http\Client\ConnectionException('Simulated timeout')]);
try {
    $gateway->request('GET', '/api/modems');
    throw new RuntimeException('Connection failure swallowed');
} catch (HttpException $e) {
    $check($e->getStatusCode() === 503, 'Incorrect connection failure mapping');
}
config(['services.sms_gateway.token' => '']);
try {
    $gateway->request('GET', '/api/modems');
    throw new RuntimeException('Missing configuration accepted');
} catch (HttpException $e) {
    $check($e->getStatusCode() === 503, 'Incorrect configuration response');
}
$route = app('router')->getRoutes()->match(Request::create('/api/sms/incoming', 'GET'));
$check(in_array('auth:sanctum', $route->gatherMiddleware(), true), 'SMS routes lack authentication');
echo "SMS gateway checks passed (authorization, validation, stable retry keys, inbox cursor, errors).\n";
