<?php

namespace App\Http\Controllers;

use App\Models\CustomerNotification;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class CustomerController extends Controller
{
    public function index(Request $request)
    {
        $query = User::where('role', 'customer')
            ->withCount('customerOrders')
            ->withSum('customerOrders', 'total_amount')
            ->orderBy('name');

        if ($search = $request->query('search')) {
            $query->where(function ($q) use ($search) {
                $q->where('name', 'like', "%{$search}%")
                  ->orWhere('phone', 'like', "%{$search}%");
            });
        }

        $customers = $query->limit(100)->get();

        if ($request->user()->role === 'staff') {
            $customers->each(fn (User $customer) => $customer->makeHidden('plain_password'));
        }

        return $customers;
    }

    public function show(Request $request, User $customer)
    {
        abort_unless($customer->role === 'customer', 404);

        $customer->load([
            'customerOrders.service',
            'customerOrders.services',
            'customerOrders.addons',
            'customerOrders.handler:id,name',
            'customerOrders.statusLogs',
            'customerNotifications' => fn ($q) => $q->latest()->limit(20),
        ]);

        $customer->orders_count = $customer->customerOrders()->count();
        $customer->total_spent = (float) $customer->customerOrders()->sum('total_amount');

        if ($request->user()->role === 'staff') {
            $customer->makeHidden('plain_password');
        }

        return response()->json($customer);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name'     => ['required', 'string', 'max:255'],
            'phone'    => ['required', 'regex:/^09\d{9}$/', 'unique:users,phone'],
            'address'  => ['nullable', 'string', 'max:255'],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        $password = $data['password'] ?? config('syncwash.default_password', '12345678');

        $customer = User::create([
            'name'                 => $data['name'],
            'phone'                => $data['phone'],
            'address'              => $data['address'] ?? null,
            'password'             => $password,
            'plain_password'       => $password,
            'role'                 => 'customer',
            'must_change_password' => true,
            'registered_by'        => $request->user()->id,
        ]);

        if ($request->user()->role === 'staff') {
            $customer->makeHidden('plain_password');
        }

        return response()->json($customer, 201);
    }

    public function update(Request $request, User $customer)
    {
        abort_unless($customer->role === 'customer', 404);

        $data = $request->validate([
            'name'     => ['required', 'string', 'max:255'],
            'phone'    => ['required', 'regex:/^09\d{9}$/', 'unique:users,phone,' . $customer->id],
            'address'  => ['nullable', 'string', 'max:255'],
            'password' => ['nullable', 'string', 'min:8'],
        ]);

        $updateData = [
            'name'    => $data['name'],
            'phone'   => $data['phone'],
            'address' => $data['address'] ?? null,
        ];

        if (! empty($data['password'])) {
            $updateData['password'] = $data['password'];
            $updateData['plain_password'] = $data['password'];
        }

        $customer->update($updateData);

        if ($request->user()->role === 'staff') {
            $customer->makeHidden('plain_password');
        }

        return response()->json($customer);
    }

    public function destroy(User $customer)
    {
        abort_unless($customer->role === 'customer', 404);

        DB::transaction(function () use ($customer) {
            $orderIds = Order::where('customer_id', $customer->id)->pluck('id');
            OrderStatusLog::whereIn('order_id', $orderIds)->delete();
            CustomerNotification::where('customer_id', $customer->id)->delete();
            Order::where('customer_id', $customer->id)->delete();

            $customer->tokens()->delete();
            $customer->delete();
        });

        return response()->json(['message' => 'Customer account removed successfully.']);
    }
}
