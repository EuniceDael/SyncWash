import { useEffect, useState } from "react"
import ComplaintsManager from "./ComplaintsManager"
import {
  AuthUser,
  LaundryOrder,
  LaundryService,
  SalesSummary,
  createCustomer,
  createStaff,
  deleteCustomer,
  deleteStaff,
  getApiErrorMessage,
  getCustomerProfile,
  getCustomers,
  getOwnerSalesSummary,
  getServices,
  getStaff,
  updateCustomer,
  updateServiceRates,
  updateStaff,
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

export default function OwnerDashboard({ user }: { user: AuthUser }) {
  const [activeTab, setActiveTab] = useState<"sales" | "services" | "staff" | "customers" | "orders" | "complaints">("sales")
  const [salesData, setSalesData] = useState<SalesSummary | null>(null)
  const [services, setServices] = useState<LaundryService[]>([])
  const [flatRateDrafts, setFlatRateDrafts] = useState<Record<number, string>>({})
  const [perKgRateDrafts, setPerKgRateDrafts] = useState<Record<number, string>>({})
  const [savingServiceRateFor, setSavingServiceRateFor] = useState<number | null>(null)
  const [staffList, setStaffList] = useState<AuthUser[]>([])
  const [customerList, setCustomerList] = useState<AuthUser[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [alertMsg, setAlertMsg] = useState<{ text: string; isError: boolean } | null>(null)

  // Search queries
  const [staffSearch, setStaffSearch] = useState("")
  const [customerSearch, setCustomerSearch] = useState("")

  // Staff Modals State
  const [isAddStaffOpen, setIsAddStaffOpen] = useState(false)
  const [editingStaff, setEditingStaff] = useState<AuthUser | null>(null)
  const [deletingStaff, setDeletingStaff] = useState<AuthUser | null>(null)
  const [staffFormName, setStaffFormName] = useState("")
  const [staffFormPhone, setStaffFormPhone] = useState("")
  const [staffFormPassword, setStaffFormPassword] = useState("")
  const [staffFormActive, setStaffFormActive] = useState(true)
  const [isSubmittingStaff, setIsSubmittingStaff] = useState(false)
  const [showAddStaffPassword, setShowAddStaffPassword] = useState(false)
  const [showEditStaffPassword, setShowEditStaffPassword] = useState(false)
  const [showCurrentStaffPassword, setShowCurrentStaffPassword] = useState(false)

  // Customer Modals State
  const [isAddCustomerOpen, setIsAddCustomerOpen] = useState(false)
  const [editingCustomer, setEditingCustomer] = useState<AuthUser | null>(null)
  const [deletingCustomer, setDeletingCustomer] = useState<AuthUser | null>(null)
  const [viewingCustomer, setViewingCustomer] = useState<AuthUser | null>(null)
  const [customerFormName, setCustomerFormName] = useState("")
  const [customerFormPhone, setCustomerFormPhone] = useState("")
  const [customerFormAddress, setCustomerFormAddress] = useState("")
  const [customerFormPassword, setCustomerFormPassword] = useState("")
  const [isSubmittingCustomer, setIsSubmittingCustomer] = useState(false)
  const [showAddCustomerPassword, setShowAddCustomerPassword] = useState(false)
  const [showEditCustomerPassword, setShowEditCustomerPassword] = useState(false)
  const [showCurrentCustomerPassword, setShowCurrentCustomerPassword] = useState(false)
  const [showViewCustomerPassword, setShowViewCustomerPassword] = useState(false)

  // Directory revealed passwords toggles
  const [revealedStaffPasswords, setRevealedStaffPasswords] = useState<Record<number, boolean>>({})
  const [revealedCustomerPasswords, setRevealedCustomerPasswords] = useState<Record<number, boolean>>({})

  useEffect(() => {
    loadAllData()
  }, [])

  async function loadAllData() {
    setIsLoading(true)
    try {
      const [sales, staff, customers, services] = await Promise.all([
        getOwnerSalesSummary().catch(() => null),
        getStaff().catch(() => []),
        getCustomers().catch(() => []),
        getServices(),
      ])
      setSalesData(sales)
      setStaffList(staff)
      setCustomerList(customers)
      setServices(services)
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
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

  async function handleServiceRateSubmit(e: React.FormEvent, service: LaundryService) {
    e.preventDefault()
    const flatRate = Number(flatRateDrafts[service.id] ?? service.flat_rate)
    const perKgRate = Number(perKgRateDrafts[service.id] ?? service.price_per_kg)
    if (!Number.isFinite(flatRate) || flatRate <= 0 || !Number.isFinite(perKgRate) || perKgRate <= 0) {
      showAlert("Enter both rates as amounts greater than zero.", true)
      return
    }

    setSavingServiceRateFor(service.id)
    try {
      const updated = await updateServiceRates(service.id, {
        flat_rate: flatRate,
        price_per_kg: perKgRate,
      })
      setServices((current) => current.map((item) => item.id === updated.id ? updated : item))
      setFlatRateDrafts((current) => ({ ...current, [updated.id]: String(updated.flat_rate) }))
      setPerKgRateDrafts((current) => ({ ...current, [updated.id]: String(updated.price_per_kg) }))
      showAlert(`${updated.name} rates updated.`)
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setSavingServiceRateFor(null)
    }
  }

  // ==========================================
  // STAFF ACTIONS (ADD / UPDATE / DELETE)
  // ==========================================
  function openAddStaff() {
    setStaffFormName("")
    setStaffFormPhone("")
    setStaffFormPassword("")
    setShowAddStaffPassword(false)
    setStaffFormActive(true)
    setIsAddStaffOpen(true)
  }

  function openEditStaff(staff: AuthUser) {
    setEditingStaff(staff)
    setStaffFormName(staff.name)
    setStaffFormPhone(staff.phone)
    setStaffFormPassword("")
    setShowEditStaffPassword(false)
    setShowCurrentStaffPassword(false)
    setStaffFormActive(staff.is_active ?? true)
  }

  async function handleAddStaffSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmittingStaff(true)
    try {
      const created = await createStaff(staffFormName, staffFormPhone, staffFormPassword)
      showAlert(`Staff member "${created.name}" created successfully!`)
      setIsAddStaffOpen(false)
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingStaff(false)
    }
  }

  async function handleEditStaffSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingStaff) return
    setIsSubmittingStaff(true)
    try {
      await updateStaff(editingStaff.id, {
        name: staffFormName,
        phone: staffFormPhone,
        password: staffFormPassword ? staffFormPassword : undefined,
        is_active: staffFormActive,
      })
      showAlert(`Staff account "${staffFormName}" updated successfully!`)
      setEditingStaff(null)
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingStaff(false)
    }
  }

  async function handleDeleteStaffConfirm() {
    if (!deletingStaff) return
    setIsSubmittingStaff(true)
    try {
      await deleteStaff(deletingStaff.id)
      showAlert(`Staff member "${deletingStaff.name}" has been removed.`)
      setDeletingStaff(null)
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingStaff(false)
    }
  }

  // ==========================================
  // CUSTOMER ACTIONS (ADD / UPDATE / DELETE)
  // ==========================================
  function openAddCustomer() {
    setCustomerFormName("")
    setCustomerFormPhone("")
    setCustomerFormAddress("")
    setCustomerFormPassword("")
    setShowAddCustomerPassword(false)
    setIsAddCustomerOpen(true)
  }

  function openEditCustomer(customer: AuthUser) {
    setEditingCustomer(customer)
    setCustomerFormName(customer.name)
    setCustomerFormPhone(customer.phone)
    setCustomerFormAddress(customer.address || "")
    setCustomerFormPassword("")
    setShowEditCustomerPassword(false)
    setShowCurrentCustomerPassword(false)
  }

  async function handleAddCustomerSubmit(e: React.FormEvent) {
    e.preventDefault()
    setIsSubmittingCustomer(true)
    try {
      const created = await createCustomer(
        customerFormName,
        customerFormPhone,
        customerFormAddress,
        customerFormPassword ? customerFormPassword : undefined
      )
      showAlert(
        `Customer "${created.name}" registered successfully! Password is "${customerFormPassword || "12345678"}".`
      )
      setIsAddCustomerOpen(false)
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingCustomer(false)
    }
  }

  async function handleEditCustomerSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!editingCustomer) return
    setIsSubmittingCustomer(true)
    try {
      await updateCustomer(editingCustomer.id, {
        name: customerFormName,
        phone: customerFormPhone,
        address: customerFormAddress,
        password: customerFormPassword ? customerFormPassword : undefined,
      })
      showAlert(`Customer "${customerFormName}" details updated!`)
      setEditingCustomer(null)
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingCustomer(false)
    }
  }

  async function handleDeleteCustomerConfirm() {
    if (!deletingCustomer) return
    setIsSubmittingCustomer(true)
    try {
      await deleteCustomer(deletingCustomer.id)
      showAlert(`Customer "${deletingCustomer.name}" and associated records removed.`)
      setDeletingCustomer(null)
      if (viewingCustomer?.id === deletingCustomer.id) {
        setViewingCustomer(null)
      }
      loadAllData()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSubmittingCustomer(false)
    }
  }

  async function openCustomerProfileView(customerId: number) {
    try {
      setShowViewCustomerPassword(false)
      const prof = await getCustomerProfile(customerId)
      setViewingCustomer(prof)
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    }
  }

  // Filtered lists
  const filteredStaff = staffList.filter((s) => {
    const q = staffSearch.toLowerCase()
    return !q || s.name.toLowerCase().includes(q) || s.phone.includes(q)
  })

  const filteredCustomers = customerList.filter((c) => {
    const q = customerSearch.toLowerCase()
    return !q || c.name.toLowerCase().includes(q) || c.phone.includes(q) || (c.address && c.address.toLowerCase().includes(q))
  })

  return (
    <div className="mt-8 space-y-8">
      {/* Toast Alert Banner */}
      {alertMsg && (
        <div
          className={`flex items-center justify-between rounded-2xl p-4 text-sm font-semibold shadow-sm transition ${
            alertMsg.isError
              ? "border border-red-200 bg-red-50 text-red-800"
              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{alertMsg.text}</span>
          <button onClick={() => setAlertMsg(null)} className="ml-3 text-s underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Owner Overview Metrics Banner */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-s font-bold tracking-wider text-muted">Total Revenue</span>
            <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-s font-bold text-emerald-800">
              Lifetime
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-brand">
            ₱{Number(salesData?.total_revenue ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-s text-muted">From {salesData?.total_orders ?? 0} total orders</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-s font-bold uppercase tracking-wider text-blue-700">Today's Sales</span>
            <span className="rounded-full bg-blue-100 px-2.5 py-0.5 text-s font-bold text-blue-800">
              Today
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-blue-600">
            ₱{Number(salesData?.today_sales ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-s text-muted">{salesData?.today_orders ?? 0} orders processed today</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-s font-bold uppercase tracking-wider text-purple-700">This Month</span>
            <span className="rounded-full bg-purple-100 px-2.5 py-0.5 text-s font-bold text-purple-800">
              Monthly
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-purple-700">
            ₱{Number(salesData?.this_month_sales ?? 0).toFixed(2)}
          </p>
          <p className="mt-1 text-s text-muted">{salesData?.this_month_orders ?? 0} orders this month</p>
        </div>

        <div className="rounded-3xl border border-line bg-white p-5 shadow-card">
          <div className="flex items-center justify-between">
            <span className="text-s font-bold uppercase tracking-wider text-amber-700">Team & Clients</span>
            <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-s font-bold text-amber-800">
              Shop Size
            </span>
          </div>
          <p className="mt-2 font-display text-3xl font-extrabold text-ink">
            {staffList.length} <span className="text-lg font-normal text-muted">staff /</span> {customerList.length}{" "}
            <span className="text-lg font-normal text-muted">clients</span>
          </p>
          <p className="mt-1 text-s text-muted">Full administrative control</p>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        <button
          onClick={() => setActiveTab("sales")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "sales" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>📈 Sales Tracking</span>
        </button>

        <button
          onClick={() => setActiveTab("staff")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "staff" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>👔 Staff List & Management</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-s">{staffList.length}</span>
        </button>

        <button
          onClick={() => setActiveTab("services")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "services" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>🧺 Service Rates</span>
        </button>

        <button
          onClick={() => setActiveTab("customers")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "customers" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>👥 Customer List & Management</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-s">{customerList.length}</span>
        </button>

        <button
          onClick={() => setActiveTab("orders")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "orders" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>📋 Recent Transactions</span>
          <span className="rounded-full bg-white/20 px-2 py-0.5 text-s">{salesData?.recent_orders?.length ?? 0}</span>
        </button>

        <button
          onClick={() => setActiveTab("complaints")}
          className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
            activeTab === "complaints" ? "bg-brand text-white shadow-button" : "bg-white text-muted hover:text-ink"
          }`}
        >
          <span>💬 Customer Complaints / Chat</span>
        </button>
      </div>

      {/* =========================================================================
          TAB 1: SALES TRACKING & REVENUE ANALYTICS
          ========================================================================= */}
      {activeTab === "sales" && (
        <div className="space-y-8">
          <div className="grid gap-8 lg:grid-cols-2">
            {/* Sales by Service Breakdown */}
            <div className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-8">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold">Sales by Laundry Service</h3>
                  <p className="text-s text-muted">Revenue contribution per package</p>
                </div>
                <span className="rounded-full bg-brand-soft px-3 py-1 text-s font-bold text-brand">
                  ₱{Number(salesData?.total_revenue ?? 0).toFixed(2)} Total
                </span>
              </div>

              <div className="mt-6 space-y-5">
                {!salesData?.sales_by_service || salesData.sales_by_service.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">No sales data recorded yet.</p>
                ) : (
                  salesData.sales_by_service.map((srv) => {
                    const percent =
                      salesData.total_revenue > 0
                        ? Math.round((srv.total_sales / salesData.total_revenue) * 100)
                        : 0

                    return (
                      <div key={srv.id} className="space-y-1.5">
                        <div className="flex items-center justify-between text-sm">
                          <span className="font-bold text-ink">
                            {srv.name}{" "}
                            <span className="text-s font-normal text-muted">
                              ({srv.orders_count} orders · ₱{srv.flat_rate} flat / ₱{srv.price_per_kg}/kg)
                            </span>
                          </span>
                          <span className="font-display font-bold text-brand">
                            ₱{Number(srv.total_sales).toFixed(2)}{" "}
                            <span className="text-s font-normal text-muted">({percent}%)</span>
                          </span>
                        </div>
                        {/* Progress Bar */}
                        <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-brand transition-all duration-500"
                            style={{ width: `${percent}%` }}
                          />
                        </div>
                      </div>
                    )
                  })
                )}
              </div>
            </div>

            {/* Sales by Status Breakdown */}
            <div className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-8">
              <div className="flex items-center justify-between border-b border-line pb-4">
                <div>
                  <h3 className="font-display text-xl font-bold">Orders Pipeline & Value</h3>
                  <p className="text-s text-muted">Current status distribution</p>
                </div>
                <span className="rounded-full bg-slate-100 px-3 py-1 text-s font-bold text-slate-700">
                  {salesData?.total_orders ?? 0} Orders
                </span>
              </div>

              <div className="mt-6 grid grid-cols-2 gap-3">
                {salesData?.status_breakdown?.map((st) => (
                  <div key={st.status} className="rounded-2xl border border-line bg-canvas p-4">
                    <span className="text-s font-bold tracking-wider text-muted">
                      {st.status}
                    </span>
                    <p className="mt-1 font-display text-2xl font-bold text-ink">{st.count}</p>
                    <p className="text-s font-semibold text-brand">₱{Number(st.total).toFixed(2)}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Quick Period Comparison */}
          <div className="rounded-4xl border border-line bg-gradient-to-r from-purple-50 via-indigo-50 to-blue-50 p-7">
            <h3 className="font-display text-lg font-bold">Sales Benchmark Summary</h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-purple-200 bg-white p-4">
                <p className="text-s text-muted font-bold">Today's Revenue</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-brand">
                  ₱{Number(salesData?.today_sales ?? 0).toFixed(2)}
                </p>
                <p className="text-s text-muted">{salesData?.today_orders ?? 0} orders today</p>
              </div>

              <div className="rounded-2xl border border-indigo-200 bg-white p-4">
                <p className="text-s text-muted font-bold">This Week's Revenue</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-indigo-700">
                  ₱{Number(salesData?.this_week_sales ?? 0).toFixed(2)}
                </p>
                <p className="text-s text-muted">Weekly cumulative</p>
              </div>

              <div className="rounded-2xl border border-blue-200 bg-white p-4">
                <p className="text-s text-muted font-bold">This Month's Revenue</p>
                <p className="mt-1 font-display text-2xl font-extrabold text-blue-700">
                  ₱{Number(salesData?.this_month_sales ?? 0).toFixed(2)}
                </p>
                <p className="text-s text-muted">{salesData?.this_month_orders ?? 0} orders this month</p>
              </div>
            </div>
          </div>
        </div>
      )}

      {activeTab === "services" && (
        <section className="rounded-4xl border border-line bg-white p-7 shadow-card sm:p-8">
          <div className="border-b border-line pb-4">
            <h2 className="font-display text-2xl font-bold">Laundry Service Rates</h2>
            <p className="mt-1 text-sm text-muted">
              Set the base rate for each service. Staff can charge it as a flat rate or multiply it by kilograms per order.
            </p>
          </div>
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {services.filter((service) => service.type === "service").map((service) => (
              <form
                key={service.id}
                className="rounded-3xl border border-line p-5"
                onSubmit={(e) => handleServiceRateSubmit(e, service)}
              >
                <h3 className="font-display text-lg font-bold">{service.name}</h3>
                <label className="mt-3 block text-sm font-semibold text-muted" htmlFor={`service-flat-rate-${service.id}`}>
                  Flat rate (₱)
                </label>
                <input
                  id={`service-flat-rate-${service.id}`}
                  type="number"
                  min="0.01"
                  max="999999.99"
                  step="0.01"
                  required
                  value={flatRateDrafts[service.id] ?? String(service.flat_rate)}
                  onChange={(e) => setFlatRateDrafts((current) => ({
                    ...current,
                    [service.id]: e.target.value,
                  }))}
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
                <label className="mt-3 block text-sm font-semibold text-muted" htmlFor={`service-per-kg-rate-${service.id}`}>
                  Per-kilogram rate (₱/kg)
                </label>
                <input
                  id={`service-per-kg-rate-${service.id}`}
                  type="number"
                  min="0.01"
                  max="999999.99"
                  step="0.01"
                  required
                  value={perKgRateDrafts[service.id] ?? String(service.price_per_kg)}
                  onChange={(e) => setPerKgRateDrafts((current) => ({
                    ...current,
                    [service.id]: e.target.value,
                  }))}
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                />
                <p className="mt-2 text-xs text-muted">
                  Staff choose which rate to use for each order.
                </p>
                <button
                  type="submit"
                  disabled={savingServiceRateFor === service.id}
                  className="mt-4 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {savingServiceRateFor === service.id ? "Saving..." : "Save Rate"}
                </button>
              </form>
            ))}
            {services.filter((service) => service.type === "service").length === 0 && (
              <p className="text-sm text-muted">No active laundry services found.</p>
            )}
          </div>
        </section>
      )}

      {/* =========================================================================
          TAB 2: STAFF LIST & CRUD (Add, Update, Delete Staff)
          ========================================================================= */}
      {activeTab === "staff" && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <input
                className="w-full max-w-md rounded-2xl border border-line bg-white px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                placeholder="Search staff by name or phone..."
                value={staffSearch}
                onChange={(e) => setStaffSearch(e.target.value)}
              />
            </div>
            <button
              onClick={openAddStaff}
              className="rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark"
            >
              + Add New Staff Member
            </button>
          </div>

          <div className="overflow-hidden rounded-4xl border border-line bg-white shadow-card">
            <div className="border-b border-line px-6 py-4">
              <h3 className="font-display text-lg font-bold">Staff Team Directory</h3>
              <p className="text-s text-muted">
                Employees authorized to process laundry batches and register customer accounts
              </p>
            </div>

            <div className="divide-y divide-line/60">
              {filteredStaff.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted">No staff members found.</p>
              ) : (
                filteredStaff.map((staff) => (
                  <div
                    key={staff.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="grid size-11 place-items-center rounded-2xl bg-blue-100 font-display text-base font-bold text-blue-700">
                        {staff.name[0]?.toUpperCase()}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-display font-bold text-ink">{staff.name}</p>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-s font-bold ${
                              staff.is_active
                                ? "bg-emerald-100 text-emerald-800"
                                : "bg-red-100 text-red-800"
                            }`}
                          >
                            {staff.is_active ? "Active" : "Deactivated"}
                          </span>
                        </div>
                        <p className="text-s text-muted">
                           {staff.phone} · Handled:{" "}
                          <strong className="text-slate-700">{staff.handled_orders_count ?? 0} orders</strong>
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-s">
                          <span className="text-muted">Password:</span>
                          <span className="font-mono font-bold text-slate-700">
                            {revealedStaffPasswords[staff.id] ? (staff.plain_password || "staff123") : "••••••••"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedStaffPasswords((prev) => ({
                                ...prev,
                                [staff.id]: !prev[staff.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-brand hover:bg-brand-soft/50"
                            title={revealedStaffPasswords[staff.id] ? "Hide password" : "Show password"}
                          >
                            {revealedStaffPasswords[staff.id] ? (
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
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => openEditStaff(staff)}
                        className="rounded-xl border border-line bg-white px-3.5 py-2 text-s font-bold text-slate-700 hover:bg-slate-100 transition"
                      >
                         Edit / Update
                      </button>
                      <button
                        onClick={() => setDeletingStaff(staff)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-s font-bold text-red-700 hover:bg-red-100 transition"
                      >
                         Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 3: CUSTOMER LIST & CRUD (Add, Update, Delete Customer)
          ========================================================================= */}
      {activeTab === "customers" && (
        <div className="space-y-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex-1">
              <input
                className="w-full max-w-md rounded-2xl border border-line bg-white px-4 py-3 text-sm outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                placeholder="Search customers by name, phone, or address..."
                value={customerSearch}
                onChange={(e) => setCustomerSearch(e.target.value)}
              />
            </div>
            <button
              onClick={openAddCustomer}
              className="rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark"
            >
              + Add New Customer
            </button>
          </div>

          <div className="overflow-hidden rounded-4xl border border-line bg-white shadow-card">
            <div className="border-b border-line px-6 py-4">
              <h3 className="font-display text-lg font-bold">Registered Customers Directory</h3>
              <p className="text-s text-muted">
                Complete customer clientele records, total spending, and account management
              </p>
            </div>

            <div className="divide-y divide-line/60">
              {filteredCustomers.length === 0 ? (
                <p className="py-12 text-center text-sm text-muted">No customers found.</p>
              ) : (
                filteredCustomers.map((cust) => (
                  <div
                    key={cust.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between hover:bg-slate-50/70 transition"
                  >
                    <div className="flex items-center gap-3.5">
                      <span className="grid size-11 place-items-center rounded-2xl bg-emerald-100 font-display text-base font-bold text-emerald-800">
                        {cust.name[0]?.toUpperCase()}
                      </span>
                      <div>
                        <div className="flex items-center gap-2">
                          <p className="font-display font-bold text-ink">{cust.name}</p>
                          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-s font-bold text-brand">
                            {cust.customer_orders_count ?? 0} orders
                          </span>
                        </div>
                        <p className="text-s text-muted">
                          📞 {cust.phone} {cust.address ? `· 📍 ${cust.address}` : ""}
                        </p>
                        <p className="text-s font-semibold text-brand">
                          Total Spent: ₱{Number(cust.customer_orders_sum_total_amount ?? 0).toFixed(2)}
                        </p>
                        <div className="mt-1 flex items-center gap-2 text-s">
                          <span className="text-muted">Password:</span>
                          <span className="font-mono font-bold text-slate-700">
                            {revealedCustomerPasswords[cust.id] ? (cust.plain_password || "12345678") : "••••••••"}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setRevealedCustomerPasswords((prev) => ({
                                ...prev,
                                [cust.id]: !prev[cust.id],
                              }))
                            }
                            className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium text-brand hover:bg-brand-soft/50"
                            title={revealedCustomerPasswords[cust.id] ? "Hide password" : "Show password"}
                          >
                            {revealedCustomerPasswords[cust.id] ? (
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
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => openCustomerProfileView(cust.id)}
                        className="rounded-xl border border-line bg-white px-3.5 py-2 text-s font-bold text-brand hover:bg-purple-50 transition"
                      >
                        🔍 View Profile & History
                      </button>
                      <button
                        onClick={() => openEditCustomer(cust)}
                        className="rounded-xl border border-line bg-white px-3.5 py-2 text-s font-bold text-slate-700 hover:bg-slate-100 transition"
                      >
                        ✏️ Edit / Update
                      </button>
                      <button
                        onClick={() => setDeletingCustomer(cust)}
                        className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2 text-s font-bold text-red-700 hover:bg-red-100 transition"
                      >
                        🗑️ Delete
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          TAB 4: RECENT TRANSACTIONS / ORDERS LEDGER
          ========================================================================= */}
      {activeTab === "orders" && (
        <div className="overflow-hidden rounded-4xl border border-line bg-white shadow-card">
          <div className="border-b border-line px-6 py-4">
            <h3 className="font-display text-lg font-bold">Recent Laundry Orders & Payments</h3>
            <p className="text-s text-muted">Transaction audit trail across all customers and services</p>
          </div>

          <div className="divide-y divide-line/60">
            {!salesData?.recent_orders || salesData.recent_orders.length === 0 ? (
              <p className="py-12 text-center text-sm text-muted">No recent orders recorded.</p>
            ) : (
              salesData.recent_orders.map((ord) => (
                <div key={ord.id} className="flex flex-col gap-2 p-4 sm:flex-row sm:items-center sm:justify-between text-sm">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-display font-bold text-ink">{ord.order_number}</span>
                      <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-s font-extrabold ">
                        {ord.status}
                      </span>
                    </div>
                    <p className="text-s text-muted mt-0.5">
                      Customer: <strong>{ord.customer?.name}</strong> ({ord.customer?.phone}) · Services: {ord.services?.length ? ord.services.map((service) => service.name).join(" + ") : ord.service?.name}{ord.addons?.length ? ` · Add-ons: ${ord.addons.map((addon) => `${addon.name} (${addon.pivot?.quantity ?? 1} pcs)`).join(", ")}` : ""} ({ord.pricing_mode === "per_kg" ? `Per kg · ${ord.weight_kg}kg` : "Flat rate"})
                    </p>
                  </div>

                  <div className="text-right">
                    <span className="font-display text-base font-bold text-brand">
                      ₱{Number(ord.total_amount).toFixed(2)}
                    </span>
                    <p className="text-s text-muted">
                      {new Date(ord.created_at).toLocaleString()}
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
          MODAL: ADD NEW STAFF
          ========================================================================= */}
      {isAddStaffOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h3 className="font-display text-xl font-bold">Add Staff Member</h3>
              <button
                onClick={() => setIsAddStaffOpen(false)}
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleAddStaffSubmit}>
              <div>
                <label className="text-s font-bold  tracking-wider text-muted">Staff Name *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="e.g. StaffMaria"
                  required
                  value={staffFormName}
                  onChange={(e) => setStaffFormName(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">
                  Phone Number *
                </label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  placeholder="Enter phone number"
                  required
                  pattern="09\d{9}"
                  title="Must be 11 digits starting with 09"
                  value={staffFormPhone}
                  onChange={(e) => setStaffFormPhone(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">
                  Password (min 8 chars) *
                </label>
                <div className="relative mt-1.5">
                  <input
                    className="w-full rounded-2xl border border-line px-4 py-3 pr-12 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="At least 8 characters"
                    required
                    minLength={8}
                    type={showAddStaffPassword ? "text" : "password"}
                    value={staffFormPassword}
                    onChange={(e) => setStaffFormPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddStaffPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showAddStaffPassword ? "Hide password" : "Show password"}
                    title={showAddStaffPassword ? "Hide password" : "Show password"}
                  >
                    {showAddStaffPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddStaffOpen(false)}
                  className="rounded-2xl border border-line px-4 py-2.5 text-s font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStaff}
                  className="rounded-2xl bg-brand px-6 py-2.5 text-s font-bold text-white shadow-button hover:bg-brand-dark disabled:opacity-60"
                >
                  {isSubmittingStaff ? "Adding..." : "Add Staff"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: EDIT / UPDATE STAFF
          ========================================================================= */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <span className="text-s font-bold tracking-wider text-muted">Update Staff Account</span>
                <h3 className="font-display text-xl font-bold">{editingStaff.name}</h3>
              </div>
              <button
                onClick={() => setEditingStaff(null)}
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleEditStaffSubmit}>
              <div>
                <label className="text-s font-bold tracking-wider text-muted">Staff Name *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  required
                  value={staffFormName}
                  onChange={(e) => setStaffFormName(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">Phone Number *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  required
                  pattern="09\d{9}"
                  value={staffFormPhone}
                  onChange={(e) => setStaffFormPhone(e.target.value)}
                />
              </div>

              {/* Current Staff Password */}
              <div className="rounded-2xl border border-line bg-slate-50/80 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-s font-bold tracking-wider text-muted">
                    Current Staff Password
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCurrentStaffPassword((prev) => !prev)}
                    className="flex items-center gap-1 text-s font-semibold text-brand hover:text-brand-dark"
                    aria-label={showCurrentStaffPassword ? "Hide current password" : "Show current password"}
                  >
                    {showCurrentStaffPassword ? (
                      <>
                        <EyeOffIcon className="size-3.5" /> Hide
                      </>
                    ) : (
                      <>
                        <EyeIcon className="size-3.5" /> Show
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-sm font-bold tracking-wide text-ink">
                  {showCurrentStaffPassword ? (editingStaff.plain_password || "staff123") : "••••••••"}
                </p>
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">
                  New Password (leave blank to keep unchanged)
                </label>
                <div className="relative mt-1.5">
                  <input
                    className="w-full rounded-2xl border border-line px-4 py-3 pr-12 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Leave empty to keep current password"
                    minLength={8}
                    type={showEditStaffPassword ? "text" : "password"}
                    value={staffFormPassword}
                    onChange={(e) => setStaffFormPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditStaffPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showEditStaffPassword ? "Hide password" : "Show password"}
                    title={showEditStaffPassword ? "Hide password" : "Show password"}
                  >
                    {showEditStaffPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="staff-active-check"
                  className="size-4 accent-brand"
                  checked={staffFormActive}
                  onChange={(e) => setStaffFormActive(e.target.checked)}
                />
                <label htmlFor="staff-active-check" className="text-sm font-semibold">
                  Account is Active (Uncheck to deactivate)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingStaff(null)}
                  className="rounded-2xl border border-line px-4 py-2.5 text-s font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingStaff}
                  className="rounded-2xl bg-brand px-6 py-2.5 text-s font-bold text-white shadow-button hover:bg-brand-dark disabled:opacity-60"
                >
                  {isSubmittingStaff ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: DELETE STAFF CONFIRMATION
          ========================================================================= */}
      {deletingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-4xl bg-white p-7 shadow-soft text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-100 text-red-600">
              🗑️
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-ink">Remove Staff Member?</h3>
            <p className="mt-2 text-s leading-relaxed text-muted">
              Are you sure you want to delete <strong className="text-ink">{deletingStaff.name}</strong>? Orders previously handled by this staff will remain intact and be archived under the owner.
            </p>

            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeletingStaff(null)}
                className="rounded-2xl border border-line px-5 py-2.5 text-s font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteStaffConfirm}
                disabled={isSubmittingStaff}
                className="rounded-2xl bg-red-600 px-6 py-2.5 text-s font-bold text-white shadow-button hover:bg-red-700 disabled:opacity-60"
              >
                {isSubmittingStaff ? "Deleting..." : "Yes, Delete Staff"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: ADD NEW CUSTOMER (Owner direct add)
          ========================================================================= */}
      {isAddCustomerOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <h3 className="font-display text-xl font-bold">Register Customer</h3>
              <button
                onClick={() => setIsAddCustomerOpen(false)}
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleAddCustomerSubmit}>
              <div>
                <label className="text-s font-bold tracking-wider text-muted">Customer Name *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  placeholder="e.g. Maria Santos"
                  required
                  value={customerFormName}
                  onChange={(e) => setCustomerFormName(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">
                  Phone Number *
                </label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  placeholder="Enter phone number"
                  required
                  pattern="09\d{9}"
                  title="Must be 11 digits starting with 09"
                  value={customerFormPhone}
                  onChange={(e) => setCustomerFormPhone(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">Address (Optional)</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  placeholder="e.g. 456 Quezon Blvd, Quezon City"
                  value={customerFormAddress}
                  onChange={(e) => setCustomerFormAddress(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">
                  Password (Optional)
                </label>
                <div className="relative mt-1.5">
                  <input
                    className="w-full rounded-2xl border border-line px-4 py-3 pr-12 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Defaults to 12345678"
                    minLength={8}
                    type={showAddCustomerPassword ? "text" : "password"}
                    value={customerFormPassword}
                    onChange={(e) => setCustomerFormPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowAddCustomerPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showAddCustomerPassword ? "Hide password" : "Show password"}
                    title={showAddCustomerPassword ? "Hide password" : "Show password"}
                  >
                    {showAddCustomerPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                  </button>
                </div>
                <p className="mt-1 text-s text-muted">
                  Leave blank to use default initial password: <strong className="text-brand">12345678</strong>.
                </p>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddCustomerOpen(false)}
                  className="rounded-2xl border border-line px-4 py-2.5 text-s font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCustomer}
                  className="rounded-2xl bg-brand px-6 py-2.5 text-s font-bold text-white shadow-button hover:bg-brand-dark disabled:opacity-60"
                >
                  {isSubmittingCustomer ? "Registering..." : "Register Customer"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: EDIT / UPDATE CUSTOMER
          ========================================================================= */}
      {editingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <span className="text-s font-bold tracking-wider text-muted">Update Customer Profile</span>
                <h3 className="font-display text-xl font-bold">{editingCustomer.name}</h3>
              </div>
              <button
                onClick={() => setEditingCustomer(null)}
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            <form className="mt-5 space-y-4" onSubmit={handleEditCustomerSubmit}>
              <div>
                <label className="text-s font-bold tracking-wider text-muted">Customer Name *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  required
                  value={customerFormName}
                  onChange={(e) => setCustomerFormName(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">Phone Number *</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  required
                  pattern="09\d{9}"
                  value={customerFormPhone}
                  onChange={(e) => setCustomerFormPhone(e.target.value)}
                />
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">Address</label>
                <input
                  className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand"
                  value={customerFormAddress}
                  onChange={(e) => setCustomerFormAddress(e.target.value)}
                />
              </div>

              {/* Current Customer Password */}
              <div className="rounded-2xl border border-line bg-slate-50/80 p-3.5">
                <div className="flex items-center justify-between">
                  <span className="text-s font-bold tracking-wider text-muted">
                    Current Customer Password
                  </span>
                  <button
                    type="button"
                    onClick={() => setShowCurrentCustomerPassword((prev) => !prev)}
                    className="flex items-center gap-1 text-s font-semibold text-brand hover:text-brand-dark"
                    aria-label={showCurrentCustomerPassword ? "Hide current password" : "Show current password"}
                  >
                    {showCurrentCustomerPassword ? (
                      <>
                        <EyeOffIcon className="size-3.5" /> Hide
                      </>
                    ) : (
                      <>
                        <EyeIcon className="size-3.5" /> Show
                      </>
                    )}
                  </button>
                </div>
                <p className="mt-1.5 font-mono text-sm font-bold tracking-wide text-ink">
                  {showCurrentCustomerPassword ? (editingCustomer.plain_password || "12345678") : "••••••••"}
                </p>
              </div>

              <div>
                <label className="text-s font-bold tracking-wider text-muted">
                  New Password (leave blank to keep unchanged)
                </label>
                <div className="relative mt-1.5">
                  <input
                    className="w-full rounded-2xl border border-line px-4 py-3 pr-12 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    placeholder="Leave empty to keep current password"
                    minLength={8}
                    type={showEditCustomerPassword ? "text" : "password"}
                    value={customerFormPassword}
                    onChange={(e) => setCustomerFormPassword(e.target.value)}
                  />
                  <button
                    type="button"
                    onClick={() => setShowEditCustomerPassword((prev) => !prev)}
                    className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                    aria-label={showEditCustomerPassword ? "Hide password" : "Show password"}
                    title={showEditCustomerPassword ? "Hide password" : "Show password"}
                  >
                    {showEditCustomerPassword ? <EyeOffIcon className="size-4" /> : <EyeIcon className="size-4" />}
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditingCustomer(null)}
                  className="rounded-2xl border border-line px-4 py-2.5 text-s font-bold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingCustomer}
                  className="rounded-2xl bg-brand px-6 py-2.5 text-s font-bold text-white shadow-button hover:bg-brand-dark disabled:opacity-60"
                >
                  {isSubmittingCustomer ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: DELETE CUSTOMER CONFIRMATION
          ========================================================================= */}
      {deletingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-4xl bg-white p-7 shadow-soft text-center">
            <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-red-100 text-red-600">
              ⚠️
            </div>
            <h3 className="mt-4 font-display text-xl font-bold text-ink">Delete Customer Account?</h3>
            <p className="mt-2 text-s leading-relaxed text-muted">
              Are you sure you want to delete <strong className="text-ink">{deletingCustomer.name}</strong>? This will permanently remove their profile, orders, and notifications.
            </p>

            <div className="mt-6 flex justify-center gap-3">
              <button
                type="button"
                onClick={() => setDeletingCustomer(null)}
                className="rounded-2xl border border-line px-5 py-2.5 text-s font-bold"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteCustomerConfirm}
                disabled={isSubmittingCustomer}
                className="rounded-2xl bg-red-600 px-6 py-2.5 text-s font-bold text-white shadow-button hover:bg-red-700 disabled:opacity-60"
              >
                {isSubmittingCustomer ? "Deleting..." : "Yes, Delete Customer"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =========================================================================
          MODAL: VIEW CUSTOMER PROFILE & ORDER HISTORY
          ========================================================================= */}
      {viewingCustomer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-4xl bg-white p-7 shadow-soft sm:p-8">
            <div className="flex items-center justify-between border-b border-line pb-4">
              <div>
                <span className="text-s font-bold    tracking-wider text-muted">Customer Analytics Profile</span>
                <h3 className="font-display text-2xl font-bold">{viewingCustomer.name}</h3>
              </div>
              <button
                onClick={() => setViewingCustomer(null)}
                className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
              >
                ✕
              </button>
            </div>

            <div className="mt-5 space-y-4">
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-2xl bg-canvas p-3">
                  <p className="text-s text-muted">Contact Phone</p>
                  <p className="font-bold text-ink">{viewingCustomer.phone}</p>
                </div>
                <div className="rounded-2xl bg-canvas p-3">
                  <div className="flex items-center justify-between">
                    <p className="text-s text-muted">Account Password</p>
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
                    {showViewCustomerPassword ? (viewingCustomer.plain_password || "12345678") : "••••••••"}
                  </p>
                </div>
                <div className="rounded-2xl bg-canvas p-3">
                  <p className="text-s text-muted">Total Orders Placed</p>
                  <p className="font-bold text-ink">{viewingCustomer.orders_count ?? 0} orders</p>
                </div>
                <div className="rounded-2xl bg-canvas p-3">
                  <p className="text-s text-muted">Total Revenue Spent</p>
                  <p className="font-bold text-brand">₱{Number(viewingCustomer.total_spent ?? 0).toFixed(2)}</p>
                </div>
              </div>

              <div className="rounded-2xl bg-canvas p-3">
                <p className="text-s text-muted">Delivery Address</p>
                <p className="font-bold text-ink">{viewingCustomer.address || "No address on file."}</p>
              </div>

              {/* Order History */}
              <div className="border-t border-line pt-4">
                <h4 className="font-display font-bold">Past Laundry Orders</h4>
                <div className="mt-3 divide-y divide-line/60">
                  {!viewingCustomer.customer_orders || viewingCustomer.customer_orders.length === 0 ? (
                    <p className="py-4 text-s text-muted">No orders on record.</p>
                  ) : (
                    viewingCustomer.customer_orders.map((ord) => (
                      <div key={ord.id} className="flex items-center justify-between py-2.5 text-s">
                        <div>
                          <span className="font-bold">{ord.order_number}</span> · {ord.services?.length ? ord.services.map((service) => service.name).join(" + ") : ord.service?.name}{ord.addons?.length ? ` · Add-ons: ${ord.addons.map((addon) => `${addon.name} (${addon.pivot?.quantity ?? 1} pcs)`).join(", ")}` : ""} ({ord.pricing_mode === "per_kg" ? `Per kg · ${ord.weight_kg}kg` : "Flat rate"})
                        </div>  
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-brand">₱{Number(ord.total_amount).toFixed(2)}</span>
                          <span className="rounded-full bg-slate-100 px-2 py-0.5 font-bold uppercase text-slate-700">
                            {ord.status}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
