import axios from "axios"

export type UserRole = "admin" | "staff" | "customer"

export type OrderStatus =
  | "received"
  | "washing"
  | "rinsing"
  | "spinning"
  | "drying"
  | "folding"
  | "done"
  | "picked_up"

export type AuthUser = {
  id: number
  name: string
  phone: string
  role: UserRole
  address?: string
  plain_password?: string
  is_active?: boolean
  created_at?: string
  handled_orders_count?: number
  customer_orders_count?: number
  customer_orders_sum_total_amount?: string | number
  customer_orders?: LaundryOrder[]
  customer_notifications?: CustomerNotification[]
  total_spent?: number
  orders_count?: number
}

export type LaundryService = {
  id: number
  name: string
  price_per_kg: number
  flat_rate: number
  is_active?: boolean
  type: "service" | "addon"
}

export type OrderStatusLog = {
  id: number
  order_id: number
  status: OrderStatus
  changed_by: number
  created_at: string
  changer?: { id: number; name: string }
}

export type CustomerNotification = {
  id: number
  order_id: number
  customer_id: number
  phone: string
  message: string
  status: "pending" | "sent" | "failed"
  sent_at: string | null
  created_at: string
}

export type LaundryOrder = {
  id: number
  order_number: string
  customer_id: number
  handled_by: number
  service_id: number
  weight_kg: number | null
  pricing_mode: "flat" | "per_kg"
  total_amount: number
  status: OrderStatus
  notes: string | null
  picked_up_at: string | null
  created_at: string
  customer?: { id: number; name: string; phone: string; address?: string }
  service?: { id: number; name: string; price_per_kg: number; flat_rate: number }
  services?: LaundryService[]
  addons?: (LaundryService & { pivot?: { quantity: number } })[]
  handler?: { id: number; name: string }
  status_logs?: OrderStatusLog[]
  notifications?: CustomerNotification[]
}

export type SalesSummary = {
  total_revenue: number
  total_orders: number
  today_sales: number
  today_orders: number
  this_week_sales: number
  this_month_sales: number
  this_month_orders: number
  sales_by_service: {
    id: number
    name: string
    price_per_kg: number
    flat_rate: number
    orders_count: number
    total_sales: number
  }[]
  status_breakdown: {
    status: OrderStatus
    count: number
    total: number
  }[]
  recent_orders: LaundryOrder[]
}

export type ComplaintStatus = "open" | "in_review" | "resolved"

export type ComplaintMessage = {
  id: number
  complaint_id: number
  sender_id: number
  sender_name: string
  sender_role: "customer" | "staff" | "admin"
  message: string
  is_read: boolean
  created_at: string
}

export type Complaint = {
  id: number
  customer_id: number
  order_id?: number | null
  subject: string
  status: ComplaintStatus
  resolved_by?: number | null
  resolved_at?: string | null
  created_at: string
  updated_at: string
  customer?: { id: number; name: string; phone: string }
  order?: {
    id: number
    order_number: string
    status: string
    weight_kg?: number
    total_amount?: string | number
    created_at?: string
  }
  resolver?: { id: number; name: string }
  messages?: ComplaintMessage[]
  messages_count?: number
}

type LoginResponse = {
  token: string
  user: AuthUser
}

const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || "http://127.0.0.1:8000/api",
  headers: {
    Accept: "application/json",
  },
})

function getToken() {
  return sessionStorage.getItem("syncwash_token") || localStorage.getItem("syncwash_token")
}

function clearToken() {
  sessionStorage.removeItem("syncwash_token")
  localStorage.removeItem("syncwash_token")
}

export function getApiErrorMessage(error: unknown) {
  if (axios.isAxiosError<{ message?: string; errors?: Record<string, string[]> }>(error)) {
    const data = error.response?.data
    if (data?.errors) {
      const firstField = Object.values(data.errors)[0]
      if (firstField && firstField.length > 0) return firstField[0]
    }
    return data?.message || "Unable to connect to the server. Please check your credentials."
  }
  return "Something went wrong. Please try again."
}

/** Login accepting either username (name) or phone number */
export async function login(loginInput: string, password: string, remember: boolean) {
  const { data } = await api.post<LoginResponse>("/login", {
    login: loginInput,
    password,
  })

  clearToken()
  const storage = remember ? localStorage : sessionStorage
  storage.setItem("syncwash_token", data.token)

  return data.user
}

