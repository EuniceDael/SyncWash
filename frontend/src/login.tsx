import { StrictMode } from "react"
import { createRoot } from "react-dom/client"
import Login from "./pages/Login"
import { getApiErrorMessage, login } from "./lib/auth"
import "./index.css"

function getDashboardUrl(role: string): string {
  switch (role) {
    case "admin":
      return "/owner_dashboard.html"
    case "staff":
      return "/staff_dashboard.html"
    default:
      return "/customer_dashboard.html"
  }
}

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Login
      onSubmit={async ({ login: loginInput, password, remember }) => {
        try {
          const user = await login(loginInput, password, remember)
          window.location.assign(getDashboardUrl(user.role))
        } catch (error) {
          throw new Error(getApiErrorMessage(error))
        }
      }}
    />
  </StrictMode>,
)
