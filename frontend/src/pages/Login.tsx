import { useState, type FormEvent } from "react"

export type LoginCredentials = {
  login: string
  password: string
  remember: boolean
}

type LoginProps = {
  onSubmit: (credentials: LoginCredentials) => Promise<void>
}

/** Decorative laundry-themed background elements */
function LaundryBackground() {
  return (
    <div className="login-bg-decor" aria-hidden="true">
      {/* Washing machine – top-left */}
      <div className="login-wm login-wm-tl">
        <span className="login-wm-panel" />
        <span className="login-wm-dot" />
        <span className="login-wm-door">
          <span className="login-wm-glass" />
        </span>
      </div>

      {/* Washing machine – bottom-right */}
      <div className="login-wm login-wm-br">
        <span className="login-wm-panel" />
        <span className="login-wm-dot" />
        <span className="login-wm-door">
          <span className="login-wm-glass" />
        </span>
      </div>

      {/* Floating bubbles */}
      <span className="login-bubble" style={{ width: "3.5rem", height: "3.5rem", top: "12%", left: "8%" }} />
      <span className="login-bubble" style={{ width: "1.5rem", height: "1.5rem", top: "18%", left: "18%" }} />
      <span className="login-bubble" style={{ width: "2.2rem", height: "2.2rem", top: "8%",  left: "30%" }} />
      <span className="login-bubble" style={{ width: "1rem",   height: "1rem",   top: "22%", left: "42%" }} />
      <span className="login-bubble" style={{ width: "2.8rem", height: "2.8rem", top: "6%",  right: "22%" }} />
      <span className="login-bubble" style={{ width: "1.2rem", height: "1.2rem", top: "15%", right: "10%" }} />
      <span className="login-bubble" style={{ width: "4rem",   height: "4rem",   bottom: "14%", right: "8%" }} />
      <span className="login-bubble" style={{ width: "1.8rem", height: "1.8rem", bottom: "22%", right: "20%" }} />
      <span className="login-bubble" style={{ width: "2.5rem", height: "2.5rem", bottom: "10%", left: "14%" }} />
      <span className="login-bubble" style={{ width: "1rem",   height: "1rem",   bottom: "18%", left: "26%" }} />

      {/* Clothing line SVGs */}
      <svg className="login-clothing login-shirt-tr" viewBox="0 0 64 64" fill="none">
        <path d="M20 8 C20 8 14 12 8 14 L14 26 L20 22 L20 56 L44 56 L44 22 L50 26 L56 14 C50 12 44 8 44 8 C44 8 40 16 32 16 C24 16 20 8 20 8Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
      </svg>
      <svg className="login-clothing login-pants-bl" viewBox="0 0 64 64" fill="none">
        <path d="M10 10 L20 10 L32 38 L44 10 L54 10 L54 16 L44 16 L44 54 L38 54 L32 32 L26 54 L20 54 L20 16 L10 16 Z" stroke="currentColor" strokeWidth="3" strokeLinejoin="round"/>
      </svg>
      <svg className="login-clothing login-hanger-tc" viewBox="0 0 64 64" fill="none">
        <path d="M32 8 C32 8 28 8 28 12 C28 16 32 16 32 16" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
        <path d="M32 16 L10 40 L54 40 Z" stroke="currentColor" strokeWidth="2.5" strokeLinejoin="round"/>
        <line x1="10" y1="40" x2="10" y2="46" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
        <line x1="54" y1="40" x2="54" y2="46" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
        <line x1="8" y1="46" x2="56" y2="46" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round"/>
      </svg>

      {/* Suds blobs */}
      <svg className="login-suds login-suds-br" viewBox="0 0 120 80" fill="none">
        <ellipse cx="30" cy="55" rx="28" ry="22" fill="currentColor" opacity="0.5"/>
        <ellipse cx="62" cy="45" rx="22" ry="18" fill="currentColor" opacity="0.4"/>
        <ellipse cx="92" cy="55" rx="25" ry="20" fill="currentColor" opacity="0.5"/>
      </svg>
      <svg className="login-suds login-suds-tl" viewBox="0 0 120 80" fill="none">
        <ellipse cx="30" cy="55" rx="28" ry="22" fill="currentColor" opacity="0.5"/>
        <ellipse cx="62" cy="45" rx="22" ry="18" fill="currentColor" opacity="0.4"/>
        <ellipse cx="92" cy="55" rx="25" ry="20" fill="currentColor" opacity="0.5"/>
      </svg>
    </div>
  )
}

