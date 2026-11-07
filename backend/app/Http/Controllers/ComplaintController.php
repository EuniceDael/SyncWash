<?php

namespace App\Http\Controllers;

use App\Models\Complaint;
use App\Models\ComplaintMessage;
use Illuminate\Http\Request;

class ComplaintController extends Controller
{
    /**
     * List complaints.
     * Customers see only their own complaints.
     * Staff and Admin see all complaints.
     */
    public function index(Request $request)
    {
        $user = $request->user();

        $query = Complaint::with([
            'customer:id,name,phone',
            'order:id,order_number,status,total_amount',
            'resolver:id,name',
            'messages' => fn ($q) => $q->latest()->limit(1),
        ])->withCount('messages');

        if ($user->role === 'customer') {
            $query->where('customer_id', $user->id);
        }

        if ($status = $request->query('status')) {
            $query->where('status', $status);
        }

        return $query->latest('updated_at')->get();
    }

    /**
     * View a specific complaint thread with all chat messages.
     */
    public function show(Request $request, Complaint $complaint)
    {
        $user = $request->user();

        if ($user->role === 'customer' && $complaint->customer_id !== $user->id) {
            abort(403, 'Unauthorized.');
        }

        $complaint->load([
            'customer:id,name,phone',
            'order:id,order_number,status,weight_kg,total_amount,created_at',
            'resolver:id,name',
            'messages' => fn ($q) => $q->orderBy('created_at', 'asc'),
        ]);

        // Mark incoming messages as read
        if (in_array($user->role, ['staff', 'admin'])) {
            $complaint->messages()
                ->where('sender_role', 'customer')
                ->where('is_read', false)
                ->update(['is_read' => true]);
        } elseif ($user->role === 'customer') {
            $complaint->messages()
                ->whereIn('sender_role', ['staff', 'admin'])
                ->where('is_read', false)
                ->update(['is_read' => true]);
        }

        return response()->json($complaint);
    }

    /**
     * Customer or Staff submits a new complaint / chat conversation.
     */
    public function store(Request $request)
    {
        $user = $request->user();

        $data = $request->validate([
            'order_id'    => ['nullable', 'exists:orders,id'],
            'customer_id' => ['nullable', 'exists:users,id'],
            'subject'     => ['nullable', 'string', 'max:255'],
            'message'     => ['required', 'string', 'max:2000'],
        ]);

        $customerId = $user->role === 'customer'
            ? $user->id
            : ($data['customer_id'] ?? $user->id);

        $complaint = Complaint::create([
            'customer_id' => $customerId,
            'order_id'    => $data['order_id'] ?? null,
            'subject'     => $data['subject'] ?? 'Missing shirts / laundry inquiry',
            'status'      => 'open',
        ]);

        $complaint->messages()->create([
            'sender_id'   => $user->id,
            'sender_name' => $user->name,
            'sender_role' => $user->role,
            'message'     => $data['message'],
            'is_read'     => false,
        ]);

        $complaint->load([
            'customer:id,name,phone',
            'order:id,order_number,status',
            'messages',
        ]);

        return response()->json($complaint, 201);
    }

    /**
     * Send a new message inside an existing complaint thread.
     */
    public function sendMessage(Request $request, Complaint $complaint)
    {
        $user = $request->user();

        if ($user->role === 'customer' && $complaint->customer_id !== $user->id) {
            abort(403, 'Unauthorized.');
        }

        $data = $request->validate([
            'message' => ['required', 'string', 'max:2000'],
        ]);

        $msg = $complaint->messages()->create([
            'sender_id'   => $user->id,
            'sender_name' => $user->name,
            'sender_role' => $user->role,
            'message'     => $data['message'],
            'is_read'     => false,
        ]);

        // Auto update complaint status:
        // If staff/admin replied and it was 'open', move to 'in_review'
        if (in_array($user->role, ['staff', 'admin']) && $complaint->status === 'open') {
            $complaint->update(['status' => 'in_review']);
        } elseif ($user->role === 'customer' && $complaint->status === 'resolved') {
            // If customer replies to a resolved complaint, re-open it
            $complaint->update(['status' => 'open']);
        } else {
            $complaint->touch(); // updates updated_at
        }

        return response()->json($msg, 201);
    }

    /**
     * Staff or Admin updates complaint status (open, in_review, resolved).
     */
    public function updateStatus(Request $request, Complaint $complaint)
    {
        $data = $request->validate([
            'status' => ['required', 'in:open,in_review,resolved'],
        ]);

        $user = $request->user();

        $updateData = ['status' => $data['status']];

        if ($data['status'] === 'resolved') {
            $updateData['resolved_by'] = $user->id;
            $updateData['resolved_at'] = now();
        } else {
            $updateData['resolved_by'] = null;
            $updateData['resolved_at'] = null;
        }

        $complaint->update($updateData);

        return response()->json($complaint->fresh([
            'customer:id,name,phone',
            'order:id,order_number,status',
            'resolver:id,name',
            'messages',
        ]));
    }
}
