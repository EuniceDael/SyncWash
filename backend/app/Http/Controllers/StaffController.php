<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class StaffController extends Controller
{
    public function index()
    {
        return User::where('role', 'staff')
            ->withCount('handledOrders')
            ->orderBy('name')
            ->get(['id', 'name', 'phone', 'is_active', 'created_at', 'plain_password']);
    }

    public function store(Request $request)
    {
        $data = $request->validate([
            'name'     => ['required', 'string', 'max:255'],
            'phone'    => ['required', 'regex:/^09\d{9}$/', 'unique:users,phone'],
            'password' => ['required', 'string', 'min:8'],
        ]);

        $staff = User::create([
            'name'           => $data['name'],
            'phone'          => $data['phone'],
            'password'       => $data['password'],
            'plain_password' => $data['password'],
            'role'           => 'staff',
            'is_active'      => true,
            'registered_by'  => $request->user()->id,
        ]);

        return response()->json($staff, 201);
    }

    public function update(Request $request, User $user)
    {
        abort_unless($user->role === 'staff', 404);

        $data = $request->validate([
            'name'      => ['required', 'string', 'max:255'],
            'phone'     => ['required', 'regex:/^09\d{9}$/', 'unique:users,phone,' . $user->id],
            'password'  => ['nullable', 'string', 'min:8'],
            'is_active' => ['nullable', 'boolean'],
        ]);

        $updateData = [
            'name'  => $data['name'],
            'phone' => $data['phone'],
        ];

        if (! empty($data['password'])) {
            $updateData['password'] = $data['password'];
            $updateData['plain_password'] = $data['password'];
        }

        if (isset($data['is_active'])) {
            $updateData['is_active'] = $data['is_active'];
        }

        $user->update($updateData);

        return response()->json($user);
    }

    public function setActive(Request $request, User $user)
    {
        abort_unless($user->role === 'staff', 404);

        $data = $request->validate([
            'is_active' => ['required', 'boolean'],
        ]);

        $user->update($data);

        if (! $data['is_active']) {
            $user->tokens()->delete();
        }

        return $user->only('id', 'name', 'phone', 'is_active');
    }

    public function destroy(Request $request, User $user)
    {
        abort_unless($user->role === 'staff', 404);

        $adminId = $request->user()->id;

        DB::transaction(function () use ($user, $adminId) {
            // Reassign handled orders and status logs to the owner to preserve records
            Order::where('handled_by', $user->id)->update(['handled_by' => $adminId]);
            OrderStatusLog::where('changed_by', $user->id)->update(['changed_by' => $adminId]);

            $user->tokens()->delete();
            $user->delete();
        });

        return response()->json(['message' => 'Staff account removed successfully.']);
    }
}