export default function Login({ onSubmit }: LoginProps) {
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [errorMessage, setErrorMessage] = useState("")
  const [showPassword, setShowPassword] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const formData = new FormData(event.currentTarget)
    setErrorMessage("")
    setIsSubmitting(true)

    void onSubmit({
      login: String(formData.get("login")),
      password: String(formData.get("password")),
      remember: formData.get("remember") === "on",
    })
      .catch((error: unknown) => {
        setErrorMessage(
          error instanceof Error ? error.message : "Unable to sign in. Please try again."
        )
      })
      .finally(() => setIsSubmitting(false))
  }

  return (
    <main className="login-page">
      <LaundryBackground />

      <section className="login-card">
        {/* Logo badge */}
        <div className="mx-auto grid size-12 place-items-center rounded-2xl bg-brand text-white">
          <svg
            className="size-6"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="m12 3 1.2 3.8L17 8l-3.8 1.2L12 13l-1.2-3.8L7 8l3.8-1.2L12 3Z" />
            <path d="m18 14 .7 2.3L21 17l-2.3.7L18 20l-.7-2.3L15 17l2.3-.7L18 14Z" />
          </svg>
        </div>

        {/* Heading */}
        <div className="mt-6 text-center">
          <p className="font-display text-xl font-bold">SyncWash</p>
          <h1 className="mt-5 font-display text-3xl font-bold tracking-tight">
            Welcome back
          </h1>
          <p className="mt-2 text-sm text-muted">
            Sign in to manage or track your laundry orders.
          </p>
        </div>

        {/* Form */}
        <form className="mt-8 space-y-5" onSubmit={handleSubmit}>
          <label className="block text-sm font-semibold" htmlFor="login-field">
            Username or Phone number
            <input
              autoComplete="username"
              className="mt-2 w-full rounded-2xl border border-line px-4 py-3.5 font-normal outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
              id="login-field"
              name="login"
              placeholder="e.g. OwnerDirk, StaffJames, or 09XXXXXXXXX"
              required
              type="text"
            />
          </label>

          <label className="block text-sm font-semibold" htmlFor="login-password">
            Password
            <div className="relative mt-2">
              <input
                autoComplete="current-password"
                className="w-full rounded-2xl border border-line px-4 py-3.5 pr-12 font-normal outline-none transition focus:border-brand focus:ring-2 focus:ring-brand/15"
                id="login-password"
                name="password"
                placeholder="Enter your password"
                required
                type={showPassword ? "text" : "password"}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3.5 top-1/2 -translate-y-1/2 rounded-lg p-1 text-slate-400 hover:text-slate-600 focus:outline-none"
                aria-label={showPassword ? "Hide password" : "Show password"}
                title={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? (
                  <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                    <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                    <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                    <line x1="2" y1="2" x2="22" y2="22" />
                  </svg>
                ) : (
                  <svg className="size-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                    <path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                )}
              </button>
            </div>
          </label>

          <div className="flex items-center justify-between gap-4 text-sm">
            <label className="flex items-center gap-2 text-muted">
              <input className="size-4 accent-brand" name="remember" type="checkbox" />
              Remember me
            </label>
            <a className="font-semibold text-brand hover:text-brand-dark" href="#forgot-password">
              Forgot password?
            </a>
          </div>

          {errorMessage && (
            <p className="rounded-xl bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">
              {errorMessage}
            </p>
          )}

          <button
            className="w-full rounded-2xl bg-brand py-4 text-sm font-bold text-white shadow-button transition hover:bg-brand-dark focus:outline-none focus:ring-2 focus:ring-brand focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-60"
            disabled={isSubmitting}
            type="submit"
          >
            {isSubmitting ? "Signing in..." : "Sign in"}
          </button>
        </form>

        {/* Informational note for customers */}
        <div className="mt-6 border-t border-line/70 pt-5 text-center">
          <p className="text-xs leading-relaxed text-muted">
            New customer? Your account will be created by our laundry staff upon your first drop-off.
          </p>
        </div>
      </section>
    </main>
  )
}
