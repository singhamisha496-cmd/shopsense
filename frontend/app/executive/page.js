
"use client";

import { useEffect, useState } from "react";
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

  useEffect(() => {
    async function fetchData() {
      try {
        const [executiveRes, vendorsRes, productsRes, distributionRes] =
          await Promise.all([
            fetch("http://127.0.0.1:8000/executive"),
            fetch("http://127.0.0.1:8000/advanced-bi/vendors"),
            fetch("http://127.0.0.1:8000/advanced-bi/products"),
            fetch("http://127.0.0.1:8000/advanced-bi/sales-distribution"),
          ]);

        if (
          !executiveRes.ok ||
          !vendorsRes.ok ||
          !productsRes.ok ||
          !distributionRes.ok
        ) {
          throw new Error("One or more analytics APIs failed.");
        }

        const executiveData = await executiveRes.json();
        const vendorData = await vendorsRes.json();
        const productData = await productsRes.json();
        const distributionData = await distributionRes.json();

        setData(executiveData);
        setVendors(vendorData.top_10_vendors || []);
        setProducts(productData.top_10_products || []);
        setDistribution(distributionData.sales_distribution || []);
      } catch (err) {
        setError(err.message || "Unable to load analytics.");
      } finally {
        setLoading(false);
      }
    }

    fetchData();
  }, []);

  const formatCurrency = (value) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(value);

  const cards = data
    ? [
        {
          title: "Total Transactions",
          value: data.total_transactions.toLocaleString("en-IN"),
          description: "Transactions in test dataset",
          icon: "📦",
        },
        {
          title: "Total Revenue",
          value: formatCurrency(data.revenue),
          description: "Total synthetic sales value",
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
          value: `Vendor ${data.top_vendor}`,
          description: "Highest aggregated sales",
          icon: "🏆",
        },
      ]
    : [];

  const chartTooltip = {
    backgroundColor: "#111b2e",
    border: "1px solid #334155",
    borderRadius: "10px",
    color: "#ffffff",
  };

  return (
    <main style={styles.page}>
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
          <span style={styles.dot}></span>
          Analytics API Connected
        </div>
      </header>

      {loading && (
        <div style={styles.message}>Loading analytics...</div>
      )}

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
                  Transaction Volume
                </span>
                <strong>
                  {data.total_transactions.toLocaleString("en-IN")}
                </strong>
                <p>Records processed in the dataset</p>
              </div>

              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Total Sales Value
                </span>
                <strong>{formatCurrency(data.revenue)}</strong>
                <p>Aggregated synthetic sales</p>
              </div>

              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Average Transaction
                </span>
                <strong>{formatCurrency(data.average_sales)}</strong>
                <p>Average sales per record</p>
              </div>

              <div style={styles.summaryItem}>
                <span style={styles.summaryLabel}>
                  Leading Vendor
                </span>
                <strong>Vendor {data.top_vendor}</strong>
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
                    dataKey="vendor_id"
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
                    dataKey="product_id"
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
            Executive BI · ShopSense · Synthetic Dataset Analytics
          </footer>
        </>
      )}
    </main>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#0b1120",
    color: "#e5e7eb",
    padding: "40px",
    fontFamily: "Arial, sans-serif",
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
    color: "#60a5fa",
    fontWeight: "bold",
  },

  heading: {
    fontSize: "34px",
    margin: "12px 0",
    color: "#ffffff",
  },

  subtitle: {
    color: "#9ca3af",
    fontSize: "15px",
  },

  status: {
    padding: "10px 16px",
    background: "#142b27",
    color: "#86efac",
    border: "1px solid #275d49",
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
    gridTemplateColumns: "repeat(auto-fit, minmax(230px, 1fr))",
    gap: "20px",
    marginBottom: "28px",
  },

  card: {
    background: "#111b2e",
    border: "1px solid #26354d",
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
    color: "#9ca3af",
  },

  value: {
    fontSize: "27px",
    color: "#ffffff",
    margin: "22px 0 12px",
    overflowWrap: "anywhere",
  },

  description: {
    color: "#9ca3af",
    fontSize: "13px",
  },

  panel: {
    background: "#111b2e",
    border: "1px solid #26354d",
    borderRadius: "16px",
    padding: "25px",
    marginBottom: "25px",
  },

  panelHeading: {
    fontSize: "20px",
    marginBottom: "10px",
    color: "#ffffff",
  },

  panelDescription: {
    color: "#9ca3af",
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
    background: "#0b1120",
    borderRadius: "12px",
  },

  summaryLabel: {
    display: "block",
    fontSize: "13px",
    color: "#9ca3af",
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
    background: "#253247",
    borderRadius: "20px",
    overflow: "hidden",
  },

  bar: {
    width: "100%",
    height: "100%",
    background: "linear-gradient(90deg, #3b82f6, #06b6d4)",
    borderRadius: "20px",
  },

  message: {
    padding: "30px",
    background: "#111b2e",
    borderRadius: "12px",
  },

  error: {
    background: "#3b1720",
    border: "1px solid #7f2939",
    color: "#fecaca",
    borderRadius: "12px",
    padding: "20px",
  },

  footer: {
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    padding: "20px",
  },
};
