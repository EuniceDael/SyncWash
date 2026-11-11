import { useEffect, useRef, useState } from "react"
import {
  AuthUser,
  Complaint,
  ComplaintMessage,
  LaundryOrder,
  createComplaint,
  getApiErrorMessage,
  getComplaintThread,
  getComplaints,
  sendComplaintMessage,
} from "../lib/auth"

type CustomerComplaintsChatProps = {
  user: AuthUser
  orders: LaundryOrder[]
  onClose?: () => void
}

const MISSING_ITEM_TEMPLATES = [
  { label: "👕 Missing Shirt(s)", subject: "Missing Shirt(s)", prompt: "Hi, I noticed that some of my shirts are missing from my laundry: " },
  { label: "👖 Missing Pants/Bottoms", subject: "Missing Pants/Bottoms", prompt: "Hello, I think my pants/trousers were not included in my bag: " },
  { label: "🧦 Missing Small Items", subject: "Missing Undergarments/Socks", prompt: "Hi staff, I am missing smaller items/socks from my recent order: " },
  { label: "🧺 Incomplete Laundry Bag", subject: "Incomplete Bag Items", prompt: "Hello, my laundry bag feels lighter and seems to be missing items: " },
]

export default function CustomerComplaintsChat({
  user,
  orders,
  onClose,
}: CustomerComplaintsChatProps) {
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [selectedComplaintId, setSelectedComplaintId] = useState<number | null>(null)
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null)
  const [isLoading, setIsLoading] = useState(true)
  const [isSending, setIsSending] = useState(false)
  const [errorMsg, setErrorMsg] = useState("")

  // New Complaint Form
  const [isCreatingNew, setIsCreatingNew] = useState(false)
  const [formSubject, setFormSubject] = useState("Missing Shirt(s)")
  const [formOrderId, setFormOrderId] = useState<number | "">(orders[0]?.id || "")
  const [formMessage, setFormMessage] = useState("")

  // Chat message input
  const [chatInput, setChatInput] = useState("")
  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  // Initial load
  useEffect(() => {
    loadComplaints()
  }, [])

  // Auto-scroll to bottom of messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" })
  }, [activeComplaint?.messages])

  // Polling active thread every 4 seconds
  useEffect(() => {
    if (!selectedComplaintId) return

    loadThread(selectedComplaintId, true)

    const interval = setInterval(() => {
      loadThread(selectedComplaintId, true)
    }, 4000)

    return () => clearInterval(interval)
  }, [selectedComplaintId])

  async function loadComplaints() {
    try {
      const data = await getComplaints()
      setComplaints(data)
      if (data.length > 0 && selectedComplaintId === null && !isCreatingNew) {
        setSelectedComplaintId(data[0].id)
      } else if (data.length === 0) {
        setIsCreatingNew(true)
      }
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err))
    } finally {
      setIsLoading(false)
    }
  }

  async function loadThread(id: number, silent = false) {
    if (!silent) setIsLoading(true)
    try {
      const thread = await getComplaintThread(id)
      setActiveComplaint(thread)
    } catch (err) {
      if (!silent) setErrorMsg(getApiErrorMessage(err))
    } finally {
      if (!silent) setIsLoading(false)
    }
  }

  function handleSelectComplaint(id: number) {
    setIsCreatingNew(false)
    setSelectedComplaintId(id)
    loadThread(id)
  }

  function handleStartNew() {
    setIsCreatingNew(true)
    setSelectedComplaintId(null)
    setActiveComplaint(null)
    setFormSubject("Missing Shirt(s)")
    setFormOrderId(orders[0]?.id || "")
    setFormMessage("Hi, I received my laundry but 1 or more shirts seem to be missing. Could you please check your folding or drying racks?")
  }

  function applyTemplate(tpl: typeof MISSING_ITEM_TEMPLATES[0]) {
    setFormSubject(tpl.subject)
    setFormMessage(tpl.prompt)
  }

  async function handleCreateSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!formMessage.trim()) return

    setIsSending(true)
    setErrorMsg("")
    try {
      const created = await createComplaint({
        order_id: formOrderId ? Number(formOrderId) : null,
        subject: formSubject,
        message: formMessage.trim(),
      })
      await loadComplaints()
      setIsCreatingNew(false)
      setSelectedComplaintId(created.id)
      setActiveComplaint(created)
      setFormMessage("")
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err))
    } finally {
      setIsSending(false)
    }
  }

  async function handleSendMessage(e: React.FormEvent) {
    e.preventDefault()
    if (!chatInput.trim() || !selectedComplaintId || isSending) return

    const msgText = chatInput.trim()
    setChatInput("")
    setIsSending(true)

    try {
      const sentMsg = await sendComplaintMessage(selectedComplaintId, msgText)
      setActiveComplaint((prev) =>
        prev
          ? {
              ...prev,
              messages: [...(prev.messages || []), sentMsg],
            }
          : null
      )
    } catch (err) {
      setErrorMsg(getApiErrorMessage(err))
    } finally {
      setIsSending(false)
    }
  }

  return (
    <div className="overflow-hidden rounded-4xl border border-line bg-white shadow-card">
      {/* Top Banner / Header */}
      <div className="flex flex-wrap items-center justify-between border-b border-line bg-gradient-to-r from-purple-50 via-indigo-50/50 to-white px-6 py-4 sm:px-8">
        <div className="flex items-center gap-3">
          <div className="grid size-10 place-items-center rounded-2xl bg-brand text-white shadow-sm">
            <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
            </svg>
          </div>
          <div>
            <h3 className="font-display text-lg font-bold text-ink">
              Staff Support & Missing Items Chatbox
            </h3>
            <p className="text-xs text-muted">
              Report missing clothes or raise inquiries directly to the laundry staff on duty
            </p>
          </div>
        </div>

        <div className="mt-2 flex items-center gap-2 sm:mt-0">
          <button
            onClick={handleStartNew}
            className={`rounded-2xl px-4 py-2 text-xs font-bold transition ${
              isCreatingNew
                ? "bg-brand text-white shadow-button"
                : "border border-line bg-white text-ink hover:bg-slate-50"
            }`}
          >
            + Report Missing Items
          </button>
          {onClose && (
            <button
              onClick={onClose}
              className="grid size-8 place-items-center rounded-full bg-slate-100 text-slate-500 hover:bg-slate-200"
              title="Close chatbox"
            >
              ✕
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="border-b border-red-100 bg-red-50 px-6 py-2.5 text-xs font-semibold text-red-700">
          {errorMsg}
        </div>
      )}

      {/* Main Grid: Left Conversation List, Right Chat Panel */}
      <div className="grid min-h-[480px] md:grid-cols-[280px_1fr] lg:grid-cols-[320px_1fr]">
        {/* Left Side: Threads list */}
        <aside className="border-b border-line md:border-b-0 md:border-r">
          <div className="border-b border-line/60 bg-slate-50/60 p-3 px-4">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">
              Your Reports ({complaints.length})
            </span>
          </div>

          <div className="max-h-[500px] divide-y divide-line/60 overflow-y-auto">
            {complaints.length === 0 ? (
              <div className="p-6 text-center text-xs text-muted">
                <p>No complaints filed yet.</p>
                <p className="mt-1">Have missing shirts or laundry issues? Click "+ Report Missing Items" above.</p>
              </div>
            ) : (
              complaints.map((c) => {
                const isSelected = selectedComplaintId === c.id && !isCreatingNew
                const lastMsg = c.messages?.[0] || null

                return (
                  <button
                    key={c.id}
                    onClick={() => handleSelectComplaint(c.id)}
                    className={`flex w-full flex-col gap-1 p-4 text-left transition ${
                      isSelected
                        ? "bg-brand-soft/30 border-l-4 border-l-brand"
                        : "hover:bg-slate-50"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-display text-xs font-bold text-ink line-clamp-1">
                        {c.subject}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                          c.status === "resolved"
                            ? "bg-emerald-100 text-emerald-800"
                            : c.status === "in_review"
                            ? "bg-blue-100 text-blue-800"
                            : "bg-amber-100 text-amber-800"
                        }`}
                      >
                        {c.status.replace("_", " ")}
                      </span>
                    </div>

                    {c.order && (
                      <span className="text-[11px] font-medium text-brand">
                        Order #{c.order.order_number}
                      </span>
                    )}

                    {lastMsg && (
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted">
                        <strong className="text-slate-700">{lastMsg.sender_name}:</strong> {lastMsg.message}
                      </p>
                    )}

                    <span className="mt-1 text-[10px] text-slate-400">
                      {new Date(c.updated_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })} ·{" "}
                      {new Date(c.updated_at).toLocaleDateString()}
                    </span>
                  </button>
                )
              })
            )}
          </div>
        </aside>

        {/* Right Side: Chatbox or New Report Form */}
        <section className="flex flex-col bg-white">
          {isCreatingNew ? (
            /* New Complaint / Report Form */
            <div className="flex-1 p-6 sm:p-8">
              <div className="max-w-xl">
                <span className="text-xs font-bold uppercase tracking-wider text-brand">
                  New Incident Report
                </span>
                <h4 className="mt-1 font-display text-xl font-bold">
                  Report Missing Shirts or Clothes
                </h4>
                <p className="mt-1 text-xs text-muted">
                  Let our laundry staff know what item is missing so they can locate it immediately.
                </p>

                {/* Quick Templates */}
                <div className="mt-4">
                  <label className="text-xs font-bold uppercase tracking-wider text-muted">
                    Quick Topic Preset
                  </label>
                  <div className="mt-2 flex flex-wrap gap-2">
                    {MISSING_ITEM_TEMPLATES.map((tpl) => (
                      <button
                        type="button"
                        key={tpl.subject}
                        onClick={() => applyTemplate(tpl)}
                        className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                          formSubject === tpl.subject
                            ? "border-brand bg-brand-soft text-brand font-bold"
                            : "border-line bg-white text-slate-700 hover:bg-slate-50"
                        }`}
                      >
                        {tpl.label}
                      </button>
                    ))}
                  </div>
                </div>

                <form onSubmit={handleCreateSubmit} className="mt-5 space-y-4">
                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted">
                      Subject / Title *
                    </label>
                    <input
                      className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      value={formSubject}
                      onChange={(e) => setFormSubject(e.target.value)}
                      required
                      placeholder="e.g. Missing 2 White Polo Shirts"
                    />
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted">
                      Related Laundry Order
                    </label>
                    <select
                      className="mt-1.5 w-full rounded-2xl border border-line bg-white px-4 py-3 text-sm outline-none focus:border-brand"
                      value={formOrderId}
                      onChange={(e) => setFormOrderId(e.target.value ? Number(e.target.value) : "")}
                    >
                      <option value="">No specific order / General inquiry</option>
                      {orders.map((o) => (
                        <option key={o.id} value={o.id}>
                          Order #{o.order_number} ({o.services?.length
                            ? o.services.map((service) => service.name).join(" + ")
                            : o.service?.name}{o.addons?.length
                              ? ` · ${o.addons.map((addon) => `${addon.name} (${addon.pivot?.quantity ?? 1} pcs)`).join(", ")}`
                              : ""} · {o.status.toUpperCase()})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-xs font-bold uppercase tracking-wider text-muted">
                      Details / Description of Missing Items *
                    </label>
                    <textarea
                      rows={4}
                      className="mt-1.5 w-full rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                      value={formMessage}
                      onChange={(e) => setFormMessage(e.target.value)}
                      required
                      placeholder="Please describe the missing items (quantity, colors, brands, or distinguishing marks)..."
                    />
                  </div>

                  <div className="flex items-center justify-end gap-3 pt-2">
                    {complaints.length > 0 && (
                      <button
                        type="button"
                        onClick={() => {
                          setIsCreatingNew(false)
                          if (complaints[0]) handleSelectComplaint(complaints[0].id)
                        }}
                        className="rounded-2xl border border-line px-5 py-2.5 text-xs font-bold"
                      >
                        Cancel
                      </button>
                    )}
                    <button
                      type="submit"
                      disabled={isSending}
                      className="rounded-2xl bg-brand px-6 py-2.5 text-xs font-bold text-white shadow-button hover:bg-brand-dark disabled:opacity-60"
                    >
                      {isSending ? "Submitting..." : "Send Complaint to Staff"}
                    </button>
                  </div>
                </form>
              </div>
            </div>
          ) : activeComplaint ? (
            /* Active Chat Thread */
            <div className="flex h-full flex-col">
              {/* Chat Header */}
              <div className="flex flex-wrap items-center justify-between border-b border-line px-6 py-3.5 bg-slate-50/50">
                <div>
                  <div className="flex items-center gap-2">
                    <h4 className="font-display text-base font-bold text-ink">
                      {activeComplaint.subject}
                    </h4>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                        activeComplaint.status === "resolved"
                          ? "bg-emerald-100 text-emerald-800"
                          : activeComplaint.status === "in_review"
                          ? "bg-blue-100 text-blue-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {activeComplaint.status.replace("_", " ")}
                    </span>
                  </div>

                  {activeComplaint.order && (
                    <p className="mt-0.5 text-xs text-muted">
                      Order: <strong className="text-brand">#{activeComplaint.order.order_number}</strong> · Status: {activeComplaint.order.status}
                    </p>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs text-muted">
                  <span className="size-2 rounded-full bg-emerald-500 animate-pulse" />
                  Staff Direct Channel
                </div>
              </div>

              {/* Chat Message Stream */}
              <div className="flex-1 space-y-3 overflow-y-auto p-5 sm:p-6 max-h-[380px]">
                {activeComplaint.messages?.map((msg: ComplaintMessage) => {
                  const isMe = msg.sender_id === user.id

                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}
                    >
                      <div className="flex items-center gap-1.5 px-1 pb-1 text-[11px] text-muted">
                        <span className="font-bold text-slate-700">
                          {isMe ? "You" : `👔 ${msg.sender_name} (${msg.sender_role})`}
                        </span>
                        <span>·</span>
                        <span>
                          {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>

                      <div
                        className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm shadow-sm leading-relaxed sm:max-w-[75%] ${
                          isMe
                            ? "rounded-tr-sm bg-brand text-white"
                            : "rounded-tl-sm border border-line bg-slate-100 text-ink"
                        }`}
                      >
                        <p className="whitespace-pre-wrap">{msg.message}</p>
                      </div>
                    </div>
                  )
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Chat Input Bar */}
              <form
                onSubmit={handleSendMessage}
                className="border-t border-line bg-white p-4"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={chatInput}
                    onChange={(e) => setChatInput(e.target.value)}
                    placeholder="Type your message to the staff..."
                    disabled={isSending}
                    className="flex-1 rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                  />
                  <button
                    type="submit"
                    disabled={!chatInput.trim() || isSending}
                    className="flex items-center gap-1 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark disabled:opacity-50"
                  >
                    <span>Send</span>
                    <svg className="size-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <line x1="22" y1="2" x2="11" y2="13" />
                      <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                  </button>
                </div>
              </form>
            </div>
          ) : (
            <div className="grid flex-1 place-items-center p-8 text-center text-sm text-muted">
              <div>
                <p>Select a complaint conversation on the left, or</p>
                <button
                  onClick={handleStartNew}
                  className="mt-2 font-bold text-brand hover:underline"
                >
                  Report Missing Shirts / Create New Inquiry →
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
