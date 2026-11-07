import { useEffect, useRef, useState } from "react"
import {
  AuthUser,
  Complaint,
  ComplaintMessage,
  ComplaintStatus,
  getApiErrorMessage,
  getComplaintThread,
  getComplaints,
  sendComplaintMessage,
  updateComplaintStatus,
} from "../lib/auth"

type ComplaintsManagerProps = {
  currentUser: AuthUser
}

const QUICK_REPLY_SUGGESTIONS = [
  "🔍 We are currently checking the drying and folding racks for your missing items.",
  "👕 Found your shirt(s)! They are safely placed at our front counter for pickup.",
  "🧺 We reviewed our washer logs; could you please confirm the brand or color of the clothes?",
  "✅ Issue resolved! Your items have been packed and are ready with your order.",
]

export default function ComplaintsManager({ currentUser }: ComplaintsManagerProps) {
  const [complaints, setComplaints] = useState<Complaint[]>([])
  const [selectedComplaintId, setSelectedComplaintId] = useState<number | null>(null)
  const [activeComplaint, setActiveComplaint] = useState<Complaint | null>(null)
  const [isLoading, setIsLoading] = useState(false)
  const [isSending, setIsSending] = useState(false)
  const [statusFilter, setStatusFilter] = useState<string>("all")
  const [searchQuery, setSearchQuery] = useState("")
  const [replyText, setReplyText] = useState("")
  const [alertMsg, setAlertMsg] = useState<{ text: string; isError: boolean } | null>(null)

  const messagesEndRef = useRef<HTMLDivElement | null>(null)

  // Load complaints on mount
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
    setIsLoading(true)
    try {
      const data = await getComplaints()
      setComplaints(data)
      if (data.length > 0 && selectedComplaintId === null) {
        setSelectedComplaintId(data[0].id)
        loadThread(data[0].id)
      }
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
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
      if (!silent) showAlert(getApiErrorMessage(err), true)
    } finally {
      if (!silent) setIsLoading(false)
    }
  }

  function showAlert(text: string, isError = false) {
    setAlertMsg({ text, isError })
    setTimeout(() => setAlertMsg(null), 5000)
  }

  function handleSelectComplaint(id: number) {
    setSelectedComplaintId(id)
    loadThread(id)
  }

  async function handleSendReply(e: React.FormEvent) {
    e.preventDefault()
    if (!replyText.trim() || !selectedComplaintId || isSending) return

    const text = replyText.trim()
    setReplyText("")
    setIsSending(true)

    try {
      const sentMsg = await sendComplaintMessage(selectedComplaintId, text)
      setActiveComplaint((prev) =>
        prev
          ? {
              ...prev,
              messages: [...(prev.messages || []), sentMsg],
            }
          : null
      )
      loadComplaints()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    } finally {
      setIsSending(false)
    }
  }

  async function handleStatusChange(newStatus: ComplaintStatus) {
    if (!selectedComplaintId) return
    try {
      const updated = await updateComplaintStatus(selectedComplaintId, newStatus)
      setActiveComplaint(updated)
      showAlert(`Complaint marked as "${newStatus.replace("_", " ")}"`)
      loadComplaints()
    } catch (err) {
      showAlert(getApiErrorMessage(err), true)
    }
  }

  // Filter complaints
  const filteredComplaints = complaints.filter((c) => {
    const matchesStatus = statusFilter === "all" || c.status === statusFilter
    const q = searchQuery.toLowerCase()
    const matchesQuery =
      !q ||
      c.subject.toLowerCase().includes(q) ||
      c.customer?.name.toLowerCase().includes(q) ||
      c.customer?.phone.includes(q) ||
      c.order?.order_number.toLowerCase().includes(q)
    return matchesStatus && matchesQuery
  })

  return (
    <div className="space-y-6">
      {/* Alert toast */}
      {alertMsg && (
        <div
          className={`flex items-center justify-between rounded-2xl p-4 text-sm font-semibold shadow-sm transition ${
            alertMsg.isError
              ? "border border-red-200 bg-red-50 text-red-800"
              : "border border-emerald-200 bg-emerald-50 text-emerald-800"
          }`}
        >
          <span>{alertMsg.text}</span>
          <button onClick={() => setAlertMsg(null)} className="ml-3 text-xs underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Main Container */}
      <div className="overflow-hidden rounded-4xl border border-line bg-white shadow-card">
        {/* Top Header */}
        <div className="flex flex-wrap items-center justify-between border-b border-line bg-gradient-to-r from-purple-50 via-indigo-50/40 to-white px-6 py-4 sm:px-8">
          <div>
            <div className="flex items-center gap-2">
              <span className="font-display text-lg font-bold">
                Customer Complaints & Missing Items Chatbox
              </span>
              <span className="rounded-full bg-brand-soft px-3 py-0.5 text-xs font-bold text-brand">
                {complaints.filter((c) => c.status !== "resolved").length} Active / {complaints.length} Total
              </span>
            </div>
            <p className="text-xs text-muted">
              Direct live communication channel between customers and laundry staff
            </p>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-2 sm:mt-0">
            <span className="text-xs font-bold uppercase tracking-wider text-muted">Status:</span>
            {(["all", "open", "in_review", "resolved"] as const).map((st) => (
              <button
                key={st}
                onClick={() => setStatusFilter(st)}
                className={`rounded-xl px-3 py-1.5 text-xs font-bold capitalize transition ${
                  statusFilter === st
                    ? "bg-brand text-white shadow-button"
                    : "border border-line bg-white text-slate-600 hover:bg-slate-50"
                }`}
              >
                {st.replace("_", " ")}
              </button>
            ))}
          </div>
        </div>

        {/* 2-Column Chatbox Interface */}
        <div className="grid min-h-[580px] md:grid-cols-[300px_1fr] lg:grid-cols-[340px_1fr]">
          {/* Left Panel: Conversation List & Search */}
          <aside className="border-b border-line md:border-b-0 md:border-r">
            <div className="p-3 border-b border-line/70 bg-slate-50/50">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by customer, phone, order..."
                className="w-full rounded-xl border border-line bg-white px-3.5 py-2 text-xs outline-none focus:border-brand"
              />
            </div>

            <div className="max-h-[560px] divide-y divide-line/60 overflow-y-auto">
              {filteredComplaints.length === 0 ? (
                <p className="p-8 text-center text-xs text-muted">
                  No complaints found matching criteria.
                </p>
              ) : (
                filteredComplaints.map((c) => {
                  const isSelected = selectedComplaintId === c.id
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
                          {c.customer?.name}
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

                      <p className="text-[11px] font-semibold text-brand line-clamp-1">
                        {c.subject}
                      </p>

                      <div className="flex items-center justify-between text-[11px] text-muted">
                        <span>📞 {c.customer?.phone}</span>
                        {c.order && <span>Order #{c.order.order_number}</span>}
                      </div>

                      {lastMsg && (
                        <p className="mt-1 line-clamp-2 text-xs text-slate-600">
                          <strong className="text-slate-800">{lastMsg.sender_name}:</strong> {lastMsg.message}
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

          {/* Right Panel: Live Chat thread & Action controls */}
          <section className="flex flex-col bg-white">
            {activeComplaint ? (
              <div className="flex h-full flex-col">
                {/* Active Chat Header */}
                <div className="flex flex-wrap items-center justify-between border-b border-line bg-slate-50/60 p-4 sm:px-6">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-display text-base font-bold text-ink">
                        {activeComplaint.customer?.name}
                      </h4>
                      <span className="text-xs text-muted">· {activeComplaint.customer?.phone}</span>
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

                    <p className="text-xs font-semibold text-brand mt-0.5">
                      Issue: {activeComplaint.subject}
                    </p>
                  </div>

                  {/* Status management buttons */}
                  <div className="mt-2 flex items-center gap-2 sm:mt-0">
                    {activeComplaint.status !== "in_review" && (
                      <button
                        onClick={() => handleStatusChange("in_review")}
                        className="rounded-xl border border-blue-200 bg-blue-50 px-3 py-1.5 text-xs font-bold text-blue-700 hover:bg-blue-100"
                      >
                        Mark In Review
                      </button>
                    )}

                    {activeComplaint.status !== "resolved" ? (
                      <button
                        onClick={() => handleStatusChange("resolved")}
                        className="rounded-xl bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white shadow-sm hover:bg-emerald-700"
                      >
                        ✓ Mark as Resolved
                      </button>
                    ) : (
                      <button
                        onClick={() => handleStatusChange("open")}
                        className="rounded-xl border border-line px-3 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-100"
                      >
                        Re-open Case
                      </button>
                    )}
                  </div>
                </div>

                {/* Linked Order Reference Card */}
                {activeComplaint.order && (
                  <div className="mx-6 mt-3 flex items-center justify-between rounded-2xl border border-line bg-canvas p-3 text-xs">
                    <div>
                      <span className="font-bold text-slate-800">Linked Laundry Order: </span>
                      <span className="font-display font-bold text-brand">
                        #{activeComplaint.order.order_number}
                      </span>
                      <span className="ml-2 text-muted">
                        · Weight: {activeComplaint.order.weight_kg ?? "?"} kg
                      </span>
                    </div>
                    <span className="rounded-full bg-slate-200 px-2 py-0.5 font-bold uppercase text-[10px]">
                      {activeComplaint.order.status}
                    </span>
                  </div>
                )}

                {/* Chat Stream */}
                <div className="flex-1 space-y-3 overflow-y-auto p-5 sm:p-6 max-h-[360px]">
                  {activeComplaint.messages?.map((msg: ComplaintMessage) => {
                    const isStaff = msg.sender_role === "staff" || msg.sender_role === "admin"

                    return (
                      <div
                        key={msg.id}
                        className={`flex flex-col ${isStaff ? "items-end" : "items-start"}`}
                      >
                        <div className="flex items-center gap-1.5 px-1 pb-1 text-[11px] text-muted">
                          <span className="font-bold text-slate-700">
                            {isStaff ? `👔 ${msg.sender_name} (${msg.sender_role})` : `👤 ${msg.sender_name}`}
                          </span>
                          <span>·</span>
                          <span>
                            {new Date(msg.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                          </span>
                        </div>

                        <div
                          className={`max-w-[85%] rounded-3xl px-4 py-3 text-sm shadow-sm leading-relaxed sm:max-w-[75%] ${
                            isStaff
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

                {/* Quick Reply Suggestions */}
                <div className="border-t border-line/60 bg-slate-50/50 p-2 px-4">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted">
                    Quick Staff Reply Suggestions:
                  </span>
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {QUICK_REPLY_SUGGESTIONS.map((sug, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => setReplyText(sug)}
                        className="rounded-lg border border-line bg-white px-2.5 py-1 text-[11px] text-slate-700 hover:bg-purple-50 hover:border-purple-200 line-clamp-1 max-w-[320px] text-left"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Reply Form */}
                <form
                  onSubmit={handleSendReply}
                  className="border-t border-line bg-white p-4"
                >
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Type a direct reply to the customer..."
                      disabled={isSending}
                      className="flex-1 rounded-2xl border border-line px-4 py-3 text-sm outline-none focus:border-brand focus:ring-2 focus:ring-brand/15"
                    />
                    <button
                      type="submit"
                      disabled={!replyText.trim() || isSending}
                      className="flex items-center gap-1 rounded-2xl bg-brand px-5 py-3 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark disabled:opacity-50"
                    >
                      <span>Send Reply</span>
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
                <p>Select a customer complaint conversation from the left to begin chatting.</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  )
}