/** Staff & Admin: Fetch customers list */
export async function getCustomers(search?: string) {
  const token = getToken()
  const { data } = await api.get<AuthUser[]>("/customers", {
    params: search ? { search } : {},
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Staff & Admin: Fetch individual customer profile with full history */
export async function getCustomerProfile(customerId: number) {
  const token = getToken()
  const { data } = await api.get<AuthUser>(`/customers/${customerId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Staff & Admin: Register a new customer */
export async function createCustomer(name: string, phone: string, address?: string, password?: string) {
  const token = getToken()
  const { data } = await api.post<AuthUser>(
    "/customers",
    { name, phone, address: address || undefined, password: password || undefined },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

/** Staff & Admin: Update existing customer details */
export async function updateCustomer(
  customerId: number,
  payload: { name: string; phone: string; address?: string; password?: string }
) {
  const token = getToken()
  const { data } = await api.patch<AuthUser>(`/customers/${customerId}`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Staff & Admin: Delete customer account and order records */
export async function deleteCustomer(customerId: number) {
  const token = getToken()
  const { data } = await api.delete<{ message: string }>(`/customers/${customerId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Services API */
export async function getServices() {
  const token = getToken()
  const { data } = await api.get<LaundryService[]>("/services", {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

export async function updateServiceRates(
  serviceId: number,
  rates: { price_per_kg: number; flat_rate: number },
) {
  const token = getToken()
  const { data } = await api.patch<LaundryService>(
    `/services/${serviceId}/rate`,
    rates,
    { headers: { Authorization: `Bearer ${token}` } },
  )
  return data
}

/** Orders API: Fetch list */
export async function getOrders(params?: {
  status?: string
  search?: string
  customer_id?: number
}) {
  const token = getToken()
  const { data } = await api.get<{ data: LaundryOrder[] }>("/orders", {
    params,
    headers: { Authorization: `Bearer ${token}` },
  })
  return data.data || []
}

/** Orders API: Create new order */
export async function createOrder(payload: {
  customer_id: number
  service_ids: number[]
  addons?: { service_id: number; quantity: number }[]
  pricing_mode: "flat" | "per_kg"
  weight_kg: number | null
  notes?: string
}) {
  const token = getToken()
  const { data } = await api.post<LaundryOrder>("/orders", payload, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Orders API: Advance order through its next processing stage */
export async function updateOrderStatus(orderId: number, status: OrderStatus) {
  const token = getToken()
  const { data } = await api.patch<LaundryOrder>(
    `/orders/${orderId}/status`,
    { status },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

/** Orders API: Manually edit the current order status */
export async function editOrderStatus(orderId: number, status: OrderStatus) {
  const token = getToken()
  const { data } = await api.patch<LaundryOrder>(
    `/orders/${orderId}/status/edit`,
    { status },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

/** Owner API: Comprehensive Sales Tracking Summary */
export async function getOwnerSalesSummary() {
  const token = getToken()
  const { data } = await api.get<SalesSummary>("/owner/sales-summary", {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Owner API: Fetch staff list */
export async function getStaff() {
  const token = getToken()
  const { data } = await api.get<AuthUser[]>("/staff", {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Owner API: Create new staff account */
export async function createStaff(name: string, phone: string, password: string) {
  const token = getToken()
  const { data } = await api.post<AuthUser>(
    "/staff",
    { name, phone, password },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

/** Owner API: Update existing staff account */
export async function updateStaff(
  staffId: number,
  payload: { name: string; phone: string; password?: string; is_active?: boolean }
) {
  const token = getToken()
  const { data } = await api.patch<AuthUser>(`/staff/${staffId}`, payload, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Owner API: Toggle staff active status */
export async function toggleStaffActive(staffId: number, is_active: boolean) {
  const token = getToken()
  const { data } = await api.patch<{ id: number; name: string; phone: string; is_active: boolean }>(
    `/staff/${staffId}/active`,
    { is_active },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

/** Owner API: Delete staff account */
export async function deleteStaff(staffId: number) {
  const token = getToken()
  const { data } = await api.delete<{ message: string }>(`/staff/${staffId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

export async function getCurrentUser() {
  const token = getToken()
  if (!token) return null

  try {
    const { data } = await api.get<AuthUser>("/me", {
      headers: { Authorization: `Bearer ${token}` },
    })
    return data
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 401) {
      clearToken()
      return null
    }
    throw error
  }
}

export async function logout() {
  const token = getToken()
  if (!token) {
    clearToken()
    return
  }

  try {
    await api.post("/logout", {}, { headers: { Authorization: `Bearer ${token}` } })
  } catch (error) {
    if (!axios.isAxiosError(error) || error.response?.status !== 401) {
      throw error
    }
  }

  clearToken()
}

/** Complaints API: list complaints */
export async function getComplaints(status?: string) {
  const token = getToken()
  const { data } = await api.get<Complaint[]>("/complaints", {
    params: status ? { status } : undefined,
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Complaints API: get single complaint thread with messages */
export async function getComplaintThread(id: number) {
  const token = getToken()
  const { data } = await api.get<Complaint>(`/complaints/${id}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Complaints API: submit a new complaint / issue */
export async function createComplaint(payload: {
  order_id?: number | null
  subject?: string
  message: string
}) {
  const token = getToken()
  const { data } = await api.post<Complaint>("/complaints", payload, {
    headers: { Authorization: `Bearer ${token}` },
  })
  return data
}

/** Complaints API: send a chat message inside a complaint */
export async function sendComplaintMessage(complaintId: number, message: string) {
  const token = getToken()
  const { data } = await api.post<ComplaintMessage>(
    `/complaints/${complaintId}/messages`,
    { message },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}

/** Complaints API: update complaint status */
export async function updateComplaintStatus(complaintId: number, status: ComplaintStatus) {
  const token = getToken()
  const { data } = await api.patch<Complaint>(
    `/complaints/${complaintId}/status`,
    { status },
    { headers: { Authorization: `Bearer ${token}` } }
  )
  return data
}
