<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class TextbeeSmsGateway extends BaseSmsGateway
{
    public function provider(): string
    {
        return 'textbee';
    }

    public function isEnabled(): bool
    {
        return (bool) config('services.textbee.enabled', true);
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled() && ! empty(config('services.textbee.api_key'));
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
            return $this->failure($localPhone, 'TextBee SMS sending is currently disabled (TEXTBEE_ENABLED=false).');
        }

        $apiKey = trim((string) config('services.textbee.api_key', ''));
        if ($apiKey === '') {
            Log::warning('TextBee SMS skipped because TEXTBEE_API_KEY is not configured.', [
                'phone' => $localPhone,
            ]);

            return $this->failure($localPhone, 'TextBee API key is not configured (TEXTBEE_API_KEY).');
        }

        $baseUrl = rtrim((string) config('services.textbee.base_url', 'https://api.textbee.dev/api/v1'), '/');
        $timeout = max(5, (int) config('services.textbee.timeout', 15));

        // TextBee API expects E.164 international format (e.g. +639171234567)
        $recipient = '+63' . substr($localPhone, 1);

        $payload = [
            'recipients' => [$recipient],
            'message'    => $message,
        ];

        $deviceId = trim((string) config('services.textbee.device_id', ''));
        if ($deviceId !== '') {
            $payload['deviceId'] = $deviceId;
        }

        $simSlot = config('services.textbee.sim_slot');
        if ($simSlot !== null && $simSlot !== '') {
            $payload['simSlotIndex'] = (int) $simSlot;
        }

        try {
            $response = Http::withHeaders([
                'x-api-key' => $apiKey,
            ])
                ->acceptJson()
                ->asJson()
                ->timeout($timeout)
                ->post("{$baseUrl}/gateway/send-sms", $payload);

            $json = $response->json();
            $errorSource = is_array($json)
                && empty($json['error'])
                && empty($json['errors'])
                && empty($json['message'])
                && is_array($json['data'] ?? null)
                ? $json['data']
                : $json;

            $explicitFailure = is_array($json)
                && (($json['success'] ?? null) === false || ($json['data']['success'] ?? null) === false);

            if ($response->failed() || $explicitFailure) {
                $error = $this->extractErrorMessage($errorSource, $response, 'TextBee');
                Log::warning('TextBee API rejected request.', [
                    'status' => $response->status(),
                    'phone'  => $localPhone,
                    'error'  => $error,
                ]);

                return $this->failure($localPhone, $error);
            }

            if (is_array($json) && (
                ($json['data']['success'] ?? null) === true
                || ($json['success'] ?? null) === true
                || isset($json['data']['smsBatchId'])
                || isset($json['smsBatchId'])
            )) {
                $messageId = $json['data']['smsBatchId']
                    ?? $json['smsBatchId']
                    ?? $json['data']['_id']
                    ?? $json['data']['id']
                    ?? null;

                return $this->success($localPhone, $messageId !== null ? (string) $messageId : null);
            }

            $fallbackError = $this->extractErrorMessage($errorSource, $response, 'TextBee');
            Log::warning('TextBee API returned unexpected response.', [
                'phone' => $localPhone,
                'body'  => $response->body(),
            ]);

            return $this->failure($localPhone, $fallbackError);
        } catch (Throwable $e) {
            Log::error('TextBee request threw an exception.', [
                'phone'   => $localPhone,
                'message' => $e->getMessage(),
            ]);

            return $this->failure($localPhone, 'TextBee connection error: ' . $e->getMessage());
        }
    }
}
