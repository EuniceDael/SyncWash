<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class TraccarSmsGateway extends BaseSmsGateway
{
    public function provider(): string
    {
        return 'traccar';
    }

    public function isEnabled(): bool
    {
        return (bool) config('services.traccar.enabled', true);
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled()
            && ! empty(config('services.traccar.url'))
            && ! empty(config('services.traccar.api_key'));
    }

    public function status(): array
    {
        return [
            'provider'    => $this->provider(),
            'enabled'     => $this->isEnabled(),
            'configured'  => $this->isConfigured(),
            'sender_name' => null,
        ];
    }

    public function send(string $localPhone, string $message): array
    {
        if (! $this->isEnabled()) {
            return $this->failure($localPhone, 'Traccar SMS sending is currently disabled (TRACCAR_ENABLED=false).');
        }

        $url = trim((string) config('services.traccar.url', ''));
        if ($url === '') {
            Log::warning('Traccar SMS skipped because TRACCAR_SMS_URL is not configured.', [
                'phone' => $localPhone,
            ]);

            return $this->failure($localPhone, 'Traccar gateway URL is not configured (TRACCAR_SMS_URL).');
        }

        $apiKey = trim((string) config('services.traccar.api_key', ''));
        if ($apiKey === '') {
            Log::warning('Traccar SMS skipped because TRACCAR_API_KEY is not configured.', [
                'phone' => $localPhone,
            ]);

            return $this->failure($localPhone, 'Traccar API key is not configured (TRACCAR_API_KEY).');
        }

        $timeout = max(5, (int) config('services.traccar.timeout', 15));

        // Traccar SMS Gateway expects E.164 international format (e.g. +639171234567)
        $payload = [
            'to'      => '+63' . substr($localPhone, 1),
            'message' => $message,
        ];

        $simSlot = config('services.traccar.sim_slot');
        if ($simSlot !== null && $simSlot !== '') {
            $payload['slot'] = (int) $simSlot;
        }

        try {
            $response = Http::withHeaders([
                'Authorization' => $apiKey,
            ])
                ->asJson()
                ->timeout($timeout)
                ->post($url, $payload);

            $json = $response->json();

            if ($response->failed() || (is_array($json) && (($json['success'] ?? null) === false || strtolower((string) ($json['status'] ?? '')) === 'error'))) {
                $error = $this->extractErrorMessage($json, $response, 'Traccar');
                Log::warning('Traccar SMS Gateway rejected request.', [
                    'status' => $response->status(),
                    'phone'  => $localPhone,
                    'error'  => $error,
                ]);

                return $this->failure($localPhone, $error);
            }

            $messageId = null;
            if (is_array($json)) {
                $rawId = $json['id'] ?? $json['messageId'] ?? $json['data']['id'] ?? null;
                $messageId = $rawId !== null ? (string) $rawId : null;
            }

            return $this->success($localPhone, $messageId);
        } catch (Throwable $e) {
            Log::error('Traccar SMS request threw an exception.', [
                'phone'   => $localPhone,
                'message' => $e->getMessage(),
            ]);

            return $this->failure($localPhone, 'Traccar connection error: ' . $e->getMessage());
        }
    }
}
