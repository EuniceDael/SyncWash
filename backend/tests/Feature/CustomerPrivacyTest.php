<?php

namespace Tests\Feature;

use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class CustomerPrivacyTest extends TestCase
{
    use RefreshDatabase;

    public function test_staff_customer_endpoints_never_return_plaintext_passwords(): void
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
            'address' => '123 Laundry St',
            'password' => 'password123',
            'plain_password' => 'password123',
            'role' => 'customer',
            'is_active' => true,
        ]);

        Sanctum::actingAs($staff);

        $this->getJson('/api/customers')
            ->assertOk()
            ->assertJsonMissingPath('0.plain_password')
            ->assertJsonPath('0.name', 'Laundry Customer')
            ->assertJsonPath('0.phone', '09123456789');

        $this->getJson("/api/customers/{$customer->id}")
            ->assertOk()
            ->assertJsonMissingPath('plain_password')
            ->assertJsonPath('name', 'Laundry Customer')
            ->assertJsonPath('address', '123 Laundry St');

        $this->postJson('/api/customers', [
            'name' => 'New Customer',
            'phone' => '09123456788',
            'password' => 'customer123',
        ])->assertCreated()
            ->assertJsonMissingPath('plain_password')
            ->assertJsonMissingPath('password');

        $this->patchJson("/api/customers/{$customer->id}", [
            'name' => 'Updated Customer',
            'phone' => '09123456789',
            'address' => '456 New St',
        ])->assertOk()
            ->assertJsonMissingPath('plain_password')
            ->assertJsonMissingPath('password');
    }
}
