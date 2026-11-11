<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('order_services', function (Blueprint $table) {
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->timestamps();

            $table->primary(['order_id', 'service_id']);
        });

        Schema::create('order_addons', function (Blueprint $table) {
            $table->foreignId('order_id')->constrained()->cascadeOnDelete();
            $table->foreignId('service_id')->constrained('services')->restrictOnDelete();
            $table->timestamps();

            $table->primary(['order_id', 'service_id']);
        });

        DB::table('orders')
            ->join('services', 'orders.service_id', '=', 'services.id')
            ->select('orders.id as order_id', 'orders.service_id', 'services.type')
            ->orderBy('orders.id')
            ->chunk(500, function ($orders) {
                $now = now();

                foreach ($orders as $order) {
                    $table = $order->type === 'addon' ? 'order_addons' : 'order_services';
                    DB::table($table)->insert([
                        'order_id' => $order->order_id,
                        'service_id' => $order->service_id,
                        'created_at' => $now,
                        'updated_at' => $now,
                    ]);
                }
            });
    }

    public function down(): void
    {
        Schema::dropIfExists('order_addons');
        Schema::dropIfExists('order_services');
    }
};
