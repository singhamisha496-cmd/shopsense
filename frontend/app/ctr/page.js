"use client";

import { useState } from "react";


const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
export default function CTRPage() {
  const [productId, setProductId] = useState("");
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchAnalytics() {
    setLoading(true);
    setError("");
    setAnalytics(null);

    try {
      const token = localStorage.getItem("shopsense_token");

      const response = await fetch(
        `${API}/ctr/analytics/${productId.trim()}`,
        {
          headers: {
            Authorization: `Bearer ${token}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Unable to fetch CTR analytics");
      }

      setAnalytics(result);
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.heading}>CTR Analytics Dashboard</h1>
        <p style={styles.subtitle}>
          Track recommendation impressions, clicks and click-through rate.
        </p>

        <div style={styles.searchCard}>
          <label style={styles.label}>Product ID</label>

          <input
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder="Enter product ID"
            style={styles.input}
          />

          <button
            onClick={fetchAnalytics}
            disabled={loading || !productId.trim()}
            style={{
              ...styles.button,
              opacity: loading || !productId.trim() ? 0.6 : 1,
            }}
          >
            {loading ? "Loading..." : "View Analytics"}
          </button>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        {analytics && (
          <div style={{ marginTop: 30 }}>
            <div style={styles.productCard}>
              <p style={styles.productId}>
                Product ID: {analytics.product_id}
              </p>
            </div>

            <div style={styles.grid}>
              <div style={styles.card}>
                <div style={styles.icon}>👁️</div>
                <p style={styles.cardLabel}>Total Impressions</p>
                <h2 style={styles.value}>
                  {analytics.total_impressions}
                </h2>
              </div>

              <div style={styles.card}>
                <div style={styles.icon}>🖱️</div>
                <p style={styles.cardLabel}>Total Clicks</p>
                <h2 style={styles.value}>
                  {analytics.total_clicks}
                </h2>
              </div>

              <div style={styles.card}>
                <div style={styles.icon}>📈</div>
                <p style={styles.cardLabel}>Click Through Rate</p>
                <h2 style={styles.ctrValue}>
                  {analytics.ctr_percentage}%
                </h2>
              </div>
            </div>

            <div style={styles.infoCard}>
              <h3>CTR Formula</h3>
              <p>
                CTR = (Total Clicks / Total Impressions) × 100
              </p>

              <p style={styles.calculation}>
                ({analytics.total_clicks} / {analytics.total_impressions}) × 100
                = {analytics.ctr_percentage}%
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "#f4f6fb",
    padding: "40px 20px",
    color: "#172033",
  },
  container: {
    maxWidth: "1000px",
    margin: "auto",
  },
  heading: {
    fontSize: "30px",
    fontWeight: "800",
    marginBottom: "8px",
  },
  subtitle: {
    color: "#64748b",
    marginBottom: "28px",
  },
  searchCard: {
    background: "#fff",
    padding: "24px",
    borderRadius: "16px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
  },
  label: {
    display: "block",
    fontWeight: "600",
    marginBottom: "10px",
  },
  input: {
    width: "100%",
    padding: "13px",
    border: "1px solid #dbe2ea",
    borderRadius: "10px",
    marginBottom: "16px",
    fontSize: "14px",
    boxSizing: "border-box",
  },
  button: {
    padding: "13px 20px",
    background: "#4f46e5",
    color: "white",
    border: "none",
    borderRadius: "10px",
    fontWeight: "700",
    cursor: "pointer",
  },
  error: {
    marginTop: "20px",
    padding: "15px",
    background: "#fee2e2",
    color: "#991b1b",
    borderRadius: "10px",
  },
  productCard: {
    background: "#fff",
    borderRadius: "14px",
    padding: "20px",
    marginBottom: "20px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
  },
  productId: {
    fontSize: "13px",
    color: "#64748b",
    wordBreak: "break-all",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
    gap: "20px",
  },
  card: {
    background: "#fff",
    padding: "25px",
    borderRadius: "16px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
  },
  icon: {
    fontSize: "32px",
    marginBottom: "12px",
  },
  cardLabel: {
    color: "#64748b",
    fontSize: "14px",
  },
  value: {
    fontSize: "32px",
    fontWeight: "800",
    color: "#2563eb",
  },
  ctrValue: {
    fontSize: "32px",
    fontWeight: "800",
    color: "#16a34a",
  },
  infoCard: {
    background: "#fff",
    padding: "24px",
    borderRadius: "16px",
    marginTop: "25px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
  },
  calculation: {
    marginTop: "12px",
    color: "#4f46e5",
    fontWeight: "700",
  },
};