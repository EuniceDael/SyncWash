<?php

namespace Tests\Feature;

use App\Models\Service;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ServiceRateTest extends TestCase
{
    use RefreshDatabase;

    public function test_only_admins_can_update_active_service_rates(): void
    {
        $staff = User::create([
            'name' => 'Laundry Staff',
            'phone' => '09123456780',
            'password' => 'password123',
            'role' => 'staff',
            'is_active' => true,
        ]);
        $admin = User::create([
            'name' => 'Laundry Owner',
            'phone' => '09123456781',
            'password' => 'password123',
            'role' => 'admin',
            'is_active' => true,
        ]);
        $service = Service::create([
            'name' => 'Wash',
            'price_per_kg' => 70,
            'type' => 'service',
        ]);

        Sanctum::actingAs($staff);
        $this->patchJson("/api/services/{$service->id}/rate", [
            'price_per_kg' => 85,
            'flat_rate' => 70,
        ])
            ->assertForbidden();

        Sanctum::actingAs($admin);
        $this->patchJson("/api/services/{$service->id}/rate", [
            'price_per_kg' => 85.5,
            'flat_rate' => 70,
        ])
            ->assertOk()
            ->assertJsonPath('price_per_kg', '85.50')
            ->assertJsonPath('flat_rate', '70.00');

        $this->assertDatabaseHas('services', [
            'id' => $service->id,
            'price_per_kg' => 85.5,
            'flat_rate' => 70,
        ]);
    }
}
