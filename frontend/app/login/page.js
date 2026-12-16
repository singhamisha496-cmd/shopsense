"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const roles = [
  { id: "admin", label: "Admin", icon: "▦" },
  { id: "vendor", label: "Vendor", icon: "▣" },
  { id: "customer", label: "Customer", icon: "♙" },
];

export default function LoginPage() {
  const router = useRouter();
  const [role, setRole] = useState("admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function handleLogin(event) {
    event.preventDefault();
    setError("");
    setLoading(true);

    try {
      const response = await fetch(`${API}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          data.detail || "Login failed. Please check your email and password."
        );
      }

      if (!data.access_token || !data.user) {
        throw new Error("Invalid response received from the server.");
      }

      if (data.user.role !== role) {
        throw new Error(
          `This account is registered as a ${data.user.role}. Please select the correct account type.`
        );
      }

      localStorage.setItem("shopsense_token", data.access_token);
      localStorage.setItem("shopsense_user", JSON.stringify(data.user));

      if (data.user.role === "admin") router.push("/admin");
      else if (data.user.role === "vendor") router.push("/vendor");
      else if (data.user.role === "customer") router.push("/customer");
      else {
        localStorage.removeItem("shopsense_token");
        localStorage.removeItem("shopsense_user");
        throw new Error("Unknown account role. Please contact support.");
      }
    } catch (err) {
      setError(
        err.message || "Unable to connect to the backend. Please try again."
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-[#f6f7fb] px-4 py-10 text-slate-800">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-[#7664e8]/10 blur-3xl" />

      <section className="relative w-full max-w-[460px] rounded-[28px] border border-white/80 bg-white/95 p-7 shadow-[0_24px_80px_rgba(36,40,67,0.10)] sm:p-10">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-[#7664e8] to-[#5b4bc4] text-3xl font-black text-white shadow-lg shadow-[#7664e8]/20">
            S
          </div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
            Shop<span className="text-[#7664e8]">Sense</span>
          </h1>
          <p className="mt-1 text-xs font-semibold tracking-[0.18em] text-slate-400">
            MULTI-VENDOR E-COMMERCE PLATFORM
          </p>
          <p className="mt-4 text-sm text-slate-500">
            Sign in to continue to your workspace
          </p>
        </div>

        <div className="mb-6 grid grid-cols-3 rounded-2xl bg-slate-100 p-1.5">
          {roles.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                setRole(item.id);
                setError("");
              }}
              aria-pressed={role === item.id}
              className={`flex items-center justify-center gap-2 rounded-xl px-2 py-3 text-sm font-semibold transition-all ${
                role === item.id
                  ? "bg-gradient-to-r from-[#7664e8] to-[#5b4bc4] text-white shadow-md shadow-[#7664e8]/15"
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              <span aria-hidden="true">{item.icon}</span>
              {item.label}
            </button>
          ))}
        </div>

        <div className="mb-5 rounded-xl border border-[#e4e0ff] bg-[#f0edff] px-4 py-3 text-center text-xs text-[#5b4bc4]">
          {role === "admin" && "Administrator access for platform management and analytics."}
          {role === "vendor" && "Vendor access to products, inventory and store performance."}
          {role === "customer" && "Customer access to shopping and personalized recommendations."}
        </div>

        {error && (
          <div role="alert" className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-4">
          <div>
            <label htmlFor="email" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
              {role} email address
            </label>
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-[#7664e8] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#f0edff]">
              <span className="text-[#7664e8]" aria-hidden="true">✉</span>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                required
                autoComplete="email"
                placeholder="Enter your email address"
                className="w-full bg-transparent py-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />
            </div>
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">
              Password
            </label>
            <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-[#7664e8] focus-within:bg-white focus-within:ring-4 focus-within:ring-[#f0edff]">
              <span className="text-[#7664e8]" aria-hidden="true">▣</span>
              <input
                id="password"
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                autoComplete="current-password"
                placeholder="Enter your password"
                className="w-full bg-transparent py-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400"
              />
              <button
                type="button"
                onClick={() => setShowPassword((value) => !value)}
                className="shrink-0 text-xs font-semibold text-[#5b4bc4] hover:text-[#7664e8]"
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? "Hide" : "Show"}
              </button>
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="mt-3 w-full rounded-xl bg-gradient-to-r from-[#7664e8] to-[#5b4bc4] px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-[#7664e8]/15 transition hover:-translate-y-0.5 hover:shadow-xl hover:shadow-[#7664e8]/20 disabled:cursor-wait disabled:opacity-60"
          >
            {loading ? "Signing in..." : `Sign In as ${role[0].toUpperCase() + role.slice(1)} →`}
          </button>
        </form>

        <div className="mt-6 border-t border-slate-100 pt-5 text-center">
          <p className="text-sm text-slate-500">
            New to ShopSense?{" "}
            <a href="/signup" className="font-bold text-[#5b4bc4] hover:text-[#7664e8]">
              Create an account
            </a>
          </p>
          <p className="mt-4 text-[11px] font-medium tracking-wide text-slate-400">
            🔒 SECURE ACCESS · SHOPSENSE
          </p>
        </div>
      </section>
    </main>
  );
}
