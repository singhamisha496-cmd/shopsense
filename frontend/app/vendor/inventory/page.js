
"use client";

import { useEffect, useState } from "react";

const API = "http://127.0.0.1:8000";

export default function InventoryPage() {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [operation, setOperation] = useState("add");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
const [recommendations, setRecommendations] = useState([]);
const [recommendationsLoading, setRecommendationsLoading] = useState(true);
const [recommendationsError, setRecommendationsError] = useState("");

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    setProductId(params.get("productId") || "");
  }, []);

  useEffect(() => {
  async function loadRecommendations() {
    setRecommendationsError("");

    try {
      const response = await fetch(
        `${API}/inventory/reorder-recommendations`
      );

      const result = await response.json();

      if (!response.ok) {
        throw new Error("Failed to load reorder recommendations.");
      }

      setRecommendations(result.recommendations || []);
    } catch (error) {
      setRecommendationsError(error.message);
    } finally {
      setRecommendationsLoading(false);
    }
  }

  loadRecommendations();
}, []);

  async function handleAdjustStock(event) {
    event.preventDefault();
    setMessage("");

    const token = localStorage.getItem("shopsense_token");
    const amount = Number(quantity);

    if (!token) {
      setMessage("Please log in again.");
      return;
    }

    if (!productId) {
      setMessage("Product ID is missing. Open this page using Adjust Stock.");
      return;
    }

    if (!Number.isInteger(amount) || amount <= 0) {
      setMessage("Enter a positive whole number.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(
        `${API}/inventory/${productId}/adjust`,
        {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
            Authorization: `Bearer ${token}`,
          },
        body: JSON.stringify({
  quantity: amount,
  action: operation === "add" ? "restock" : "sale",
}),
        }
      );

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Stock adjustment failed."
        );
      }
setMessage("Stock adjustment successful!");

const recommendationResponse = await fetch(
  `${API}/inventory/reorder-recommendations`
);

const recommendationResult = await recommendationResponse.json();

if (recommendationResponse.ok) {
  setRecommendations(recommendationResult.recommendations || []);
}
      
    } catch (error) {
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }
async function refreshRecommendations() {
  setRecommendationsLoading(true);
  setRecommendationsError("");

  try {
    const response = await fetch(
      `${API}/inventory/reorder-recommendations`
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error("Failed to refresh recommendations.");
    }

    setRecommendations(result.recommendations || []);
  } catch (error) {
    setRecommendationsError(error.message);
  } finally {
    setRecommendationsLoading(false);
  }
}
  return (
    <main style={{
      maxWidth: "600px",
      margin: "50px auto",
      padding: "24px",
      fontFamily: "Arial, sans-serif",
    }}>
      <h1>Inventory Management</h1>
      <p>Increase or decrease a product's stock.</p>

      <div style={{
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginTop: "30px",
  marginBottom: "15px",
}}>
  <h2 style={{ margin: 0 }}>Smart Reorder Recommendations</h2>

  <button
    type="button"
    onClick={refreshRecommendations}
    disabled={recommendationsLoading}
    style={{
      padding: "10px 14px",
      background: "#7664e8",
      color: "white",
      border: "none",
      borderRadius: "8px",
      cursor: recommendationsLoading ? "not-allowed" : "pointer",
    }}
  >
    {recommendationsLoading ? "Refreshing..." : "Refresh"}
  </button>
</div>
{recommendationsLoading && <p>Loading recommendations...</p>}

{recommendationsError && (
  <p style={{ color: "red" }}>{recommendationsError}</p>
)}

{!recommendationsLoading &&
  !recommendationsError &&
  recommendations.length === 0 && (
    <p>No reorder recommendations available right now.</p>
  )}

{recommendations.map((item) => (
  <div
    key={item.product_id}
    style={{
      border: "1px solid #e5e7eb",
      borderRadius: "10px",
      padding: "16px",
      margin: "12px 0",
      background: "#fafafa",
    }}
  >
    <h3>{item.product_name}</h3>
    <p style={{
  display: "inline-block",
  padding: "6px 10px",
  borderRadius: "6px",
  fontWeight: "bold",
  color: "white",
  background:
    item.days_remaining <= item.lead_time_days
      ? "#dc2626"
      : "#d97706",
}}>
  {item.days_remaining <= item.lead_time_days
    ? "Urgent Reorder"
    : "Plan Reorder"}
</p>
    <p>Category: {item.category}</p>
    <p>Current Stock: {item.current_stock}</p>
    <p>Units Sold: {item.units_sold_in_period}</p>
    <p>Average Daily Sales: {item.average_daily_sales}</p>
    <p>Estimated Days Remaining: {item.days_remaining}</p>
    <p>Reorder Point: {item.reorder_point}</p>
    <p>Target Stock: {item.target_stock}</p>
    <p>
      <strong>Suggested Reorder Quantity: {item.suggested_reorder_quantity}</strong>
    </p>
  </div>
))}

      {message && (
        <p role="status" style={{
          padding: "12px",
          background: "#f3f0ff",
          borderRadius: "8px",
        }}>
          {message}
        </p>
      )}

      <form onSubmit={handleAdjustStock}>
        <label htmlFor="productId">Product ID</label>
        <input
          id="productId"
          value={productId}
          onChange={(event) => setProductId(event.target.value)}
          required
          style={inputStyle}
        />

        <label htmlFor="operation">Operation</label>
        <select
          id="operation"
          value={operation}
          onChange={(event) => setOperation(event.target.value)}
          style={inputStyle}
        >
          <option value="add">Increase stock</option>
          <option value="remove">Decrease stock</option>
        </select>

        <label htmlFor="quantity">Quantity</label>
        <input
          id="quantity"
          type="number"
          min="1"
          step="1"
          value={quantity}
          onChange={(event) => setQuantity(event.target.value)}
          required
          style={inputStyle}
        />

        <button
          type="submit"
          disabled={loading}
          style={{
            padding: "12px 18px",
            background: "#7664e8",
            color: "white",
            border: "none",
            borderRadius: "8px",
            cursor: "pointer",
            marginTop: "12px",
          }}
        >
          {loading ? "Updating..." : "Update Stock"}
        </button>
      </form>

      <p>
        <a href="/vendor">← Back to Vendor Dashboard</a>
      </p>
    </main>
  );
}

const inputStyle = {
  display: "block",
  width: "100%",
  padding: "10px",
  margin: "8px 0 18px",
  border: "1px solid #d1d5db",
  borderRadius: "7px",
};
