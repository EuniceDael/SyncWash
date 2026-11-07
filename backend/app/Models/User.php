<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Laravel\Sanctum\HasApiTokens;

class User extends Authenticatable
{
    use HasApiTokens, HasFactory, Notifiable;

    protected $fillable = [
        'name',
        'phone',
        'email',
        'address',
        'password',
        'plain_password',
        'role',
        'is_active',
        'must_change_password',
        'registered_by',
    ];

    protected $hidden = [
        'password',
        'remember_token',
    ];

    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'password' => 'hashed',
            'is_active' => 'boolean',
            'must_change_password' => 'boolean',
        ];
    }

    public function getPlainPasswordAttribute($value)
    {
        if (! empty($value)) {
            return $value;
        }

        if ($this->role === 'customer') {
            return '12345678';
        }

        if ($this->role === 'staff') {
            return 'staff123';
        }

        return 'admin123';
    }

    public function customerOrders(): HasMany
    {
        return $this->hasMany(Order::class, 'customer_id');
    }

    public function handledOrders(): HasMany
    {
        return $this->hasMany(Order::class, 'handled_by');
    }

    public function customerNotifications(): HasMany
    {
        return $this->hasMany(CustomerNotification::class, 'customer_id');
    }
}
