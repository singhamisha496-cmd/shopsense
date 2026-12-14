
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
      const token = localStorage.getItem("shopsense_token");
      if (!token) {
        throw new Error("Please log in again to view reorder recommendations.");
      }

      const response = await fetch(
        `${API}/inventory/reorder-recommendations`,
        { headers: { Authorization: `Bearer ${token}` } }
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
  `${API}/inventory/reorder-recommendations`,
  { headers: { Authorization: `Bearer ${token}` } }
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
    const token = localStorage.getItem("shopsense_token");
    if (!token) {
      throw new Error("Please log in again to view reorder recommendations.");
    }

    const response = await fetch(
      `${API}/inventory/reorder-recommendations`,
      { headers: { Authorization: `Bearer ${token}` } }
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
      maxWidth: "1000px",
      margin: "36px auto",
      padding: "28px",
      fontFamily: "Arial, sans-serif",
      color: "#20243a",
    }}>
      <header className="inventory-header">
        <div>
          <p className="eyebrow">VENDOR WORKSPACE</p>
          <h1>Inventory Management</h1>
          <p>Increase or decrease a product's stock and review replenishment needs.</p>
        </div>
        <a className="back-link" href="/vendor">← Vendor Dashboard</a>
      </header>

      <div style={{
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  marginTop: "30px",
  marginBottom: "15px",
}}>
  <h2 className="section-title" style={{ margin: 0 }}>Smart Reorder Recommendations</h2>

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
      border: "1px solid #e8e6f3",
      borderRadius: "14px",
      padding: "18px",
      margin: "12px 0",
      background: "linear-gradient(145deg, #ffffff, #faf9ff)",
      boxShadow: "0 5px 16px rgba(34,34,68,.04)",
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
    item.days_remaining != null &&
    Number.isFinite(Number(item.days_remaining)) &&
    Number(item.days_remaining) <= Number(item.lead_time_days)
      ? "#dc2626"
      : "#d97706",
}}>
  {item.days_remaining == null || !Number.isFinite(Number(item.days_remaining))
    ? "Sales Data Unavailable"
    : Number(item.days_remaining) <= Number(item.lead_time_days)
      ? "Urgent Reorder"
      : "Plan Reorder"}
</p>
    <p>Category: {item.category}</p>
    <p>Current Stock: {item.current_stock}</p>
    <p>Units Sold: {item.units_sold_in_period}</p>
    <p>Average Daily Sales: {item.average_daily_sales}</p>
    <p>Estimated Days Remaining: {item.days_remaining ?? "N/A"}</p>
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

      <section className="adjust-panel">
      <div className="adjust-heading">
        <p className="eyebrow">INVENTORY CONTROL</p>
        <h2>Adjust Product Stock</h2>
        <p>Record a restock or reduce stock after a sale.</p>
      </div>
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
      </section>

      <style jsx>{`.inventory-header { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:28px; margin-bottom:30px; border:1px solid #e6e2ff; border-radius:18px; background:linear-gradient(115deg,#fff,#f4f1ff); box-shadow:0 8px 24px rgba(36,40,67,.04); }
.eyebrow { margin:0 0 8px; color:#7664e8; font-size:11px; font-weight:800; letter-spacing:1.4px; }
h1 { margin:0; font-size:clamp(26px,4vw,34px); letter-spacing:-.6px; }
.inventory-header p:not(.eyebrow), .adjust-heading p:not(.eyebrow) { color:#70758a; line-height:1.6; }
.back-link { flex-shrink:0; padding:10px 14px; border-radius:9px; background:#f0edff; color:#5b4bc4; text-decoration:none; font-size:13px; font-weight:700; }
.section-title { color:#292d45; font-size:21px; }
.adjust-panel { margin-top:30px; padding:25px; border:1px solid #eaebf2; border-radius:16px; background:#fff; box-shadow:0 7px 22px rgba(34,34,68,.04); }
.adjust-heading { margin-bottom:20px; }
.adjust-heading h2 { margin:0; color:#292d45; font-size:21px; }
label { display:block; margin-top:14px; color:#444963; font-size:13px; font-weight:700; }
input, select { color:#292d45; background:#fff; }
input:focus, select:focus { outline:3px solid rgba(118,100,232,.15); border-color:#7664e8 !important; }
button { transition:transform .18s ease, box-shadow .18s ease; }
button:hover:not(:disabled) { transform:translateY(-1px); box-shadow:0 6px 16px rgba(91,75,196,.18); }
button:disabled { cursor:not-allowed; opacity:.65; }
a:focus-visible, button:focus-visible, input:focus-visible, select:focus-visible { outline:3px solid rgba(118,100,232,.35); outline-offset:3px; }
@media (max-width:640px) { main { margin:16px auto !important; padding:16px !important; } .inventory-header { align-items:flex-start; flex-direction:column; padding:20px; } .adjust-panel { padding:18px; } .section-title { font-size:18px; } }`}</style>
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
