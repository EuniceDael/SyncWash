<?php

use App\Http\Controllers\AuthController;
use App\Http\Controllers\ComplaintController;
use App\Http\Controllers\CustomerController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\StaffController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

// Public auth route (named 'login' so Sanctum doesn't fail on unauthenticated redirects)
Route::post('/login', [AuthController::class, 'login'])->name('login');

// Authenticated routes
Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', fn (Request $request) => $request->user());
    Route::post('/logout', [AuthController::class, 'logout']);
    Route::patch('/password', [AuthController::class, 'changePassword']);

    // Services list & Orders viewing
    Route::get('/services', [OrderController::class, 'services']);
    Route::get('/orders', [OrderController::class, 'index']);
    Route::get('/orders/{order}', [OrderController::class, 'show']);

    // Complaints & Chatbox support system
    Route::get('/complaints', [ComplaintController::class, 'index']);
    Route::post('/complaints', [ComplaintController::class, 'store']);
    Route::get('/complaints/{complaint}', [ComplaintController::class, 'show']);
    Route::post('/complaints/{complaint}/messages', [ComplaintController::class, 'sendMessage']);
    Route::patch('/complaints/{complaint}/status', [ComplaintController::class, 'updateStatus']);

    // Staff & Admin laundry operations
    Route::middleware('role:staff,admin')->group(function () {
        // Customer management & profiles
        Route::get('/customers', [CustomerController::class, 'index']);
        Route::get('/customers/{customer}', [CustomerController::class, 'show']);
        Route::post('/customers', [CustomerController::class, 'store']);
        Route::patch('/customers/{customer}', [CustomerController::class, 'update']);
        Route::delete('/customers/{customer}', [CustomerController::class, 'destroy']);

        // Order management & completion notices
        Route::post('/orders', [OrderController::class, 'store']);
        Route::patch('/orders/{order}/status/edit', [OrderController::class, 'editStatus']);
        Route::patch('/orders/{order}/status', [OrderController::class, 'updateStatus']);
    });

    // Owner only: Sales Tracking, Staff CRUD, System Oversight
    Route::middleware('role:admin')->group(function () {
        Route::patch('/services/{service}/rate', [OrderController::class, 'updateServiceRate']);
        Route::get('/owner/sales-summary', [OrderController::class, 'salesSummary']);
        Route::get('/staff', [StaffController::class, 'index']);
        Route::post('/staff', [StaffController::class, 'store']);
        Route::patch('/staff/{user}', [StaffController::class, 'update']);
        Route::delete('/staff/{user}', [StaffController::class, 'destroy']);
        Route::patch('/staff/{user}/active', [StaffController::class, 'setActive']);
    });
});
