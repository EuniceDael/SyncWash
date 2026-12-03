<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->decimal('flat_rate', 8, 2)->default(0)->after('price_per_kg');
        });

        DB::table('services')->update([
            'flat_rate' => DB::raw('price_per_kg'),
        ]);
    }

    public function down(): void
    {
        Schema::table('services', function (Blueprint $table) {
            $table->dropColumn('flat_rate');
        });
    }
};
