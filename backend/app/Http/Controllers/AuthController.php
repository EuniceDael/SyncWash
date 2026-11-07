<?php

namespace App\Http\Controllers;

use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Unified login supporting either Username (name) or Phone number.
     * Accepts either 'login' or 'phone' in the request payload.
     */
    public function login(Request $request)
    {
        $request->validate([
            'login'    => ['sometimes', 'required_without:phone', 'string'],
            'phone'    => ['sometimes', 'required_without:login', 'string'],
            'password' => ['required', 'string'],
        ]);

        $loginInput = trim($request->input('login') ?? $request->input('phone') ?? '');

        // Look up by phone number OR username (name)
        $user = User::where('phone', $loginInput)
            ->orWhere('name', $loginInput)
            ->first();

        if (! $user || ! Hash::check($request->input('password'), $user->password)) {
            return response()->json([
                'message' => 'Incorrect username, phone number, or password.'
            ], 401);
        }

        if (! $user->is_active) {
            return response()->json([
                'message' => 'This account is deactivated. Please contact the owner.'
            ], 403);
        }

        return response()->json([
            'token' => $user->createToken('auth')->plainTextToken,
            'user'  => $user,
        ]);
    }

    public function logout(Request $request)
    {
        $request->user()->currentAccessToken()->delete();

        return response()->json(['message' => 'Logged out.']);
    }

    public function changePassword(Request $request)
    {
        $data = $request->validate([
            'current_password' => ['required', 'string'],
            'password'         => ['required', 'string', 'min:8', 'confirmed'],
        ]);

        $user = $request->user();

        if (! Hash::check($data['current_password'], $user->password)) {
            return response()->json(['message' => 'Current password is incorrect.'], 422);
        }

        $user->update([
            'password'             => $data['password'],
            'plain_password'       => $data['password'],
            'must_change_password' => false,
        ]);

        return response()->json(['message' => 'Password updated.']);
    }
}
