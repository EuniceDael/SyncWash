<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->string('plain_password')->nullable()->after('password');
        });

        // Initialize plain_password for existing accounts
        DB::table('users')->where('role', 'admin')->update(['plain_password' => 'admin123']);
        DB::table('users')->where('role', 'staff')->update(['plain_password' => 'staff123']);
        DB::table('users')->where('role', 'customer')->update(['plain_password' => '12345678']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('users', function (Blueprint $table) {
            $table->dropColumn('plain_password');
        });
    }
};
