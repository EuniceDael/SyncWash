import { useEffect, useState } from "react"
import Pricing from "./components/Pricing"
import StaffDashboard from "./components/StaffDashboard"
import OwnerDashboard from "./components/OwnerDashboard"
import CustomerComplaintsChat from "./components/CustomerComplaintsChat"
import {
  AuthUser,
  LaundryOrder,
  getApiErrorMessage,
  getCurrentUser,
  getCustomers,
  getOrders,
  getStaff,
  createStaff,
  logout,
} from "./lib/auth"

type IconName = "bag" | "calendar" | "check" | "chevron" | "clock" | "home" | "minus" | "plus" | "sparkle" | "users" | "shield" | "userPlus"

function Icon({
  name,
  className = "size-5",
}: {
  name: IconName
  className?: string
}) {
  const paths: Record<IconName, React.ReactNode> = {
    bag: (
      <>
        <path d="M6 8h12l1 12H5L6 8Z" />
        <path d="M9 9V6a3 3 0 0 1 6 0v3" />
      </>
    ),
    calendar: (
      <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M8 3v4M16 3v4M3 10h18" />
      </>
    ),
    check: <path d="m5 12 4 4L19 6" />,
    chevron: <path d="m9 18 6-6-6-6" />,
    clock: (
      <>
        <circle cx="12" cy="12" r="9" />
        <path d="M12 7v5l3 2" />
      </>
    ),
    home: (
      <>
        <path d="m3 11 9-8 9 8" />
        <path d="M5 10v10h14V10M9 20v-6h6v6" />
      </>
    ),
    minus: <path d="M5 12h14" />,
    plus: <path d="M12 5v14M5 12h14" />,
    sparkle: (
      <>
        <path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3Z" />
        <path d="m18 14 .7 2.3L21 17l-2.3.7L18 20l-.7-2.3L15 17l2.3-.7L18 14Z" />
      </>
    ),
    users: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </>
    ),
    shield: <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,
    userPlus: (
      <>
        <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="8.5" cy="7" r="4" />
        <line x1="20" y1="8" x2="20" y2="14" />
        <line x1="23" y1="11" x2="17" y2="11" />
      </>
    ),
  }

  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

function getFormattedDate() {
  const options: Intl.DateTimeFormatOptions = {
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }
  return new Date().toLocaleDateString(undefined, options)
}

/* =========================================================================
   CUSTOMER DASHBOARD (Orders, Schedule & Pricing)
   ========================================================================= */
const days = [
  { day: "Tue", date: "14" },
  { day: "Wed", date: "15" },
  { day: "Thu", date: "16" },
  { day: "Fri", date: "17" },
]

