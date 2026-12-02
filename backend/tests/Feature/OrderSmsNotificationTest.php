<?php

namespace Tests\Feature;

use App\Models\Order;
use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class OrderSmsNotificationTest extends TestCase
{
    use RefreshDatabase;

    private function createStaffAndCustomer(): array
    {
        $staff = User::create([
            'name'      => 'Staff Tester',
            'phone'     => '09170000001',
            'password'  => 'staff1234',
            'role'      => 'staff',
            'is_active' => true,
        ]);

        $customer = User::create([
            'name'      => 'Juan Dela Cruz',
            'phone'     => '09171234567',
            'password'  => 'customer123',
            'role'      => 'customer',
            'is_active' => true,
        ]);

        $service = Service::create([
            'name'         => 'Wash',
            'price_per_kg' => 70,
            'type'         => 'service',
            'is_active'    => true,
        ]);

        return [$staff, $customer, $service];
    }

    public function test_creating_order_and_intermediate_statuses_do_not_send_sms(): void
    {
        config()->set('services.sms.provider', 'philsms');
        config()->set('services.philsms.enabled', true);
        config()->set('services.philsms.api_token', 'test-philsms-token');
        config()->set('services.philsms.sender_id', 'SyncWash');

        Http::fake();

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $createResponse = $this->actingAs($staff)->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_id'  => $service->id,
            'weight_kg'   => 3,
        ])->assertCreated();

        $orderId = $createResponse->json('id');

        foreach (['washing', 'rinsing', 'spinning', 'drying', 'folding'] as $status) {
            $this->actingAs($staff)
                ->patchJson("/api/orders/{$orderId}/status", ['status' => $status])
                ->assertOk();
        }

        Http::assertNothingSent();
        $this->assertDatabaseCount('customer_notifications', 0);
    }

    public function test_marking_order_done_automatically_sends_philsms_once(): void
    {
        config()->set('services.sms.provider', 'philsms');
        config()->set('services.philsms.enabled', true);
        config()->set('services.philsms.api_token', 'test-philsms-token');
        config()->set('services.philsms.sender_id', 'SyncWash');
        config()->set('services.philsms.base_url', 'https://dashboard.philsms.com/api/v3');

        Http::fake([
            'https://dashboard.philsms.com/api/v3/sms/send' => Http::response([
                'status' => 'success',
                'data'   => [
                    'id'        => '6065ecdc9184a',
                    'recipient' => '639171234567',
                    'sender_id' => 'SyncWash',
                    'type'      => 'plain',
                    'status'    => 'pending',
                ],
            ], 200),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 4,
            'total_amount' => 280,
            'status'       => 'folding',
        ]);

        $response = $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk();

        Http::assertSentCount(1);
        Http::assertSent(function ($request) use ($order) {
            return $request->url() === 'https://dashboard.philsms.com/api/v3/sms/send'
                && $request->hasHeader('Authorization', 'Bearer test-philsms-token')
                && $request['recipient'] === '639171234567'
                && $request['sender_id'] === 'SyncWash'
                && $request['type'] === 'plain'
                && str_contains($request['message'], $order->order_number)
                && str_contains($request['message'], 'READY FOR PICKUP');
        });

        $this->assertDatabaseHas('customer_notifications', [
            'order_id'            => $order->id,
            'customer_id'         => $customer->id,
            'phone'               => '09171234567',
            'status'              => 'sent',
            'provider'            => 'philsms',
            'provider_message_id' => '6065ecdc9184a',
            'error_message'       => null,
        ]);

        $this->assertSame('sent', $response->json('notifications.0.status'));

        // Re-submitting 'done' should not send a duplicate SMS
        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk();

        Http::assertSentCount(1);
        $this->assertDatabaseCount('customer_notifications', 1);

        // Moving to picked_up should not send another SMS
        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'picked_up'])
            ->assertOk();

        Http::assertSentCount(1);
    }

    public function test_philsms_error_logs_failed_notification_without_failing_order_update(): void
    {
        config()->set('services.sms.provider', 'philsms');
        config()->set('services.philsms.enabled', true);
        config()->set('services.philsms.api_token', 'test-philsms-token');
        config()->set('services.philsms.sender_id', 'SyncWash');
        config()->set('services.philsms.base_url', 'https://dashboard.philsms.com/api/v3');

        Http::fake([
            'https://dashboard.philsms.com/api/v3/sms/send' => Http::response([
                'status'  => 'error',
                'message' => 'Insufficient balance.',
            ], 402),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'folding',
        ]);

        $response = $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk();

        $this->assertSame('done', $response->json('status'));
        $this->assertSame('failed', $response->json('notifications.0.status'));
        $this->assertSame('Insufficient balance.', $response->json('notifications.0.error_message'));
    }

    public function test_missing_api_token_records_failed_notification_without_external_call(): void
    {
        config()->set('services.sms.provider', 'philsms');
        config()->set('services.philsms.enabled', true);
        config()->set('services.philsms.api_token', '');
        config()->set('services.philsms.sender_id', 'PhilSMS');

        Http::fake();

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'folding',
        ]);

        $response = $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk();

        Http::assertNothingSent();
        $this->assertSame('failed', $response->json('notifications.0.status'));
        $this->assertStringContainsString('PHILSMS_API_TOKEN', $response->json('notifications.0.error_message'));
    }

    public function test_staff_can_send_custom_sms_with_unicode_detection_and_check_sms_status(): void
    {
        config()->set('services.sms.provider', 'philsms');
        config()->set('services.philsms.enabled', true);
        config()->set('services.philsms.api_token', 'test-philsms-token');
        config()->set('services.philsms.sender_id', 'SyncWash');
        config()->set('services.philsms.base_url', 'https://dashboard.philsms.com/api/v3');

        Http::fake([
            'https://dashboard.philsms.com/api/v3/sms/send' => Http::response([
                'status' => 'success',
                'data'   => ['id' => 'msg-555111', 'status' => 'pending'],
            ], 200),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 5,
            'total_amount' => 350,
            'status'       => 'done',
        ]);

        $this->actingAs($staff)
            ->postJson("/api/orders/{$order->id}/sms", [
                'message' => 'SyncWash: Total is ₱350.00. Ready for pickup!',
            ])
            ->assertCreated()
            ->assertJsonPath('status', 'sent')
            ->assertJsonPath('provider', 'philsms')
            ->assertJsonPath('provider_message_id', 'msg-555111');

        Http::assertSent(function ($request) {
            return $request['type'] === 'unicode';
        });

        $this->actingAs($staff)
            ->getJson('/api/sms/status')
            ->assertOk()
            ->assertJson([
                'provider'    => 'philsms',
                'enabled'     => true,
                'configured'  => true,
                'sender_name' => 'SyncWash',
            ]);

        $this->actingAs($customer)
            ->getJson('/api/sms/status')
            ->assertForbidden();
    }

    public function test_semaphore_provider_fallback_still_works_when_selected(): void
    {
        config()->set('services.sms.provider', 'semaphore');
        config()->set('services.semaphore.enabled', true);
        config()->set('services.semaphore.api_key', 'test-semaphore-key');
        config()->set('services.semaphore.sender_name', 'SyncWash');
        config()->set('services.semaphore.base_url', 'https://api.semaphore.co/api/v4');

        Http::fake([
            'https://api.semaphore.co/api/v4/messages' => Http::response([
                ['message_id' => 987654, 'status' => 'Pending'],
            ], 200),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'folding',
        ]);

        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('notifications.0.status', 'sent')
            ->assertJsonPath('notifications.0.provider', 'semaphore')
            ->assertJsonPath('notifications.0.provider_message_id', '987654');
    }

    public function test_textbee_provider_sends_sms_and_reports_status(): void
    {
        config()->set('services.sms.provider', 'textbee');
        config()->set('services.textbee.enabled', true);
        config()->set('services.textbee.api_key', 'test-textbee-key');
        config()->set('services.textbee.device_id', 'device-123');
        config()->set('services.textbee.sim_slot', 0);
        config()->set('services.textbee.base_url', 'https://api.textbee.dev/api/v1');

        Http::fake([
            'https://api.textbee.dev/api/v1/gateway/send-sms' => Http::response([
                'data' => [
                    'success'        => true,
                    'message'        => 'SMS added to queue for processing',
                    'smsBatchId'     => 'tb-batch-001',
                    'recipientCount' => 1,
                ],
            ], 201),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 3,
            'total_amount' => 210,
            'status'       => 'folding',
        ]);

        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('notifications.0.status', 'sent')
            ->assertJsonPath('notifications.0.provider', 'textbee')
            ->assertJsonPath('notifications.0.provider_message_id', 'tb-batch-001');

        Http::assertSent(function ($request) use ($order) {
            return $request->url() === 'https://api.textbee.dev/api/v1/gateway/send-sms'
                && $request->hasHeader('x-api-key', 'test-textbee-key')
                && $request['recipients'] === ['+639171234567']
                && $request['deviceId'] === 'device-123'
                && $request['simSlotIndex'] === 0
                && str_contains($request['message'], $order->order_number);
        });

        $this->actingAs($staff)
            ->getJson('/api/sms/status')
            ->assertOk()
            ->assertJson([
                'provider'    => 'textbee',
                'enabled'     => true,
                'configured'  => true,
                'sender_name' => null,
            ]);
    }

    public function test_textbee_missing_api_key_records_failed_notification_without_external_call(): void
    {
        config()->set('services.sms.provider', 'textbee');
        config()->set('services.textbee.enabled', true);
        config()->set('services.textbee.api_key', '');

        Http::fake();

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'folding',
        ]);

        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('notifications.0.status', 'failed')
            ->assertJsonPath('notifications.0.provider', 'textbee')
            ->assertJsonPath('notifications.0.error_message', 'TextBee API key is not configured (TEXTBEE_API_KEY).');

        Http::assertNothingSent();
    }

    public function test_textbee_error_response_logs_failed_notification(): void
    {
        config()->set('services.sms.provider', 'textbee');
        config()->set('services.textbee.enabled', true);
        config()->set('services.textbee.api_key', 'test-textbee-key');
        config()->set('services.textbee.device_id', '');
        config()->set('services.textbee.sim_slot', null);
        config()->set('services.textbee.base_url', 'https://api.textbee.dev/api/v1');

        Http::fake([
            'https://api.textbee.dev/api/v1/gateway/send-sms' => Http::response([
                'success' => false,
                'message' => 'Device is offline.',
            ], 400),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'done',
        ]);

        $this->actingAs($staff)
            ->postJson("/api/orders/{$order->id}/sms", ['message' => 'Pickup reminder'])
            ->assertCreated()
            ->assertJsonPath('status', 'failed')
            ->assertJsonPath('provider', 'textbee')
            ->assertJsonPath('error_message', 'Device is offline.');
    }

    public function test_traccar_provider_sends_sms_and_reports_status(): void
    {
        config()->set('services.sms.provider', 'traccar');
        config()->set('services.traccar.enabled', true);
        config()->set('services.traccar.url', 'http://192.168.1.50:8082/');
        config()->set('services.traccar.api_key', 'test-traccar-key');
        config()->set('services.traccar.sim_slot', 0);

        Http::fake([
            'http://192.168.1.50:8082/' => Http::response('', 200),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 3,
            'total_amount' => 210,
            'status'       => 'folding',
        ]);

        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('notifications.0.status', 'sent')
            ->assertJsonPath('notifications.0.provider', 'traccar')
            ->assertJsonPath('notifications.0.provider_message_id', null);

        Http::assertSent(function ($request) use ($order) {
            return $request->url() === 'http://192.168.1.50:8082/'
                && $request->hasHeader('Authorization', 'test-traccar-key')
                && $request['to'] === '+639171234567'
                && $request['slot'] === 0
                && str_contains($request['message'], $order->order_number);
        });

        $this->actingAs($staff)
            ->getJson('/api/sms/status')
            ->assertOk()
            ->assertJson([
                'provider'    => 'traccar',
                'enabled'     => true,
                'configured'  => true,
                'sender_name' => null,
            ]);
    }

    public function test_traccar_missing_config_records_failed_notification_without_external_call(): void
    {
        config()->set('services.sms.provider', 'traccar');
        config()->set('services.traccar.enabled', true);
        config()->set('services.traccar.url', '');
        config()->set('services.traccar.api_key', '');

        Http::fake();

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'folding',
        ]);

        $this->actingAs($staff)
            ->patchJson("/api/orders/{$order->id}/status", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('notifications.0.status', 'failed')
            ->assertJsonPath('notifications.0.provider', 'traccar')
            ->assertJsonPath('notifications.0.error_message', 'Traccar gateway URL is not configured (TRACCAR_SMS_URL).');

        Http::assertNothingSent();
    }

    public function test_traccar_error_response_logs_failed_notification(): void
    {
        config()->set('services.sms.provider', 'traccar');
        config()->set('services.traccar.enabled', true);
        config()->set('services.traccar.url', 'http://192.168.1.50:8082/');
        config()->set('services.traccar.api_key', 'test-traccar-key');
        config()->set('services.traccar.sim_slot', null);

        Http::fake([
            'http://192.168.1.50:8082/' => Http::response('Invalid authorization token', 401),
        ]);

        [$staff, $customer, $service] = $this->createStaffAndCustomer();

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $staff->id,
            'service_id'   => $service->id,
            'weight_kg'    => 2,
            'total_amount' => 140,
            'status'       => 'done',
        ]);

        $this->actingAs($staff)
            ->postJson("/api/orders/{$order->id}/sms", ['message' => 'Pickup reminder'])
            ->assertCreated()
            ->assertJsonPath('status', 'failed')
            ->assertJsonPath('provider', 'traccar')
            ->assertJsonPath('error_message', 'Traccar error (HTTP 401): Invalid authorization token');
    }
}
