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
            'service:id,name,price_per_kg',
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

    /**
     * Create a new order (Staff & Admin).
     */
    public function store(Request $request)
    {
        $data = $request->validate([
            'customer_id'  => ['required', 'exists:users,id'],
            'service_id'   => ['required', 'exists:services,id'],
            'weight_kg'    => ['required', 'numeric', 'min:0.5', 'max:500'],
            'notes'        => ['nullable', 'string', 'max:500'],
            'status'       => ['nullable', Rule::in(Order::STATUSES)],
        ]);

        $service = Service::findOrFail($data['service_id']);
        $customer = User::findOrFail($data['customer_id']);
        $initialStatus = $data['status'] ?? 'received';

        $totalAmount = round($service->price_per_kg * $data['weight_kg'], 2);

        $order = Order::create([
            'customer_id'  => $customer->id,
            'handled_by'   => $request->user()->id,
            'service_id'   => $service->id,
            'weight_kg'    => $data['weight_kg'],
            'total_amount' => $totalAmount,
            'status'       => $initialStatus,
            'notes'        => $data['notes'] ?? null,
        ]);

        // Record initial status log
        OrderStatusLog::create([
            'order_id'   => $order->id,
            'status'     => $initialStatus,
            'changed_by' => $request->user()->id,
        ]);

        // Send Initial SMS Notification to Customer
        $smsMessage = "Hi {$customer->name}, your laundry order {$order->order_number} ({$service->name}, {$order->weight_kg}kg) has been received by SyncWash. Total: ₱" . number_format($totalAmount, 2) . ". We will notify you when it's ready!";
        
        CustomerNotification::create([
            'order_id'    => $order->id,
            'customer_id' => $customer->id,
            'phone'       => $customer->phone,
            'message'     => $smsMessage,
            'status'      => 'sent',
            'sent_at'     => now(),
        ]);

        return response()->json($order->load([
            'customer:id,name,phone,address',
            'service:id,name,price_per_kg',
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
            'service:id,name,price_per_kg',
            'handler:id,name',
            'statusLogs.changer:id,name',
            'notifications' => fn ($q) => $q->latest(),
        ]);
    }

    /**
     * Advance / change order status and trigger automated SMS notification.
     */
    public function updateStatus(Request $request, Order $order)
    {
        $data = $request->validate([
            'status' => ['required', Rule::in(Order::STATUSES)],
        ]);

        $newStatus = $data['status'];
        $previousStatus = $order->status;

        $updateData = ['status' => $newStatus];
        if ($newStatus === 'picked_up') {
            $updateData['picked_up_at'] = now();
        }

        $order->update($updateData);

        // Record log
        OrderStatusLog::create([
            'order_id'   => $order->id,
            'status'     => $newStatus,
            'changed_by' => $request->user()->id,
        ]);

        // Draft SMS Notification according to status
        $customer = $order->customer;
        $orderNum = $order->order_number;

        $smsMessage = match ($newStatus) {
            'washing'   => "SyncWash Update: Hi {$customer->name}, your laundry order {$orderNum} is now being WASHED.",
            'rinsing'   => "SyncWash Update: Hi {$customer->name}, order {$orderNum} is now undergoing RINSING cycle.",
            'spinning'  => "SyncWash Update: Hi {$customer->name}, order {$orderNum} is now in the SPINNING stage.",
            'drying'    => "SyncWash Update: Hi {$customer->name}, order {$orderNum} is now in the DRYER.",
            'folding'   => "SyncWash Update: Hi {$customer->name}, your clean clothes for order {$orderNum} are now being FOLDED.",
            'done'      => "🎉 SyncWash Alert: Great news {$customer->name}! Your laundry order {$orderNum} is DONE and READY FOR PICKUP! Total amount: ₱" . number_format($order->total_amount, 2) . ". Please present this message upon pickup.",
            'picked_up' => "SyncWash: Thank you {$customer->name}! Order {$orderNum} has been successfully picked up. We look forward to serving you again!",
            default     => "SyncWash Update: Your order {$orderNum} status is now: " . ucfirst($newStatus),
        };

        CustomerNotification::create([
            'order_id'    => $order->id,
            'customer_id' => $customer->id,
            'phone'       => $customer->phone,
            'message'     => $smsMessage,
            'status'      => 'sent',
            'sent_at'     => now(),
        ]);

        return response()->json($order->load([
            'customer:id,name,phone,address',
            'service:id,name,price_per_kg',
            'handler:id,name',
            'statusLogs.changer:id,name',
            'notifications' => fn ($q) => $q->latest(),
        ]));
    }

    /**
     * Send Custom SMS Notification for an order
     */
    public function sendCustomSms(Request $request, Order $order)
    {
        $data = $request->validate([
            'message' => ['required', 'string', 'max:500'],
        ]);

        $notification = CustomerNotification::create([
            'order_id'    => $order->id,
            'customer_id' => $order->customer_id,
            'phone'       => $order->customer->phone,
            'message'     => $data['message'],
            'status'      => 'sent',
            'sent_at'     => now(),
        ]);

        return response()->json($notification, 201);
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

        // Sales and orders grouped by service
        $salesByService = Service::withSum('orders', 'total_amount')
            ->withCount('orders')
            ->get(['id', 'name', 'price_per_kg'])
            ->map(function ($s) {
                return [
                    'id'           => $s->id,
                    'name'         => $s->name,
                    'price_per_kg' => (float) $s->price_per_kg,
                    'orders_count' => $s->orders_count,
                    'total_sales'  => (float) ($s->orders_sum_total_amount ?? 0),
                ];
            });

        // Sales grouped by status
        $statusCounts = Order::select('status', DB::raw('count(*) as count'), DB::raw('sum(total_amount) as total'))
            ->groupBy('status')
            ->get();

        // Recent 15 orders with customer & service
        $recentOrders = Order::with(['customer:id,name,phone', 'service:id,name', 'handler:id,name'])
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
