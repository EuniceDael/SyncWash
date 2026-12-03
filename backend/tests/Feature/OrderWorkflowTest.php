<?php

namespace Tests\Feature;

use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class OrderWorkflowTest extends TestCase
{
    use RefreshDatabase;

    public function test_order_can_include_two_services_and_addons_and_notice_is_created_only_at_completion(): void
    {
        $staff = User::create([
            'name' => 'Laundry Staff',
            'phone' => '09123456780',
            'password' => 'password123',
            'role' => 'staff',
            'is_active' => true,
        ]);
        $customer = User::create([
            'name' => 'Laundry Customer',
            'phone' => '09123456789',
            'password' => 'password123',
            'role' => 'customer',
            'is_active' => true,
        ]);
        $wash = Service::create(['name' => 'Wash', 'price_per_kg' => 70, 'type' => 'service']);
        $dry = Service::create(['name' => 'Dry (1-5kg)', 'price_per_kg' => 75, 'type' => 'service']);
        $downy = Service::create(['name' => 'Downy', 'price_per_kg' => 9, 'type' => 'addon']);

        Sanctum::actingAs($staff);

        $response = $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id, $dry->id],
            'addons' => [['service_id' => $downy->id, 'quantity' => 3]],
            'weight_kg' => 2,
        ])->assertCreated()
            ->assertJsonCount(2, 'services')
            ->assertJsonCount(1, 'addons')
            ->assertJsonPath('addons.0.pivot.quantity', 3)
            ->assertJsonPath('weight_kg', '2.00')
            ->assertJsonPath('total_amount', '172.00');

        $orderId = $response->json('id');
        $this->assertDatabaseHas('order_addons', [
            'order_id' => $orderId,
            'service_id' => $downy->id,
            'quantity' => 3,
        ]);
        $this->assertDatabaseCount('customer_notifications', 0);

        $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id, $dry->id],
            'addons' => [['service_id' => $downy->id, 'quantity' => 3]],
            'weight_kg' => 4,
        ])->assertCreated()
            ->assertJsonPath('weight_kg', '4.00')
            ->assertJsonPath('total_amount', '172.00');
        $this->assertDatabaseCount('customer_notifications', 0);

        foreach (['washing', 'rinsing', 'spinning', 'drying', 'folding'] as $status) {
            $this->patchJson("/api/orders/{$orderId}/status", ['status' => $status])->assertOk();
            $this->assertDatabaseCount('customer_notifications', 0);
        }

        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'done'])->assertOk();
        $this->assertDatabaseCount('customer_notifications', 1);
        $this->assertDatabaseHas('customer_notifications', [
            'order_id' => $orderId,
            'status' => 'pending',
        ]);

        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'picked_up'])->assertOk();
        $this->assertDatabaseCount('customer_notifications', 1);
    }

    public function test_order_status_cannot_skip_a_processing_stage(): void
    {
        $staff = User::create([
            'name' => 'Laundry Staff',
            'phone' => '09123456780',
            'password' => 'password123',
            'role' => 'staff',
            'is_active' => true,
        ]);
        $customer = User::create([
            'name' => 'Laundry Customer',
            'phone' => '09123456789',
            'password' => 'password123',
            'role' => 'customer',
            'is_active' => true,
        ]);
        $wash = Service::create(['name' => 'Wash', 'price_per_kg' => 70, 'type' => 'service']);

        Sanctum::actingAs($staff);
        $orderId = $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id],
            'weight_kg' => 2,
        ])->assertCreated()->json('id');

        $this->patchJson("/api/orders/{$orderId}/status", ['status' => 'rinsing'])
            ->assertUnprocessable()
            ->assertJsonValidationErrors('status');
    }

    public function test_per_kg_order_requires_weight_and_multiplies_service_rates(): void
    {
        $staff = User::create([
            'name' => 'Laundry Staff',
            'phone' => '09123456780',
            'password' => 'password123',
            'role' => 'staff',
            'is_active' => true,
        ]);
        $customer = User::create([
            'name' => 'Laundry Customer',
            'phone' => '09123456789',
            'password' => 'password123',
            'role' => 'customer',
            'is_active' => true,
        ]);
        $wash = Service::create(['name' => 'Wash', 'price_per_kg' => 70, 'type' => 'service']);
        $dry = Service::create(['name' => 'Dry (1-5kg)', 'price_per_kg' => 75, 'type' => 'service']);

        Sanctum::actingAs($staff);

        $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id],
            'pricing_mode' => 'per_kg',
        ])->assertUnprocessable()->assertJsonValidationErrors('weight_kg');

        $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id, $dry->id],
            'pricing_mode' => 'per_kg',
            'weight_kg' => 2.5,
        ])->assertCreated()
            ->assertJsonPath('pricing_mode', 'per_kg')
            ->assertJsonPath('weight_kg', '2.50')
            ->assertJsonPath('total_amount', '362.50');
    }

    public function test_flat_rate_order_does_not_require_weight(): void
    {
        $staff = User::create([
            'name' => 'Laundry Staff',
            'phone' => '09123456780',
            'password' => 'password123',
            'role' => 'staff',
            'is_active' => true,
        ]);
        $customer = User::create([
            'name' => 'Laundry Customer',
            'phone' => '09123456789',
            'password' => 'password123',
            'role' => 'customer',
            'is_active' => true,
        ]);
        $wash = Service::create(['name' => 'Wash', 'price_per_kg' => 70, 'type' => 'service']);

        Sanctum::actingAs($staff);

        $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id],
            'pricing_mode' => 'flat',
        ])->assertCreated()
            ->assertJsonPath('pricing_mode', 'flat')
            ->assertJsonPath('weight_kg', null)
            ->assertJsonPath('total_amount', '70.00');
    }

    public function test_staff_can_manually_edit_order_status_and_completion_records_notice(): void
    {
        $staff = User::create([
            'name' => 'Laundry Staff',
            'phone' => '09123456780',
            'password' => 'password123',
            'role' => 'staff',
            'is_active' => true,
        ]);
        $customer = User::create([
            'name' => 'Laundry Customer',
            'phone' => '09123456789',
            'password' => 'password123',
            'role' => 'customer',
            'is_active' => true,
        ]);
        $wash = Service::create(['name' => 'Wash', 'price_per_kg' => 70, 'type' => 'service']);

        Sanctum::actingAs($staff);
        $orderId = $this->postJson('/api/orders', [
            'customer_id' => $customer->id,
            'service_ids' => [$wash->id],
            'weight_kg' => 2,
        ])->assertCreated()->json('id');

        $this->patchJson("/api/orders/{$orderId}/status/edit", ['status' => 'drying'])
            ->assertOk()
            ->assertJsonPath('status', 'drying');

        $this->patchJson("/api/orders/{$orderId}/status/edit", ['status' => 'done'])
            ->assertOk()
            ->assertJsonPath('status', 'done');

        $this->assertDatabaseCount('customer_notifications', 1);
        $this->assertDatabaseHas('order_status_logs', [
            'order_id' => $orderId,
            'status' => 'drying',
            'changed_by' => $staff->id,
        ]);
    }
}
