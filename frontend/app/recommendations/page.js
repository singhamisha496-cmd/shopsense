"use client";

import { useState } from "react";


const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
export default function RecommendationsPage() {
  const [productId, setProductId] = useState("");
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function fetchRecommendations() {
    setLoading(true);
    setError("");
    setData(null);

    try {
      const token = localStorage.getItem("shopsense_token");

      const response = await fetch(
        `${API}/recommendations/${productId.trim()}`,
        {
          headers: {
           Authorization: `Bearer ${localStorage.getItem("shopsense_token")}`,
          },
        }
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error(result.detail || "Failed to fetch recommendations");
      }
setData(result);

for (const item of result.recommendations) {
  await fetch(`${API}/ctr/impression/${item.product_id}`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${localStorage.getItem("shopsense_token")}`,
    },
  });
}
    } catch (err) {
      setError(err.message || "Something went wrong");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.heading}>Product Recommendations</h1>
        <p style={styles.subtitle}>
          Discover products frequently purchased together.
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
            onClick={fetchRecommendations}
            disabled={loading || !productId.trim()}
            style={{
              ...styles.button,
              opacity: loading || !productId.trim() ? 0.6 : 1,
            }}
          >
            {loading ? "Loading..." : "Find Recommendations"}
          </button>
        </div>

        {error && (
          <div style={styles.error}>
            {error}
          </div>
        )}

        {data && (
          <div style={{ marginTop: 30 }}>
            <div style={styles.summaryCard}>
              <h2 style={styles.productTitle}>{data.product_name}</h2>
              <p style={styles.productId}>ID: {data.product_id}</p>

              <div style={styles.stats}>
                <div style={styles.stat}>
                  <span style={styles.statLabel}>Orders Analyzed</span>
                  <strong style={styles.statValue}>
                    {data.total_orders_analyzed}
                  </strong>
                </div>

                <div style={styles.stat}>
                  <span style={styles.statLabel}>Recommendations</span>
                  <strong style={styles.statValue}>
                    {data.recommendation_count}
                  </strong>
                </div>
              </div>
            </div>

            <h2 style={styles.sectionTitle}>Frequently Bought Together</h2>

            {data.recommendations.length === 0 ? (
              <div style={styles.empty}>
                No related products found yet.
              </div>
            ) : (
              <div style={styles.grid}>
                {data.recommendations.map((item) => (
                  <div key={item.product_id} style={styles.card}>
                    <div style={styles.icon}>🛍️</div>

                    <h3 style={styles.cardTitle}>
                      {item.product_name}
                    </h3>

                    <p style={styles.category}>
                      {item.category || "Uncategorized"}
                    </p>

                    <p style={styles.price}>
                      ₹{Number(item.price).toLocaleString("en-IN")}
                    </p>

                    <div style={styles.details}>
                      <p>
                        <strong>Stock:</strong> {item.stock_quantity}
                      </p>
                      <p>
                        <strong>Purchased Together:</strong>{" "}
                        {item.times_bought_together} times
                      </p>
                    </div>
                    <button
  onClick={async () => {
    await fetch(`${API}/ctr/click/${item.product_id}`, {
      method: "POST",
      headers: {
       Authorization: `Bearer ${localStorage.getItem("shopsense_token")}`,
      },
    });

    alert("Product click tracked successfully!");
  }}
  style={{
    padding: "10px 15px",
    background: "#2563eb",
    color: "white",
    border: "none",
    borderRadius: "8px",
    cursor: "pointer",
    marginTop: "10px",
  }}
>
  View Product
</button>
                  </div>
                ))}
              </div>
            )}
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
  summaryCard: {
    background: "#fff",
    borderRadius: "16px",
    padding: "24px",
    marginBottom: "30px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
  },
  productTitle: {
    fontSize: "23px",
    margin: "0 0 8px",
  },
  productId: {
    fontSize: "12px",
    color: "#64748b",
    wordBreak: "break-all",
  },
  stats: {
    display: "flex",
    gap: "20px",
    flexWrap: "wrap",
    marginTop: "20px",
  },
  stat: {
    background: "#f4f6fb",
    padding: "18px",
    borderRadius: "12px",
    minWidth: "150px",
  },
  statLabel: {
    display: "block",
    fontSize: "13px",
    color: "#64748b",
    marginBottom: "8px",
  },
  statValue: {
    fontSize: "24px",
    color: "#4f46e5",
  },
  sectionTitle: {
    fontSize: "22px",
    marginBottom: "20px",
  },
  empty: {
    background: "#fff",
    padding: "30px",
    textAlign: "center",
    borderRadius: "14px",
    color: "#64748b",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
    gap: "20px",
  },
  card: {
    background: "#fff",
    borderRadius: "16px",
    padding: "24px",
    boxShadow: "0 4px 20px rgba(0,0,0,0.05)",
  },
  icon: {
    fontSize: "35px",
    marginBottom: "12px",
  },
  cardTitle: {
    fontSize: "19px",
    marginBottom: "8px",
  },
  category: {
    color: "#64748b",
    fontSize: "13px",
  },
  price: {
    fontSize: "24px",
    fontWeight: "800",
    marginTop: "16px",
    color: "#16a34a",
  },
  details: {
    marginTop: "16px",
    borderTop: "1px solid #e5e7eb",
    paddingTop: "12px",
    fontSize: "14px",
    color: "#475569",
  },
};