function CustomerDashboardView({ user }: { user: AuthUser }) {
  const [customerTab, setCustomerTab] = useState<"orders" | "complaints">("orders")
  const [day, setDay] = useState(1)
  const [bags, setBags] = useState(1)
  const [scheduled, setScheduled] = useState(false)
  const [orders, setOrders] = useState<LaundryOrder[]>([])
  const [loadingOrders, setLoadingOrders] = useState(true)

  useEffect(() => {
    getOrders()
      .then(setOrders)
      .catch(() => [])
      .finally(() => setLoadingOrders(false))
  }, [])

  const activeOrder = orders.find((o) => o.status !== "picked_up") || orders[0]

  return (
    <div className="mt-8 space-y-6">
      {/* Customer Navigation Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line pb-4">
        <div className="flex gap-2">
          <button
            onClick={() => setCustomerTab("orders")}
            className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
              customerTab === "orders"
                ? "bg-brand text-white shadow-button"
                : "bg-white text-muted hover:text-ink"
            }`}
          >
            <span>🧺 My Orders & Schedule</span>
          </button>

          <button
            onClick={() => setCustomerTab("complaints")}
            className={`flex items-center gap-2 rounded-2xl px-5 py-3 text-sm font-bold transition ${
              customerTab === "complaints"
                ? "bg-brand text-white shadow-button"
                : "bg-white text-muted hover:text-ink"
            }`}
          >
            <span>💬 Report Missing Items / Chat Staff</span>
            <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs text-red-700 font-bold">
              Help
            </span>
          </button>
        </div>

        {customerTab === "orders" && (
          <button
            onClick={() => setCustomerTab("complaints")}
            className="flex items-center gap-1.5 rounded-2xl border border-purple-200 bg-purple-50 px-4 py-2 text-xs font-bold text-brand hover:bg-purple-100 transition"
          >
            <span>👕 Missing clothes? Chat with Staff</span>
            <span>→</span>
          </button>
        )}
      </div>

      {customerTab === "complaints" ? (
        <CustomerComplaintsChat
          user={user}
          orders={orders}
          onClose={() => setCustomerTab("orders")}
        />
      ) : (
        <div className="grid gap-6 xl:grid-cols-[minmax(0,1.45fr)_minmax(320px,0.85fr)]">
          <div className="space-y-6">
            {/* Active Order Card */}
            {activeOrder ? (
              <article className="overflow-hidden rounded-4xl bg-brand text-white shadow-soft">
                <div className="grid md:grid-cols-[1fr_220px]">
                  <div className="p-7 sm:p-9">
                    <div className="flex items-center gap-2 text-sm font-semibold text-lilac">
                      <span className="size-2 rounded-full bg-mint" />
                      Order {activeOrder.order_number} · {activeOrder.status.toUpperCase()}
                    </div>
                    <h2 className="mt-5 max-w-md font-display text-3xl font-bold leading-tight tracking-tight">
                      Your clothes are in the {activeOrder.status} cycle.
                    </h2>
                    <p className="mt-2 text-sm text-indigo-100">
                      Service: {activeOrder.service?.name} ({activeOrder.weight_kg} kg) · Total: ₱{Number(activeOrder.total_amount).toFixed(2)}
                    </p>

                    {/* Status Pills */}
                    <div className="mt-8 flex items-center">
                      {["Received", "Washing", "Drying", "Ready"].map((label, index) => {
                        const isPassed =
                          (index === 0 && ["received", "washing", "rinsing", "spinning", "drying", "folding", "done", "picked_up"].includes(activeOrder.status)) ||
                          (index === 1 && ["washing", "rinsing", "spinning", "drying", "folding", "done", "picked_up"].includes(activeOrder.status)) ||
                          (index === 2 && ["drying", "folding", "done", "picked_up"].includes(activeOrder.status)) ||
                          (index === 3 && ["done", "picked_up"].includes(activeOrder.status))

                        return (
                          <div className="flex flex-1 items-center last:flex-none" key={label}>
                            <div className="flex flex-col items-center gap-2">
                              <span
                                className={`grid size-7 place-items-center rounded-full border ${
                                  isPassed ? "border-white bg-white text-brand font-bold" : "border-indigo-300 text-indigo-200"
                                }`}
                              >
                                {isPassed ? <Icon name="check" className="size-4" /> : index + 1}
                              </span>
                              <span className={`whitespace-nowrap text-xs ${isPassed ? "font-semibold text-white" : "text-indigo-200"}`}>
                                {label}
                              </span>
                            </div>
                            {index < 3 && (
                              <span className={`mb-6 h-px flex-1 ${isPassed ? "bg-white" : "bg-indigo-300"}`} />
                            )}
                          </div>
                        )
                      })}
                    </div>
                  </div>

                  <div className="relative hidden overflow-hidden md:block">
                    <div className="machine">
                      <span className="machine-dot" />
                      <span className="machine-door">
                        <span />
                      </span>
                    </div>
                    <span className="bubble bubble-one" />
                    <span className="bubble bubble-two" />
                    <span className="bubble bubble-three" />
                  </div>
                </div>
              </article>
            ) : (
              <div className="rounded-4xl border border-line bg-white p-9 text-center shadow-card">
                <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand-soft text-brand">
                  <Icon name="bag" />
                </div>
                <h3 className="mt-4 font-display text-xl font-bold">No Active Laundry Orders</h3>
                <p className="mt-1 text-sm text-muted">
                  Bring your clothes to SyncWash! Our laundry staff will measure and record your order.
                </p>
              </div>
            )}

            {/* Quick action banner: Missing clothes */}
            <div className="flex flex-col gap-3 rounded-3xl border border-purple-200 bg-gradient-to-r from-purple-50 via-indigo-50/50 to-white p-5 sm:flex-row sm:items-center sm:justify-between shadow-sm">
              <div className="flex items-center gap-3.5">
                <span className="grid size-11 place-items-center rounded-2xl bg-purple-100 text-xl font-bold">
                  👕
                </span>
                <div>
                  <p className="font-display font-bold text-ink">Missing items from your laundry?</p>
                  <p className="text-xs text-muted">
                    Report missing shirts, pants, or items directly to our laundry staff via live chat.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setCustomerTab("complaints")}
                className="rounded-2xl bg-brand px-5 py-2.5 text-xs font-bold text-white shadow-button hover:bg-brand-dark transition whitespace-nowrap"
              >
                Chat with Staff →
              </button>
            </div>

            <Pricing />
          </div>

          {/* Pickup Planning Panel */}
          <aside className="rounded-4xl border border-line bg-white p-6 shadow-card sm:p-7">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-semibold text-brand">QUICK SCHEDULE</p>
                <h2 className="mt-1 font-display text-2xl font-bold tracking-tight">Plan a pickup</h2>
              </div>
              <div className="grid size-11 place-items-center rounded-2xl bg-brand-soft text-brand">
                <Icon name="calendar" />
              </div>
            </div>

            <p className="mt-7 text-sm font-semibold">Pickup day</p>
            <div className="mt-3 grid grid-cols-4 gap-2">
              {days.map((item, index) => (
                <button
                  key={item.date}
                  onClick={() => setDay(index)}
                  className={`day-card ${day === index ? "day-card-active" : ""}`}
                >
                  <span className="text-xs">{item.day}</span>
                  <span className="mt-1 font-display text-lg font-bold">{item.date}</span>
                </button>
              ))}
            </div>

            <div className="mt-6">
              <p className="text-sm font-semibold">Time window</p>
              <button className="mt-3 flex w-full items-center gap-3 rounded-2xl border border-line px-4 py-3.5 text-left">
                <Icon name="clock" className="size-5 text-brand" />
                <span className="text-sm font-semibold">6:00pm – 8:00pm</span>
                <Icon name="chevron" className="ml-auto size-4 rotate-90 text-muted" />
              </button>
            </div>

            <div className="mt-6 flex items-center justify-between rounded-2xl bg-canvas p-4">
              <div>
                <p className="text-sm font-semibold">Number of bags</p>
                <p className="mt-1 text-xs text-muted">Around 15 lb each</p>
              </div>
              <div className="flex items-center gap-3">
                <button
                  aria-label="Remove a bag"
                  onClick={() => setBags(Math.max(1, bags - 1))}
                  className="count-button"
                >
                  <Icon name="minus" className="size-4" />
                </button>
                <span className="w-4 text-center font-bold">{bags}</span>
                <button
                  aria-label="Add a bag"
                  onClick={() => setBags(bags + 1)}
                  className="count-button"
                >
                  <Icon name="plus" className="size-4" />
                </button>
              </div>
            </div>

            <button
              onClick={() => setScheduled(true)}
              className="mt-6 flex w-full items-center justify-center gap-2 rounded-2xl bg-brand py-4 text-sm font-bold text-white shadow-button transition hover:-translate-y-0.5 hover:bg-brand-dark"
            >
              {scheduled ? (
                <>
                  <Icon name="check" className="size-4" /> Pickup scheduled
                </>
              ) : (
                <>
                  Continue to schedule <Icon name="chevron" className="size-4" />
                </>
              )}
            </button>
            <p className="mt-4 text-center text-xs text-muted">Free pickup and delivery on orders over ₱500</p>
          </aside>
        </div>
      )}
    </div>
  )
}

