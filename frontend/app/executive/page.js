
"use client";

import { useCallback, useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";

export default function ExecutiveDashboard() {
  const [data, setData] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [products, setProducts] = useState([]);
  const [distribution, setDistribution] = useState([]);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [sourceMode, setSourceMode] = useState("live");
  const [lastUpdated, setLastUpdated] = useState("");

  const loadDashboard = useCallback(async (mode = "live", showRefresh = false) => {
    if (showRefresh) setRefreshing(true); else setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("shopsense_token");
      const user = JSON.parse(localStorage.getItem("shopsense_user") || "null");
      if (!token || user?.role !== "admin") { window.location.href = "/login"; return; }
      const headers = { Authorization: `Bearer ${token}` };
      if (mode === "live") {
        const response = await fetch("${API}/executive/live", { headers, cache: "no-store" });
        if (!response.ok) throw new Error(response.status === 401 || response.status === 403 ? "Admin authentication failed. Please sign in again as Admin." : `Live analytics API returned ${response.status}.`);
        const live = await response.json();
        setData(live); setVendors(live.top_10_vendors || []); setProducts(live.top_10_products || []); setDistribution(live.sales_distribution || []);
      } else {
        const urls = ["/executive", "/advanced-bi/vendors", "/advanced-bi/products", "/advanced-bi/sales-distribution"];
        const responses = await Promise.all(urls.map((url) => fetch(`${API}${url}`, { headers, cache: "no-store" })));
        const failed = responses.find((response) => !response.ok);
        if (failed) throw new Error(`Synthetic analytics API returned ${failed.status}.`);
        const [summary, vendorData, productData, distributionData] = await Promise.all(responses.map((response) => response.json()));
        setData({ ...summary, source: "Synthetic CSV", dataset_type: "synthetic_test_dataset" });
        setVendors(vendorData.top_10_vendors || []); setProducts(productData.top_10_products || []); setDistribution(distributionData.sales_distribution || []);
      }
      setSourceMode(mode); setLastUpdated(new Date().toLocaleString("en-IN"));
    } catch (err) { setError(err.message || "Unable to load analytics."); setData(null); setVendors([]); setProducts([]); setDistribution([]); }
    finally { setLoading(false); setRefreshing(false); }
  }, []);

  useEffect(() => { loadDashboard("live"); }, [loadDashboard]);

  const formatCurrency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);

  const cards = data
    ? [
        {
          title: sourceMode === "live" ? "Orders & Sales Records" : "Total Transactions",
          value: data.total_transactions.toLocaleString("en-IN"),
          description: sourceMode === "live" ? "Live marketplace orders and sales" : "Transactions in test dataset",
          icon: "📦",
        },
        {
          title: "Total Revenue",
          value: formatCurrency(data.revenue),
          description: sourceMode === "live" ? "Recorded marketplace revenue" : "Total synthetic sales value",
          icon: "💰",
        },
        {
          title: "Average Sales",
          value: formatCurrency(data.average_sales),
          description: "Average per transaction",
          icon: "📊",
        },
        {
          title: "Top Vendor",
          value: sourceMode === "live" ? String(data.top_vendor || "N/A") : `Vendor ${data.top_vendor}`,
          description: "Highest aggregated sales",
          icon: "🏆",
        },
      ]
    : [];

  const chartTooltip = {
    backgroundColor: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "10px",
    color: "#0f172a",
  };

  return (
    <div style={{ minHeight: "100vh", display: "flex", background: "#F6F7FB", color: "#1e293b" }}>
  <aside style={{ position: "fixed", inset: "0 auto 0 0", width: "245px", minHeight: "100vh", display: "flex", flexDirection: "column", background: "#151B32", color: "#ffffff", zIndex: 50, overflowY: "auto" }}>
    <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
      <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500 text-2xl font-bold">S</div>
      <div><h1 className="text-xl font-bold">ShopSense</h1><p className="text-xs text-slate-400">Commerce intelligence</p></div>
    </div>
    <div className="px-4 pt-7"><p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">Workspace</p>
      <nav className="flex gap-1 overflow-x-auto md:flex-col">
        {["Dashboard","Executive Dashboard","Vendors","Products","Inventory","Warehouses","Inventory Turnover","Transactions","Analytics","Customers","Recommendations"].map((name, index) => (
          <button key={name} type="button" onClick={() => { window.location.href = name === "Executive Dashboard" ? "/executive" : "/admin"; }} className={name === "Executive Dashboard" ? "flex shrink-0 items-center gap-3 rounded-xl bg-indigo-500 px-4 py-3 text-left text-sm font-medium text-white" : "flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium text-slate-400 hover:bg-white/5 hover:text-white"}>
            <span className="w-5 text-center">{["▦","▥","♙","▣","▤","▧","⟳","↔","▥","♧","✦"][index]}</span>{name}
          </button>
        ))}
      </nav>
    </div>
    <div className="mt-auto hidden p-4 md:block"><div className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <div className="mb-3 flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" /><span className="text-xs text-slate-300">ShopSense API</span></div>
      <p className="text-xs leading-5 text-slate-400">Executive marketplace analytics and business performance.</p>
      <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-4"><div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-400/20 font-semibold text-indigo-200">AS</div><div><p className="text-sm font-semibold">Admin</p><p className="text-xs text-slate-400">Marketplace manager</p></div></div>
    </div></div>
  </aside>
  <main style={{ minWidth: 0, flex: 1, marginLeft: "245px", padding: "32px 36px", background: "#F6F7FB" }}>
      <header style={styles.header}>
        <div>
          <div style={styles.tag}>
            SHOP SENSE · BUSINESS INTELLIGENCE
          </div>
          <h1 style={styles.heading}>Executive Dashboard</h1>
          <p style={styles.subtitle}>
            Marketplace performance overview powered by transaction analytics.
          </p>
        </div>

        <div style={styles.status}>
          <span style={{ ...styles.dot, background: error ? "#f87171" : "#4ade80" }}></span>
          {error ? "Analytics API Disconnected" : `${sourceMode === "live" ? "Live MongoDB Data" : "Synthetic Test Data"} · Connected`}
        </div>
        <div style={styles.headerActions}>
          <button type="button" style={styles.actionButton} onClick={() => loadDashboard(sourceMode, true)} disabled={loading || refreshing}>
            {refreshing ? "Refreshing..." : "↻ Refresh data"}
          </button>
          <button type="button" style={styles.secondaryButton} onClick={() => loadDashboard(sourceMode === "live" ? "synthetic" : "live")} disabled={loading || refreshing}>
            {sourceMode === "live" ? "View synthetic benchmark" : "View live marketplace"}
          </button>
        </div>
      </header>

      {!loading && !error && data && (
        <div style={styles.sourceNote}>
          <strong>{sourceMode === "live" ? "LIVE MARKETPLACE DATA · MongoDB" : "SYNTHETIC TEST DATASET · CSV"}</strong>
          <span>{sourceMode === "live" ? `${data.total_orders || 0} customer orders · ${data.recorded_sales_transactions || 0} recorded sales transactions` : "100K benchmark dataset, separate from live marketplace records"}</span>
          {lastUpdated && <span>Last refreshed: {lastUpdated}</span>}
        </div>
      )}
      {loading && (<div style={styles.message}>Loading analytics...</div>)}

      {error && (
        <div style={styles.error}>
          <strong>Unable to load data</strong>
          <p>{error}</p>
          <p>Check whether your backend is running.</p>
        </div>
      )}

      {!loading && !error && data && (
        <>
          {/* KPI CARDS */}

          <section style={styles.grid}>
            {cards.map((card, index) => (
              <article key={index} style={styles.card}>
                <div style={styles.cardTop}>
                  <span style={styles.icon}>{card.icon}</span>
                  <span style={styles.label}>{card.title}</span>
                </div>

                <h2 style={styles.value}>{card.value}</h2>
                <p style={styles.description}>{card.description}</p>
              </article>
            ))}
          </section>

          {/* SUMMARY */}

          <section style={styles.panel}>
            <h2 style={styles.panelHeading}>
              Business Performance Summary
            </h2>

            <div style={styles.summaryGrid}>
              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Marketplace Records
                </span>
                <strong>
                  {data.total_transactions.toLocaleString("en-IN")}
                </strong>
                <p>Orders and recorded sales processed</p>
              </div>

              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Total Sales Value
                </span>
                <strong>{formatCurrency(data.revenue)}</strong>
                <p>{sourceMode === "live" ? "Actual marketplace sales" : "Aggregated synthetic sales"}</p>
              </div>

              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Average Transaction
                </span>
                <strong>{formatCurrency(data.average_sales)}</strong>
                <p>Average sales per marketplace record</p>
              </div>

              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Leading Vendor
                </span>
                <strong>{sourceMode === "live" ? data.top_vendor : `Vendor ${data.top_vendor}`}</strong>
                <p>Highest aggregated sales</p>
              </div>
            </div>
          </section>

          {/* VENDOR CHART */}

          <section style={styles.panel}>
            <h2 style={styles.panelHeading}>
              Top 10 Vendor Performance
            </h2>

            <p style={styles.panelDescription}>
              Vendors ranked by total aggregated sales.
            </p>

            <div style={styles.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={vendors}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#334155"
                  />

                  <XAxis
                    dataKey={sourceMode === "live" ? "vendor_name" : "vendor_id"}
                    stroke="#94a3b8"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  />

                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  />

                  <Tooltip
                    contentStyle={chartTooltip}
                    formatter={(value) => [
                      Number(value).toLocaleString("en-IN"),
                      "Sales",
                    ]}
                    labelFormatter={(label) => `Vendor ${label}`}
                  />

                  <Bar
                    dataKey="total_sales"
                    fill="#60a5fa"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* PRODUCT CHART */}

          <section style={styles.panel}>
            <h2 style={styles.panelHeading}>
              Top 10 Product Performance
            </h2>

            <p style={styles.panelDescription}>
              Products ranked by total aggregated sales.
            </p>

            <div style={styles.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={products}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#334155"
                  />

                  <XAxis
                    dataKey={sourceMode === "live" ? "product_name" : "product_id"}
                    stroke="#94a3b8"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  />

                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  />

                  <Tooltip
                    contentStyle={chartTooltip}
                    formatter={(value) => [
                      Number(value).toLocaleString("en-IN"),
                      "Sales",
                    ]}
                    labelFormatter={(label) => `Product ${label}`}
                  />

                  <Bar
                    dataKey="total_sales"
                    fill="#34d399"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* SALES DISTRIBUTION CHART */}

          <section style={styles.panel}>
            <h2 style={styles.panelHeading}>
              Sales Distribution
            </h2>

            <p style={styles.panelDescription}>
              Transaction counts across different sales ranges.
            </p>

            <div style={styles.chart}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={distribution}>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#334155"
                  />

                  <XAxis
                    dataKey="sales_range"
                    stroke="#94a3b8"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  />

                  <YAxis
                    stroke="#94a3b8"
                    tick={{ fill: "#cbd5e1", fontSize: 12 }}
                  />

                  <Tooltip
                    contentStyle={chartTooltip}
                    formatter={(value) => [
                      Number(value).toLocaleString("en-IN"),
                      "Transactions",
                    ]}
                  />

                  <Bar
                    dataKey="transaction_count"
                    fill="#c084fc"
                    radius={[6, 6, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          {/* SALES OVERVIEW */}

          <section style={styles.panel}>
            <h2 style={styles.panelHeading}>Sales Overview</h2>

            <div style={styles.barContainer}>
              <div style={styles.barLabel}>
                <span>Total Sales Value</span>
                <strong>{formatCurrency(data.revenue)}</strong>
              </div>

              <div style={styles.track}>
                <div style={styles.bar}></div>
              </div>

              <div style={styles.barLabel}>
                <span>Average Sales per Transaction</span>
                <strong>{formatCurrency(data.average_sales)}</strong>
              </div>

              <div style={styles.track}>
                <div
                  style={{
                    ...styles.bar,
                    width: `${Math.max(
                      2,
                      Math.min(
                        100,
                        (data.average_sales / data.revenue) * 100
                      )
                    )}%`,
                  }}
                ></div>
              </div>
            </div>
          </section>

          <footer style={styles.footer}>
            Executive BI · ShopSense · {sourceMode === "live" ? "Live MongoDB Marketplace Analytics" : "Synthetic Benchmark Analytics"}
          </footer>
        </>
      )}
      </main>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#F6F7FB",
    color: "#1e293b",
    padding: "36px",
    fontFamily: "inherit",
  },

  header: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: "20px",
    marginBottom: "35px",
  },

  tag: {
    fontSize: "12px",
    letterSpacing: "2px",
    color: "#4f46e5",
    fontWeight: "bold",
  },

  heading: {
    fontSize: "34px",
    margin: "12px 0",
    color: "#0f172a",
  },

  subtitle: {
    color: "#64748b",
    fontSize: "15px",
  },

  headerActions: { display: "flex", flexWrap: "wrap", gap: "10px", alignItems: "center" },
  actionButton: { padding: "10px 14px", borderRadius: "10px", border: "1px solid #3b82f6", background: "#1d4ed8", color: "#fff", fontWeight: 600, cursor: "pointer" },
  secondaryButton: { padding: "10px 14px", borderRadius: "10px", border: "1px solid #475569", background: "#17243a", color: "#cbd5e1", fontWeight: 600, cursor: "pointer" },
  sourceNote: { display: "flex", flexWrap: "wrap", justifyContent: "space-between", gap: "10px", padding: "14px 18px", marginBottom: "24px", border: "1px solid #e2e8f0", borderRadius: "12px", background: "#ffffff", color: "#334155", fontSize: "13px" },
  status: {
    padding: "10px 16px",
    background: "#ecfdf5",
    color: "#047857",
    border: "1px solid #a7f3d0",
    borderRadius: "30px",
    fontSize: "13px",
  },

  dot: {
    display: "inline-block",
    width: "8px",
    height: "8px",
    background: "#4ade80",
    borderRadius: "50%",
    marginRight: "8px",
  },

  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(4, minmax(0, 1fr))",
    gap: "20px",
    marginBottom: "28px",
  },

  card: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "24px",
    minWidth: 0,
  },

  cardTop: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
  },

  icon: {
    fontSize: "25px",
  },

  label: {
    fontSize: "14px",
    color: "#475569",
  },

  value: {
    fontSize: "24px",
    lineHeight: 1.25,
    color: "#0f172a",
    margin: "22px 0 12px",
    whiteSpace: "nowrap",
    letterSpacing: "-0.6px",
  },

  description: {
    color: "#64748b",
    fontSize: "13px",
  },

  panel: {
    background: "#ffffff",
    border: "1px solid #e2e8f0",
    borderRadius: "16px",
    padding: "25px",
    marginBottom: "25px",
  },

  panelHeading: {
    fontSize: "20px",
    marginBottom: "10px",
    color: "#0f172a",
  },

  panelDescription: {
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "20px",
  },

  summaryGrid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))",
    gap: "25px",
    marginTop: "24px",
  },

  summaryItem: {
    padding: "18px",
    background: "#F6F7FB",
    borderRadius: "12px",
  },

  summaryLabel: {
    display: "block",
    fontSize: "13px",
    color: "#475569",
    marginBottom: "12px",
  },

  chart: {
    width: "100%",
    height: "350px",
    marginTop: "20px",
  },

  barContainer: {
    display: "flex",
    flexDirection: "column",
    gap: "15px",
  },

  barLabel: {
    display: "flex",
    justifyContent: "space-between",
    gap: "15px",
    flexWrap: "wrap",
    fontSize: "14px",
  },

  track: {
    width: "100%",
    height: "12px",
    background: "#e2e8f0",
    borderRadius: "20px",
    overflow: "hidden",
  },

  bar: {
    width: "100%",
    height: "100%",
    background: "linear-gradient(90deg, #4f46e5, #818cf8)",
    borderRadius: "20px",
  },

  message: {
    padding: "30px",
    background: "#ffffff",
    borderRadius: "12px",
  },

  error: {
    background: "#fef2f2",
    border: "1px solid #fecaca",
    color: "#b91c1c",
    borderRadius: "12px",
    padding: "20px",
  },

  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "13px",
    padding: "20px",
  },
};
