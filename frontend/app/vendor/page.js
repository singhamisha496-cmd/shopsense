
"use client";

import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

export default function VendorDashboard() {
  const [user, setUser] = useState(null);
  const [vendor, setVendor] = useState(null);
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [recommendations, setRecommendations] = useState([]);
  const [customerAnalytics, setCustomerAnalytics] = useState(null);
const [customerAnalyticsLoading, setCustomerAnalyticsLoading] = useState(false);
const [customerAnalyticsError, setCustomerAnalyticsError] = useState("");
const [customerSegmentation, setCustomerSegmentation] = useState(null);
const [segmentationLoading, setSegmentationLoading] = useState(false);
const [segmentationError, setSegmentationError] = useState("");
  const [forecastData, setForecastData] = useState(null);
const [forecastLoading, setForecastLoading] = useState(false);
const [forecastError, setForecastError] = useState("");
const [forecastProductId, setForecastProductId] = useState("");
const [recommendationsLoading, setRecommendationsLoading] = useState(false);
const [recommendationsError, setRecommendationsError] = useState("");
const [salesOrders, setSalesOrders] = useState([]);
const [salesLoading, setSalesLoading] = useState(true);
const [salesError, setSalesError] = useState("");
const [productSearch, setProductSearch] = useState("");
const [productStockFilter, setProductStockFilter] = useState("All");


  useEffect(() => {
    const token = localStorage.getItem("shopsense_token");
    const savedUser = localStorage.getItem("shopsense_user");

    if (!token || !savedUser) {
      setMessage("Please log in to access the vendor dashboard.");
      setLoading(false);
      return;
    }

    try {
      const currentUser = JSON.parse(savedUser);

      if (currentUser.role !== "vendor") {
        setMessage("This page is only available to vendor accounts.");
        setLoading(false);
        return;
      }

      setUser(currentUser);
      loadProducts(token, currentUser);
    } catch {
      setMessage("Unable to read your account. Please log in again.");
      setLoading(false);
    }
  }, []);

useEffect(() => {
  loadRecommendations();
}, []);

useEffect(() => {
  loadSalesAnalytics();
}, []);

async function loadSalesAnalytics() {
  setSalesLoading(true);
  setSalesError("");
  try {
    const token = localStorage.getItem("shopsense_token");
    if (!token) throw new Error("Please log in to view sales analytics.");
    const response = await fetch(`${API}/orders/vendor`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const result = await response.json();
    if (!response.ok) throw new Error(result.detail || "Could not load sales analytics.");
    setSalesOrders(Array.isArray(result.orders) ? result.orders : []);
  } catch (error) {
    setSalesError(error.message || "Could not load sales analytics.");
  } finally {
    setSalesLoading(false);
  }
}

  async function handleDeleteProduct(productId) {
    const confirmed = window.confirm(
      "Are you sure you want to delete this product?"
    );

    if (!confirmed) return;

    try {
      const token = localStorage.getItem("shopsense_token");

      if (!token) {
        alert("Please log in again.");
        return;
      }

      const response = await fetch(`${API}/products/${productId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const result = await response.json().catch(() => null);

      if (!response.ok) {
        throw new Error(
          typeof result?.detail === "string"
            ? result.detail
            : "Product delete failed."
        );
      }

      setProducts((previousProducts) =>
        previousProducts.filter(
          (product) =>
            String(product._id || product.id) !== String(productId)
        )
      );

      alert("Product deleted successfully!");
    } catch (error) {
      alert(error.message || "Something went wrong.");
    }
  }

  async function loadProducts(token, currentUser) {
    setLoading(true);
    setMessage("");

    try {
      // Fetch the logged-in vendor profile
      const vendorResponse = await fetch(`${API}/vendors/me`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const vendorData = await vendorResponse.json();

      if (!vendorResponse.ok) {
        throw new Error(
          vendorData.detail || "Could not load your vendor profile."
        );
      }

      const vendorId = vendorData._id || vendorData.id;

      if (!vendorId) {
        throw new Error("Vendor profile ID was not returned by the server.");
      }

      setVendor(vendorData);

      // Fetch products
      const response = await fetch(`${API}/products/`, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.detail || "Could not load products.");
      }

      if (!Array.isArray(data)) {
        throw new Error("Unexpected products response from the server.");
      }

      // Keep only products belonging to this vendor
      const myProducts = data.filter(
        (product) => String(product.vendor_id) === String(vendorId)
      );

      setUser({
        ...currentUser,
        vendor_id: vendorId,
      });

      setProducts(myProducts);
    } catch (error) {
      setProducts([]);
      setMessage(error.message || "Something went wrong.");
    } finally {
      setLoading(false);
    }
  }

  async function loadRecommendations() {
  setRecommendationsLoading(true);
  setRecommendationsError("");

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(
      `${API}/inventory/reorder-recommendations`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail || "Failed to load reorder recommendations."
      );
    }

    setRecommendations(result.recommendations || []);
  } catch (error) {
    setRecommendationsError(error.message || "Something went wrong.");
  } finally {
    setRecommendationsLoading(false);
  }
}

async function loadForecast(productId) {
  if (!productId) return;

  setForecastProductId(productId);
  setForecastLoading(true);
  setForecastError("");
  setForecastData(null);

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(
      `${API}/forecasting/${productId}`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const result = await response.json();

    if (!response.ok) {
      throw new Error(
        result.detail || "Failed to load demand forecast."
      );
    }

    setForecastData(result);
  } catch (error) {
    setForecastError(error.message || "Something went wrong.");
  } finally {
    setForecastLoading(false);
  }
}

async function loadCustomerAnalytics() {
  setCustomerAnalyticsLoading(true);
  setCustomerAnalyticsError("");

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(`${API}/analytics/customer-analytics`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to load customer analytics");
    }

    const data = await response.json();
    console.log("Customer Analytics API Data:", data);
    setCustomerAnalytics(data);
  } catch (error) {
    setCustomerAnalyticsError(error.message);
  } finally {
    setCustomerAnalyticsLoading(false);
  }
}

async function loadCustomerSegmentation() {
  setSegmentationLoading(true);
  setSegmentationError("");

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(`${API}/analytics/customer-segmentation`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    if (!response.ok) {
      throw new Error("Failed to load customer segmentation");
    }

    const data = await response.json();
    console.log("Segmentation API Data:", data);
    setCustomerSegmentation(data);
  } catch (error) {
    setSegmentationError(error.message);
  } finally {
    setSegmentationLoading(false);
  }
}

function handleRefresh() {
  const token = localStorage.getItem("shopsense_token");

  if (token && user) {
    loadProducts(token, user);
    loadRecommendations();
    loadSalesAnalytics();
  } else {
    setMessage("Please log in again to continue.");
  }
}

  function handleLogout() {
    localStorage.removeItem("shopsense_token");
    localStorage.removeItem("shopsense_user");
    window.location.href = "/login";
  }

  const filteredProducts = products.filter((product) => {
    const search = productSearch.trim().toLowerCase();
    const searchableText = [
      product.name,
      product.title,
      product.category,
      product.description,
    ].filter(Boolean).join(" ").toLowerCase();
    const stock = Number(product.stock_quantity ?? product.stock ?? 0);
    const matchesSearch = !search || searchableText.includes(search);
    const matchesStock =
      productStockFilter === "All" ||
      (productStockFilter === "Low" && stock > 0 && stock <= 5) ||
      (productStockFilter === "Out" && stock === 0) ||
      (productStockFilter === "In" && stock > 5);
    return matchesSearch && matchesStock;
  });

  const totalProducts = products.length;

  const totalStock = products.reduce(
    (sum, product) =>
      sum + Number(product.stock_quantity ?? product.stock ?? 0),
    0
  );

  const lowStock = products.filter(
    (product) =>
      Number(product.stock_quantity ?? product.stock ?? 0) <= 5
  ).length;
const outOfStock = products.filter(
  (product) =>
    Number(product.stock_quantity ?? product.stock ?? 0) === 0
).length;

const lowStockProducts = products.filter((product) => {
  const stock = Number(
    product.stock_quantity ?? product.stock ?? 0
  );

  return stock > 0 && stock <= 5;
});
  const activeProducts = products.filter(
    (product) => product.status === "active"
  ).length;

  const formatPrice = (price) =>
    new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency: "INR",
      maximumFractionDigits: 2,
    }).format(Number(price) || 0);

  return (
    <main className="dashboard">
      <header className="topbar">
        <a href="/vendor" className="brand">
          Shop<span>Sense</span>
        </a>

        <div className="top-actions">
          <span className="role-label">Vendor Portal</span>
          <a href="/vendor/orders" className="workspace-link">Sales &amp; Orders</a>
          <a href="/vendor/inventory" className="workspace-link">Inventory</a>
          <button className="logout" onClick={handleLogout}>
            Logout
          </button>
        </div>
      </header>

      <section className="welcome">
        <div>
          <p className="eyebrow">VENDOR WORKSPACE</p>
          <h1>Welcome{user?.name ? `, ${user.name}` : " back"}!</h1>
          <p>Manage your products and keep track of your inventory.</p>
          {vendor?.business_name && (
            <p className="business-name">
              Business: <strong>{vendor.business_name}</strong>
            </p>
          )}
        </div>

        <button
          className="refresh"
          onClick={handleRefresh}
          disabled={loading}
        >
          {loading ? "Loading..." : "↻ Refresh"}
        </button>
      </section>

      {message && (
        <div className="message" role="alert">
          {message}
        </div>
      )}

      <section className="stats">
        <article className="stat-card">
          <span>Total Products</span>
          <strong>{loading ? "—" : totalProducts}</strong>
          <small>Products linked to your vendor profile</small>
        </article>

        <article className="stat-card">
          <span>Total Stock Units</span>
          <strong>{loading ? "—" : totalStock}</strong>
          <small>Units currently listed in inventory</small>
        </article>

        <article className="stat-card">
          <span>Low Stock</span>
          <strong>{loading ? "—" : lowStock}</strong>
          <small>Products with 5 or fewer units</small>
        </article>
<article className="stat-card">
  <span>Out of Stock</span>
  <strong>{loading ? "—" : outOfStock}</strong>
  <small>Products with zero units remaining</small>
</article>
        <article className="stat-card">
          <span>Active Products</span>
          <strong>{loading ? "—" : activeProducts}</strong>
          <small>Products marked active</small>
        </article>
               <section
          className="products-panel"
          style={{
            gridColumn: "1 / -1",
            width: "100%",
            boxSizing: "border-box",
          }}
        >
  <div className="panel-heading">
    <div>
      <p className="eyebrow">AI CUSTOMER ANALYTICS</p>
      <h2>Customer Segmentation (K-Means)</h2>
      <p>Group customers based on their purchasing behaviour.</p>
    </div>

    <button
      className="add-product"
      onClick={loadCustomerSegmentation}
      disabled={segmentationLoading}
    >
      {segmentationLoading ? "Analyzing..." : "Analyze Customers"}
    </button>
  </div>

  {segmentationError && (
    <p style={{ color: "red" }}>{segmentationError}</p>
  )}

  {customerSegmentation && (
    <>
      <div className="analytics-grid">
        <div className="analytics-card">
          <p>Total Customers</p>
          <h3>{customerSegmentation.total_customers}</h3>
        </div>

        <div className="analytics-card">
          <p>Total Clusters</p>
          <h3>{customerSegmentation.number_of_clusters ?? "N/A"}</h3>
        </div>

        <div className="analytics-card">
          <p>Silhouette Score</p>
          <h3>{customerSegmentation.silhouette_score ?? "N/A"}</h3>
        </div>
      </div>

      {customerSegmentation.data_warning && (
        <p style={{ color: "#b45309", marginTop: "15px" }}>
          {customerSegmentation.data_warning}
        </p>
      )}
<div style={{ marginTop: "20px" }}>
  {customerSegmentation.total_customers < 10 && (
  <div
    style={{
      background: "#fff7ed",
      color: "#9a3412",
      padding: "12px",
      borderRadius: "8px",
      marginTop: "15px",
      marginBottom: "15px",
    }}
  >
    <strong>Data Limitation:</strong> Customer segmentation is currently based
    on a small dataset. Results may improve as more customer transactions
    are collected.
  </div>
)}

<div style={{ marginTop: "20px", marginBottom: "20px" }}>
  <h3>Cluster Spending Comparison</h3>

  {(customerSegmentation.segments || []).length === 0 ? (
    <p className="empty">Cluster comparison will appear when there is enough customer data for segmentation.</p>
  ) : (customerSegmentation.segments || []).map((segment) => (
    <div key={`chart-${segment.cluster}`} style={{ marginBottom: "15px" }}>
      <p style={{ marginBottom: "5px" }}>
        Cluster {segment.cluster} — ₹{segment.total_spent}
      </p>

      <div
        style={{
          width: "100%",
          background: "#e5e7eb",
          borderRadius: "8px",
          height: "22px",
          overflow: "hidden",
        }}
      >
        <div
          style={{
            width: `${
              customerSegmentation.segments.length > 0
                ? (segment.total_spent /
                    Math.max(
                      ...customerSegmentation.segments.map((s) => s.total_spent),
                      1
                    )) *
                  100
                : 0
            }%`,
            background: "#6366f1",
            height: "100%",
            borderRadius: "8px",
            transition: "width 0.4s ease",
          }}
        />
      </div>
    </div>
  ))}
</div>

  {(customerSegmentation.segments || []).map((segment) => {
    const clusterCustomers = (customerSegmentation.customers || []).filter(
      (customer) => customer.cluster === segment.cluster
    );

    return (
      <div
        key={`segment-${segment.cluster}`}
        className="analytics-card"
        style={{ marginBottom: "15px", padding: "20px" }}
      >
      <h3>
  Cluster {segment.cluster} —{" "}
  {segment.total_spent >= 5000 ? "High Spending Group" : "Low Spending Group"}
</h3>
        <p>Customers: {segment.customers}</p>
        <p>Total Spent: ₹{segment.total_spent}</p>
        <p>
  Average Spending per Customer: ₹
  {segment.customers > 0
    ? (segment.total_spent / segment.customers).toFixed(2)
    : 0}
</p>
        <p>Total Orders: {segment.total_orders}</p>
        <p>Total Units: {segment.total_units_purchased}</p>

        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse" }}>
            <thead>
              <tr>
                <th style={{ padding: "10px", textAlign: "left" }}>Customer ID</th>
                <th style={{ padding: "10px", textAlign: "left" }}>Orders</th>
                <th style={{ padding: "10px", textAlign: "left" }}>Units</th>
                <th style={{ padding: "10px", textAlign: "left" }}>Total Spent</th>
              </tr>
            </thead>

            <tbody>
              {clusterCustomers.map((customer) => (
                <tr key={customer.customer_id}>
                  <td style={{ padding: "10px" }}>{customer.customer_id}</td>
                  <td style={{ padding: "10px" }}>{customer.total_orders}</td>
                  <td style={{ padding: "10px" }}>
                    {customer.total_units_purchased}
                  </td>
                 <td style={{ padding: "10px" }}>
  ₹{customer.total_spent}
</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  })}
</div>
    </>
  )}
</section>
      </section>

<section className="products-panel sales-analytics-panel">
  <div className="panel-heading">
    <div><p className="eyebrow">BUSINESS PERFORMANCE</p><h2>Sales Analytics</h2><p>Revenue and product performance from orders containing your products.</p></div>
    <button className="refresh" onClick={loadSalesAnalytics} disabled={salesLoading}>{salesLoading ? "Loading..." : "↻ Refresh Sales"}</button>
  </div>
  {salesError ? <div className="message" role="alert">{salesError}</div> : salesLoading ? <p className="empty">Loading sales data...</p> : (() => {
    const revenue = salesOrders.reduce((sum, order) => sum + Number(order.vendor_total || 0), 0);
    const units = salesOrders.reduce((sum, order) => sum + (order.items || []).reduce((n, item) => n + Number(item.quantity || 0), 0), 0);
    const monthly = Array.from({ length: 6 }, (_, index) => {
      const date = new Date(); date.setDate(1); date.setMonth(date.getMonth() - (5 - index));
      return { key: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`, label: date.toLocaleDateString("en-IN", { month: "short" }), revenue: 0 };
    });
    const productTotals = {};
    salesOrders.forEach((order) => {
      const date = new Date(order.created_at);
      if (!Number.isNaN(date.getTime())) {
        const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
        const month = monthly.find((item) => item.key === key);
        if (month) month.revenue += Number(order.vendor_total || 0);
      }
      (order.items || []).forEach((item) => {
        const name = item.name || "Product";
        const key = String(item.product_id || name);
        if (!productTotals[key]) productTotals[key] = { key, name, units: 0, revenue: 0, orders: 0 };
        productTotals[key].units += Number(item.quantity || 0);
        productTotals[key].revenue += Number(item.subtotal ?? Number(item.price || 0) * Number(item.quantity || 0));
        productTotals[key].orders += 1;
      });
    });
    const productPerformance = Object.values(productTotals).sort((a, b) => b.revenue - a.revenue);
    const topProducts = productPerformance.slice(0, 5);
    const maxRevenue = Math.max(...monthly.map((item) => item.revenue), 1);
    const maxProductRevenue = Math.max(...topProducts.map((item) => item.revenue), 1);
    return <>
      <div className="sales-summary-grid">
        <article className="analytics-card"><p>Total Sales</p><h3>{formatPrice(revenue)}</h3></article>
        <article className="analytics-card"><p>Orders</p><h3>{salesOrders.length}</h3></article>
        <article className="analytics-card"><p>Units Sold</p><h3>{units}</h3></article>
      </div>
      <div className="sales-chart-grid">
        <div className="sales-chart-card"><h3>Monthly Revenue</h3><p className="sales-chart-caption">Last 6 months · based on order date</p>
          <div className="sales-bars">{monthly.map((item) => <div className="sales-bar-column" key={item.key}>
            <strong>{item.revenue ? formatPrice(item.revenue) : "—"}</strong>
            <div className="sales-bar-track"><div className="sales-bar" style={{ height: `${Math.max(item.revenue ? 5 : 0, item.revenue / maxRevenue * 100)}%` }} /></div><span>{item.label}</span>
          </div>)}</div>
        </div>
        <div className="sales-chart-card"><h3>Top Products by Sales</h3><p className="sales-chart-caption">Your best-performing products</p>
          {topProducts.length ? topProducts.map((product) => <div className="top-product-row" key={product.key}>
            <div className="top-product-label"><span>{product.name}</span><strong>{formatPrice(product.revenue)}</strong></div>
            <div className="top-product-track"><div className="top-product-fill" style={{ width: `${product.revenue / maxProductRevenue * 100}%` }} /></div>
          </div>) : <p className="empty">Product sales will appear after orders are placed.</p>}
        </div>
      </div>
      <div className="sales-chart-card" style={{ marginTop: "16px" }}>
        <h3>Product Performance Details</h3>
        <p className="sales-chart-caption">Sales breakdown for each product across your recorded orders.</p>
        {productPerformance.length ? (
          <div className="table-wrap">
            <table>
              <thead><tr><th>Product</th><th>Units Sold</th><th>Orders</th><th>Revenue</th><th>Avg. Selling Price</th></tr></thead>
              <tbody>{productPerformance.map((product) => (
                <tr key={product.key}>
                  <td><strong>{product.name}</strong></td>
                  <td>{product.units}</td>
                  <td>{product.orders}</td>
                  <td>{formatPrice(product.revenue)}</td>
                  <td>{formatPrice(product.units ? product.revenue / product.units : 0)}</td>
                </tr>
              ))}</tbody>
            </table>
          </div>
        ) : <p className="empty">Product performance will appear after orders are placed.</p>}
      </div>
    </>;
  })()}
