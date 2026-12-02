import { useEffect, useState } from "react"
import ComplaintsManager from "./ComplaintsManager"
import {
  AuthUser,
  CustomerNotification,
  LaundryOrder,
  LaundryService,
  OrderStatus,
  SmsGatewayStatus,
  createCustomer,
  createOrder,
  getApiErrorMessage,
  getCustomerProfile,
  getCustomers,
  getOrders,
  getServices,
  getSmsStatus,
  sendOrderSms,
  updateCustomer,
  updateOrderStatus,
} from "../lib/auth"

function EyeIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
}

function EyeOffIcon({ className = "size-4" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
      <line x1="2" y1="2" x2="22" y2="22" />
    </svg>
  )
}

const STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; bg: string; text: string; next?: OrderStatus; nextLabel?: string }
> = {
  received: {
    label: "Received",
    bg: "bg-slate-100",
    text: "text-slate-800",
    next: "washing",
    nextLabel: "Start Washing",
  },
  washing: {
    label: "Washing",
    bg: "bg-blue-100",
    text: "text-blue-800",
    next: "rinsing",
    nextLabel: "Start Rinsing",
  },
  rinsing: {
    label: "Rinsing",
    bg: "bg-cyan-100",
    text: "text-cyan-800",
    next: "spinning",
    nextLabel: "Start Spinning",
  },
  spinning: {
    label: "Spinning",
    bg: "bg-sky-100",
    text: "text-sky-800",
    next: "drying",
    nextLabel: "Move to Dryer",
  },
  drying: {
    label: "Drying",
    bg: "bg-amber-100",
    text: "text-amber-800",
    next: "folding",
    nextLabel: "Start Folding",
  },
  folding: {
    label: "Folding",
    bg: "bg-purple-100",
    text: "text-purple-800",
    next: "done",
    nextLabel: "Mark Ready for Pickup",
  },
  done: {
    label: "Ready for Pickup",
    bg: "bg-emerald-100",
    text: "text-emerald-800",
    next: "picked_up",
    nextLabel: "Mark Picked Up",
  },
  picked_up: {
    label: "Picked Up",
    bg: "bg-gray-100",
    text: "text-gray-600",
  },
}

const ALL_STATUSES: OrderStatus[] = [
  "received",
  "washing",
  "rinsing",
  "spinning",
  "drying",
  "folding",
  "done",
  "picked_up",
]

