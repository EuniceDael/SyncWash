<?php

namespace Database\Seeders;

use App\Models\Service;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    public function run(): void
    {
        // One and only owner account
        $owner = User::create([
            'name'           => 'OwnerDirk',
            'phone'          => '09924790549',
            'password'       => 'admin123',
            'plain_password' => 'admin123',
            'role'           => 'admin',
        ]);

        // Sample staff account
        $staff = User::create([
            'name'           => 'StaffJames',
            'phone'          => '09123456780',
            'password'       => 'staff123',
            'plain_password' => 'staff123',
            'role'           => 'staff',
            'registered_by'  => $owner->id,
        ]);

        // Sample customer account (created by staff)
        User::create([
            'name'           => 'CustomerAna',
            'phone'          => '09123456789',
            'password'       => 'customer123',
            'plain_password' => 'customer123',
            'role'           => 'customer',
            'registered_by'  => $staff->id,
        ]);

        // Services (per load pricing)
        $services = [
            ['name' => 'Wash',       'price_per_kg' => 70,  'type' => 'service'],
            ['name' => 'Dry (1-5kg)', 'price_per_kg' => 75, 'type' => 'service'],
            ['name' => 'Dry (6-8kg)', 'price_per_kg' => 95, 'type' => 'service'],
        ];

        // Optional add-ons
        $addons = [
            ['name' => 'Downy',  'price_per_kg' => 9,  'type' => 'addon'],
            ['name' => 'Fabcon', 'price_per_kg' => 16, 'type' => 'addon'],
        ];

        foreach (array_merge($services, $addons) as $service) {
            Service::create($service);
        }
    }
}
