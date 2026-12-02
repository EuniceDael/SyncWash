<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class SemaphoreSmsGateway extends BaseSmsGateway
{
    public function provider(): string
    {
        return 'semaphore';
    }

    public function isEnabled(): bool
    {
        return (bool) config('services.semaphore.enabled', true);
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled() && ! empty(config('services.semaphore.api_key'));
    }

    public function status(): array
    {
        return [
            'provider'    => $this->provider(),
            'enabled'     => $this->isEnabled(),
            'configured'  => $this->isConfigured(),
            'sender_name' => config('services.semaphore.sender_name') ?: null,
        ];
    }

    public function send(string $localPhone, string $message): array
    {
        if (! $this->isEnabled()) {
            return $this->failure($localPhone, 'Semaphore SMS sending is currently disabled (SEMAPHORE_ENABLED=false).');
        }

        $apiKey = trim((string) config('services.semaphore.api_key', ''));
        if ($apiKey === '') {
            Log::warning('Semaphore SMS skipped because SEMAPHORE_API_KEY is not configured.', [
                'phone' => $localPhone,
            ]);

            return $this->failure($localPhone, 'Semaphore API key is not configured (SEMAPHORE_API_KEY).');
        }

        $baseUrl = rtrim((string) config('services.semaphore.base_url', 'https://api.semaphore.co/api/v4'), '/');
        $timeout = max(5, (int) config('services.semaphore.timeout', 15));
        $senderName = trim((string) config('services.semaphore.sender_name', ''));

        $payload = [
            'apikey'  => $apiKey,
            'number'  => $localPhone,
            'message' => $message,
        ];

        if ($senderName !== '') {
            $payload['sendername'] = $senderName;
        }

        try {
            $response = Http::asForm()
                ->acceptJson()
                ->timeout($timeout)
                ->post("{$baseUrl}/messages", $payload);

            $json = $response->json();

            if ($response->failed()) {
                $error = $this->extractErrorMessage($json, $response, 'Semaphore');
                Log::warning('Semaphore SMS API rejected request.', [
                    'status' => $response->status(),
                    'phone'  => $localPhone,
                    'error'  => $error,
                ]);

                return $this->failure($localPhone, $error);
            }

            if (is_array($json) && isset($json['error'])) {
                $error = is_string($json['error']) ? $json['error'] : json_encode($json['error']);

                return $this->failure($localPhone, $error);
            }

            $first = is_array($json) && isset($json[0]) && is_array($json[0]) ? $json[0] : (is_array($json) ? $json : null);

            if ($first && array_key_exists('message_id', $first)) {
                $remoteStatus = strtolower((string) ($first['status'] ?? ''));
                if ($remoteStatus === 'failed') {
                    return $this->failure($localPhone, 'Semaphore marked the message as Failed.', (string) $first['message_id']);
                }

                return $this->success($localPhone, (string) $first['message_id']);
            }

            return $this->failure($localPhone, $this->extractErrorMessage($json, $response, 'Semaphore'));
        } catch (Throwable $e) {
            Log::error('Semaphore SMS request threw an exception.', [
                'phone'   => $localPhone,
                'message' => $e->getMessage(),
            ]);

            return $this->failure($localPhone, 'SMS gateway connection error: ' . $e->getMessage());
        }
    }
}
