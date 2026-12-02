<?php

namespace App\Services\Sms;

use Illuminate\Http\Client\Response;

abstract class BaseSmsGateway
{
    abstract public function provider(): string;

    abstract public function status(): array;

    /**
     * Send an SMS to a validated local PH mobile number (09XXXXXXXXX).
     *
     * @return array{success: bool, provider: string, message_id: ?string, error: ?string, phone: string}
     */
    abstract public function send(string $localPhone, string $message): array;

    protected function failure(string $localPhone, string $error, ?string $messageId = null): array
    {
        return [
            'success'    => false,
            'provider'   => $this->provider(),
            'message_id' => $messageId,
            'error'      => $error,
            'phone'      => $localPhone,
        ];
    }

    protected function success(string $localPhone, ?string $messageId): array
    {
        return [
            'success'    => true,
            'provider'   => $this->provider(),
            'message_id' => $messageId,
            'error'      => null,
            'phone'      => $localPhone,
        ];
    }

    protected function extractErrorMessage(mixed $json, Response $response, string $providerLabel): string
    {
        if (is_array($json)) {
            if (! empty($json['error']) && is_string($json['error'])) {
                return $json['error'];
            }

            if (! empty($json['errors']) && is_array($json['errors'])) {
                $messages = [];
                foreach ($json['errors'] as $fieldErrors) {
                    if (is_array($fieldErrors)) {
                        $messages = array_merge($messages, $fieldErrors);
                    } elseif (is_string($fieldErrors)) {
                        $messages[] = $fieldErrors;
                    }
                }
                if ($messages !== []) {
                    return implode(' ', $messages);
                }
            }

            if (! empty($json['message']) && is_string($json['message'])) {
                return $json['message'];
            }
        }

        $body = trim($response->body());

        return $body !== ''
            ? "{$providerLabel} error (HTTP {$response->status()}): {$body}"
            : "{$providerLabel} error (HTTP {$response->status()}).";
    }
}
