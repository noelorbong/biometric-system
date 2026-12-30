<?php

namespace App\Services;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Symfony\Component\HttpKernel\Exception\HttpException;

class SmsGateway
{
    public function request(string $method, string $path, array $data = [], ?string $key = null): array
    {
        $settings = app(SmsGatewaySettings::class)->read();

        return $this->requestUsing($settings, $method, $path, $data, $key);
    }

    public function requestUsing(array $settings, string $method, string $path, array $data = [], ?string $key = null): array
    {
        $url = rtrim($settings['url'], '/');
        $token = $settings['token'];
        if ($url === '' || $token === '') {
            throw new HttpException(503, 'Configure SMS_GATEWAY_URL and SMS_GATEWAY_TOKEN on the server.');
        }

        $client = Http::baseUrl($url)->withToken($token)->acceptJson()->connectTimeout(3)->timeout(10);
        if ($key !== null) {
            $client = $client->withHeaders(['Idempotency-Key' => $key]);
        }
        try {
            $response = $method === 'GET' ? $client->get($path, $data) : $client->post($path, $data);
        } catch (ConnectionException $exception) {
            throw new HttpException(503, 'SMS gateway is unreachable. For a send, retry the same message to check acceptance.');
        }

        if ($response->status() === 401 || $response->status() === 403) {
            throw new HttpException(503, 'SMS gateway rejected the server token. Check SMS_GATEWAY_TOKEN.');
        }
        if ($response->status() === 422) {
            $detail = $response->json('detail');
            $errors = is_array($detail) ? array_column($detail, 'msg') : [];
            throw new HttpException(422, $errors ? implode('; ', $errors) : 'Gateway rejected the message. Check its number, length, and encoding.');
        }
        if ($response->status() === 409) {
            throw new HttpException(409, 'This request key was already used for a different message.');
        }
        if (! $response->successful() || ! is_array($response->json())) {
            throw new HttpException(502, 'SMS gateway returned an unexpected response. Retry later using the same message.');
        }

        return $response->json();
    }
}
