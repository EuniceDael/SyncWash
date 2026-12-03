<?php

namespace App\Http\Controllers;

use App\Models\CustomerNotification;
use App\Models\Order;
use App\Models\OrderStatusLog;
use App\Models\Service;
use App\Models\User;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;
use Illuminate\Validation\ValidationException;

class OrderController extends Controller
{
    /**
     * List all orders with relations.
     * Customers see only their own orders. Staff and admin see all.
     */
    public function index(Request $request)
    {
        $user = $request->user();

        $query = Order::with([
            'customer:id,name,phone,address',
            'service:id,name,price_per_kg,flat_rate',
            'services:id,name,price_per_kg,flat_rate,type',
            'addons:id,name,price_per_kg,flat_rate,type',
            'handler:id,name',
            'statusLogs.changer:id,name',
            'notifications' => fn ($q) => $q->latest()->limit(5),
        ])->latest();

        if ($user->role === 'customer') {
            $query->where('customer_id', $user->id);
        } else {
            if ($status = $request->query('status')) {
                $query->where('status', $status);
            }
            if ($customerId = $request->query('customer_id')) {
                $query->where('customer_id', $customerId);
            }
            if ($search = $request->query('search')) {
                $query->where(function ($q) use ($search) {
                    $q->where('order_number', 'like', "%{$search}%")
                      ->orWhereHas('customer', function ($cq) use ($search) {
                          $cq->where('name', 'like', "%{$search}%")
                             ->orWhere('phone', 'like', "%{$search}%");
                      });
                });
            }
        }

        return $query->paginate(30);
    }

    /**
     * Get active services list
     */
    public function services()
    {
        return Service::where('is_active', true)->orderBy('name')->get();
    }

    public function updateServiceRate(Request $request, Service $service)
    {
        abort_unless($service->type === 'service', 404);

        $data = $request->validate([
            'price_per_kg' => ['required', 'numeric', 'min:0.01', 'max:999999.99'],
            'flat_rate' => ['required', 'numeric', 'min:0.01', 'max:999999.99'],
        ]);

        $service->update($data);

        return response()->json($service->fresh());
    }