/* =========================================================================
   MAIN APP ROUTER / SHELL
   ========================================================================= */
export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null)
  const [authError, setAuthError] = useState("")
  const [isLoading, setIsLoading] = useState(true)
  const [isSigningOut, setIsSigningOut] = useState(false)

  useEffect(() => {
    let active = true

    getCurrentUser()
      .then((currentUser) => {
        if (!active) return
        if (!currentUser) {
          window.location.assign("/login.html")
          return
        }
        setUser(currentUser)
      })
      .catch((error: unknown) => {
        if (!active) return
        setAuthError(getApiErrorMessage(error))
      })
      .finally(() => {
        if (active) setIsLoading(false)
      })

    return () => {
      active = false
    }
  }, [])

  async function handleLogout() {
    setAuthError("")
    setIsSigningOut(true)

    try {
      await logout()
      window.location.assign("/login.html")
    } catch (error) {
      setAuthError(getApiErrorMessage(error))
      setIsSigningOut(false)
    }
  }

  if (isLoading) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas text-muted">
        Checking your session...
      </main>
    )
  }

  if (authError && !user) {
    return (
      <main className="grid min-h-screen place-items-center bg-canvas px-5 text-ink">
        <section className="max-w-md rounded-3xl border border-line bg-white p-7 text-center shadow-card">
          <p role="alert">{authError}</p>
          <button
            className="mt-5 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white"
            onClick={() => window.location.reload()}
          >
            Try again
          </button>
        </section>
      </main>
    )
  }

  const roleLabel =
    user?.role === "admin"
      ? "Shop Owner"
      : user?.role === "staff"
      ? "Laundry Staff"
      : "Customer"

  const roleBadgeColor =
    user?.role === "admin"
      ? "bg-amber-100 text-amber-800 border-amber-300"
      : user?.role === "staff"
      ? "bg-blue-100 text-blue-800 border-blue-300"
      : "bg-purple-100 text-purple-800 border-purple-300"

  return (
    <main className="min-h-screen bg-canvas text-ink">
      <div className="mx-auto flex min-h-screen max-w-7xl">
        <section className="min-w-0 flex-1 px-5 py-6 sm:px-8 lg:px-12 lg:py-9">
          {/* Header */}
          <header className="flex items-center justify-between border-b border-line pb-6">
            <div className="flex items-center gap-3">
              <div className="grid size-10 place-items-center rounded-2xl bg-brand text-white shadow-sm">
                <Icon name="sparkle" className="size-5" />
              </div>
              <div>
                <span className="font-display text-xl font-bold tracking-tight">SyncWash</span>
                <span
                  className={`ml-2.5 inline-block rounded-full border px-2.5 py-0.5 text-xs font-bold ${roleBadgeColor}`}
                >
                  {roleLabel}
                </span>
              </div>
            </div>

            <div className="hidden md:block text-right">
              <p className="text-xs font-semibold text-muted">{getFormattedDate()}</p>
              <h1 className="mt-0.5 font-display text-lg font-bold">
                Welcome, {user?.name}
              </h1>
            </div>

            <button
              className="flex items-center gap-3 rounded-full border border-line bg-white p-1.5 pr-3 shadow-sm transition hover:bg-red-50 hover:border-red-200 disabled:opacity-60"
              disabled={isSigningOut}
              onClick={handleLogout}
              type="button"
            >
              <span className="grid size-9 place-items-center rounded-full bg-sun text-sm font-bold">
                {user?.name
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((part) => part[0])
                  .join("")
                  .toUpperCase()}
              </span>
              <span className="hidden text-sm font-semibold sm:inline">{user?.name}</span>
              <span className="text-sm font-bold text-red-600">
                {isSigningOut ? "Signing out..." : "Sign out"}
              </span>
            </button>
          </header>

          {authError && (
            <p className="mt-4 text-sm font-medium text-red-700" role="alert">
              {authError}
            </p>
          )}

          {/* Render role-specific dashboard */}
          {user?.role === "admin" && <OwnerDashboard user={user} />}
          {user?.role === "staff" && <StaffDashboard user={user} />}
          {user?.role === "customer" && <CustomerDashboardView user={user} />}
        </section>
      </div>
    </main>
  )
}
