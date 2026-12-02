<?php

namespace App\Services;

use App\Models\CustomerNotification;
use App\Models\Order;
use App\Services\Sms\BaseSmsGateway;
use App\Services\Sms\PhilSmsGateway;
use App\Services\Sms\SemaphoreSmsGateway;
use App\Services\Sms\TextbeeSmsGateway;
use App\Services\Sms\TraccarSmsGateway;

class SmsService
{
    public function gateway(): BaseSmsGateway
    {
        $provider = strtolower((string) config('services.sms.provider', 'philsms'));

        return match ($provider) {
            'traccar'   => app(TraccarSmsGateway::class),
            'textbee'   => app(TextbeeSmsGateway::class),
            'semaphore' => app(SemaphoreSmsGateway::class),
            default     => app(PhilSmsGateway::class),
        };
    }

    public function status(): array
    {
        return $this->gateway()->status();
    }

    /**
     * Normalize Philippine mobile numbers (e.g. +639171234567 -> 09171234567).
     */
    public function normalizeLocalPhone(string $phone): string
    {
        $cleaned = preg_replace('/[\s\-\(\)]+/', '', trim($phone)) ?? '';

        if (preg_match('/^\+63(9\d{9})$/', $cleaned, $matches)) {
            return '0' . $matches[1];
        }

        if (preg_match('/^63(9\d{9})$/', $cleaned, $matches)) {
            return '0' . $matches[1];
        }

        return $cleaned;
    }

    /**
     * Validate and send an SMS through the configured gateway.
     *
     * @return array{success: bool, provider: string, message_id: ?string, error: ?string, phone: string}
     */
    public function send(string $phone, string $message): array
    {
        $gateway = $this->gateway();
        $localPhone = $this->normalizeLocalPhone($phone);
        $trimmedMessage = trim($message);

        if (! preg_match('/^09\d{9}$/', $localPhone)) {
            return [
                'success'    => false,
                'provider'   => $gateway->provider(),
                'message_id' => null,
                'error'      => 'Invalid recipient phone number. Expected 11-digit PH mobile number (09XXXXXXXXX).',
                'phone'      => $localPhone,
            ];
        }

        if ($trimmedMessage === '') {
            return [
                'success'    => false,
                'provider'   => $gateway->provider(),
                'message_id' => null,
                'error'      => 'SMS message cannot be empty.',
                'phone'      => $localPhone,
            ];
        }

        return $gateway->send($localPhone, $trimmedMessage);
    }

    /**
     * Dispatch an SMS for an order and persist the CustomerNotification log entry.
     */
    public function sendOrderNotification(Order $order, string $message): CustomerNotification
    {
        $order->loadMissing('customer');
        $rawPhone = (string) ($order->customer?->phone ?? '');
        $localPhone = $this->normalizeLocalPhone($rawPhone);
        $provider = $this->gateway()->provider();

        $notification = CustomerNotification::create([
            'order_id'    => $order->id,
            'customer_id' => $order->customer_id,
            'phone'       => substr($localPhone !== '' ? $localPhone : '00000000000', 0, 11),
            'message'     => trim($message),
            'status'      => 'pending',
            'provider'    => $provider,
        ]);

        $result = $this->send($rawPhone, $message);

        $notification->update([
            'status'              => $result['success'] ? 'sent' : 'failed',
            'provider'            => $result['provider'],
            'provider_message_id' => $result['message_id'],
            'error_message'       => $result['error'],
            'sent_at'             => $result['success'] ? now() : null,
        ]);

        return $notification->fresh();
    }
}
