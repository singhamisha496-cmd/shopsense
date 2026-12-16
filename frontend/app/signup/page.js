"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export default function SignupPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    name: "",
    email: "",
    password: "",
    role: "customer",
  });
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState(false);

  function handleChange(event) {
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setLoading(true);
    setMessage("");
    setError(false);

    try {
      const response = await fetch(`${API}/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await response.json();

      if (!response.ok) {
        throw new Error(
          typeof data.detail === "string"
            ? data.detail
            : "Please check your details and try again."
        );
      }

      setMessage("Account created successfully! Redirecting to login...");
      setTimeout(() => router.push("/login"), 1200);
    } catch (err) {
      setError(true);
      setMessage(err.message || "Cannot connect to the server. Check your backend.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="relative flex min-h-screen items-center justify-center overflow-hidden bg-gradient-to-br from-[#d9fbf5] via-[#eafcfb] to-[#d8f3f5] px-4 py-10 text-slate-800">
      <div className="pointer-events-none absolute -left-24 -top-24 h-72 w-72 rounded-full bg-white/50 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-28 -right-20 h-80 w-80 rounded-full bg-teal-200/40 blur-3xl" />

      <section className="relative w-full max-w-[480px] rounded-[28px] border border-white/80 bg-white/95 p-7 shadow-[0_24px_80px_rgba(15,118,110,0.14)] sm:p-10">
        <div className="mb-7 text-center">
          <div className="mx-auto mb-3 flex h-14 w-14 items-center justify-center rounded-2xl bg-gradient-to-br from-teal-400 to-cyan-500 text-3xl font-black text-white shadow-lg shadow-teal-200">S</div>
          <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">Shop<span className="text-teal-500">Sense</span></h1>
          <p className="mt-1 text-xs font-semibold tracking-[0.18em] text-slate-400">MULTI-VENDOR E-COMMERCE PLATFORM</p>
          <h2 className="mt-5 text-lg font-bold text-slate-800">Create your account</h2>
          <p className="mt-1 text-sm text-slate-500">Join ShopSense and get started</p>
        </div>

        {message && (
          <div role="alert" className={`mb-5 rounded-xl border px-4 py-3 text-sm ${error ? "border-red-200 bg-red-50 text-red-700" : "border-emerald-200 bg-emerald-50 text-emerald-700"}`}>
            {message}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label htmlFor="role" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Account type</label>
            <select id="role" name="role" value={form.role} onChange={handleChange} className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-700 outline-none transition focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-50">
              <option value="customer">Customer</option>
              <option value="vendor">Vendor</option>
            </select>
          </div>

          <div>
            <label htmlFor="name" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Full name</label>
            <input id="name" name="name" value={form.name} onChange={handleChange} required minLength={2} maxLength={100} autoComplete="name" placeholder="Enter your full name" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-50" />
          </div>

          <div>
            <label htmlFor="email" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Email address</label>
            <input id="email" name="email" type="email" value={form.email} onChange={handleChange} required autoComplete="email" placeholder="you@example.com" className="w-full rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 text-sm text-slate-800 outline-none transition placeholder:text-slate-400 focus:border-teal-400 focus:bg-white focus:ring-4 focus:ring-teal-50" />
          </div>

          <div>
            <label htmlFor="password" className="mb-2 block text-xs font-bold uppercase tracking-wider text-slate-500">Password</label>
            <div className="flex items-center rounded-xl border border-slate-200 bg-slate-50 px-4 transition focus-within:border-teal-400 focus-within:bg-white focus-within:ring-4 focus-within:ring-teal-50">
              <input id="password" name="password" type={showPassword ? "text" : "password"} value={form.password} onChange={handleChange} required minLength={8} maxLength={128} autoComplete="new-password" placeholder="At least 8 characters" className="w-full bg-transparent py-3.5 text-sm text-slate-800 outline-none placeholder:text-slate-400" />
              <button type="button" onClick={() => setShowPassword((value) => !value)} className="text-xs font-semibold text-teal-600">{showPassword ? "Hide" : "Show"}</button>
            </div>
          </div>

          <button type="submit" disabled={loading} className="w-full rounded-xl bg-gradient-to-r from-teal-400 to-cyan-500 px-5 py-3.5 text-sm font-bold text-white shadow-lg shadow-teal-100 transition hover:-translate-y-0.5 hover:shadow-xl disabled:cursor-wait disabled:opacity-60">
            {loading ? "Creating account..." : "Create Account →"}
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-500">
          Already have an account?{" "}
          <a href="/login" className="font-bold text-teal-600 hover:text-teal-800">Sign in</a>
        </p>
      </section>
    </main>
  );
}
