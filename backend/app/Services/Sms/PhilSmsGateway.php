<?php

namespace App\Services\Sms;

use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class PhilSmsGateway extends BaseSmsGateway
{
    public function provider(): string
    {
        return 'philsms';
    }

    public function isEnabled(): bool
    {
        return (bool) config('services.philsms.enabled', true);
    }

    public function isConfigured(): bool
    {
        return $this->isEnabled()
            && ! empty(config('services.philsms.api_token'))
            && ! empty(config('services.philsms.sender_id'));
    }

    public function status(): array
    {
        return [
            'provider'    => $this->provider(),
            'enabled'     => $this->isEnabled(),
            'configured'  => $this->isConfigured(),
            'sender_name' => config('services.philsms.sender_id') ?: null,
        ];
    }

    public function send(string $localPhone, string $message): array
    {
        if (! $this->isEnabled()) {
            return $this->failure($localPhone, 'PhilSMS sending is currently disabled (PHILSMS_ENABLED=false).');
        }

        $apiToken = trim((string) config('services.philsms.api_token', ''));
        if ($apiToken === '') {
            Log::warning('PhilSMS skipped because PHILSMS_API_TOKEN is not configured.', [
                'phone' => $localPhone,
            ]);

            return $this->failure($localPhone, 'PhilSMS API token is not configured (PHILSMS_API_TOKEN).');
        }

        $senderId = trim((string) config('services.philsms.sender_id', ''));
        if ($senderId === '') {
            return $this->failure($localPhone, 'PhilSMS Sender ID is not configured (PHILSMS_SENDER_ID).');
        }

        $baseUrl = rtrim((string) config('services.philsms.base_url', 'https://dashboard.philsms.com/api/v3'), '/');
        $timeout = max(5, (int) config('services.philsms.timeout', 15));

        // PhilSMS API v3 expects international format without '+' (e.g. 639171234567)
        $recipient = '63' . substr($localPhone, 1);
        $type = preg_match('/[^\x20-\x7E\r\n]/', $message) ? 'unicode' : 'plain';

        try {
            $response = Http::withToken($apiToken)
                ->acceptJson()
                ->asJson()
                ->timeout($timeout)
                ->post("{$baseUrl}/sms/send", [
                    'recipient' => $recipient,
                    'sender_id' => $senderId,
                    'type'      => $type,
                    'message'   => $message,
                ]);

            $json = $response->json();

            if ($response->failed() || (is_array($json) && strtolower((string) ($json['status'] ?? '')) === 'error')) {
                $error = $this->extractErrorMessage($json, $response, 'PhilSMS');
                Log::warning('PhilSMS API rejected request.', [
                    'status' => $response->status(),
                    'phone'  => $localPhone,
                    'error'  => $error,
                ]);

                return $this->failure($localPhone, $error);
            }

            if (is_array($json) && (strtolower((string) ($json['status'] ?? '')) === 'success' || isset($json['data']['id']))) {
                $messageId = isset($json['data']['id']) ? (string) $json['data']['id'] : null;

                return $this->success($localPhone, $messageId);
            }

            $fallbackError = $this->extractErrorMessage($json, $response, 'PhilSMS');
            Log::warning('PhilSMS API returned unexpected response.', [
                'phone' => $localPhone,
                'body'  => $response->body(),
            ]);

            return $this->failure($localPhone, $fallbackError);
        } catch (Throwable $e) {
            Log::error('PhilSMS request threw an exception.', [
                'phone'   => $localPhone,
                'message' => $e->getMessage(),
            ]);

            return $this->failure($localPhone, 'PhilSMS connection error: ' . $e->getMessage());
        }
    }
}
