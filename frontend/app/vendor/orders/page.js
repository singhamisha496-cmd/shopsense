"use client";

import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export default function VendorOrdersPage() {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [orderSearch, setOrderSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("All");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  async function loadOrders() {
    setLoading(true);
    setError("");
    try {
      const token = localStorage.getItem("shopsense_token");
      if (!token) throw new Error("Please log in again to view your orders.");
      const response = await fetch(`${API}/orders/vendor`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.detail || "Could not load order history.");
      setOrders(result.orders || []);
    } catch (err) {
      setError(err.message || "Could not load order history.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => { loadOrders(); }, []);

  const totalRevenue = orders.reduce((sum, order) => sum + Number(order.vendor_total || 0), 0);
  const totalUnits = orders.reduce((sum, order) => sum + (order.items || []).reduce((n, item) => n + Number(item.quantity || 0), 0), 0);
  const money = (value) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 2 }).format(Number(value || 0));
  const availableStatuses = [...new Set(orders.map((order) => String(order.status || "unknown").toLowerCase()))].sort();
  const filteredOrders = orders.filter((order) => {
    const query = orderSearch.trim().toLowerCase();
    const searchable = [order.order_id, order.status, ...(order.items || []).map((item) => item.name)].filter(Boolean).join(" ").toLowerCase();
    const orderDate = order.created_at ? new Date(order.created_at) : null;
    const validDate = orderDate && !Number.isNaN(orderDate.getTime());
    const afterStart = !dateFrom || (validDate && orderDate >= new Date(dateFrom + "T00:00:00"));
    const beforeEnd = !dateTo || (validDate && orderDate < new Date(new Date(dateTo + "T00:00:00").getTime() + 86400000));
    return (!query || searchable.includes(query)) &&
      (statusFilter === "All" || String(order.status || "unknown").toLowerCase() === statusFilter) &&
      afterStart && beforeEnd;
  });

  function exportOrdersCsv() {
    const headers = ["Order ID", "Date", "Status", "Product", "Quantity", "Unit Price (INR)", "Line Total (INR)", "Vendor Order Total (INR)"];
    const escapeCsv = (value) => `"${String(value ?? "").replace(/"/g, '""')}"`;
    const rows = filteredOrders.flatMap((order) =>
      (order.items || []).map((item) => [
        order.order_id,
        order.created_at ? new Date(order.created_at).toLocaleString() : "",
        order.status || "",
        item.name || "Product",
        Number(item.quantity || 0),
        Number(item.price || 0),
        Number(item.subtotal ?? Number(item.quantity || 0) * Number(item.price || 0)),
        Number(order.vendor_total || 0),
      ])
    );
    const csv = [headers, ...rows].map((row) => row.map(escapeCsv).join(",")).join("\\r\\n");
    const blob = new Blob(["\\uFEFF", csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "shopsense-vendor-orders.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  return (
    <main className="orders-page">
      <div className="shell">
        <header className="header">
          <div>
            <p className="eyebrow">VENDOR WORKSPACE</p>
            <h1>Sales & Order History</h1>
            <p>View customer orders that contain your products and track your sales.</p>
          </div>
          <div className="header-actions">
            <button onClick={loadOrders} disabled={loading}>{loading ? "Loading..." : "↻ Refresh"}</button>
            <a href="/vendor">← Dashboard</a>
          </div>
        </header>

        {error && <div className="error">{error}</div>}

        <section className="summary">
          <article><span>Orders containing your products</span><strong>{orders.length}</strong></article>
          <article><span>Your sales value</span><strong>{money(totalRevenue)}</strong></article>
          <article><span>Units sold in these orders</span><strong>{totalUnits}</strong></article>
        </section>

        <section className="panel">
          <div className="panel-title">
            <div><p className="eyebrow">RECENT ACTIVITY</p><h2>My Order History</h2></div>
            <span className="count">{filteredOrders.length} of {orders.length} orders</span>
          </div>
          <div className="order-filters">
            <input type="search" value={orderSearch} onChange={(event) => setOrderSearch(event.target.value)} placeholder="Search order ID or product..." aria-label="Search orders" />
            <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} aria-label="Filter orders by status">
              <option value="All">All statuses</option>
              {availableStatuses.map((status) => <option key={status} value={status}>{status.charAt(0).toUpperCase() + status.slice(1)}</option>)}
            </select>
            <label className="date-filter">From <input type="date" value={dateFrom} max={dateTo || undefined} onChange={(event) => setDateFrom(event.target.value)} /></label>
            <label className="date-filter">To <input type="date" value={dateTo} min={dateFrom || undefined} onChange={(event) => setDateTo(event.target.value)} /></label>
            <button className="export-button" type="button" onClick={exportOrdersCsv} disabled={loading || filteredOrders.length === 0}>↓ Export CSV</button>
            {(orderSearch || statusFilter !== "All" || dateFrom || dateTo) && <button className="clear-filters" type="button" onClick={() => { setOrderSearch(""); setStatusFilter("All"); setDateFrom(""); setDateTo(""); }}>Clear filters</button>}
          </div>
          {loading ? <p className="empty">Loading orders...</p> :
            orders.length === 0 ? <div className="empty"><strong>No customer orders found</strong><p>Orders containing your products will appear here after customers place them.</p></div> :
            <div className="orders-list">
              {filteredOrders.map((order) => (
                <article className="order-card" key={order.order_id}>
                  <div className="order-head">
                    <div><span className="muted">ORDER ID</span><strong className="order-id">{order.order_id}</strong><span className="date">{order.created_at ? new Date(order.created_at).toLocaleString() : "Date unavailable"}</span></div>
                    <span className={`status status-${String(order.status).toLowerCase()}`}>{order.status}</span>
                  </div>
                  <div className="items">
                    {(order.items || []).map((item, index) => (
                      <div className="item" key={item.product_id || index}>
                        <div><strong>{item.name || "Product"}</strong><span>{Number(item.quantity || 0)} × {money(item.price)}</span></div>
                        <strong>{money(item.subtotal ?? Number(item.quantity || 0) * Number(item.price || 0))}</strong>
                      </div>
                    ))}
                  </div>
                  <div className="order-total"><span>Your product total in this order</span><strong>{money(order.vendor_total)}</strong></div>
                </article>
              ))}
              {filteredOrders.length === 0 && orders.length > 0 && <div className="empty">No orders match your search or selected status.</div>}
            </div>
          }
        </section>
      </div>
      <style jsx>{`
        * { box-sizing:border-box; }
        .orders-page { min-height:100vh; padding:36px 22px 60px; background:#f5f6fb; color:#20243a; font-family:Arial,Helvetica,sans-serif; }
        .shell { max-width:1100px; margin:0 auto; }
        .header { display:flex; justify-content:space-between; align-items:center; gap:20px; padding:28px 30px; margin-bottom:24px; border:1px solid #e7e8f2; border-radius:18px; background:linear-gradient(120deg,#fff,#f5f2ff); }
        .eyebrow { margin:0 0 8px; color:#7058dc; font-size:11px; font-weight:800; letter-spacing:1.4px; }
        h1 { margin:0; font-size:clamp(26px,4vw,35px); letter-spacing:-.7px; }
        .header p:not(.eyebrow) { margin:9px 0 0; color:#737b90; line-height:1.5; }
        .header-actions { display:flex; gap:10px; flex-wrap:wrap; }
        .header-actions button,.header-actions a { border:0; border-radius:9px; padding:11px 15px; background:#7058dc; color:#fff; text-decoration:none; font-size:13px; font-weight:700; cursor:pointer; }
        .header-actions a { background:#eeeaff; color:#5b49c5; }
        button:disabled { opacity:.6; cursor:not-allowed; }
        .summary { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:15px; margin-bottom:22px; }
        .summary article { padding:20px; border:1px solid #e7e9f1; border-radius:14px; background:#fff; box-shadow:0 5px 18px rgba(31,37,70,.035); }
        .summary span,.muted { display:block; color:#788096; font-size:12px; }
        .summary strong { display:block; margin-top:11px; color:#5b49c5; font-size:25px; overflow-wrap:anywhere; }
        .panel { padding:25px; border:1px solid #e7e9f1; border-radius:16px; background:#fff; box-shadow:0 5px 18px rgba(31,37,70,.035); }
        .panel-title { display:flex; justify-content:space-between; align-items:center; gap:12px; padding-bottom:16px; margin-bottom:18px; border-bottom:1px solid #eef0f5; }
        h2 { margin:0; font-size:21px; }
        .count { padding:7px 10px; border-radius:20px; background:#f0edff; color:#5b49c5; font-size:12px; font-weight:700; }
        .order-filters { display:flex; gap:10px; flex-wrap:wrap; margin:0 0 18px; }
        .order-filters input,.order-filters select { min-height:42px; padding:10px 12px; border:1px solid #dfe2ec; border-radius:9px; background:#fff; color:#30364c; font:inherit; font-size:13px; }
        .order-filters input { flex:1 1 260px; }
        .order-filters select { min-width:160px; }
        .date-filter { display:flex; align-items:center; gap:7px; color:#788096; font-size:12px; font-weight:700; }
        .date-filter input { min-height:42px; padding:9px 10px; border:1px solid #dfe2ec; border-radius:9px; color:#30364c; font:inherit; }
        .order-filters .clear-filters { padding:10px 13px; border:0; border-radius:9px; background:#eeeaff; color:#5b49c5; font-weight:700; cursor:pointer; }
        .order-filters .export-button { padding:10px 13px; border:0; border-radius:9px; background:#e9f5ed; color:#287447; font-weight:700; cursor:pointer; }
        .order-filters .export-button:disabled { opacity:.5; cursor:not-allowed; }
        .orders-list { display:grid; gap:15px; }
        .order-card { padding:18px; border:1px solid #eceef4; border-radius:13px; background:#fff; }
        .order-head { display:flex; justify-content:space-between; gap:12px; align-items:flex-start; padding-bottom:14px; border-bottom:1px solid #f0f1f5; }
        .order-id { display:block; margin-top:5px; font-size:13px; overflow-wrap:anywhere; }
        .date { display:block; margin-top:5px; color:#8a90a1; font-size:11px; }
        .status { padding:7px 10px; border-radius:20px; background:#e9f5ed; color:#287447; font-size:11px; font-weight:800; text-transform:capitalize; }
        .items { padding:5px 0; }
        .item { display:flex; justify-content:space-between; align-items:center; gap:15px; padding:11px 0; border-bottom:1px dashed #eceef4; font-size:13px; }
        .item div { display:flex; flex-direction:column; gap:5px; }
        .item div span { color:#788096; font-size:12px; }
        .item > strong { white-space:nowrap; }
        .order-total { display:flex; justify-content:space-between; gap:12px; padding-top:13px; color:#626b80; font-size:13px; }
        .order-total strong { color:#5b49c5; font-size:17px; }
        .empty { padding:35px 12px; text-align:center; color:#788096; line-height:1.6; }
        .empty strong { display:block; color:#30364c; margin-bottom:5px; }
        .error { margin-bottom:18px; padding:13px 15px; border-radius:10px; background:#fff0f0; color:#b42318; }
        @media(max-width:650px) { .orders-page { padding:17px 12px 40px; } .header { align-items:flex-start; flex-direction:column; padding:22px; } .summary { grid-template-columns:1fr; } .panel { padding:17px; } .item { align-items:flex-start; } .order-total { align-items:flex-start; flex-direction:column; } }
      `}</style>
    </main>
  );
}