    /**
     * Create a new order (Staff & Admin).
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_id'  => ['required', 'exists:users,id'],
            'service_ids'  => ['required', 'array', 'min:1', 'max:2'],
            'service_ids.*' => ['required', 'integer', 'distinct', 'exists:services,id'],
            'pricing_mode' => ['sometimes', 'in:flat,per_kg'],
            'addons' => ['nullable', 'array'],
            'addons.*.service_id' => ['required', 'integer', 'distinct', 'exists:services,id'],
            'addons.*.quantity' => ['required', 'integer', 'min:1', 'max:100'],
            'weight_kg'    => ['required_unless:pricing_mode,flat', 'nullable', 'numeric', 'min:0.5', 'max:500'],
            'notes'        => ['nullable', 'string', 'max:500'],
        ]);

        $services = Service::whereIn('id', $data['service_ids'])
            ->where('type', 'service')
            ->where('is_active', true)
            ->get();
        if ($services->count() !== count($data['service_ids'])) {
            throw ValidationException::withMessages([
                'service_ids' => 'Choose one or two active laundry services.',
            ]);
        }

        if ($services->filter(fn (Service $service) => str_starts_with(strtolower($service->name), 'dry'))->count() > 1) {
            throw ValidationException::withMessages([
                'service_ids' => 'Choose only one dry service option per order.',
            ]);
        }

        $addonItems = collect($data['addons'] ?? []);
        $addons = Service::whereIn('id', $addonItems->pluck('service_id'))
            ->where('type', 'addon')
            ->where('is_active', true)
            ->get();
        if ($addons->count() !== $addonItems->count()) {
            throw ValidationException::withMessages([
                'addons' => 'Choose only active laundry add-ons.',
            ]);
        }

        $customer = User::findOrFail($data['customer_id']);
        $initialStatus = 'received';
        $pricingMode = $data['pricing_mode'] ?? 'flat';
        $weightKg = $data['weight_kg'] ?? null;

        $servicePriceField = $pricingMode === 'per_kg' ? 'price_per_kg' : 'flat_rate';
        $serviceTotal = $services->sum($servicePriceField)
            * ($pricingMode === 'per_kg' ? $weightKg : 1);
        $addonTotal = $addonItems->sum(function ($item) use ($addons) {
            $addon = $addons->firstWhere('id', $item['service_id']);

            return $addon->price_per_kg * $item['quantity'];
        });
        $totalAmount = round($serviceTotal + $addonTotal, 2);

        $order = DB::transaction(function () use ($data, $request, $customer, $services, $addonItems, $totalAmount, $initialStatus, $pricingMode, $weightKg) {
            $order = Order::create([
                'customer_id'  => $customer->id,
                'handled_by'   => $request->user()->id,
                'service_id'   => $services->first()->id,
                'weight_kg'    => $weightKg,
                'pricing_mode' => $pricingMode,
                'total_amount' => $totalAmount,
                'status'       => $initialStatus,
                'notes'        => $data['notes'] ?? null,
            ]);

            $order->services()->sync($services->modelKeys());
            $order->addons()->sync($addonItems->mapWithKeys(fn ($item) => [
                $item['service_id'] => ['quantity' => $item['quantity']],
            ])->all());

            OrderStatusLog::create([
                'order_id'   => $order->id,
                'status'     => $initialStatus,
                'changed_by' => $request->user()->id,
            ]);

            return $order;
        });

        return response()->json($order->load([
            'customer:id,name,phone,address',
            'service:id,name,price_per_kg,flat_rate',
            'services:id,name,price_per_kg,flat_rate,type',
            'addons:id,name,price_per_kg,flat_rate,type',
            'handler:id,name',
            'statusLogs.changer:id,name',
            'notifications',
        ]), 201);
    }

    /**
     * Show single order with details
     */
    public function show(Request $request, Order $order)
    {
        $user = $request->user();
        if ($user->role === 'customer' && $order->customer_id !== $user->id) {
            abort(403);
        }

        return $order->load([
            'customer:id,name,phone,address',
            'service:id,name,price_per_kg,flat_rate',
            'services:id,name,price_per_kg,flat_rate,type',
            'addons:id,name,price_per_kg,flat_rate,type',
            'handler:id,name',
            'statusLogs.changer:id,name',
            'notifications' => fn ($q) => $q->latest(),
        ]);
    }