</section>

{!loading && lowStockProducts.length > 0 && (
  <section className="products-panel">
    <div className="panel-heading">
      <div>
        <p className="eyebrow">INVENTORY ALERT</p>
        <h2>⚠️ Low Stock Warning</h2>
      </div>
    </div>

    {lowStockProducts.map((product) => (
      <div
        key={product._id || product.id}
        style={{
          padding: "12px",
          marginBottom: "10px",
          background: "#fff7ed",
          border: "1px solid #fed7aa",
          borderRadius: "8px",
          color: "#9a3412",
        }}
      >
        <strong>{product.name || product.title}</strong>
        {" — "}
        Only {Number(
          product.stock_quantity ?? product.stock ?? 0
        )} units remaining.
      </div>
    ))}
  </section>
)}

<section className="products-panel">
  <div className="panel-heading">
    <div>
      <p className="eyebrow">SMART INVENTORY</p>
      <h2>Smart Reorder Recommendations</h2>
    </div>

    <button
      className="refresh"
      onClick={loadRecommendations}
      disabled={recommendationsLoading}
    >
      {recommendationsLoading ? "Loading..." : "↻ Refresh"}
    </button>
  </div>

  {recommendationsLoading ? (
    <p className="empty">Loading recommendations...</p>
  ) : recommendationsError ? (
    <div className="message">{recommendationsError}</div>
  ) : recommendations.length === 0 ? (
    <div className="empty">
      <h3>No reorder recommendations right now</h3>
      <p>
        Your active products currently don't require replenishment
        based on recent sales.
      </p>
    </div>
  ) : (
    <div className="table-wrap">
      <table>
        <thead>
          <tr>
            <th>Product</th>
            <th>Stock</th>
            <th>Daily Sales</th>
            <th>Days Remaining</th>
            <th>Reorder Point</th>
            <th>Suggested Qty</th>
          </tr>
        </thead>

        <tbody>
          {recommendations.map((item) => (
            <tr key={item.product_id}>
              <td>
                <strong>{item.product_name}</strong>
                <small className="description">
                  {item.category}
                </small>
              </td>

              <td>{item.current_stock}</td>
              <td>{item.average_daily_sales}</td>
              <td>{item.days_remaining ?? "N/A"}</td>
              <td>{item.reorder_point}</td>

              <td>
                <span className="stock low">
                  {item.suggested_reorder_quantity}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )}
</section>

<section className="products-panel">
  <div className="panel-heading">
    <div>
      <p className="eyebrow">AI & ANALYTICS</p>
      <h2>Demand Forecasting</h2>
    </div>
  </div>

  <div style={{ display: "flex", gap: "12px", flexWrap: "wrap", marginBottom: "20px" }}>
    <select
      value={forecastProductId}
      onChange={(e) => setForecastProductId(e.target.value)}
      style={{
        padding: "12px",
        borderRadius: "8px",
        border: "1px solid #ddd",
        minWidth: "220px",
      }}
    >
      <option value="">Select a product</option>
      {products.map((product) => (
        <option
          key={product._id || product.id}
          value={product._id || product.id}
        >
          {product.name || product.title}
        </option>
      ))}
    </select>

    <button
      className="refresh"
      onClick={() => loadForecast(forecastProductId)}
      disabled={!forecastProductId || forecastLoading}
    >
      {forecastLoading ? "Generating..." : "Generate Forecast"}
    </button>
  </div>

  {forecastLoading && (
    <p className="empty">Generating demand forecast...</p>
  )}

  {forecastError && (
    <div className="message">{forecastError}</div>
  )}

  {forecastData && !forecastLoading && (
    <div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: "16px", marginBottom: "20px" }}>
        <div className="metric-card">
          <p>Current Stock</p>
          <h3>{forecastData.current_stock}</h3>
        </div>

        <div className="metric-card">
          <p>Average Daily Demand</p>
          <h3>{forecastData.average_daily_demand ?? "N/A"}</h3>
        </div>

        <div className="metric-card">
          <p>7-Day Forecast</p>
          <h3>{forecastData.total_forecast_demand}</h3>
        </div>

        <div className="metric-card">
          <p>Suggested Replenishment</p>
          <h3>{forecastData.suggested_replenishment}</h3>
        </div>
      </div>

      <p style={{ marginBottom: "12px" }}>
        <strong>Product:</strong> {forecastData.product_name}
      </p>

      {forecastData.data_warning && (
        <div className="message" style={{ marginBottom: "16px" }}>
          {forecastData.data_warning}
        </div>
      )}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Forecast Date</th>
              <th>Predicted Demand</th>
            </tr>
          </thead>

          <tbody>
            {Array.isArray(forecastData.forecast) && forecastData.forecast.length > 0 ? (
              forecastData.forecast.map((item) => (
                <tr key={item.date}>
                  <td>{item.date}</td>
                  <td>{item.predicted_demand}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={2} style={{ padding: "22px", textAlign: "center", color: "#777b8d" }}>
                  {forecastData.message || "No completed sales history is available for this product yet. Record a completed sale to generate a demand forecast."}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  )}
</section>

<section className="products-panel">
  <div className="panel-heading">
    <div>
      <p className="eyebrow">CUSTOMER INSIGHTS</p>
      <h2>Customer Analytics</h2>
    </div>
    <button
      className="add-product"
      onClick={loadCustomerAnalytics}
      disabled={customerAnalyticsLoading}
    >
      {customerAnalyticsLoading ? "Loading..." : "Load Customer Analytics"}
    </button>
  </div>

  {customerAnalyticsError && (
    <p style={{ color: "red" }}>{customerAnalyticsError}</p>
  )}

  {customerAnalytics && (
    <>
      <div className="analytics-grid">
        <div className="analytics-card">
          <p>Total Customers</p>
          <h3>{customerAnalytics.total_customers}</h3>
        </div>

        <div className="analytics-card">
          <p>Total Order Value</p>
          <h3>₹{customerAnalytics.total_order_value}</h3>
        </div>
      </div>

      <div style={{ overflowX: "auto", marginTop: "20px" }}>
        <table style={{ width: "100%", borderCollapse: "collapse" }}>
          <thead>
            <tr>
              <th style={{ padding: "12px", textAlign: "left" }}>Customer</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Email</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Orders</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Units Purchased</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Total Value</th>
              <th style={{ padding: "12px", textAlign: "left" }}>Average Order Value</th>
            </tr>
          </thead>

          <tbody>
            {customerAnalytics.customers.map((customer) => (
              <tr key={customer.customer_id}>
                <td style={{ padding: "12px" }}>{customer.customer_name || `Guest Customer (${customer.customer_id})`}</td>
                <td style={{ padding: "12px" }}>{customer.email || "Not registered"}</td>
                <td style={{ padding: "12px" }}>{customer.total_orders}</td>
                <td style={{ padding: "12px" }}>{customer.total_units_purchased}</td>
                <td style={{ padding: "12px" }}>
                  {formatPrice(customer.total_order_value)}
                </td>
                <td style={{ padding: "12px" }}>
                  {formatPrice(customer.average_order_value)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  )}
</section>

      <section className="products-panel">
        <div className="panel-heading">
          <div>
            <p className="eyebrow">INVENTORY</p>
            <h2>My Products</h2>
          </div>

          <a className="add-product" href="/vendor/products/new">
            + Add Product
          </a>
        </div>

        {loading ? (
          <p className="empty">Loading your products...</p>
        ) : products.length === 0 ? (
          <div className="empty">
            <h3>No products to display</h3>
            <p>
              No products are currently linked to this vendor profile.
              You can refresh the dashboard or add a product.
            </p>
          </div>
        ) : (
          <>
          <div className="mb-4 flex flex-col gap-3 sm:flex-row">
            <input
              type="search"
              value={productSearch}
              onChange={(event) => setProductSearch(event.target.value)}
              placeholder="Search by product, category or description..."
              aria-label="Search vendor products"
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 sm:flex-1"
            />
            <select
              value={productStockFilter}
              onChange={(event) => setProductStockFilter(event.target.value)}
              aria-label="Filter products by stock"
              className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400 sm:w-48"
            >
              <option value="All">All stock levels</option>
              <option value="Low">Low stock (1–5)</option>
              <option value="Out">Out of stock</option>
              <option value="In">In stock (&gt;5)</option>
            </select>
          </div>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Product</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>

              <tbody>
                {filteredProducts.map((product) => {
                  const stock = Number(
                    product.stock_quantity ?? product.stock ?? 0
                  );

                  return (
                    <tr key={product._id || product.id}>
                      <td>
                        <strong>{product.name || product.title}</strong>
                        <small className="description">
                          {product.description || "No description"}
                        </small>
                      </td>

                      <td>{product.category || "—"}</td>
                      <td>{formatPrice(product.price)}</td>
<td>
  <span className={stock <= 5 ? "stock low" : "stock"}>
    {stock}
  </span>

  <div style={{ marginTop: "8px" }}>
    <button
      type="button"
      onClick={() =>
        window.location.href = `/vendor/inventory?productId=${product._id || product.id}`
      }
      style={{
        padding: "6px 10px",
        background: "#7664e8",
        color: "white",
        border: "none",
        borderRadius: "6px",
        cursor: "pointer",
        fontSize: "12px",
      }}
    >
      Adjust Stock
    </button>
  </div>
</td>
                      <td>
                        <span className="status">
                          {product.status || "Unknown"}
                        </span>
                      </td>


<td>
  <div className="product-actions">
    <a
      href={`/vendor/products/${product._id || product.id}`}
      className="edit-product"
    >
      Edit
    </a>
    <button
      type="button"
      onClick={() =>
        handleDeleteProduct(product._id || product.id)
      }
      className="delete-product"
    >
      Delete
    </button>
  </div>
</td>



                    </tr>

                  );
                })}
                {filteredProducts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="empty">
                      No products match your search or stock filter.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>

      <footer>ShopSense Vendor Portal · Inventory overview</footer>

      <style jsx>{`
        * { box-sizing: border-box; }

        .dashboard {
          min-height: 100vh;
          background: #f6f7fb;
          color: #20243a;
          font-family: Arial, Helvetica, sans-serif;
        }

        .topbar {
          min-height: 76px;
          padding: 16px 6%;
          background: rgba(255,255,255,.94);
          border-bottom: 1px solid #e8eaf1;
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          position: sticky;
          top: 0;
          z-index: 10;
          backdrop-filter: blur(12px);
        }

        .brand {
          color: #242843;
          font-size: 25px;
          font-weight: 800;
          text-decoration: none;
          letter-spacing: -1px;
        }
        .brand span { color: #7664e8; }
        .top-actions { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 10px; min-width: 0; }
        .workspace-link {
          display: inline-block;
          padding: 9px 13px;
          border: 1px solid #e4e0ff;
          border-radius: 9px;
          background: #f8f7ff;
          color: #5b4bc4;
          text-decoration: none;
          font-size: 13px;
          font-weight: 700;
          white-space: nowrap;
        }
        .workspace-link:hover { background: #f0edff; }
        .role-label {
          color: #5b4bc4;
          background: #f0edff;
          border: 1px solid #e4e0ff;
          border-radius: 999px;
          padding: 8px 13px;
          font-size: 13px;
          font-weight: 700;
        }

        .logout, .refresh, .add-product {
          border: 0;
          border-radius: 10px;
          padding: 11px 16px;
          font-weight: 700;
          cursor: pointer;
          text-decoration: none;
          font-size: 14px;
          transition: transform .18s ease, box-shadow .18s ease, background .18s ease;
        }
        .logout { background: #f0edff; color: #5b4bc4; }
        .logout:hover { background: #e4e0ff; }
        .refresh, .add-product {
          background: linear-gradient(135deg, #7664e8, #5b4bc4);
          color: white;
          box-shadow: 0 7px 18px rgba(91,75,196,.18);
        }
        .refresh:hover, .add-product:hover, .logout:hover {
          transform: translateY(-1px);
        }
        button:disabled { cursor: not-allowed; opacity: .6; transform: none; }

        .welcome {
          margin: 30px 6% 24px;
          padding: 30px 32px;
          border: 1px solid #e6e2ff;
          border-radius: 20px;
          background: linear-gradient(115deg, #ffffff 0%, #f4f1ff 100%);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 20px;
          box-shadow: 0 10px 30px rgba(36,40,67,.04);
        }
        .eyebrow {
          margin: 0 0 9px;
          color: #7664e8;
          font-size: 11px;
          font-weight: 800;
          letter-spacing: 1.5px;
        }
        h1 { margin: 0; font-size: clamp(27px, 4vw, 36px); letter-spacing: -.8px; }
        .welcome p:not(.eyebrow) { color: #70758a; margin: 10px 0 0; line-height: 1.6; }
        .business-name strong { color: #292d45; }

        .stats {
          padding: 0 6% 28px;
          display: grid;
          grid-template-columns: repeat(5, minmax(0, 1fr));
          gap: 16px;
          align-items: start;
        }
        .stat-card {
          min-width: 0;
          background: white;
          border: 1px solid #eaebf2;
          border-radius: 16px;
          padding: 20px;
          box-shadow: 0 5px 18px rgba(34,34,68,.035);
          transition: transform .2s ease, box-shadow .2s ease;
        }
        .stat-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px rgba(91,75,196,.09);
        }
        .stat-card span, .stat-card small { display: block; color: #777b8d; }
        .stat-card span { font-size: 13px; font-weight: 700; }
        .stat-card strong {
          display: block;
          margin: 13px 0 8px;
          color: #292d45;
          font-size: 30px;
          letter-spacing: -.5px;
        }
        .stat-card small { font-size: 11px; line-height: 1.5; }

        .products-panel {
          min-width: 0;
          margin: 0 6% 26px;
          padding: 25px;
          background: white;
          border: 1px solid #eaebf2;
          border-radius: 17px;
          box-shadow: 0 5px 20px rgba(34,34,68,.035);
        }
        .stats > .products-panel { margin: 0; }
        .panel-heading {
          display: flex;
          justify-content: space-between;
          align-items: center;
          gap: 16px;
          margin-bottom: 22px;
        }
        .panel-heading > div > p:not(.eyebrow) {
          color: #777b8d;
          margin: 8px 0 0;
          font-size: 13px;
        }
        h2 { margin: 0; color: #292d45; font-size: 21px; letter-spacing: -.3px; }
        h3 { color: #292d45; }
        .message {
          margin: 0 6% 24px;
          padding: 14px 16px;
          border-radius: 11px;
          background: #fff0f0;
          border: 1px solid #ffdada;
          color: #a12626;
          line-height: 1.6;
          overflow-wrap: anywhere;
        }
        .empty { padding: 32px 12px; text-align: center; color: #777b8d; line-height: 1.6; }
        .empty h3 { color: #292d45; margin-bottom: 8px; }

        .table-wrap { width: 100%; overflow-x: auto; border: 1px solid #eef0f5; border-radius: 12px; }
        table { width: 100%; border-collapse: collapse; text-align: left; min-width: 650px; }
        th, td {
          padding: 14px 12px;
          border-bottom: 1px solid #eef0f5;
          font-size: 13px;
          vertical-align: middle;
        }
        th {
          color: #6f7285;
          background: #fafaff;
          font-size: 11px;
          text-transform: uppercase;
          letter-spacing: .55px;
          white-space: nowrap;
        }
        tbody tr:last-child td { border-bottom: 0; }
        tbody tr:hover { background: #fbfaff; }
        td strong, .description { display: block; }
        .description { max-width: 230px; margin-top: 6px; color: #8a8ea0; font-size: 12px; }

        .stock, .status {
          display: inline-block;
          border-radius: 20px;
          padding: 6px 10px;
          background: #e7f8ed;
          color: #207748;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
        }
        .stock.low { background: #fff0e5; color: #a95012; }
        .analytics-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
          margin: 16px 0;
        }
        .analytics-card, .metric-card {
          min-width: 0;
          padding: 18px;
          background: #faf9ff;
          border: 1px solid #e9e5ff;
          border-radius: 13px;
        }
        .analytics-card p, .metric-card p { margin: 0 0 8px; color: #777b8d; font-size: 12px; }
        .analytics-card h3, .metric-card h3 { margin: 0; color: #5b4bc4; font-size: 24px; }
        .metric-card { flex: 1 1 180px; }
        .sales-summary-grid { display:grid; grid-template-columns:repeat(3,minmax(0,1fr)); gap:14px; margin:16px 0 20px; }
        .sales-chart-grid { display:grid; grid-template-columns:1.2fr 1fr; gap:16px; }
        .sales-chart-card { min-width:0; padding:20px; border:1px solid #eceaf7; border-radius:14px; background:#fff; }
        .sales-chart-card h3 { margin:0; font-size:16px; }
        .sales-chart-caption { margin:6px 0 18px; color:#85899a; font-size:11px; }
        .sales-bars { display:grid; grid-template-columns:repeat(6,minmax(0,1fr)); gap:9px; height:210px; align-items:end; }
        .sales-bar-column { display:flex; min-width:0; height:100%; flex-direction:column; align-items:center; justify-content:flex-end; gap:8px; }
        .sales-bar-column > strong { max-width:100%; color:#737b90; font-size:9px; overflow-wrap:anywhere; text-align:center; }
        .sales-bar-track { display:flex; width:100%; height:145px; align-items:flex-end; overflow:hidden; border-radius:7px 7px 3px 3px; background:#f1effb; }
        .sales-bar { width:100%; min-height:0; border-radius:7px 7px 3px 3px; background:linear-gradient(180deg,#9b8cf0,#6653d2); transition:height .25s ease; }
        .sales-bar-column > span { color:#737b90; font-size:11px; }
        .top-product-row { margin:0 0 15px; }
        .top-product-label { display:flex; justify-content:space-between; gap:10px; margin-bottom:7px; font-size:11px; }
        .top-product-label span { min-width:0; overflow-wrap:anywhere; color:#535a70; }
        .top-product-label strong { flex-shrink:0; color:#5b4bc4; }
        .top-product-track { height:9px; overflow:hidden; border-radius:20px; background:#f0eff7; }
        .top-product-fill { height:100%; border-radius:20px; background:linear-gradient(90deg,#7664e8,#b6aaff); }


        select {
          background: #fff;
          color: #292d45;
          outline: none;
        }
        select:focus { border-color: #7664e8 !important; box-shadow: 0 0 0 3px #f0edff; }
        .product-actions { display: flex; flex-wrap: wrap; gap: 7px; }
        .edit-product {
          display: inline-block;
          padding: 8px 12px;
          background: #f0edff;
          color: #5b4bc4;
          border-radius: 7px;
          text-decoration: none;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
        }
        .edit-product:hover { background: #e4e0ff; }
        .delete-product {
          padding: 8px 12px;
          background: #fff0f0;
          color: #b42318;
          border: 0;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
        }
        .delete-product:hover { background: #ffe1e1; }

        footer { padding: 22px 6%; color: #8a8ea0; text-align: center; font-size: 12px; }

        /* Dashboard polish: clearer hierarchy, calmer surfaces and accessible focus states */
        .stat-card {
          position: relative;
          overflow: hidden;
          border-color: #e6e8f2;
          box-shadow: 0 7px 22px rgba(34, 34, 68, .045);
        }
        .stat-card::before {
          content: "";
          position: absolute;
          inset: 0 0 auto;
          height: 3px;
          background: linear-gradient(90deg, #7664e8, #b6aaff);
        }
        .stat-card strong { font-variant-numeric: tabular-nums; }
        .products-panel {
          box-shadow: 0 7px 24px rgba(34, 34, 68, .04);
          transition: border-color .2s ease, box-shadow .2s ease;
        }
        .products-panel:hover {
          border-color: #ded9ff;
          box-shadow: 0 12px 30px rgba(48, 42, 100, .065);
        }
        .panel-heading {
          padding-bottom: 15px;
          border-bottom: 1px solid #f0eff7;
        }
        .table-wrap { box-shadow: 0 2px 8px rgba(34, 34, 68, .025); }
        th { position: sticky; top: 0; z-index: 1; }
        td { line-height: 1.5; }
        .analytics-card, .metric-card {
          background: linear-gradient(145deg, #fcfbff, #f7f5ff);
          border-color: #e8e4ff;
        }
        .analytics-card h3, .metric-card h3 {
          font-variant-numeric: tabular-nums;
          overflow-wrap: anywhere;
        }
        .status { text-transform: capitalize; }
        button:focus-visible, a:focus-visible, select:focus-visible {
          outline: 3px solid rgba(118, 100, 232, .35);
          outline-offset: 3px;
        }
        .empty {
          border: 1px dashed #dedbf0;
          border-radius: 12px;
          background: #fcfbff;
        }

        @media (max-width: 1100px) {
          .stats { grid-template-columns: repeat(3, minmax(0, 1fr)); }
        }
        @media (max-width: 850px) {
          .stats { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .analytics-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @media (max-width: 560px) {
          .topbar, .welcome { align-items: flex-start; flex-direction: column; }
          .top-actions { width: 100%; justify-content: flex-start; gap: 8px; }
          .welcome { margin: 18px 4% 20px; padding: 23px 20px; }
          .stats { padding: 0 4% 20px; grid-template-columns: 1fr; }
          .products-panel { margin: 0 4% 20px; padding: 17px; }
          .stats > .products-panel { margin: 0; }
          .panel-heading { align-items: flex-start; flex-direction: column; }
          .analytics-grid { grid-template-columns: 1fr; }
          .sales-summary-grid { grid-template-columns:1fr; }
          .sales-chart-grid { grid-template-columns:1fr; }
          .sales-bars { gap:5px; }
          .sales-bar-column > strong { font-size:8px; }
          .message { margin-left: 4%; margin-right: 4%; }
        }
      `}</style>
    </main>
  );
}
