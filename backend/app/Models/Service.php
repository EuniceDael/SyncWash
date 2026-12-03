<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\HasMany;

class Service extends Model
{
    protected $fillable = ['name', 'price_per_kg', 'flat_rate', 'is_active', 'type'];

    protected function casts(): array
    {
        return [
            'price_per_kg' => 'decimal:2',
            'flat_rate' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    protected static function booted(): void
    {
        static::creating(function (Service $service) {
            $service->flat_rate ??= $service->price_per_kg;
        });
    }

    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }
}