    /**
     * Advance an order through the processing stages and record its completion notice.
     */
    public function updateStatus(Request $request, Order $order)
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(Order::STATUSES)],
        ]);

        $newStatus = $data['status'];
        $statusIndex = array_search($order->status, Order::STATUSES, true);
        $nextStatus = $statusIndex === false ? null : (Order::STATUSES[$statusIndex + 1] ?? null);
        if ($newStatus !== $nextStatus) {
            throw ValidationException::withMessages([
                'status' => 'Orders must move through each processing stage in sequence.',
            ]);
        }

        return $this->saveOrderStatus($request, $order, $newStatus);
    }

    /**
     * Manually edit an order status without using the sequential progress action.
     */
    public function editStatus(Request $request, Order $order)
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(Order::STATUSES)],
        ]);

        if ($data['status'] === $order->status) {
            throw ValidationException::withMessages([
                'status' => 'Choose a different status to save an edit.',
            ]);
        }

        return $this->saveOrderStatus($request, $order, $data['status']);
    }

    private function saveOrderStatus(Request $request, Order $order, string $newStatus)
    {
        $updateData = ['status' => $newStatus];
        if ($newStatus === 'picked_up') {
            $updateData['picked_up_at'] = now();
        } elseif ($order->status === 'picked_up') {
            $updateData['picked_up_at'] = null;
        }

        DB::transaction(function () use ($request, $order, $updateData, $newStatus) {
            $order->update($updateData);

            OrderStatusLog::create([
                'order_id'   => $order->id,
                'status'     => $newStatus,
                'changed_by' => $request->user()->id,
            ]);

            if ($newStatus === 'done' && ! $order->notifications()
                ->where('message', 'like', '%complete and ready for pickup%')
                ->exists()) {
                $customer = $order->customer;
                $smsMessage = "SyncWash: Hi {$customer->name}, your laundry order {$order->order_number} is complete and ready for pickup. Total: ₱"
                    . number_format((float) $order->total_amount, 2) . '.';

                CustomerNotification::create([
                    'order_id'    => $order->id,
                    'customer_id' => $customer->id,
                    'phone'       => $customer->phone,
                    'message'     => $smsMessage,
                    'status'      => 'pending',
                ]);
            }
        });

        return response()->json($order->load([
            'customer:id,name,phone,address',
            'service:id,name,price_per_kg,flat_rate',
            'services:id,name,price_per_kg,flat_rate,type',
            'addons:id,name,price_per_kg,flat_rate,type',
            'handler:id,name',
            'statusLogs.changer:id,name',
            'notifications' => fn ($q) => $q->latest(),
        ]));
    }

    /**
     * Sales Tracking & Business Analytics (Owner/Admin only)
     */
    public function salesSummary()
    {
        $totalRevenue = (float) Order::sum('total_amount');
        $totalOrders = Order::count();

        $todaySales = (float) Order::whereDate('created_at', today())->sum('total_amount');
        $todayOrders = Order::whereDate('created_at', today())->count();

        $thisMonthSales = (float) Order::whereYear('created_at', now()->year)
            ->whereMonth('created_at', now()->month)
            ->sum('total_amount');
        $thisMonthOrders = Order::whereYear('created_at', now()->year)
            ->whereMonth('created_at', now()->month)
            ->count();

        $thisWeekSales = (float) Order::whereBetween('created_at', [now()->startOfWeek(), now()->endOfWeek()])
            ->sum('total_amount');

        // Attribute each service's own rate to it when an order contains multiple services.
        $serviceSales = DB::table('order_services')
            ->join('orders', 'orders.id', '=', 'order_services.order_id')
            ->join('services', 'services.id', '=', 'order_services.service_id')
            ->where('services.type', 'service')
            ->select(
                'services.id',
                DB::raw('count(distinct orders.id) as orders_count'),
                DB::raw("sum(case when orders.pricing_mode = 'per_kg' then services.price_per_kg * orders.weight_kg else services.flat_rate end) as total_sales")
            )
            ->groupBy('services.id')
            ->get()
            ->keyBy('id');

        $salesByService = Service::where('type', 'service')
            ->get(['id', 'name', 'price_per_kg', 'flat_rate'])
            ->map(function ($s) use ($serviceSales) {
                $sales = $serviceSales->get($s->id);

                return [
                    'id'           => $s->id,
                    'name'         => $s->name,
                    'price_per_kg' => (float) $s->price_per_kg,
                    'flat_rate'    => (float) $s->flat_rate,
                    'orders_count' => (int) ($sales->orders_count ?? 0),
                    'total_sales'  => (float) ($sales->total_sales ?? 0),
                ];
            });

        // Sales grouped by status
        $statusCounts = Order::select('status', DB::raw('count(*) as count'), DB::raw('sum(total_amount) as total'))
            ->groupBy('status')
            ->get();

        // Recent 15 orders with customer & service
        $recentOrders = Order::with([
            'customer:id,name,phone',
            'service:id,name',
            'services:id,name,price_per_kg,flat_rate,type',
            'addons:id,name,price_per_kg,flat_rate,type',
            'handler:id,name',
        ])
            ->latest()
            ->limit(15)
            ->get();

        return response()->json([
            'total_revenue'     => $totalRevenue,
            'total_orders'      => $totalOrders,
            'today_sales'       => $todaySales,
            'today_orders'      => $todayOrders,
            'this_week_sales'   => $thisWeekSales,
            'this_month_sales'  => $thisMonthSales,
            'this_month_orders' => $thisMonthOrders,
            'sales_by_service'  => $salesByService,
            'status_breakdown'  => $statusCounts,
            'recent_orders'     => $recentOrders,
        ]);
    }
}
