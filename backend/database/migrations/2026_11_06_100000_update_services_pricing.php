<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     * - Adds a 'type' column to services (service | addon)
     * - Removes old services and seeds the new pricing:
     *     Wash (1-7kg)      => ₱70  [service]
     *     Dry (1-5kg)       => ₱75  [service]
     *     Dry (6-8kg)       => ₱95  [service]
     *     Downy (add-on)    => ₱9   [addon]
     *     Fabcon (add-on)   => ₱16  [addon]
     */
    public function up(): void
    {
        // Add 'type' column to services table (service | addon)
        Schema::table('services', function (Blueprint $table) {
            $table->string('type')->default('service')->after('is_active');
        });

        // Remove old services
        DB::table('services')->delete();

        // Insert new services with updated pricing
        DB::table('services')->insert([
            [
                'name'        => 'Wash',
                'price_per_kg' => 70.00,
                'is_active'   => 1,
                'type'        => 'service',
                'created_at'  => now(),
                'updated_at'  => now(),
            ],
            [
                'name'        => 'Dry (1-5kg)',
                'price_per_kg' => 75.00,
                'is_active'   => 1,
                'type'        => 'service',
                'created_at'  => now(),
                'updated_at'  => now(),
            ],
            [
                'name'        => 'Dry (6-8kg)',
                'price_per_kg' => 95.00,
                'is_active'   => 1,
                'type'        => 'service',
                'created_at'  => now(),
                'updated_at'  => now(),
            ],
            [
                'name'        => 'Downy',
                'price_per_kg' => 9.00,
                'is_active'   => 1,
                'type'        => 'addon',
                'created_at'  => now(),
                'updated_at'  => now(),
            ],
            [
                'name'        => 'Fabcon',
                'price_per_kg' => 16.00,
                'is_active'   => 1,
                'type'        => 'addon',
                'created_at'  => now(),
                'updated_at'  => now(),
            ],
        ]);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('type');
        });
    }
};
