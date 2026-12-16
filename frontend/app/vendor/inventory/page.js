
"use client";

import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export default function InventoryPage() {
  const [productId, setProductId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [operation, setOperation] = useState("add");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
const [recommendations, setRecommendations] = useState([]);
const [recommendationsLoading, setRecommendationsLoading] = useState(true);
const [recommendationsError, setRecommendationsError] = useState("");
const [movements, setMovements] = useState([]);
const [movementsLoading, setMovementsLoading] = useState(true);
const [movementsError, setMovementsError] = useState("");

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

  async function loadMovements() {
    setMovementsLoading(true);
    setMovementsError("");
    try {
      const token = localStorage.getItem("shopsense_token");
      if (!token) throw new Error("Please log in again to view stock history.");
      const response = await fetch(`${API}/inventory/movements`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "Failed to load stock history.");
      setMovements(result.movements || []);
    } catch (error) {
      setMovementsError(error.message || "Failed to load stock history.");
    } finally {
      setMovementsLoading(false);
    }
  }

  useEffect(() => { loadMovements(); }, []);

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
await loadMovements();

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
    <main className="inventory-page">
      <div className="page-shell">
        <header className="inventory-header">
          <div>
            <p className="eyebrow">VENDOR WORKSPACE</p>
            <h1>Inventory Management</h1>
            <p>Manage stock levels and stay ahead of replenishment needs.</p>
          </div>
          <a className="back-link" href="/vendor">← Vendor Dashboard</a>
        </header>

        <section className="recommendations-section">
          <div className="section-heading">
            <div>
              <p className="eyebrow">STOCK PLANNING</p>
              <h2>Smart Reorder Recommendations</h2>
              <p className="section-description">Products that may need replenishment based on stock and recent sales.</p>
            </div>
            <button className="refresh-button" type="button" onClick={refreshRecommendations} disabled={recommendationsLoading}>
              {recommendationsLoading ? "Refreshing..." : "↻ Refresh"}
            </button>
          </div>

          {recommendationsLoading && <p className="state-message">Loading recommendations...</p>}
          {recommendationsError && <p className="error-message">{recommendationsError}</p>}
          {!recommendationsLoading && !recommendationsError && recommendations.length === 0 && (
            <div className="empty-state">
              <span className="empty-icon">✓</span>
              <strong>All caught up</strong>
              <p>No products currently need a reorder recommendation.</p>
            </div>
          )}

          <div className="recommendation-grid">
            {recommendations.map((item, index) => {
              const unavailable = item.days_remaining == null || !Number.isFinite(Number(item.days_remaining));
              const urgent = !unavailable && Number(item.days_remaining) <= Number(item.lead_time_days);
              return (
                <article className="recommendation-card" key={item.product_id || index}>
                  <div className="card-topline">
                    <div>
                      <span className="product-kicker">PRODUCT</span>
                      <h3>{item.product_name}</h3>
                      <span className="category-label">{item.category || "Uncategorized"}</span>
                    </div>
                    <span className={`status-badge ${unavailable ? "status-neutral" : urgent ? "status-urgent" : "status-plan"}`}>
                      {unavailable ? "Sales data unavailable" : urgent ? "Urgent reorder" : "Plan reorder"}
                    </span>
                  </div>

                  <div className="metrics-grid">
                    <div className="metric-tile">
                      <span>Current stock</span>
                      <strong>{item.current_stock}</strong>
                    </div>
                    <div className="metric-tile">
                      <span>Units sold</span>
                      <strong>{item.units_sold_in_period}</strong>
                    </div>
                    <div className="metric-tile">
                      <span>Avg. daily sales</span>
                      <strong>{item.average_daily_sales}</strong>
                    </div>
                    <div className="metric-tile">
                      <span>Days remaining</span>
                      <strong>{item.days_remaining ?? "N/A"}</strong>
                    </div>
                  </div>

                  <div className="reorder-footer">
                    <div className="reorder-detail">
                      <span>Reorder point</span>
                      <strong>{item.reorder_point}</strong>
                    </div>
                    <div className="reorder-detail">
                      <span>Target stock</span>
                      <strong>{item.target_stock}</strong>
                    </div>
                    <div className="suggested-quantity">
                      <span>Suggested quantity</span>
                      <strong>+{item.suggested_reorder_quantity}</strong>
                    </div>
                  </div>
                  {item.recommendation_note && <p className="recommendation-note">{item.recommendation_note}</p>}
                </article>
              );
            })}
          </div>
        </section>

        {message && <p role="status" className={message.toLowerCase().includes("successful") ? "success-message" : "error-message"}>{message}</p>}

        <section className="adjust-panel">
          <div className="section-heading adjust-title">
            <div>
              <p className="eyebrow">INVENTORY CONTROL</p>
              <h2>Adjust Product Stock</h2>
              <p className="section-description">Record incoming stock or reduce inventory after a sale.</p>
            </div>
          </div>
          <form className="stock-form" onSubmit={handleAdjustStock}>
            <div className="form-field product-id-field">
              <label htmlFor="productId">Product ID</label>
              <input id="productId" value={productId} onChange={(event) => setProductId(event.target.value)} placeholder="Enter product ID" required />
            </div>
            <div className="form-field">
              <label htmlFor="operation">Operation</label>
              <select id="operation" value={operation} onChange={(event) => setOperation(event.target.value)}>
                <option value="add">Increase stock</option>
                <option value="remove">Decrease stock</option>
              </select>
            </div>
            <div className="form-field quantity-field">
              <label htmlFor="quantity">Quantity</label>
              <input id="quantity" type="number" min="1" step="1" value={quantity} onChange={(event) => setQuantity(event.target.value)} required />
            </div>
            <button className="update-button" type="submit" disabled={loading}>{loading ? "Updating..." : "Update Stock"}</button>
          </form>
        </section>

        <section className="adjust-panel history-panel">
          <div className="section-heading adjust-title">
            <div>
              <p className="eyebrow">AUDIT TRAIL</p>
              <h2>Stock Movement History</h2>
              <p className="section-description">Latest 100 stock changes recorded for your products.</p>
            </div>
            <button className="refresh-button" type="button" onClick={loadMovements} disabled={movementsLoading}>
              {movementsLoading ? "Loading..." : "↻ Refresh History"}
            </button>
          </div>
          {movementsError && <p className="error-message">{movementsError}</p>}
          {movementsLoading ? <p className="state-message">Loading stock history...</p> :
            movements.length === 0 ? <div className="empty-state"><strong>No stock movements yet</strong><p>Stock adjustments will appear here after they are recorded.</p></div> :
            <div className="history-table-wrap">
              <table className="history-table">
                <thead><tr><th>Date & Time</th><th>Product</th><th>Action</th><th>Quantity</th><th>Previous Stock</th><th>New Stock</th></tr></thead>
                <tbody>
                  {movements.map((movement) => (
                    <tr key={movement._id}>
                      <td>{movement.created_at ? new Date(movement.created_at).toLocaleString() : "—"}</td>
                      <td><strong>{movement.product_name || "Unknown Product"}</strong></td>
                      <td><span className={`movement-badge ${movement.action === "restock" ? "movement-in" : "movement-out"}`}>{movement.action === "restock" ? "Restock" : "Sale / Reduction"}</span></td>
                      <td>{movement.action === "restock" ? "+" : "−"}{movement.quantity}</td>
                      <td>{movement.previous_stock}</td>
                      <td><strong>{movement.new_stock}</strong></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          }
        </section>
      </div>

      <style jsx>{`
        .inventory-page { min-height:100vh; width:100%; box-sizing:border-box; padding:38px 24px 64px; background:#f5f6fb; color:#20243a; }
        .page-shell { width:100%; max-width:1120px; margin:0 auto; }
        .inventory-header { display:flex; justify-content:space-between; align-items:center; gap:24px; padding:30px 34px; margin-bottom:34px; border:1px solid #e7e8f2; border-radius:20px; background:linear-gradient(120deg,#fff 0%,#f5f2ff 100%); box-shadow:0 8px 26px rgba(31,37,70,.05); }
        .eyebrow { margin:0 0 9px; color:#7058dc; font-size:11px; font-weight:800; letter-spacing:1.5px; }
        h1 { margin:0; color:#20243a; font-size:clamp(27px,4vw,36px); line-height:1.2; letter-spacing:-.8px; }
        .inventory-header p:not(.eyebrow) { margin:10px 0 0; color:#687087; font-size:15px; line-height:1.6; }
        .back-link { flex-shrink:0; padding:12px 16px; border-radius:10px; background:#eeeaff; color:#5b49c5; text-decoration:none; font-size:14px; font-weight:700; }
        .back-link:hover { background:#e5dfff; }
        .recommendations-section { margin-bottom:34px; }
        .section-heading { display:flex; justify-content:space-between; align-items:center; gap:20px; margin-bottom:18px; }
        .section-heading h2 { margin:0; color:#242940; font-size:23px; letter-spacing:-.35px; }
        .section-description { margin:7px 0 0; color:#737b90; font-size:14px; line-height:1.5; }
        .refresh-button,.update-button { border:0; border-radius:10px; padding:12px 17px; background:#7058dc; color:#fff; font-size:14px; font-weight:700; cursor:pointer; box-shadow:0 4px 10px rgba(112,88,220,.16); }
        .refresh-button:hover,.update-button:hover { background:#5f49c7; }
        button:disabled { opacity:.6; cursor:not-allowed; }
        .recommendation-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:18px; }
        .recommendation-card { min-width:0; padding:22px; border:1px solid #e7e9f1; border-radius:16px; background:#fff; box-shadow:0 5px 18px rgba(31,37,70,.045); }
        .card-topline { display:flex; justify-content:space-between; align-items:flex-start; gap:12px; padding-bottom:17px; border-bottom:1px solid #eef0f5; }
        .product-kicker { color:#9298aa; font-size:10px; font-weight:800; letter-spacing:1.1px; }
        .card-topline h3 { margin:5px 0 4px; color:#252a40; font-size:19px; }
        .category-label { color:#737b90; font-size:12px; }
        .status-badge { display:inline-flex; align-items:center; max-width:48%; padding:7px 10px; border-radius:7px; font-size:11px; font-weight:800; line-height:1.3; text-align:center; }
        .status-neutral { background:#fff4df; color:#a86608; }
        .status-urgent { background:#fee9e9; color:#c33434; }
        .status-plan { background:#e9f5ed; color:#287447; }
        .metrics-grid { display:grid; grid-template-columns:repeat(2,minmax(0,1fr)); gap:10px; padding:17px 0; }
        .metric-tile { display:flex; flex-direction:column; gap:5px; padding:12px; border-radius:10px; background:#f7f8fc; }
        .metric-tile span,.reorder-detail span,.suggested-quantity span { color:#788096; font-size:11px; }
        .metric-tile strong { color:#252a40; font-size:19px; }
        .reorder-footer { display:grid; grid-template-columns:1fr 1fr 1.25fr; gap:9px; align-items:center; padding-top:15px; border-top:1px solid #eef0f5; }
        .reorder-detail,.suggested-quantity { display:flex; flex-direction:column; gap:5px; }
        .reorder-detail strong { color:#343a50; font-size:15px; }
        .suggested-quantity { padding:10px 11px; border-radius:10px; background:#f0edff; }
        .suggested-quantity strong { color:#5d49c8; font-size:21px; }
        .recommendation-note { margin:13px 0 0; color:#777f91; font-size:11px; line-height:1.5; }
        .state-message,.empty-state { padding:24px; border:1px solid #e7e9f1; border-radius:14px; background:#fff; color:#697187; text-align:center; }
        .empty-state strong { display:block; margin-top:8px; color:#30364c; }
        .empty-state p { margin:6px 0 0; font-size:13px; }
        .empty-icon { color:#2d9660; font-size:25px; }
        .adjust-panel { padding:27px 30px 30px; border:1px solid #e7e9f1; border-radius:17px; background:#fff; box-shadow:0 6px 20px rgba(31,37,70,.045); }
        .adjust-title { margin-bottom:22px; }
        .stock-form { display:grid; grid-template-columns:minmax(220px,2fr) minmax(160px,1fr) minmax(110px,.7fr) auto; gap:15px; align-items:end; }
        .form-field { min-width:0; }
        .form-field label { display:block; margin:0 0 8px; color:#414860; font-size:12px; font-weight:700; }
        .form-field input,.form-field select { box-sizing:border-box; width:100%; height:43px; padding:0 12px; border:1px solid #dfe2eb; border-radius:9px; background:#fff; color:#292e43; font:inherit; font-size:13px; }
        .form-field input:focus,.form-field select:focus { outline:3px solid rgba(112,88,220,.13); border-color:#7058dc; }
        .update-button { height:43px; white-space:nowrap; }
        .history-panel { margin-top:24px; }
        .history-table-wrap { width:100%; overflow-x:auto; border:1px solid #eef0f5; border-radius:12px; }
        .history-table { width:100%; min-width:720px; border-collapse:collapse; text-align:left; }
        .history-table th,.history-table td { padding:13px 12px; border-bottom:1px solid #eef0f5; font-size:12px; white-space:nowrap; }
        .history-table th { color:#6f7285; background:#fafaff; font-size:10px; text-transform:uppercase; letter-spacing:.5px; }
        .history-table tr:last-child td { border-bottom:0; }
        .movement-badge { display:inline-block; padding:6px 9px; border-radius:7px; font-size:11px; font-weight:800; }
        .movement-in { background:#e9f5ed; color:#287447; }
        .movement-out { background:#fff0e8; color:#a95012; }
        .success-message,.error-message { padding:13px 15px; margin:0 0 20px; border-radius:10px; font-size:13px; }
        .success-message { background:#eaf7ef; color:#247344; }
        .error-message { background:#fff0f0; color:#bd3434; }
        @media(max-width:800px) { .recommendation-grid { grid-template-columns:1fr; } .stock-form { grid-template-columns:1fr 1fr; } .product-id-field { grid-column:1/-1; } .update-button { width:100%; } }
        @media(max-width:560px) { .inventory-page { padding:18px 13px 40px; } .inventory-header { align-items:flex-start; flex-direction:column; padding:22px; } .section-heading { align-items:flex-start; flex-direction:column; } .section-heading h2 { font-size:20px; } .refresh-button { width:100%; } .recommendation-card { padding:17px; } .card-topline { flex-direction:column; } .status-badge { max-width:100%; } .reorder-footer { grid-template-columns:1fr 1fr; } .suggested-quantity { grid-column:1/-1; } .adjust-panel { padding:21px 17px; } .stock-form { grid-template-columns:1fr; } .product-id-field { grid-column:auto; } }
      `}</style>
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
