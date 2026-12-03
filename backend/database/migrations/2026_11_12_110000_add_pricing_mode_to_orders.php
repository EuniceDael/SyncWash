<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('pricing_mode')->default('flat')->after('weight_kg');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('weight_kg', 6, 2)->nullable()->change();
        });
    }

    public function down(): void
    {
        if (DB::table('orders')->whereNull('weight_kg')->exists()) {
            throw new \RuntimeException('Cannot make order weight required while flat-rate orders have no weight.');
        }

        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn('pricing_mode');
        });

        Schema::table('orders', function (Blueprint $table) {
            $table->decimal('weight_kg', 6, 2)->nullable(false)->change();
        });
    }
};