export default function StaffDashboard({ user }: { user: AuthUser }) {
  const [activeTab, setActiveTab] = useState<"orders" | "new_order" | "customers" | "sms_center" | "complaints">("orders")
  const [orders, setOrders] = useState<LaundryOrder[]>([])
  const [customers, setCustomers] = useState<AuthUser[]>([])
  const [services, setServices] = useState<LaundryService[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [alertMsg, setAlertMsg] = useState<{ text: string; isError: boolean } | null>(null)

  // Order modal / SMS modal states
  const [smsModalOrder, setSmsModalOrder] = useState<LaundryOrder | null>(null)
  const [customSmsText, setCustomSmsText] = useState("")
  const [isSendingSms, setIsSendingSms] = useState(false)
  const [smsStatus, setSmsStatus] = useState<SmsGatewayStatus | null>(null)

  // Customer Profile modal state
  const [viewCustomer, setViewCustomer] = useState<AuthUser | null>(null)
  const [isLoadingProfile, setIsLoadingProfile] = useState(false)
  const [isEditingCustomer, setIsEditingCustomer] = useState(false)
  const [editName, setEditName] = useState("")
  const [editPhone, setEditPhone] = useState("")
  const [editAddress, setEditAddress] = useState("")
  const [editPassword, setEditPassword] = useState("")
  const [showEditPassword, setShowEditPassword] = useState(false)
  const [showViewCustomerPassword, setShowViewCustomerPassword] = useState(false)

  // New Order Form state
  const [newCustomerId, setNewCustomerId] = useState<number | "">("")
  const [newServiceId, setNewServiceId] = useState<number | "">("")
  const [newWeight, setNewWeight] = useState<number | "">("")
  const [newNotes, setNewNotes] = useState("")
  const [isSubmittingOrder, setIsSubmittingOrder] = useState(false)

  // New Customer Registration inside Staff state
  const [regName, setRegName] = useState("")
  const [regPhone, setRegPhone] = useState("")
  const [regAddress, setRegAddress] = useState("")
  const [regPassword, setRegPassword] = useState("")
  const [showRegPassword, setShowRegPassword] = useState(false)
  const [isRegisteringCustomer, setIsRegisteringCustomer] = useState(false)
  const [revealedCustomerPasswords, setRevealedCustomerPasswords] = useState<Record<number, boolean>>({})

  useEffect(() => {
    loadAllData()
  }, [])

  async function loadAllData() {
    setIsLoading(true)
    try {
      const [ordersData, customersData, servicesData, smsGatewayData] = await Promise.all([
        getOrders(),
        getCustomers(),
        getServices(),
        getSmsStatus().catch(() => null),
      ])
      setOrders(ordersData)
      setCustomers(customersData)
      setServices(servicesData)
      if (smsGatewayData) {
        setSmsStatus(smsGatewayData)
      }
      if (servicesData.length > 0 && newServiceId === "") {
        setNewServiceId(servicesData[0].id)
      }
    } catch (err) {
      setAlertMsg({ text: getApiErrorMessage(err), isError: true })
    } finally {
      setIsLoading(false)
    }
  }

  function showAlert(text: string, isError = false) {
    setAlertMsg({ text, isError })
    setTimeout(() => {
      setAlertMsg(null)
    }, 6000)
  }

  // Handle Order Status Advance / Change
  async function handleStatusChange(orderId: number, nextStatus: OrderStatus) {
    const previousOrder = orders.find((o) => o.id === orderId)
    try {
      const updated = await updateOrderStatus(orderId, nextStatus)
      setOrders((prev) => prev.map((o) => (o.id === orderId ? updated : o)))

      if (nextStatus === "done" && previousOrder?.status !== "done") {
        const latestSms = updated.notifications?.[0]
        if (latestSms?.status === "sent") {
          showAlert(
            `Order ${updated.order_number} marked Ready for Pickup. Real SMS sent to ${updated.customer?.phone}!`
          )
        } else if (latestSms?.status === "failed") {
          showAlert(
            `Order ${updated.order_number} marked Ready for Pickup, but SMS failed: ${latestSms.error_message || "Check SMS gateway configuration."}`,
            true
          )
        } else {
          showAlert(`Order ${updated.order_number} status updated to "${STATUS_CONFIG[nextStatus].label}".`)
        }
      } else {
        showAlert(`Order ${updated.order_number} status updated to "${STATUS_CONFIG[nextStatus].label}".`)
      }
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    }
  }

  // Handle Custom SMS Send
  async function handleSendSms(e: React.FormEvent) {
    e.preventDefault()
    if (!smsModalOrder || !customSmsText.trim()) return

    setIsSendingSms(true)
    try {
      const notification = await sendOrderSms(smsModalOrder.id, customSmsText.trim())
      if (notification.status === "sent") {
        showAlert(`SMS successfully sent to ${smsModalOrder.customer?.name} (${smsModalOrder.customer?.phone}).`)
        setCustomSmsText("")
        setSmsModalOrder(null)
      } else {
        showAlert(
          `SMS failed to send to ${smsModalOrder.customer?.phone}: ${notification.error_message || "Please check SMS gateway configuration."}`,
          true
        )
      }
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSendingSms(false)
    }
  }

  // Handle New Order Submission
  async function handleCreateOrderSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!newCustomerId || !newServiceId || !newWeight || Number(newWeight) <= 0) {
      showAlert("Please fill in all order details with a valid weight.", true)
      return
    }

    setIsSubmittingOrder(true)
    try {
      const created = await createOrder({
        customer_id: Number(newCustomerId),
        service_id: Number(newServiceId),
        weight_kg: Number(newWeight),
        notes: newNotes,
        status: "received",
      })

      showAlert(
        `Order ${created.order_number} recorded for ${created.customer?.name}! Total: ₱${Number(created.total_amount).toFixed(2)}. SMS will auto-send when marked Ready for Pickup.`
      )
      setNewWeight("")
      setNewNotes("")
      setActiveTab("orders")
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingOrder(false)
    }
  }

  // Handle Customer Registration by Staff
  async function handleCustomerRegisterSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsRegisteringCustomer(true)
    try {
      const created = await createCustomer(
        regName,
        regPhone,
        regAddress,
        regPassword ? regPassword : undefined
      )
      showAlert(
        `Customer "${created.name}" (${created.phone}) registered! Login password is "${regPassword || "12345678"}".`
      )
      setRegName("")
      setRegPhone("")
      setRegAddress("")
      setRegPassword("")
      setShowRegPassword(false)
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsRegisteringCustomer(false)
    }
  }

  // View Customer Profile details
  async function openCustomerProfile(customerId: number) {
    setIsLoadingProfile(true)
    try {
      const profile = await getCustomerProfile(customerId)
      setViewCustomer(profile)
      setEditName(profile.name)
      setEditPhone(profile.phone)
      setEditAddress(profile.address || "")
      setEditPassword("")
      setShowEditPassword(false)
      setShowViewCustomerPassword(false)
      setIsEditingCustomer(false)
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsLoadingProfile(false)
    }
  }

  // Save Customer Profile updates
  async function handleSaveCustomerProfile(e: React.FormEvent) {
    e.preventDefault()
    if (!viewCustomer) return
    try {
      const updated = await updateCustomer(viewCustomer.id, {
        name: editName,
        phone: editPhone,
        address: editAddress,
        password: editPassword ? editPassword : undefined,
      })
      setViewCustomer((prev) => (prev ? { ...prev, ...updated } : null))
      setIsEditingCustomer(false)
      showAlert("Customer profile updated successfully!")
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    }
  }

  // Filtered orders list
  const filteredOrders = orders.filter((o) => {
    const matchesStatus = statusFilter === "all" || o.status === statusFilter
    const q = searchQuery.toLowerCase()
    const matchesSearch =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      o.customer?.name.toLowerCase().includes(q) ||
      o.customer?.phone.includes(q)
    return matchesStatus && matchesSearch
  })

  // All SMS notifications aggregated from orders
  const allNotifications: (CustomerNotification & { order_number?: string; customer_name?: string })[] = []
  orders.forEach((ord) => {
    ord.notifications?.forEach((notif) => {
      allNotifications.push({
        ...notif,
        order_number: ord.order_number,
        customer_name: ord.customer?.name,
      })
    })
  })
  allNotifications.sort(
    (a, b) => new Date(b.created_at || b.sent_at || 0).getTime() - new Date(a.created_at || a.sent_at || 0).getTime()
  )

  // Real-time price calculation for New Order form
  const selectedService = services.find((s) => s.id === Number(newServiceId))
  const calculatedTotal =
    selectedService && Number(newWeight) > 0 ? (selectedService.price_per_kg * Number(newWeight)).toFixed(2) : "0.00"

  return (
    <div className="mt-8 space-y-8">
      {/* Top Banner Alert Message */}
      {alertMsg && (
        <div
          className={`flex items-center justify-between rounded-2xl p-4 text-sm font-semibold shadow-sm transition ${
            alertMsg.isError ? "bg-red-50 text-red-800 border border-red-200" : "bg-emerald-50 text-emerald-800 border border-emerald-200"
          }`}
        >
          <span>{alertMsg.text}</span>
          <button onClick={() => setAlertMsg(null)} className="ml-3 text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Staff Operational Stats */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-muted">Total Orders</p>
          <p className="mt-2 font-display text-3xl font-bold">{orders.length}</p>
          <p className="mt-1 text-xs text-muted">Recorded orders in system</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-blue-700">In Processing</p>
          <p className="mt-2 font-display text-3xl font-bold text-blue-600">
            {orders.filter((o) => ["received", "washing", "rinsing", "spinning", "drying", "folding"].includes(o.status)).length}
          </p>
          <p className="mt-1 text-xs text-muted">Washing, drying & folding</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Ready for Pickup</p>
          <p className="mt-2 font-display text-3xl font-bold text-emerald-600">
            {orders.filter((o) => o.status === "done").length}
          </p>
          <p className="mt-1 text-xs text-muted">Customer notified via SMS</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <p className="text-xs font-semibold uppercase tracking-wider text-purple-700">Customer Base</p>
          <p className="mt-2 font-display text-3xl font-bold text-brand">{customers.length}</p>
          <p className="mt-1 text-xs text-muted">Registered by laundry staff</p>
        </div>
      </div>

      {/* Staff Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        <button
          onClick={() => setActiveTab("orders")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "orders" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>📦 Manage Orders</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{orders.length}</span>
        </button>

        <button
          onClick={() => setActiveTab("new_order")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "new_order" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>➕ Add New Order</span>
        </button>

        <button
          onClick={() => setActiveTab("customers")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "customers" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>👥 Customer Directory & Data</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{customers.length}</span>
        </button>

        <button
          onClick={() => setActiveTab("sms_center")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "sms_center" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>📱 SMS Dispatch Logs</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-xs">{allNotifications.length}</span>
        </button>

        <button
          onClick={() => setActiveTab("complaints")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "complaints" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>💬 Customer Complaints / Chat</span>
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-900 font-bold">
            Chatbox
          </span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: MANAGE ORDERS (List, Filter, Advance Status, Send SMS)
          ========================================================================= */}
      {activeTab === "orders" && (
        <div className="space-y-6">
          {/* Controls: Search and Status Filter */}
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <div className="flex-1">
              <input
                className="w-full max-w-md rounded-2xl border border-line bg-white px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                placeholder="Search by order # (e.g. SW-...), customer name, or phone..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                onClick={() => setStatusFilter("all")}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                  statusFilter === "all" ? "bg-brand text-white" : "bg-white text-muted hover:bg-slate-100"
                }`}
              >
                All
              </button>
              {ALL_STATUSES.map((st) => (
                <button
                  key={st}
                  onClick={() => setStatusFilter(st)}
                  className={`rounded-xl px-3 py-1.5 text-xs font-bold transition ${
                    statusFilter === st ? "bg-brand text-white" : "bg-white text-muted hover:bg-slate-100"
                  }`}
                >
                  {STATUS_CONFIG[st].label}
                </button>
              ))}
            </div>
          </div>

          {/* Orders Listing */}
          {filteredOrders.length === 0 ? (
            <div className="rounded-4xl border border-line bg-white p-12 text-center text-muted">
              <p className="font-display text-lg font-bold">No orders found.</p>
              <p className="mt-1 text-sm">Create a new laundry order or change your filter.</p>
              <button
                onClick={() => setActiveTab("new_order")}
                className="mt-4 rounded-2xl bg-brand px-5 py-2.5 text-sm font-bold text-white shadow-button"
              >
                + Record First Order
              </button>
            </div>
          ) : (
            <div className="grid gap-5">
              {filteredOrders.map((order) => {
                const conf = STATUS_CONFIG[order.status]
                return (
                  <div
                    key={order.id}
                    className="overflow-hidden rounded-3xl border border-line bg-white p-6 shadow-card transition hover:border-brand/40"
                  >
                    <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                      {/* Left: Order Info & Customer */}
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <span className="font-display text-lg font-bold tracking-tight text-ink">
                            {order.order_number}
                          </span>
                          <span className={`rounded-full px-3 py-1 text-xs font-extrabold ${conf.bg} ${conf.text}`}>
                            ● {conf.label}
                          </span>
                          <span className="text-xs text-muted">
                            {new Date(order.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
                            {new Date(order.created_at).toLocaleDateString()}
                          </span>
                        </div>

                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm">
                          <button
                            onClick={() => openCustomerProfile(order.customer_id)}
                            className="font-bold text-brand hover:underline"
                          >
                            👤 {order.customer?.name}
                          </button>
                          <span className="text-muted">📞 {order.customer?.phone}</span>
                          {order.customer?.address && (
                            <span className="text-muted">📍 {order.customer?.address}</span>
                          )}
                        </div>
                      </div>

                      {/* Right: Service, Weight, Total & Actions */}
                      <div className="flex flex-wrap items-center gap-3">
                        <div className="rounded-2xl bg-canvas px-4 py-2 text-right">
                          <p className="text-xs font-semibold text-muted">{order.service?.name}</p>
                          <p className="font-display text-lg font-bold text-brand">
                            ₱{Number(order.total_amount).toFixed(2)}
                            <span className="text-xs font-normal text-muted"> ({order.weight_kg} kg)</span>
                          </p>
                        </div>

                        {/* Status Advancer button */}
                        {conf.next && (
                          <button
                            onClick={() => handleStatusChange(order.id, conf.next!)}
                            className="rounded-2xl bg-brand px-4 py-3 text-xs font-bold text-white shadow-button transition hover:bg-brand-dark"
                          >
                            ▶ {conf.nextLabel}
                          </button>
                        )}

                        {/* Direct Status Selector */}
                        <select
                          className="rounded-2xl border border-line bg-white px-3 py-3 text-xs font-semibold outline-none transition focus:border-brand"
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        >
                          {ALL_STATUSES.map((st) => (
                            <option key={st} value={st}>
                              Set: {STATUS_CONFIG[st].label}
                            </option>
                          ))}
                        </select>

                        {/* Send Custom SMS button */}
                        <button
                          onClick={() => {
                            setSmsModalOrder(order)
                            setCustomSmsText(
                              `SyncWash Update: Hi ${order.customer?.name}, regarding order ${order.order_number}: `
                            )
                          }}
                          className="rounded-2xl border border-line bg-white px-3 py-3 text-xs font-bold text-slate-700 transition hover:bg-slate-50"
                          title="Send SMS to customer"
                        >
                          📱 SMS
                        </button>
                      </div>
                    </div>

                    {/* Order Notes & SMS history indicator */}
                    <div className="mt-4 flex flex-wrap items-center justify-between border-t border-line/50 pt-3 text-xs text-muted">
                      <div>
                        {order.notes ? (
                          <span className="font-medium text-slate-700">📝 Notes: {order.notes}</span>
                        ) : (
                          <span>Standard wash care</span>
                        )}
                      </div>

                      <div className="flex items-center gap-2">
                        {order.notifications && order.notifications.length > 0 ? (
                          order.notifications[0].status === "failed" ? (
                            <span className="font-semibold text-red-600">
                              ✕ SMS failed ({order.notifications[0].error_message || "Check SMS logs"})
                            </span>
                          ) : (
                            <span className="font-semibold text-emerald-700">
                              ✓ {order.notifications.length} SMS sent (Latest: {order.notifications[0].message.slice(0, 45)}...)
                            </span>
                          )
                        ) : (
                          <span>SMS will send when marked Ready for Pickup</span>
                        )}
                      </div>
                    </div>
                  </div>
                )
              })}
            </div>
          )}
        </div>
      )}

      {/* =========================================================================
          TAB 2: ADD NEW LAUNDRY ORDER (Record Customer Order & Service)
          ========================================================================= */}
      {activeTab === "new_order" && (
        <div className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-9">
          <div className="flex items-center justify-between border-b border-line pb-5">
            <div>
              <h2 className="font-display text-2xl font-bold">Record New Laundry Order</h2>
              <p className="mt-1 text-sm text-muted">
                Assign customer, select laundry service availed, enter weight, and notify via SMS.
              </p>
            </div>
            <button
              onClick={() => setActiveTab("customers")}
              className="text-xs font-bold text-brand hover:underline"
            >
              + Register New Customer First
            </button>
          </div>

          <form className="mt-7 space-y-6" onSubmit={handleCreateOrderSubmit}>
            {/* Customer Picker */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-muted">
                1. Select Customer *
              </label>
              <select
                className="mt-2 w-full rounded-2xl border border-line bg-white px-4 py-3.5 text-sm font-semibold outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                value={newCustomerId}
                onChange={(e) => setNewCustomerId(e.target.value ? Number(e.target.value) : "")}
                required
              >
                <option value="">-- Choose a registered customer --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} — {c.phone} {c.address ? `(${c.address})` : ""}
                  </option>
                ))}
              </select>
            </div>

            {/* Service Availed (Cards) */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-muted">
                2. Service Availed *
              </label>
              <div className="mt-2 grid gap-3 sm:grid-cols-3">
                {services.map((srv) => (
                  <button
                    type="button"
                    key={srv.id}
                    onClick={() => setNewServiceId(srv.id)}
                    className={`rounded-2xl border p-4 text-left transition ${
                      newServiceId === srv.id
                        ? "border-brand bg-brand-soft shadow-sm"
                        : "border-line bg-white hover:border-slate-300"
                    }`}
                  >
                    <p className="font-display font-bold text-ink">{srv.name}</p>
                    <p className="mt-1 text-xs font-semibold text-brand">
                      ₱{Number(srv.price_per_kg).toFixed(2)} / kg
                    </p>
                  </button>
                ))}
              </div>
            </div>

            {/* Weight Input & Live Amount Calculation */}
            <div className="grid gap-6 md:grid-cols-2">
              <div>
                <label className="text-xs font-bold uppercase tracking-wider text-muted">
                  3. Weight in Kilograms (kg) *
                </label>
                <input
                  type="number"
                  step="0.1"
                  min="0.5"
                  max="500"
                  className="mt-2 w-full rounded-2xl border border-line px-4 py-3.5 text-sm font-semibold outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="e.g. 5.5"
                  value={newWeight}
                  onChange={(e) => setNewWeight(e.target.value ? parseFloat(e.target.value) : "")}
                  required
                />
              </div>

              {/* Total Summary Display */}
              <div className="rounded-3xl border border-brand/30 bg-gradient-to-br from-indigo-50 to-purple-50 p-5">
                <span className="text-xs font-bold uppercase tracking-wider text-muted">Calculated Total</span>
                <p className="mt-1 font-display text-3xl font-extrabold text-brand">
                  ₱{calculatedTotal}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {selectedService?.name} @ ₱{selectedService?.price_per_kg}/kg × {Number(newWeight) || 0} kg
                </p>
              </div>
            </div>

            {/* Garment Notes */}
            <div>
              <label className="text-xs font-bold uppercase tracking-wider text-muted">
                4. Garment Handling Notes (Optional)
              </label>
              <textarea
                rows={3}
                className="mt-2 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                placeholder="e.g. Separate whites, fragile buttons, extra softener..."
                value={newNotes}
                onChange={(e) => setNewNotes(e.target.value)}
              />
            </div>

            <div className="rounded-2xl bg-amber-50 p-4 text-xs font-medium text-amber-900 border border-amber-200">
              ⚡ Submitting this order will generate a tracking number (SW-...). A real SMS will automatically be sent to the customer's number once the order is marked Ready for Pickup.
            </div>

            <button
              type="submit"
              disabled={isSubmittingOrder}
              className="w-full rounded-2xl bg-brand py-4 font-display text-sm font-bold text-white shadow-button transition hover:bg-brand-dark disabled:opacity-60"
            >
              {isSubmittingOrder ? "Recording Order..." : "Record Laundry Order"}
            </button>
          </form>
        </div>
      )}

      {/* =========================================================================
          TAB 3: CUSTOMER DIRECTORY & PROFILES (Full Data & Staff Registration)
          ========================================================================= */}
      {activeTab === "customers" && (
        <div className="grid gap-8 lg:grid-cols-2">
          {/* Register New Customer Form */}
          <div className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-8">
            <h2 className="font-display text-xl font-bold">Register New Customer</h2>
            <p className="text-xs text-muted">Customers cannot self-register; staff creates their account here.</p>

            <form className="mt-6 space-y-4" onSubmit={handleCustomerRegisterSubmit}>
              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-muted">Customer Name *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="e.g. Juan dela Cruz"
                  required
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Phone Number (09XXXXXXXXX) *
                </label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="09XXXXXXXXX"
                  required
                  pattern="09\d{9}"
                  title="Must be 11 digits starting with 09"
                  value={regPhone}
                  onChange={(e) => setRegPhone(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-muted">Delivery Address</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="e.g. 123 Rizal St, Manila"
                  value={regAddress}
                  onChange={(e) => setRegAddress(e.target.value)}
                />
              </div>

              <div>
                <label className="text-xs font-semibold uppercase tracking-wider text-muted">
                  Password (Optional)
                </label>
                <div className="relative mt-1.5">
                  <input
                    className="w-full rounded-2xl border border-line px-4 py-3 pr-12 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Defaults to 12345678"
                    minLength={8}
                    type={showRegPassword ? "text" : "password"}
                    value={regPassword}
                    onChange={(e) => setRegPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowRegPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showRegPassword ? "Hide password" : "Show password"}
                    title={showRegPassword ? "Hide password" : "Show password"}
                  >
                    {showRegPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                  </button>
                </div>
                <p className="mt-1 text-xs text-muted">
                  Leave blank to use default initial password: <strong className="text-brand">12345678</strong>.
                </p>
              </div>

              <button
                type="submit"
                disabled={isRegisteringCustomer}
                className="w-full rounded-2xl bg-brand py-3.5 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark disabled:opacity-60"
              >
                {isRegisteringCustomer ? "Registering Customer..." : "Register Customer Account"}
              </button>
            </form>
          </div>

          {/* Customer Directory List */}
          <div className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-8">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="font-display text-xl font-bold">Customer Directory</h2>
                <p className="text-xs text-muted">Click any customer to inspect their full profile & data</p>
              </div>
              <span className="rounded-full bg-brand-soft px-3 py-1 text-xs font-bold text-brand">
                {customers.length} total
              </span>
            </div>

            <div className="mt-6 divide-y divide-line/60 overflow-y-auto max-h-[460px]">
              {customers.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">No customers registered yet.</p>
              ) : (
                customers.map((c) => (
                  <div
                    key={c.id}
                    onClick={() => openCustomerProfile(c.id)}
                    className="flex cursor-pointer items-center justify-between py-3.5 px-2 rounded-2xl transition hover:bg-slate-50"
                  >
                    <div className="flex items-center gap-3">
                      <span className="grid size-10 place-items-center rounded-full bg-emerald-100 text-sm font-bold text-emerald-800">
                        {c.name[0]?.toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink">{c.name}</p>
                        <p className="text-xs text-muted">📞 {c.phone}</p>
                      </div>
                    </div>

                    <div className="text-right">
                      <span className="text-xs font-bold text-brand">Inspect Data →</span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: SMS NOTIFICATIONS DISPATCH LOGS
          ========================================================================= */}
      {activeTab === "sms_center" && (
        <div className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-9">
          {(() => {
            const providerLabel =
              smsStatus?.provider === "traccar"
                ? "Traccar"
                : smsStatus?.provider === "textbee"
                  ? "TextBee"
                  : smsStatus?.provider === "semaphore"
                    ? "Semaphore"
                    : "PhilSMS"
            return (
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-5">
                <div>
                  <h2 className="font-display text-2xl font-bold">SMS Notifications Dispatch Center</h2>
                  <p className="mt-1 text-sm text-muted">
                    Real-time log of automatic Ready for Pickup and custom SMS messages via {providerLabel}.
                  </p>
                </div>
                {smsStatus?.configured ? (
                  <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                    ✓ {providerLabel} Live{smsStatus.sender_name ? ` (${smsStatus.sender_name})` : ""}
                  </span>
                ) : (
                  <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-bold text-amber-900">
                    ⚠ {smsStatus && !smsStatus.enabled ? `${providerLabel} Disabled` : `${providerLabel} API Token Not Configured`}
                  </span>
                )}
              </div>
            )
          })()}

          <div className="mt-6 divide-y divide-line/60">
            {allNotifications.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted">No SMS notifications recorded yet.</p>
            ) : (
              allNotifications.map((notif, index) => (
                <div key={notif.id ?? index} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-bold text-ink">{notif.customer_name || "Customer"}</span>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs text-muted">
                        📞 {notif.phone}
                      </span>
                      {notif.order_number && (
                        <span className="rounded-md bg-brand-soft px-2 py-0.5 text-xs font-bold text-brand">
                          {notif.order_number}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-slate-700 leading-relaxed font-sans">{notif.message}</p>
                    {notif.status === "failed" && notif.error_message && (
                      <p className="text-xs font-medium text-red-600">Error: {notif.error_message}</p>
                    )}
                  </div>

                  <div className="text-right sm:min-w-[160px]">
                    {notif.status === "sent" ? (
                      <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                        Sent{notif.provider_message_id ? ` (#${notif.provider_message_id})` : ""}
                      </span>
                    ) : notif.status === "failed" ? (
                      <span className="rounded-full bg-red-100 px-2.5 py-0.5 text-xs font-bold text-red-700">
                        Failed
                      </span>
                    ) : (
                      <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-800">
                        Pending
                      </span>
                    )}
                    <p className="mt-1 text-xs text-muted">
                      {new Date(notif.created_at || notif.sent_at || Date.now()).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 5: CUSTOMER COMPLAINTS & MISSING ITEMS CHATBOX
          ========================================================================= */}
      {activeTab === "complaints" && (
        <ComplaintsManager currentUser={user} />
      )}

      {/* =========================================================================
          MODAL: CUSTOMER PROFILE & DATA INSPECTION
          ========================================================================= */}
      {viewCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-muted">Customer Data Profile</span>
                <h3 className="font-display text-2xl font-bold">{viewCustomer.name}</h3>
              </div>
              <button
                onClick={() => setViewCustomer(null)}
                className="grid size-9 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            {/* Profile Info or Edit Mode */}
            {isEditingCustomer ? (
              <form className="mt-5 space-y-4" onSubmit={handleSaveCustomerProfile}>
                <div>
                  <label className="text-xs font-bold text-muted uppercase">Full Name</label>
                  <input
                    className="mt-1 w-full rounded-2xl border border-line px-4 py-2.5 text-sm"
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted uppercase">Phone Number</label>
                  <input
                    className="mt-1 w-full rounded-2xl border border-line px-4 py-2.5 text-sm"
                    value={editPhone}
                    onChange={(e) => setEditPhone(e.target.value)}
                    required
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted uppercase">Address</label>
                  <input
                    className="mt-1 w-full rounded-2xl border border-line px-4 py-2.5 text-sm"
                    value={editAddress}
                    onChange={(e) => setEditAddress(e.target.value)}
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-muted uppercase">
                    New Password (leave blank to keep unchanged)
                  </label>
                  <div className="relative mt-1">
                    <input
                      className="w-full rounded-2xl border border-line px-4 py-2.5 pr-12 text-sm outline-none focus:border-brand"
                      placeholder="Leave empty to keep current password"
                      minLength={8}
                      type={showEditPassword ? "text" : "password"}
                      value={editPassword}
                      onChange={(e) => setEditPassword(e.target.value)}
                    />
                    <button
                      type="button"
                      onClick={() => setShowEditPassword((prev) => !prev)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                      aria-label={showEditPassword ? "Hide password" : "Show password"}
                      title={showEditPassword ? "Hide password" : "Show password"}
                    >
                      {showEditPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                    </button>
                  </div>
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingCustomer(false)}
                    className="rounded-2xl border border-line px-4 py-2 text-xs font-bold"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="rounded-2xl bg-brand px-5 py-2 text-xs font-bold text-white shadow-button"
                  >
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-5 space-y-4">
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div className="rounded-2xl bg-canvas p-3">
                    <p className="text-xs text-muted">Phone</p>
                    <p className="font-bold">{viewCustomer.phone}</p>
                  </div>
                  <div className="rounded-2xl bg-canvas p-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted">Password</p>
                      <button
                        type="button"
                        onClick={() => setShowViewCustomerPassword((prev) => !prev)}
                        className="flex items-center gap-1 text-[11px] font-semibold text-brand hover:text-brand-dark"
                        aria-label={showViewCustomerPassword ? "Hide password" : "Show password"}
                      >
                        {showViewCustomerPassword ? (
                          <>
                            <EyeOffIcon className="size-3" /> Hide
                          </>
                        ) : (
                          <>
                            <EyeIcon className="size-3" /> Show
                          </>
                        )}
                      </button>
                    </div>
                    <p className="mt-0.5 font-mono font-bold text-ink">
                      {showViewCustomerPassword ? (viewCustomer.plain_password || "12345678") : "••••••••"}
                    </p>
                  </div>
                  <div className="rounded-2xl bg-canvas p-3">
                    <p className="text-xs text-muted">Total Orders</p>
                    <p className="font-bold">{viewCustomer.orders_count ?? 0} orders</p>
                  </div>
                  <div className="rounded-2xl bg-canvas p-3">
                    <p className="text-xs text-muted">Total Spent</p>
                    <p className="font-bold text-brand">₱{Number(viewCustomer.total_spent ?? 0).toFixed(2)}</p>
                  </div>
                </div>

                <div className="rounded-2xl bg-canvas p-3">
                  <p className="text-xs text-muted">Address</p>
                  <p className="font-bold">{viewCustomer.address || "No address provided."}</p>
                </div>

                <button
                  onClick={() => setIsEditingCustomer(true)}
                  className="rounded-2xl border border-line px-4 py-2 text-xs font-bold text-slate-700 hover:bg-slate-100"
                >
                  ✏️ Edit Profile Info
                </button>
              </div>
            )}

            {/* Customer's Order History */}
            <div className="mt-6 border-t border-line pt-4">
              <h4 className="font-display font-bold">Order History</h4>
              <div className="mt-3 divide-y divide-line/60">
                {!viewCustomer.customer_orders || viewCustomer.customer_orders.length === 0 ? (
                  <p className="py-4 text-xs text-muted">No orders recorded for this customer yet.</p>
                ) : (
                  viewCustomer.customer_orders.map((ord) => (
                    <div key={ord.id} className="flex items-center justify-between py-2 text-xs">
                      <div>
                        <span className="font-bold">{ord.order_number}</span> · {ord.service?.name} ({ord.weight_kg}kg)
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-brand">₱{Number(ord.total_amount).toFixed(2)}</span>
                        <span className={`rounded-full px-2 py-0.5 font-bold ${STATUS_CONFIG[ord.status].bg} ${STATUS_CONFIG[ord.status].text}`}>
                          {STATUS_CONFIG[ord.status].label}
                        </span>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* Customer's Received SMS History */}
            <div className="mt-6 border-t border-line pt-4">
              <h4 className="font-display font-bold">SMS Notifications Sent to Customer</h4>
              <div className="mt-3 divide-y divide-line/60 max-h-[160px] overflow-y-auto">
                {!viewCustomer.customer_notifications || viewCustomer.customer_notifications.length === 0 ? (
                  <p className="py-3 text-xs text-muted">No SMS history recorded.</p>
                ) : (
                  viewCustomer.customer_notifications.map((n, idx) => (
                    <div key={n.id ?? idx} className="py-2 text-xs">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-slate-800">{n.message}</p>
                        <span
                          className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                            n.status === "sent"
                              ? "bg-emerald-100 text-emerald-800"
                              : n.status === "failed"
                              ? "bg-red-100 text-red-700"
                              : "bg-amber-100 text-amber-800"
                          }`}
                        >
                          {n.status.toUpperCase()}
                        </span>
                      </div>
                      {n.status === "failed" && n.error_message && (
                        <p className="mt-0.5 text-red-600">Error: {n.error_message}</p>
                      )}
                      <p className="mt-0.5 text-muted">{new Date(n.created_at || n.sent_at || Date.now()).toLocaleString()}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: SEND CUSTOM SMS NOTIFICATION
          ========================================================================= */}
      {smsModalOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-brand">Direct SMS Dispatch</span>
                <h3 className="font-display text-xl font-bold">Notify {smsModalOrder.customer?.name}</h3>
              </div>
              <button
                onClick={() => setSmsModalOrder(null)}
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleSendSms}>
              <div className="rounded-2xl bg-canvas p-3 text-xs space-y-1">
                <p><strong>Order:</strong> {smsModalOrder.order_number}</p>
                <p><strong>Recipient Phone:</strong> {smsModalOrder.customer?.phone}</p>
                <p><strong>Service:</strong> {smsModalOrder.service?.name} (₱{Number(smsModalOrder.total_amount).toFixed(2)})</p>
              </div>

              <div>
                <label className="text-xs font-bold text-muted uppercase">SMS Message Content</label>
                <textarea
                  rows={4}
                  className="mt-1.5 w-full rounded-2xl border border-line p-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                  value={customSmsText}
                  onChange={(e) => setCustomSmsText(e.target.value)}
                  required
                />
              </div>

              {/* Quick Template buttons */}
              <div>
                <p className="text-xs text-muted mb-1 font-semibold">Quick Templates:</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() =>
                      setCustomSmsText(
                        `SyncWash: Great news ${smsModalOrder.customer?.name}! Order ${smsModalOrder.order_number} is READY FOR PICKUP. Total: PHP ${Number(smsModalOrder.total_amount).toFixed(2)}. See you!`
                      )
                    }
                    className="rounded-xl border border-line bg-white px-2.5 py-1 text-xs hover:bg-slate-50"
                  >
                    🎉 Ready for Pickup
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setCustomSmsText(
                        `SyncWash: Hi ${smsModalOrder.customer?.name}, friendly reminder that order ${smsModalOrder.order_number} is ready and waiting for your pickup.`
                      )
                    }
                    className="rounded-xl border border-line bg-white px-2.5 py-1 text-xs hover:bg-slate-50"
                  >
                    ⏰ Pickup Reminder
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setSmsModalOrder(null)}
                  className="rounded-2xl border border-line px-4 py-2.5 text-xs font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSendingSms}
                  className="rounded-2xl bg-brand px-6 py-2.5 text-xs font-bold text-white shadow-button transition hover:bg-brand-dark disabled:opacity-60"
                >
                  {isSendingSms ? "Sending SMS..." : "Send SMS Notification"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
