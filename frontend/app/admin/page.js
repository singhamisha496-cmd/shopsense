"use client";

import { useCallback, useEffect, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";

const API = (process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000").replace(/\/$/, "");

const menuItems = [
  { name: "Dashboard", icon: "▦" },
  { name: "Executive Dashboard", icon: "▥" },
  { name: "Vendors", icon: "♙" },
  { name: "Products", icon: "▣" },
 { name: "Inventory", icon: "▤" },
{ name: "Warehouses", icon: "▧" },
{ name: "Inventory Turnover", icon: "⟳" },
{ name: "Transactions", icon: "↔" },
  { name: "Analytics", icon: "▥" },
  { name: "Customers", icon: "♧" },
  { name: "Recommendations", icon: "✦" },
];
const chartColors = ["#4F46E5", "#10B981", "#F59E0B", "#EC4899", "#8B5CF6"];

const revenueChartData = [
  { day: "Mon", revenue: 0 },
  { day: "Tue", revenue: 0 },
  { day: "Wed", revenue: 0 },
  { day: "Thu", revenue: 0 },
  { day: "Fri", revenue: 0 },
  { day: "Sat", revenue: 0 },
  { day: "Sun", revenue: 0 },
];
const formatMoney = (amount) =>
  `₹${Number(amount || 0).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  })}`;

const formatCompactMoney = (amount) => {
  const value = Number(amount || 0);
  if (value >= 10000000) return `₹${(value / 10000000).toFixed(1).replace(/\\.0$/, "")}Cr`;
  if (value >= 100000) return `₹${(value / 100000).toFixed(1).replace(/\\.0$/, "")}L`;
  if (value >= 1000) return `₹${(value / 1000).toFixed(1).replace(/\\.0$/, "")}k`;
  return `₹${value.toLocaleString("en-IN")}`;
};

export default function Home() {
  const [active, setActive] = useState("Dashboard");
  const [period, setPeriod] = useState("This week");
  const [productCategoryFilter, setProductCategoryFilter] = useState("All");
  const [productSearch, setProductSearch] = useState("");
  const [productStockFilter, setProductStockFilter] = useState("All");
  const [productSort, setProductSort] = useState("name-asc");

  const [summary, setSummary] = useState(null);
  const [vendors, setVendors] = useState([]);
  const [vendorSearch, setVendorSearch] = useState("");
  const [products, setProducts] = useState([]);
  const [turnoverData, setTurnoverData] = useState([]);
const [turnoverLoading, setTurnoverLoading] = useState(false);
const [turnoverError, setTurnoverError] = useState("");
const [turnoverPeriod, setTurnoverPeriod] = useState("");
  const [inventory, setInventory] = useState([]);
  const [transactions, setTransactions] = useState([]);

  const [loading, setLoading] = useState(true);
  const [apiError, setApiError] = useState("");
  const [refreshing, setRefreshing] = useState(false);
  const [transactionSearch, setTransactionSearch] = useState("");
  const [transactionStatus, setTransactionStatus] = useState("All");

const [stockMovements, setStockMovements] = useState([]);
const [reorderRecommendations, setReorderRecommendations] = useState([]);
const [reorderLoading, setReorderLoading] = useState(false);
const [reorderError, setReorderError] = useState("");
const [inventorySearch, setInventorySearch] = useState("");
const [inventoryStatusFilter, setInventoryStatusFilter] = useState("All");
const [warehouses, setWarehouses] = useState([]);
const [warehouseLoading, setWarehouseLoading] = useState(false);
const [selectedWarehouse, setSelectedWarehouse] = useState("");
const [warehouseInventory, setWarehouseInventory] = useState([]);
const [warehouseStockSearch, setWarehouseStockSearch] = useState("");
const [warehouseStockFilter, setWarehouseStockFilter] = useState("All");
const [warehouseSummaries, setWarehouseSummaries] = useState([]);
const [warehouseSummaryLoading, setWarehouseSummaryLoading] = useState(false);
const [warehouseSummaryError, setWarehouseSummaryError] = useState("");
const [transferProduct, setTransferProduct] = useState("");
const [transferSource, setTransferSource] = useState("");
const [transferDestination, setTransferDestination] = useState("");
const [transferQuantity, setTransferQuantity] = useState("");
const [transferLoading, setTransferLoading] = useState(false);
const [transferMessage, setTransferMessage] = useState("");
const [transferWarehouseStocks, setTransferWarehouseStocks] = useState({});
const [transferStockLoading, setTransferStockLoading] = useState(false);

const [transferHistory, setTransferHistory] = useState([]);
const [transferHistoryLoading, setTransferHistoryLoading] = useState(false);
const [warehouseInventoryLoading, setWarehouseInventoryLoading] = useState(false);
const [warehouseInventoryError, setWarehouseInventoryError] = useState("");
const [warehouseError, setWarehouseError] = useState("");
const [showWarehouseForm, setShowWarehouseForm] = useState(false);
const [warehouseName, setWarehouseName] = useState("");
const [warehouseLocation, setWarehouseLocation] = useState("");
const [warehouseAddress, setWarehouseAddress] = useState("");
const [warehouseVendor, setWarehouseVendor] = useState("");
const [warehouseMessage, setWarehouseMessage] = useState("");
const [warehouseSaving, setWarehouseSaving] = useState(false);
const getRevenueChartData = (transactions, period) => {
  const now = new Date();
  const data = [];

  let startDate;
  let endDate;

  if (period === "This year") {
    startDate = new Date(now.getFullYear(), 0, 1);
    endDate = new Date(now.getFullYear() + 1, 0, 1);
  } else if (period === "This month") {
    startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    endDate = new Date(now.getFullYear(), now.getMonth() + 1, 1);
  } else {
    // Current week starts on Monday
    startDate = new Date(now);
    startDate.setHours(0, 0, 0, 0);
    startDate.setDate(
      startDate.getDate() - ((startDate.getDay() + 6) % 7)
    );

    endDate = new Date(startDate);
    endDate.setDate(endDate.getDate() + 7);
  }

  if (!endDate) {
    endDate = new Date(startDate);
    endDate.setMonth(endDate.getMonth() + 1);
  }

  const filteredTransactions = transactions.filter((transaction) => {
    const date = new Date(transaction.created_at);

    return (
      !Number.isNaN(date.getTime()) &&
      date >= startDate &&
      date < endDate
    );
  });

  if (period === "This year") {
    for (let month = 0; month < 12; month++) {
      const revenue = filteredTransactions
        .filter((transaction) => {
          return new Date(transaction.created_at).getMonth() === month;
        })
        .reduce(
          (total, transaction) =>
            total + Number(transaction.total_amount || 0),
          0
        );

      data.push({
        day: new Date(now.getFullYear(), month, 1).toLocaleString(
          "en-IN",
          { month: "short" }
        ),
        revenue,
      });
    }
  } else {
    const totalDays = Math.round(
      (endDate - startDate) / (24 * 60 * 60 * 1000)
    );

    for (let i = 0; i < totalDays; i++) {
      const date = new Date(startDate);
      date.setDate(startDate.getDate() + i);

      const revenue = filteredTransactions
        .filter((transaction) => {
          const transactionDate = new Date(transaction.created_at);

          return (
            transactionDate.getFullYear() === date.getFullYear() &&
            transactionDate.getMonth() === date.getMonth() &&
            transactionDate.getDate() === date.getDate()
          );
        })
        .reduce(
          (total, transaction) =>
            total + Number(transaction.total_amount || 0),
          0
        );

      data.push({
        day:
          period === "This week"
            ? date.toLocaleDateString("en-IN", {
                weekday: "short",
              })
            : date.getDate().toString(),
        revenue,
      });
    }
  }

  return data;
};



const handleLogout = () => {
  localStorage.removeItem("shopsense_token");
  localStorage.removeItem("shopsense_user");
  window.location.href = "/login";
};


  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setApiError("");

    try {
      const endpoints = [
        ["summary", `${API}/analytics/sales-summary`],
        ["vendors", `${API}/vendors/`],
        ["products", `${API}/products/`],
        ["inventory", `${API}/inventory/`],
        ["transactions", `${API}/transactions/`],
      ];

      const responses = await Promise.all(
        endpoints.map(async ([key, url]) => {
          const token = localStorage.getItem("shopsense_token");

const response = await fetch(url, {
  headers: {
    Authorization: `Bearer ${token}`,
  },
});
          if (!response.ok) {
            throw new Error(`${key} API returned ${response.status}`);
          }
          return [key, await response.json()];
        })
      );

      const data = Object.fromEntries(responses);

      setSummary(data.summary);
      setVendors(Array.isArray(data.vendors) ? data.vendors : []);
      setProducts(Array.isArray(data.products) ? data.products : []);
      setInventory(Array.isArray(data.inventory) ? data.inventory : []);
      setTransactions(
        Array.isArray(data.transactions) ? data.transactions : []
      );
    } catch (error) {
      console.error("Dashboard API error:", error);
      setApiError(
        "Unable to load live data. Check that the FastAPI backend is running on port 8000."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  const loadInventoryTurnover = async () => {
  try {
    setTurnoverLoading(true);
    setTurnoverError("");

    const token = localStorage.getItem("shopsense_token");
    const response = await fetch(
      `${API}/analytics/inventory-turnover`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    if (!response.ok) {
      throw new Error("Failed to fetch inventory turnover data");
    }

    const data = await response.json();

    setTurnoverData(
      Array.isArray(data.inventory_turnover)
        ? data.inventory_turnover
        : []
    );

setTurnoverPeriod(data.period || "Last 30 Days");

  } catch (error) {
    console.error("Inventory Turnover Error:", error);
    setTurnoverError(error.message);
  } finally {
    setTurnoverLoading(false);
  }
};

useEffect(() => {
  loadDashboard();
  loadStockMovements();
  loadTransferHistory();
  loadWarehouses();
}, [loadDashboard]);

useEffect(() => {
  if (active === "Inventory Turnover") loadInventoryTurnover();
  if (active === "Inventory") {
    loadStockMovements();
    loadReorderRecommendations();
  }
}, [active]);

  const activeVendors = vendors.filter(
    (vendor) => (vendor.status || "active") === "active"
  ).length;

  const totalStock = products.reduce(
    (sum, product) => sum + Number(product.stock_quantity || 0),
    0
  );

  const lowStock = inventory.filter(
    (item) => item.stock_status === "Low Stock" ||
      item.stock_status === "Out of Stock"
  ).length;

  const stats = [
    {
      label: "Total Revenue",
      value: loading && !summary
        ? "Loading..."
        : formatMoney(summary?.total_revenue),
      icon: "₹",
      tone: "#EEF2FF",
      ink: "#4F46E5",
      description: "From recorded sales",
    },
    {
      label: "Total Orders",
      value: loading && !summary
        ? "Loading..."
        : Number(summary?.total_transactions || 0).toLocaleString("en-IN"),
      icon: "↗",
      tone: "#DCFCE7",
      ink: "#15803D",
      description: "Recorded transactions",
    },
    {
      label: "Active Vendors",
      value: loading && vendors.length === 0
        ? "Loading..."
        : activeVendors.toLocaleString("en-IN"),
      icon: "♙",
      tone: "#F3E8FF",
      ink: "#7E22CE",
      description: "Registered vendors",
    },
    {
      label: "Total Products",
      value: loading && products.length === 0
        ? "Loading..."
        : products.length.toLocaleString("en-IN"),
      icon: "▣",
      tone: "#FEF3C7",
      ink: "#B45309",
      description: `${totalStock.toLocaleString("en-IN")} units in stock`,
    },
    {
      label: "Low Stock Alerts",
      value: loading && inventory.length === 0
        ? "Loading..."
        : lowStock.toLocaleString("en-IN"),
      icon: "!",
      tone: "#FEE2E2",
      ink: "#B91C1C",
      description: "Products needing attention",
    },
  ];

  const recentTransactions = [...transactions]
    .sort(
      (a, b) =>
        new Date(b.created_at || 0).getTime() -
        new Date(a.created_at || 0).getTime()
    )
    .slice(0, 5);

  const getProductName = (transaction) => {
    const product = products.find(
      (item) => item._id === transaction.product_id
    );
    return product?.name || "Product";
  };

const recentActivity = [
    ...transactions.map((item) => ({
      id: `transaction-${item._id}`,
      type: "transaction",
      title: "New transaction recorded",
      detail: `${getProductName(item)} · ${formatMoney(item.total_amount)}`,
      date: item.created_at,
      action: "Transactions",
      icon: "↔",
      tone: "bg-indigo-100 text-indigo-700",
    })),
    ...stockMovements.map((item) => ({
      id: `movement-${item._id}`,
      type: "movement",
      title: item.action === "restock" ? "Inventory restocked" : "Stock updated",
      detail: `${item.product_name || "Product"} · ${item.quantity || 0} units · ${item.previous_stock ?? "—"} → ${item.new_stock ?? "—"}`,
      date: item.created_at,
      action: "Inventory",
      icon: "▤",
      tone: "bg-emerald-100 text-emerald-700",
    })),
    ...products.map((item) => ({
      id: `product-${item._id}`,
      type: "product",
      title: "Product added",
      detail: item.name || item.product_name || "New product",
      date: item.created_at,
      action: "Products",
      icon: "▣",
      tone: "bg-violet-100 text-violet-700",
    })),
    ...vendors.map((item) => ({
      id: `vendor-${item._id}`,
      type: "vendor",
      title: "Vendor registered",
      detail: item.business_name || item.name || item.email || "New vendor",
      date: item.created_at,
      action: "Vendors",
      icon: "♙",
      tone: "bg-amber-100 text-amber-700",
    })),
  ]
    .filter((item) => item.date && !Number.isNaN(new Date(item.date).getTime()))
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 8);
const revenueChartData = getRevenueChartData(transactions, period);

const productAnalytics = products.map((product) => {
  const productTransactions = transactions.filter(
    (transaction) =>
      transaction.product_id === product._id
  );

  const unitsSold = productTransactions.reduce(
    (total, transaction) =>
      total + Number(transaction.quantity || 0),
    0
  );

  const revenue = productTransactions.reduce(
    (total, transaction) =>
      total + Number(transaction.total_amount || 0),
    0
  );

  return {
    ...product,
    unitsSold,
    revenue,
  };
});

const topSellingProducts = [...productAnalytics]
  .filter((product) => product.unitsSold > 0)
  .sort((a, b) => b.unitsSold - a.unitsSold)
  .slice(0, 5);

const categorySales = Object.values(
  productAnalytics.reduce((groups, product) => {
    const rawCategory = String(product.category || "Uncategorized").trim();
    const key = rawCategory.toLocaleLowerCase();
    const name = rawCategory.charAt(0).toLocaleUpperCase() + rawCategory.slice(1);
    if (!groups[key]) groups[key] = { name, revenue: 0 };
    groups[key].revenue += product.revenue;
    return groups;
  }, {})
).filter((category) => category.revenue > 0);

const getRevenueSummary = (transactions, days) => {
  const now = new Date();
  const startDate = new Date(now);

  startDate.setHours(0, 0, 0, 0);
  startDate.setDate(now.getDate() - (days - 1));

  return transactions.reduce((total, transaction) => {
    const transactionDate = new Date(transaction.created_at);

    if (
      !Number.isNaN(transactionDate.getTime()) &&
      transactionDate >= startDate &&
      transactionDate <= now
    ) {
      return total + Number(transaction.total_amount || 0);
    }

    return total;
  }, 0);
};

const last7DaysRevenue = getRevenueSummary(transactions, 7);
const last30DaysRevenue = getRevenueSummary(transactions, 30);

const revenueDifference = last7DaysRevenue - last30DaysRevenue;
  const getVendorName = (vendorId) => {
    const vendor = vendors.find((item) => item._id === vendorId);
    return vendor?.business_name || vendor?.name || "Vendor";
  };

  const transactionStatuses = [...new Set(transactions.map((transaction) => transaction.payment_status || "Recorded"))];
  const filteredTransactions = [...transactions]
    .filter((transaction) => {
      const query = transactionSearch.trim().toLowerCase();
      const searchable = [
        transaction._id,
        getProductName(transaction),
        getVendorName(transaction.vendor_id),
        transaction.payment_status,
      ].join(" ").toLowerCase();
      const matchesSearch = !query || searchable.includes(query);
      const matchesStatus = transactionStatus === "All" || (transaction.payment_status || "Recorded") === transactionStatus;
      return matchesSearch && matchesStatus;
    })
    .sort((a, b) => new Date(b.created_at || 0).getTime() - new Date(a.created_at || 0).getTime());
  const filteredTransactionRevenue = filteredTransactions.reduce((total, transaction) => total + Number(transaction.total_amount || 0), 0);
  const analyticsVendorData = Object.values(transactions.reduce((groups, transaction) => {
    const name = getVendorName(transaction.vendor_id);
    if (!groups[name]) groups[name] = { name, revenue: 0, orders: 0 };
    groups[name].revenue += Number(transaction.total_amount || 0);
    groups[name].orders += 1;
    return groups;
  }, {})).filter((vendor) => vendor.revenue > 0).sort((a, b) => b.revenue - a.revenue).slice(0, 7);

  const filteredAdminProducts = products.filter((product) => {
    const query = productSearch.trim().toLowerCase();
    const matchesSearch = !query || [product.name, product.category, product.description, getVendorName(product.vendor_id)].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
    const stock = Number(product.stock_quantity || 0);
    const matchesStock = productStockFilter === "All" || (productStockFilter === "Low stock" && stock > 0 && stock <= 5) || (productStockFilter === "Out of stock" && stock <= 0) || (productStockFilter === "Healthy" && stock > 5);
    return matchesSearch && matchesStock;
  });

  const sortedAdminProducts = [...filteredAdminProducts].sort((a, b) => {
    if (productSort === "price-low") return Number(a.price || 0) - Number(b.price || 0);
    if (productSort === "price-high") return Number(b.price || 0) - Number(a.price || 0);
    if (productSort === "stock-low") return Number(a.stock_quantity || 0) - Number(b.stock_quantity || 0);
    if (productSort === "stock-high") return Number(b.stock_quantity || 0) - Number(a.stock_quantity || 0);
    return String(a.name || "").localeCompare(String(b.name || ""));
  });

  const filteredInventoryProducts = products.filter((product) => {
    const query = inventorySearch.trim().toLowerCase();
    const matchesSearch = !query || [product.name, product.category, getVendorName(product.vendor_id)].filter(Boolean).some((value) => String(value).toLowerCase().includes(query));
    const stock = Number(product.stock_quantity || 0);
    const matchesStatus = inventoryStatusFilter === "All" || (inventoryStatusFilter === "Low stock" && stock > 0 && stock <= 10) || (inventoryStatusFilter === "Out of stock" && stock <= 0) || (inventoryStatusFilter === "In stock" && stock > 10);
    return matchesSearch && matchesStatus;
  });
  const lowStockProductCount = products.filter((product) => Number(product.stock_quantity || 0) > 0 && Number(product.stock_quantity || 0) <= 10).length;
  const outOfStockProductCount = products.filter((product) => Number(product.stock_quantity || 0) <= 0).length;
  const inventoryUnits = products.reduce((sum, product) => sum + Number(product.stock_quantity || 0), 0);

  const selectedTransferProduct = products.find(
    (product) => String(product._id) === String(transferProduct)
  );
  const transferVendorId = selectedTransferProduct?.vendor_id
    ? String(selectedTransferProduct.vendor_id)
    : "";
  const transferVendorWarehouses = transferVendorId
    ? warehouses.filter(
        (warehouse) => String(warehouse.vendor_id) === transferVendorId
      )
    : [];
  const transferSourceStock = Number(transferWarehouseStocks[String(transferSource)] || 0);
  const transferSourceWarehouses = transferVendorWarehouses.filter(
    (warehouse) => Number(transferWarehouseStocks[String(warehouse._id)] || 0) > 0
  );

  const vendorPerformance = vendors.map((vendor) => {
    const vendorTransactions = transactions.filter((transaction) => String(transaction.vendor_id) === String(vendor._id));
    const vendorProducts = products.filter((product) => String(product.vendor_id) === String(vendor._id));
    return {
      ...vendor,
      productCount: vendorProducts.length,
      orderCount: vendorTransactions.length,
      unitsSold: vendorTransactions.reduce((sum, transaction) => sum + Number(transaction.quantity || 0), 0),
      revenue: vendorTransactions.reduce((sum, transaction) => sum + Number(transaction.total_amount || 0), 0),
    };
  }).sort((a, b) => b.revenue - a.revenue);
  const navTo = (name) => {
    if (name === "Executive Dashboard") {
      window.location.href = "/executive";
      return;
    }
    setActive(name);
  };

const [stockProductId, setStockProductId] = useState("");
const [stockChange, setStockChange] = useState("");
const [stockMessage, setStockMessage] = useState("");
const [stockSaving, setStockSaving] = useState(false);

const updateStock = async (event) => {
  event.preventDefault();
  setStockSaving(true);
  setStockMessage("");

  try {
    
const response = await fetch(
  `${API}/inventory/${stockProductId}/adjust`,
  {
    method: "PATCH",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${localStorage.getItem("shopsense_token")}`,
    },
    body: JSON.stringify({
      quantity: Math.abs(Number(stockChange)),
      action: Number(stockChange) >= 0 ? "restock" : "sale",
    }),
  }
);
    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail || "Unable to update stock.")
      );
    }

    setStockMessage("Stock updated successfully!");
    setStockChange("");
    await loadDashboard();
    await loadStockMovements();
    await loadReorderRecommendations();
  } catch (error) {
    setStockMessage(error.message);
  } finally {
    setStockSaving(false);
  }
};
  const loadStockMovements = async () => {
  try {
    const response = await fetch(`${API}/inventory/movements`, {
      headers: {
        Authorization: `Bearer ${localStorage.getItem("shopsense_token")}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error("Unable to load stock movements");
    }

    setStockMovements(data.movements || []);
  } catch (error) {
    console.error("Stock movements error:", error);
  }
};

const loadReorderRecommendations = async () => {
  setReorderLoading(true);
  setReorderError("");
  try {
    const response = await fetch(`${API}/inventory/reorder-recommendations?lookback_days=30&lead_time_days=7&target_days=30`, {
      headers: { Authorization: `Bearer ${localStorage.getItem("shopsense_token")}` },
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.detail || "Unable to load reorder recommendations.");
    setReorderRecommendations(data.recommendations || []);
  } catch (error) {
    setReorderError(error.message || "Unable to load reorder recommendations.");
  } finally {
    setReorderLoading(false);
  }
};
const loadWarehouseSummaries = async (warehouseList) => {
  if (!warehouseList.length) {
    setWarehouseSummaries([]);
    return;
  }

  setWarehouseSummaryLoading(true);
  setWarehouseSummaryError("");
  try {
    const token = localStorage.getItem("shopsense_token");
    const summaries = await Promise.all(
      warehouseList.map(async (warehouse) => {
        const response = await fetch(`${API}/warehouses/${warehouse._id}/inventory`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || `Unable to load stock for ${warehouse.name}.`);
        }
        const inventory = Array.isArray(data.inventory) ? data.inventory : [];
        return {
          ...warehouse,
          totalProducts: inventory.length,
          totalUnits: inventory.reduce((sum, item) => sum + Number(item.quantity || 0), 0),
          lowStockProducts: inventory.filter((item) => Number(item.quantity || 0) > 0 && Number(item.quantity || 0) <= 5).length,
          outOfStockProducts: inventory.filter((item) => Number(item.quantity || 0) <= 0).length,
        };
      })
    );
    setWarehouseSummaries(summaries);
  } catch (error) {
    setWarehouseSummaryError(error.message || "Unable to load warehouse summaries.");
  } finally {
    setWarehouseSummaryLoading(false);
  }
};

const loadWarehouses = async () => {
  setWarehouseLoading(true);
  setWarehouseError("");

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(`${API}/warehouses/`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to load warehouses."
      );
    }

    const warehouseList = Array.isArray(data.warehouses) ? data.warehouses : [];
    setWarehouses(warehouseList);
    await loadWarehouseSummaries(warehouseList);

    // Keep the current selection when it still exists; otherwise select the first warehouse.
    const currentSelectionExists = warehouseList.some(
      (warehouse) => String(warehouse._id) === String(selectedWarehouse)
    );
    const nextWarehouseId = currentSelectionExists
      ? selectedWarehouse
      : warehouseList[0]?._id || "";

    setSelectedWarehouse(nextWarehouseId);
    if (nextWarehouseId) {
      await loadWarehouseInventory(nextWarehouseId);
    } else {
      setWarehouseInventory([]);
    }
  } catch (error) {
    setWarehouseError(error.message);
  } finally {
    setWarehouseLoading(false);
  }
};
const loadWarehouseInventory = async (warehouseId) => {
  if (!warehouseId) {
    setWarehouseInventory([]);
    return;
  }

  setWarehouseInventoryLoading(true);
  setWarehouseInventoryError("");

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(
      `${API}/warehouses/${warehouseId}/inventory`,
      {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to load warehouse inventory."
      );
    }

    setWarehouseInventory(data.inventory || []);
  } catch (error) {
    setWarehouseInventoryError(error.message);
  } finally {
    setWarehouseInventoryLoading(false);
  }
};
const loadTransferWarehouseStocks = async (productId, vendorWarehouseList) => {
  if (!productId || !vendorWarehouseList.length) {
    setTransferWarehouseStocks({});
    return;
  }

  setTransferStockLoading(true);
  setTransferWarehouseStocks({});
  try {
    const token = localStorage.getItem("shopsense_token");
    const stockEntries = await Promise.all(
      vendorWarehouseList.map(async (warehouse) => {
        const response = await fetch(`${API}/warehouses/${warehouse._id}/inventory`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        const data = await response.json();
        if (!response.ok) {
          throw new Error(data.detail || `Unable to check stock at ${warehouse.name}.`);
        }
        const productStock = (Array.isArray(data.inventory) ? data.inventory : []).find(
          (item) => String(item.product_id) === String(productId)
        );
        return [String(warehouse._id), Number(productStock?.quantity || 0)];
      })
    );
    setTransferWarehouseStocks(Object.fromEntries(stockEntries));
  } catch (error) {
    setTransferMessage(error.message || "Unable to check warehouse stock.");
  } finally {
    setTransferStockLoading(false);
  }
};

const loadTransferHistory = async () => {
  setTransferHistoryLoading(true);

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(`${API}/warehouses/transfers`, {
      headers: {
        Authorization: `Bearer ${token}`,
      },
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Unable to load transfer history.");
    }

    setTransferHistory(data.transfers || []);
  } catch (error) {
    console.error("Transfer history error:", error);
  } finally {
    setTransferHistoryLoading(false);
  }
};

const handleStockTransfer = async (e) => {
  e.preventDefault();
  setTransferMessage("");

  if (!transferProduct || !transferSource || !transferDestination || !transferQuantity) {
    setTransferMessage("Please fill all transfer details.");
    return;
  }

  if (transferSource === transferDestination) {
    setTransferMessage("Source and destination warehouses must be different.");
    return;
  }

  const product = products.find(
    (item) => String(item._id) === String(transferProduct)
  );
  const sourceWarehouse = warehouses.find(
    (item) => String(item._id) === String(transferSource)
  );
  const destinationWarehouse = warehouses.find(
    (item) => String(item._id) === String(transferDestination)
  );
  const productVendorId = String(product?.vendor_id || "");
  if (
    !productVendorId ||
    !sourceWarehouse ||
    !destinationWarehouse ||
    String(sourceWarehouse.vendor_id || "") !== productVendorId ||
    String(destinationWarehouse.vendor_id || "") !== productVendorId
  ) {
    setTransferMessage("Product and both warehouses must belong to the same vendor. Please reselect the transfer details.");
    return;
  }

  if (transferStockLoading) {
    setTransferMessage("Please wait while warehouse stock is being checked.");
    return;
  }

  const availableSourceStock = Number(transferWarehouseStocks[String(transferSource)] || 0);
  if (Number(transferQuantity) > availableSourceStock) {
    setTransferMessage(`Insufficient source stock. Only ${availableSourceStock} units are available in the selected warehouse.`);
    return;
  }

  if (Number(transferQuantity) <= 0) {
    setTransferMessage("Quantity must be greater than zero.");
    return;
  }

  setTransferLoading(true);

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(`${API}/warehouses/transfer-stock`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        product_id: transferProduct,
        source_warehouse_id: transferSource,
        destination_warehouse_id: transferDestination,
        quantity: Number(transferQuantity),
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.detail || "Stock transfer failed.");
    }

    setTransferMessage("Stock transferred successfully!");

    setTransferQuantity("");
    await loadTransferHistory();

    if (selectedWarehouse === transferSource || selectedWarehouse === transferDestination) {
      await loadWarehouseInventory(selectedWarehouse);
    }

    await loadDashboard();
  } catch (error) {
    setTransferMessage(error.message);
  } finally {
    setTransferLoading(false);
  }
};
const addWarehouse = async (event) => {
  event.preventDefault();
  setWarehouseSaving(true);
  setWarehouseMessage("");

  try {
    const token = localStorage.getItem("shopsense_token");

    const response = await fetch(`${API}/warehouses/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({
        name: warehouseName,
        location: warehouseLocation,
        address: warehouseAddress,
        vendor_id: warehouseVendor,
      }),
    });

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail || "Unable to add warehouse.")
      );
    }

    setWarehouseMessage("Warehouse added successfully!");
    setWarehouseName("");
    setWarehouseLocation("");
    setWarehouseAddress("");
    setWarehouseVendor("");
    setShowWarehouseForm(false);

    await loadWarehouses();
  } catch (error) {
    setWarehouseMessage(error.message);
  } finally {
    setWarehouseSaving(false);
  }
};
const [showProductForm, setShowProductForm] = useState(false);
const [productName, setProductName] = useState("");
const [productDescription, setProductDescription] = useState("");
const [productPrice, setProductPrice] = useState("");
const [productCategory, setProductCategory] = useState("");
const [productVendor, setProductVendor] = useState("");
const [productStock, setProductStock] = useState("");
const [productMessage, setProductMessage] = useState("");
const [productSaving, setProductSaving] = useState(false);

const addProduct = async (event) => {
  event.preventDefault();
  setProductSaving(true);
  setProductMessage("");

  try {

const token = localStorage.getItem("shopsense_token");
const response = await fetch(`${API}/products/`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    name: productName,
    description: productDescription,
    price: Number(productPrice),
    category: productCategory,
    vendor_id: productVendor,
    stock_quantity: Number(productStock),
  }),
});


    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        typeof data.detail === "string"
          ? data.detail
          : JSON.stringify(data.detail || "Unable to add product.")
      );
    }

    setProductMessage("Product added successfully!");
    setProductName("");
    setProductDescription("");
    setProductPrice("");
    setProductCategory("");
    setProductVendor("");
    setProductStock("");

    await loadDashboard();
  } catch (error) {
    setProductMessage(error.message);
  } finally {
    setProductSaving(false);
  }
};

const [showVendorForm, setShowVendorForm] = useState(false);
const [vendorName, setVendorName] = useState("");
const [vendorEmail, setVendorEmail] = useState("");
const [vendorBusiness, setVendorBusiness] = useState("");
const [vendorAddress, setVendorAddress] = useState("");
const [vendorMessage, setVendorMessage] = useState("");
const [vendorSaving, setVendorSaving] = useState(false);

const addVendor = async (event) => {
  event.preventDefault();
  setVendorSaving(true);
  setVendorMessage("");

  try {

const token = localStorage.getItem("shopsense_token");

const response = await fetch(`${API}/vendors/`, {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    Authorization: `Bearer ${token}`,
  },
  body: JSON.stringify({
    name: vendorName,
    email: vendorEmail,
    business_name: vendorBusiness,
    address: vendorAddress,
  }),
});


    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.detail || "Unable to add vendor."
      );
    }

    setVendorMessage("Vendor added successfully!");
    setVendorName("");
    setVendorEmail("");
    setVendorBusiness("");
    setVendorAddress("");
    await loadDashboard();
  } catch (error) {
    setVendorMessage(error.message);
  } finally {
    setVendorSaving(false);
  }
};

  const refreshAdminWorkspace = async () => {
    setRefreshing(true);
    try {
      await Promise.all([
        loadDashboard(),
        loadStockMovements(),
        loadTransferHistory(),
        loadWarehouses(),
      ]);
    } finally {
      setRefreshing(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F7FB] text-slate-800 md:flex">
      <aside className="flex w-full flex-col bg-[#151B32] text-white md:fixed md:inset-y-0 md:w-[245px]">
        <div className="flex items-center gap-3 border-b border-white/10 px-6 py-6">
          <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-indigo-500 text-2xl font-bold shadow-lg shadow-indigo-500/30">
            S
          </div>

<div className="flex items-center justify-between gap-2">
  <div>
    <h1 className="text-xl font-bold tracking-tight">ShopSense</h1>
    <p className="text-xs text-slate-400">Commerce intelligence</p>
  </div>

  <button
    type="button"
    onClick={handleLogout}
    className="rounded-lg border border-slate-600 px-3 py-2 text-sm text-white hover:bg-slate-700"
  >
    Logout
  </button>
</div>

        </div>

        <div className="px-4 pt-7">
          <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[2px] text-slate-500">
            Workspace
          </p>
          <nav className="flex gap-1 overflow-x-auto md:flex-col">
            {menuItems.map((item) => (
              <button
                key={item.name}
                onClick={() => navTo(item.name)}
                className={`flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-left text-sm font-medium transition ${
                  active === item.name
                    ? "bg-indigo-500 text-white shadow-lg shadow-indigo-950/30"
                    : "text-slate-400 hover:bg-white/5 hover:text-white"
                }`}
              >
                <span className="w-5 text-center text-lg">{item.icon}</span>
                {item.name}
                {item.name === "Inventory" && lowStock > 0 && (
                  <span className="ml-auto rounded-md bg-amber-400/15 px-2 py-0.5 text-xs text-amber-300">
                    {lowStock}
                  </span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="mt-auto hidden p-4 md:block">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-4">
            <div className="mb-3 flex items-center gap-2">
              <span className={`h-2 w-2 rounded-full ${apiError ? "bg-red-400" : "bg-emerald-400"}`} />
              <span className="text-xs font-medium text-slate-300">
                {apiError ? "Connection issue" : "ShopSense API"}
              </span>
            </div>
            <p className="text-xs leading-5 text-slate-400">
              {apiError ? "Backend connection needs attention." : "Marketplace overview and inventory monitoring."}
            </p>
            <div className="mt-4 flex items-center gap-3 border-t border-white/10 pt-4">
              <div className="flex h-9 w-9 items-center justify-center rounded-full bg-indigo-400/20 font-semibold text-indigo-200">
                AS
              </div>
              <div>
                <p className="text-sm font-semibold">Admin</p>
                <p className="text-xs text-slate-400">Marketplace manager</p>
              </div>
            </div>
          </div>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 md:ml-[245px] md:p-9">
        <header className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="mb-1 text-sm text-slate-500">
              Workspace / {active}
            </p>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {active === "Dashboard" ? "Admin Dashboard" : active}
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Your marketplace performance, powered by live data.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={refreshAdminWorkspace}
              disabled={refreshing || loading}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold shadow-sm transition hover:border-indigo-200 hover:bg-indigo-50 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {refreshing || loading ? "Refreshing..." : "↻ Refresh data"}
            </button>
            <div className="flex h-10 w-10 items-center justify-center rounded-full bg-indigo-100 font-bold text-indigo-700">
              AS
            </div>
          </div>
        </header>

        {apiError && (
          <div className="mb-6 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {apiError}
            <button
              onClick={loadDashboard}
              className="ml-2 font-semibold underline"
            >
              Retry
            </button>
          </div>
        )}

{active === "Vendors" && (
  <section className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-lg font-bold text-slate-900">
          Vendor Management
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Manage your marketplace vendors.
        </p>
      </div>
      <button
        onClick={() => {
          setShowVendorForm(!showVendorForm);
          setVendorMessage("");
        }}
        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        {showVendorForm ? "Cancel" : "+ Add Vendor"}
      </button>
    </div>

    {showVendorForm && (
      <form
        onSubmit={addVendor}
        className="mb-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
      >
        <input
          required
          value={vendorName}
          onChange={(e) => setVendorName(e.target.value)}
          placeholder="Vendor full name"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <input
          required
          type="email"
          value={vendorEmail}
          onChange={(e) => setVendorEmail(e.target.value)}
          placeholder="Email address"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <input
          required
          value={vendorBusiness}
          onChange={(e) => setVendorBusiness(e.target.value)}
          placeholder="Business name"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <input
          required
          value={vendorAddress}
          onChange={(e) => setVendorAddress(e.target.value)}
          placeholder="Business address"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <button
          type="submit"
          disabled={vendorSaving}
          className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2"
        >
          {vendorSaving ? "Saving..." : "Save Vendor"}
        </button>
        {vendorMessage && (
          <p className="text-sm sm:col-span-2">
            {vendorMessage}
          </p>
        )}
      </form>
    )}
  <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      <div className="rounded-xl bg-indigo-50 p-4"><p className="text-sm text-slate-600">Marketplace vendors</p><p className="mt-1 text-2xl font-bold text-indigo-700">{vendors.length}</p><p className="mt-1 text-xs text-slate-500">Registered vendor accounts</p></div>
      <div className="rounded-xl bg-emerald-50 p-4"><p className="text-sm text-slate-600">Vendor sales</p><p className="mt-1 text-2xl font-bold text-emerald-700">{formatMoney(vendorPerformance.reduce((sum, vendor) => sum + vendor.revenue, 0))}</p><p className="mt-1 text-xs text-slate-500">From recorded transactions</p></div>
      <div className="rounded-xl bg-violet-50 p-4"><p className="text-sm text-slate-600">Products listed</p><p className="mt-1 text-2xl font-bold text-violet-700">{products.length}</p><p className="mt-1 text-xs text-slate-500">Across all vendors</p></div>
      <div className="rounded-xl bg-amber-50 p-4"><p className="text-sm text-slate-600">Recorded orders</p><p className="mt-1 text-2xl font-bold text-amber-700">{transactions.length}</p><p className="mt-1 text-xs text-slate-500">Transaction records</p></div>
    </div>

    <div className="mb-6 overflow-hidden rounded-xl border border-slate-100">
      <div className="border-b border-slate-100 px-4 py-3"><h4 className="font-semibold text-slate-900">Vendor performance</h4><p className="mt-1 text-xs text-slate-500">Sales and catalogue metrics based on currently loaded records.</p></div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500"><tr><th className="px-4 py-3">Vendor</th><th className="px-4 py-3">Products</th><th className="px-4 py-3">Transactions</th><th className="px-4 py-3">Units sold</th><th className="px-4 py-3">Sales revenue</th></tr></thead>
          <tbody>
            {vendorPerformance.map((vendor) => <tr key={vendor._id} className="border-t border-slate-100"><td className="px-4 py-3"><p className="font-semibold text-slate-800">{vendor.business_name || vendor.name || "Vendor"}</p><p className="text-xs text-slate-500">{vendor.email || "—"}</p></td><td className="px-4 py-3 tabular-nums">{vendor.productCount}</td><td className="px-4 py-3 tabular-nums">{vendor.orderCount}</td><td className="px-4 py-3 tabular-nums">{vendor.unitsSold}</td><td className="px-4 py-3 font-semibold text-emerald-700">{formatMoney(vendor.revenue)}</td></tr>)}
            {!loading && vendorPerformance.length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No vendor records available.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>

<div className="mb-4">
      <input
        type="text"
        value={vendorSearch}
        onChange={(e) => setVendorSearch(e.target.value)}
        placeholder="Search vendor by name, email, business or address..."
        className="w-full rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100"
      />
    </div>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Vendor</th>
            <th className="px-4 py-3">Business</th>
            <th className="px-4 py-3">Address</th>
            <th className="px-4 py-3">Status</th>
          </tr>
        </thead>
        <tbody>
          {vendors
  .filter((vendor) =>
    [
      vendor.name,
      vendor.email,
      vendor.business_name,
      vendor.address,
      vendor.status,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value)
          .toLowerCase()
          .includes(vendorSearch.trim().toLowerCase())
      )
  )
  .map((vendor) => (
            <tr key={vendor._id} className="border-t border-slate-100">
              <td className="px-4 py-4">
                <p className="font-semibold text-slate-800">
                  {vendor.name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {vendor.email}
                </p>
              </td>
              <td className="px-4 py-4">
                {vendor.business_name || "—"}
              </td>
              <td className="px-4 py-4">
                {vendor.address || "—"}
              </td>
              <td className="px-4 py-4">
                <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                  {vendor.status || "active"}
                </span>
              </td>
            </tr>
          ))}
          {!loading &&
  vendors.filter((vendor) =>
    [
      vendor.name,
      vendor.email,
      vendor.business_name,
      vendor.address,
      vendor.status,
    ]
      .filter(Boolean)
      .some((value) =>
        String(value)
          .toLowerCase()
          .includes(vendorSearch.trim().toLowerCase())
      )
  ).length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                No vendors found.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </section>
)}

{active === "Products" && (
  <section className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
      <div>
        <h3 className="text-lg font-bold text-slate-900">
          Product Management
        </h3>
        <p className="mt-1 text-sm text-slate-500">
          Add and manage marketplace products.
        </p>
      </div>
      <button
        onClick={() => {
          setShowProductForm(!showProductForm);
          setProductMessage("");
        }}
        className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
      >
        {showProductForm ? "Cancel" : "+ Add Product"}
      </button>
    </div>

    {showProductForm && (
      <form
        onSubmit={addProduct}
        className="mb-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
      >
        <input
          required
          value={productName}
          onChange={(e) => setProductName(e.target.value)}
          placeholder="Product name"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <input
          required
          value={productCategory}
          onChange={(e) => setProductCategory(e.target.value)}
          placeholder="Category (e.g. Electronics)"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <input
          required
          type="number"
          min="0.01"
          step="0.01"
          value={productPrice}
          onChange={(e) => setProductPrice(e.target.value)}
          placeholder="Price (₹)"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <input
          required
          type="number"
          min="0"
          step="1"
          value={productStock}
          onChange={(e) => setProductStock(e.target.value)}
          placeholder="Stock quantity"
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
        />
        <select
          required
          value={productVendor}
          onChange={(e) => setProductVendor(e.target.value)}
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm sm:col-span-2"
        >
          <option value="">Select vendor</option>
          {vendors.map((vendor) => (
            <option key={vendor._id} value={vendor._id}>
              {vendor.business_name || vendor.name} ({vendor.email})
            </option>
          ))}
        </select>
        <textarea
          required
          value={productDescription}
          onChange={(e) => setProductDescription(e.target.value)}
          placeholder="Product description"
          rows={3}
          className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm sm:col-span-2"
        />
        <button
          type="submit"
          disabled={productSaving || vendors.length === 0}
          className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2"
        >
          {productSaving
            ? "Saving..."
            : vendors.length === 0
              ? "Add a vendor first"
              : "Save Product"}
        </button>
        {productMessage && (
          <p className="text-sm sm:col-span-2">{productMessage}</p>
        )}
      </form>
    )}

    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_180px_190px]">
      <input value={productSearch} onChange={(e) => setProductSearch(e.target.value)} placeholder="Search by product, category or vendor..." className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-100" />
      <select value={productStockFilter} onChange={(e) => setProductStockFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
        <option>All</option><option>Healthy</option><option>Low stock</option><option>Out of stock</option>
      </select>
      <select value={productSort} onChange={(e) => setProductSort(e.target.value)} aria-label="Sort products" className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm">
        <option value="name-asc">Sort: Name (A–Z)</option>
        <option value="price-low">Price: Low to high</option>
        <option value="price-high">Price: High to low</option>
        <option value="stock-low">Stock: Low to high</option>
        <option value="stock-high">Stock: High to low</option>
      </select>
    </div>
    <p className="mb-3 text-xs text-slate-500">Showing {sortedAdminProducts.length} of {products.length} products</p>
    <div className="mb-3 flex flex-wrap gap-2 text-xs">
      <span className="rounded-full bg-slate-100 px-3 py-1.5 font-semibold text-slate-600">{products.length} total products</span>
      <span className="rounded-full bg-amber-50 px-3 py-1.5 font-semibold text-amber-700">{products.filter((p) => Number(p.stock_quantity || 0) > 0 && Number(p.stock_quantity || 0) <= 5).length} low stock</span>
      <span className="rounded-full bg-red-50 px-3 py-1.5 font-semibold text-red-700">{products.filter((p) => Number(p.stock_quantity || 0) <= 0).length} out of stock</span>
    </div>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Product</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Price</th>
            <th className="px-4 py-3">Stock</th>
          </tr>
        </thead>
        <tbody>
          {sortedAdminProducts.map((product) => (
            <tr key={product._id} className="border-t border-slate-100">
              <td className="px-4 py-4">
                <p className="font-semibold text-slate-800">
                  {product.name}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {product.description}
                </p>
              </td>
              <td className="px-4 py-4">{product.category || "—"}</td>
              <td className="px-4 py-4 font-semibold">
                {formatMoney(product.price)}
              </td>
              <td className="px-4 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${Number(product.stock_quantity || 0) <= 0 ? "bg-red-50 text-red-700" : Number(product.stock_quantity || 0) <= 5 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700"}`}>{product.stock_quantity ?? 0} units · {Number(product.stock_quantity || 0) <= 0 ? "Out of stock" : Number(product.stock_quantity || 0) <= 5 ? "Low stock" : "In stock"}</span></td>
            </tr>
          ))}
          {!loading && filteredAdminProducts.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                No products match your search or stock filter.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  </section>
)}
{active === "Warehouses" && (
  <section className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-5">
      <h3 className="text-lg font-bold text-slate-900">
        Warehouse Management
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        Manage your warehouses and storage locations.
      </p>
    </div>
    <div className="mb-6">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <h4 className="font-bold text-slate-900">Warehouse Inventory Summary</h4>
          <p className="text-xs text-slate-500">Stock overview across all warehouse locations.</p>
        </div>
        <button
          type="button"
          onClick={() => loadWarehouseSummaries(warehouses)}
          disabled={warehouseSummaryLoading}
          className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
        >
          {warehouseSummaryLoading ? "Updating…" : "Refresh summaries"}
        </button>
      </div>

      {warehouseSummaryError && (
        <p className="mb-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{warehouseSummaryError}</p>
      )}

      {warehouseSummaryLoading && warehouseSummaries.length === 0 ? (
        <p className="rounded-xl border border-slate-100 p-4 text-sm text-slate-500">Loading warehouse summaries…</p>
      ) : warehouseSummaries.length === 0 ? (
        <p className="rounded-xl border border-slate-100 p-4 text-sm text-slate-500">No warehouse summary available.</p>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
          {warehouseSummaries.map((warehouse) => (
            <button
              key={warehouse._id}
              type="button"
              onClick={() => {
                setSelectedWarehouse(warehouse._id);
                loadWarehouseInventory(warehouse._id);
                document.getElementById("warehouse-stock-details")?.scrollIntoView({
                  behavior: "smooth",
                  block: "start",
                });
              }}
              aria-pressed={String(selectedWarehouse) === String(warehouse._id)}
              className={`w-full rounded-xl border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-500 ${String(selectedWarehouse) === String(warehouse._id) ? "border-indigo-500 bg-indigo-50/40 ring-1 ring-indigo-200" : "border-slate-200 bg-white"}`}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <h5 className="font-semibold text-slate-900">{warehouse.name}</h5>
                <span className={`rounded-full px-2 py-1 text-[10px] font-semibold ${warehouse.status === "active" ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"}`}>
                  {warehouse.status || "unknown"}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Total Products</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{warehouse.totalProducts}</p>
                </div>
                <div className="rounded-lg bg-slate-50 p-3">
                  <p className="text-xs text-slate-500">Total Units</p>
                  <p className="mt-1 text-xl font-bold text-slate-900">{warehouse.totalUnits}</p>
                </div>
                <div className="rounded-lg bg-amber-50 p-3">
                  <p className="text-xs text-amber-700">Low Stock (1–5)</p>
                  <p className="mt-1 text-lg font-bold text-amber-800">{warehouse.lowStockProducts}</p>
                </div>
                <div className="rounded-lg bg-rose-50 p-3">
                  <p className="text-xs text-rose-700">Out of Stock</p>
                  <p className="mt-1 text-lg font-bold text-rose-800">{warehouse.outOfStockProducts}</p>
                </div>
              </div>
              {warehouse.location && <p className="mt-3 text-xs text-slate-500">Location: {warehouse.location}</p>}
              <p className="mt-3 text-xs font-semibold text-indigo-600">
                {String(selectedWarehouse) === String(warehouse._id) ? "Currently viewing" : "View warehouse stock →"}
              </p>
            </button>
          ))}
        </div>
      )}
    </div>

    <div className="mb-5 rounded-xl bg-slate-50 p-4">
  <label className="mb-2 block text-sm font-semibold text-slate-700">
    Select Warehouse
  </label>

  <select
    value={selectedWarehouse}
    onChange={(e) => {
      const warehouseId = e.target.value;
      setSelectedWarehouse(warehouseId);
      loadWarehouseInventory(warehouseId);
    }}
    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
  >
    <option value="">Choose a warehouse</option>
    {warehouses.map((warehouse) => (
      <option key={warehouse._id} value={warehouse._id}>
        {warehouse.name}
      </option>
    ))}
  </select>
</div>

{warehouseInventoryError && (
  <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
    {warehouseInventoryError}
  </p>
)}

<div id="warehouse-stock-details" className="mb-6 scroll-mt-6 overflow-x-auto rounded-xl border border-slate-100">
  <div className="flex flex-wrap items-center justify-between gap-2 p-4">
    <div>
      <h4 className="font-bold text-slate-900">
        Warehouse-wise Stock
      </h4>
      <p className="mt-1 text-xs text-slate-500">
        {warehouses.find((warehouse) => String(warehouse._id) === String(selectedWarehouse))?.name || "Select a warehouse"} · Low-stock rows are highlighted.
      </p>
    </div>
    {selectedWarehouse && (
      <button
        type="button"
        onClick={() => loadWarehouseInventory(selectedWarehouse)}
        disabled={warehouseInventoryLoading}
        className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 disabled:opacity-50"
      >
        {warehouseInventoryLoading ? "Refreshing…" : "Refresh stock"}
      </button>
    )}
  </div>

  <div className="flex flex-col gap-3 px-4 pb-4 sm:flex-row">
    <input
      type="search"
      value={warehouseStockSearch}
      onChange={(e) => setWarehouseStockSearch(e.target.value)}
      placeholder="Search products in this warehouse…"
      aria-label="Search warehouse products"
      className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm outline-none focus:border-indigo-400 sm:flex-1"
    />
    <select
      value={warehouseStockFilter}
      onChange={(e) => setWarehouseStockFilter(e.target.value)}
      aria-label="Filter warehouse stock"
      className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
    >
      <option value="All">All stock</option>
      <option value="Low">Low stock (1–5)</option>
      <option value="Out">Out of stock</option>
      <option value="In">In stock (6+)</option>
    </select>
  </div>
  {warehouseInventoryLoading ? (
    <p className="p-4 text-sm text-slate-500">
      Loading inventory...
    </p>
  ) : (
    <table className="w-full min-w-[500px] text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
        <tr>
          <th className="px-4 py-3">Product</th>
          <th className="px-4 py-3">Warehouse</th>
          <th className="px-4 py-3">Quantity</th>
        </tr>
      </thead>
      <tbody>
        {warehouseInventory.filter((item) => {
          const query = warehouseStockSearch.trim().toLowerCase();
          const name = String(item.product_name || "").toLowerCase();
          const matchesSearch = !query || name.includes(query);
          const quantity = Number(item.quantity || 0);
          const matchesFilter =
            warehouseStockFilter === "All" ||
            (warehouseStockFilter === "Low" && quantity > 0 && quantity <= 5) ||
            (warehouseStockFilter === "Out" && quantity <= 0) ||
            (warehouseStockFilter === "In" && quantity > 5);
          return matchesSearch && matchesFilter;
        }).map((item) => (
          <tr key={item._id} className={`border-t ${Number(item.quantity || 0) <= 5 ? "border-amber-200 bg-amber-50/70" : "border-slate-100"}`}>
            <td className="px-4 py-3 font-semibold">
              {item.product_name}
            </td>
            <td className="px-4 py-3">
              {item.warehouse_name}
            </td>
            <td className="px-4 py-3">
              <span className={`inline-flex rounded-full px-2.5 py-1 font-bold ${Number(item.quantity || 0) <= 0 ? "bg-rose-100 text-rose-700" : Number(item.quantity || 0) <= 5 ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-700"}`}>
                {Number(item.quantity || 0)} {Number(item.quantity || 0) <= 0 ? "· Out of stock" : Number(item.quantity || 0) <= 5 ? "· Low stock" : ""}
              </span>
            </td>
          </tr>
        ))}

        {selectedWarehouse && warehouseInventory.length === 0 && (
          <tr>
            <td colSpan={3} className="px-4 py-5 text-center text-slate-500">
              No inventory found in this warehouse.
            </td>
          </tr>
        )}
        {selectedWarehouse && warehouseInventory.length > 0 && warehouseInventory.filter((item) => {
          const query = warehouseStockSearch.trim().toLowerCase();
          const matchesSearch = !query || String(item.product_name || "").toLowerCase().includes(query);
          const quantity = Number(item.quantity || 0);
          const matchesFilter =
            warehouseStockFilter === "All" ||
            (warehouseStockFilter === "Low" && quantity > 0 && quantity <= 5) ||
            (warehouseStockFilter === "Out" && quantity <= 0) ||
            (warehouseStockFilter === "In" && quantity > 5);
          return matchesSearch && matchesFilter;
        }).length === 0 && (
          <tr>
            <td colSpan={3} className="px-4 py-5 text-center text-slate-500">
              No products match this search or stock filter.
            </td>
          </tr>
        )}

        {!selectedWarehouse && (
          <tr>
            <td colSpan={3} className="px-4 py-5 text-center text-slate-500">
              Select a warehouse to view its stock.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )}
</div>
{/* Stock Transfer Form */}
<div className="mb-6 rounded-xl border border-slate-200 bg-white p-5">
  <h3 className="mb-4 text-lg font-bold text-slate-900">
    Transfer Stock Between Warehouses
  </h3>

  <form
    onSubmit={handleStockTransfer}
    className="grid grid-cols-1 gap-4 sm:grid-cols-2"
  >
    {/* Select Product */}
    <select
      required
      value={transferProduct}
      onChange={async (e) => {
        const nextProductId = e.target.value;
        const nextProduct = products.find((item) => String(item._id) === String(nextProductId));
        const nextVendorId = String(nextProduct?.vendor_id || "");
        const nextVendorWarehouses = nextVendorId
          ? warehouses.filter((warehouse) => String(warehouse.vendor_id) === nextVendorId)
          : [];
        setTransferProduct(nextProductId);
        setTransferSource("");
        setTransferDestination("");
        setTransferQuantity("");
        setTransferMessage("");
        setTransferWarehouseStocks({});
        await loadTransferWarehouseStocks(nextProductId, nextVendorWarehouses);
      }}
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
    >
      <option value="">Select Product</option>
      {products.map((product) => (
        <option key={product._id} value={product._id}>
          {product.name}
        </option>
      ))}
    </select>

    {/* Source Warehouse */}
    <select
      required
      value={transferSource}
      onChange={(e) => {
        setTransferSource(e.target.value);
        if (e.target.value === transferDestination) setTransferDestination("");
        setTransferQuantity("");
        setTransferMessage("");
      }}
      disabled={!transferProduct || transferVendorWarehouses.length === 0}
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm disabled:bg-slate-100"
    >
      <option value="">Source Warehouse</option>
      {transferSourceWarehouses.map((warehouse) => (
        <option key={warehouse._id} value={warehouse._id}>
          {warehouse.name} · {transferWarehouseStocks[String(warehouse._id)]} available
        </option>
      ))}
    </select>

    {/* Destination Warehouse */}
    <select
      required
      value={transferDestination}
      onChange={(e) => {
        setTransferDestination(e.target.value);
        setTransferMessage("");
      }}
      disabled={!transferProduct || transferVendorWarehouses.filter((warehouse) => String(warehouse._id) !== String(transferSource)).length === 0}
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm disabled:bg-slate-100"
    >
      <option value="">Destination Warehouse</option>
      {transferVendorWarehouses
        .filter((warehouse) => String(warehouse._id) !== String(transferSource))
        .map((warehouse) => (
        <option key={warehouse._id} value={warehouse._id}>
          {warehouse.name}
        </option>
      ))}
    </select>

    {transferProduct && transferVendorWarehouses.length < 2 && (
      <p className="text-xs text-amber-700 sm:col-span-2">
        This product's vendor has {transferVendorWarehouses.length} warehouse(s). At least two warehouses from the same vendor are required for a transfer.
      </p>
    )}

    {transferStockLoading && (
      <p className="text-sm text-slate-500 sm:col-span-2">Checking product stock across this vendor's warehouses…</p>
    )}
    {transferProduct && !transferStockLoading && transferSourceWarehouses.length === 0 && (
      <p className="text-sm text-amber-700 sm:col-span-2">This product has no allocated stock in any of its vendor's warehouses. Allocate stock to a warehouse first.</p>
    )}
    {transferSource && (
      <p className="text-sm font-medium text-indigo-700 sm:col-span-2">
        Available in selected source: {transferSourceStock} units
      </p>
    )}

    {/* Transfer Quantity */}
    <input
      required
      type="number"
      min="1"
      max={transferSource ? transferSourceStock : undefined}
      value={transferQuantity}
      onChange={(e) => setTransferQuantity(e.target.value)}
      placeholder={transferSource ? `Transfer Quantity (max ${transferSourceStock})` : "Transfer Quantity"}
      disabled={!transferSource || transferSourceStock <= 0}
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm disabled:bg-slate-100"
    />

    {/* Transfer Button */}
    <button
      type="submit"
      disabled={transferLoading}
      className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60 sm:col-span-2"
    >
      {transferLoading ? "Transferring..." : "Transfer Stock"}
    </button>

    {/* Transfer Message */}
    {transferMessage && (
      <p className="text-sm font-medium sm:col-span-2">
        {transferMessage}
      </p>
    )}
  </form>
</div>
<div className="mb-5 flex justify-end">
  <button
    type="button"
    onClick={() => {
      setShowWarehouseForm(!showWarehouseForm);
      setWarehouseMessage("");
    }}
    className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white hover:bg-indigo-700"
  >
    {showWarehouseForm ? "Cancel" : "+ Add Warehouse"}
  </button>
</div>

{showWarehouseForm && (
  <form
    onSubmit={addWarehouse}
    className="mb-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-2"
  >
    <input
      required
      value={warehouseName}
      onChange={(e) => setWarehouseName(e.target.value)}
      placeholder="Warehouse name"
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
    />

    <input
      required
      value={warehouseLocation}
      onChange={(e) => setWarehouseLocation(e.target.value)}
      placeholder="Location (e.g. Bhubaneswar, Odisha)"
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
    />

    <input
      required
      value={warehouseAddress}
      onChange={(e) => setWarehouseAddress(e.target.value)}
      placeholder="Full address"
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
    />

    <select
      required
      value={warehouseVendor}
      onChange={(e) => setWarehouseVendor(e.target.value)}
      className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
    >
      <option value="">Select vendor</option>
      {vendors.map((vendor) => (
        <option key={vendor._id} value={vendor._id}>
          {vendor.business_name || vendor.name}
        </option>
      ))}
    </select>

    <button
      type="submit"
      disabled={warehouseSaving}
      className="rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60 sm:col-span-2"
    >
      {warehouseSaving ? "Saving..." : "Create Warehouse"}
    </button>
    {warehouseMessage && (
      <p className="text-sm sm:col-span-2">{warehouseMessage}</p>
    )}
  </form>
)}
    {/* Stock Transfer History */}
<div className="mb-6 overflow-x-auto rounded-xl border border-slate-100 bg-white">
  <div className="flex items-center justify-between p-4">
    <h3 className="text-lg font-bold text-slate-900">
      Stock Transfer History
    </h3>

    <button
      type="button"
      onClick={loadTransferHistory}
      className="rounded-lg bg-indigo-50 px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-100"
    >
      Refresh
    </button>
  </div>

  {transferHistoryLoading ? (
    <p className="p-4 text-sm text-slate-500">
      Loading transfer history...
    </p>
  ) : (
    <table className="w-full min-w-[700px] text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
        <tr>
          <th className="px-4 py-3">Product</th>
          <th className="px-4 py-3">Source</th>
          <th className="px-4 py-3">Destination</th>
          <th className="px-4 py-3">Quantity</th>
          <th className="px-4 py-3">Status</th>
          <th className="px-4 py-3">Date</th>
        </tr>
      </thead>

      <tbody>
        {transferHistory.map((item) => (
          <tr key={item._id} className="border-t border-slate-100">
            <td className="px-4 py-3 font-semibold">
              {item.product_name}
            </td>
            <td className="px-4 py-3">
              {item.source_warehouse_name}
            </td>
            <td className="px-4 py-3">
              {item.destination_warehouse_name}
            </td>
            <td className="px-4 py-3 font-bold">
              {item.quantity}
            </td>
            <td className="px-4 py-3">
              <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                {item.status}
              </span>
            </td>
            <td className="px-4 py-3 text-slate-500">
              {item.created_at
                ? new Date(item.created_at).toLocaleString()
                : "—"}
            </td>
          </tr>
        ))}

        {transferHistory.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-5 text-center text-slate-500">
              No stock transfers found.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  )}
</div>


    {warehouseError && (
      <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {warehouseError}
      </p>
    )}

    {warehouseLoading ? (
      <p className="py-6 text-center text-slate-500">
        Loading warehouses...
      </p>
    ) : (
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {warehouses.map((warehouse) => (
          <div
            key={warehouse._id}
            className="rounded-xl border border-slate-200 p-5"
          >
            <div className="flex items-start justify-between gap-3">
              <h4 className="font-bold text-slate-900">
                {warehouse.name}
              </h4>
              <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                {warehouse.status}
              </span>
            </div>

            <p className="mt-3 text-sm text-slate-600">
              Location: {warehouse.location}
            </p>
            <p className="mt-1 text-sm text-slate-600">
              Address: {warehouse.address}
            </p>
          </div>
        ))}

        {warehouses.length === 0 && (
          <p className="text-sm text-slate-500">
            No warehouses found.
          </p>
        )}
      </div>
    )}
  </section>
)}

{active === "Inventory Turnover" && (
  <section className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-6">
      <h3 className="text-lg font-bold text-slate-900">
        Inventory Turnover Analytics
      </h3>
     <p className="mt-1 text-sm text-slate-500">
  Inventory performance for {turnoverPeriod || "Last 30 Days"}
</p>
    </div>

    <div className="mb-6 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
  <div className="rounded-xl bg-indigo-50 p-5">
    <p className="text-sm font-medium text-indigo-600">
      Total Products
    </p>
    <h3 className="mt-2 text-3xl font-bold text-indigo-900">
      {turnoverData.length}
    </h3>
  </div>

  <div className="rounded-xl bg-emerald-50 p-5">
    <p className="text-sm font-medium text-emerald-600">
      Fast Moving
    </p>
    <h3 className="mt-2 text-3xl font-bold text-emerald-900">
      {turnoverData.filter(
        (item) => item.movement_status === "Fast Moving"
      ).length}
    </h3>
  </div>

  <div className="rounded-xl bg-amber-50 p-5">
    <p className="text-sm font-medium text-amber-600">
      Moderate Moving
    </p>
    <h3 className="mt-2 text-3xl font-bold text-amber-900">
      {turnoverData.filter(
        (item) => item.movement_status === "Moderate Moving"
      ).length}
    </h3>
  </div>

  <div className="rounded-xl bg-red-50 p-5">
    <p className="text-sm font-medium text-red-600">
      Slow Moving
    </p>
    <h3 className="mt-2 text-3xl font-bold text-red-900">
      {turnoverData.filter(
        (item) => item.movement_status === "Slow Moving"
      ).length}
    </h3>
  </div>
</div>
<div className="mb-6 rounded-xl border border-slate-100 bg-white p-5">
  <h3 className="mb-1 text-lg font-bold text-slate-900">
    Product Turnover Ratio Chart
  </h3>

  <p className="mb-5 text-sm text-slate-500">
    Compare inventory turnover ratios across products.
  </p>

  {turnoverData.length === 0 ? (
    <p className="py-4 text-center text-sm text-slate-500">
      No chart data available.
    </p>
  ) : (
    <div className="space-y-5">
      {turnoverData.map((item, index) => {
        const maxRatio = Math.max(
          ...turnoverData.map(
            (product) =>
              Number(product.inventory_turnover_ratio) || 0
          ),
          1
        );

        const barWidth =
          (Number(item.inventory_turnover_ratio || 0) /
            maxRatio) *
          100;

        return (
          <div key={item.product_id}>
            <div className="mb-2 flex items-center justify-between gap-3">
              <span className="truncate text-sm font-medium text-slate-700">
                {item.product_name}
              </span>

              <span className="text-sm font-bold text-slate-900">
                {item.inventory_turnover_ratio}
              </span>
            </div>

            <div className="h-3 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${barWidth}%`,
                  backgroundColor:
                    chartColors[index % chartColors.length],
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  )}
</div>
<div className="mb-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
  <h3 className="text-lg font-bold text-amber-900">
    Low Turnover Alerts
  </h3>

  <p className="mb-4 mt-1 text-sm text-amber-700">
    Products that need attention due to low or zero sales.
  </p>

  {turnoverData.filter(
    (item) =>
      Number(item.inventory_turnover_ratio) < 1
  ).length === 0 ? (
    <p className="text-sm text-emerald-700">
      No low turnover alerts. All products are performing well!
    </p>
  ) : (
    <div className="space-y-3">
      {turnoverData
        .filter(
          (item) =>
            Number(item.inventory_turnover_ratio) < 1
        )
        .map((item) => (
          <div
            key={item.product_id}
            className="flex flex-col justify-between gap-2 rounded-lg border border-amber-100 bg-white p-3 sm:flex-row sm:items-center"
          >
            <div>
              <p className="font-semibold text-slate-800">
                {item.product_name}
              </p>
              <p className="text-sm text-slate-500">
                Units Sold: {item.units_sold} | Current Stock:{" "}
                {item.current_stock}
              </p>
            </div>

            <div className="text-left sm:text-right">
              <p className="text-sm font-bold text-red-600">
                {Number(item.units_sold) === 0
                  ? "Zero Sales"
                  : "Low Turnover"}
              </p>
              <p className="text-xs text-slate-500">
                Turnover Ratio: {item.inventory_turnover_ratio}
              </p>
            </div>
          </div>
        ))}
    </div>
  )}
</div>
    {turnoverError && (
      <p className="mb-4 rounded-lg bg-red-50 p-3 text-sm text-red-700">
        {turnoverError}
      </p>
    )}

    {turnoverLoading ? (
      <p className="py-8 text-center text-slate-500">
        Loading inventory turnover...
      </p>
    ) : (
      <div className="overflow-x-auto rounded-xl border border-slate-100">
        <table className="w-full min-w-[750px] text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase text-slate-500">
            <tr>
              <th className="px-4 py-3">Product</th>
              <th className="px-4 py-3">Units Sold</th>
              <th className="px-4 py-3">Current Stock</th>
              <th className="px-4 py-3">Average Inventory</th>
              <th className="px-4 py-3">Turnover Ratio</th>
              <th className="px-4 py-3">Movement Status</th>
            </tr>
          </thead>

          <tbody>
            {turnoverData.map((item) => (
              <tr
                key={item.product_id}
                className="border-t border-slate-100"
              >
                <td className="px-4 py-3 font-semibold text-slate-900">
                  {item.product_name}
                </td>
                <td className="px-4 py-3">{item.units_sold}</td>
                <td className="px-4 py-3">{item.current_stock}</td>
                <td className="px-4 py-3">{item.average_inventory}</td>
                <td className="px-4 py-3 font-bold">
                  {item.inventory_turnover_ratio}
                </td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-3 py-1 text-xs font-semibold ${
                      item.movement_status === "Fast Moving"
                        ? "bg-emerald-50 text-emerald-700"
                        : item.movement_status === "Moderate Moving"
                        ? "bg-amber-50 text-amber-700"
                        : "bg-red-50 text-red-700"
                    }`}
                  >
                    {item.movement_status}
                  </span>
                </td>
              </tr>
            ))}

            {turnoverData.length === 0 && (
              <tr>
                <td
                  colSpan={6}
                  className="px-4 py-6 text-center text-slate-500"
                >
                  No inventory turnover data available.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    )}
  </section>
)}

{active === "Inventory" && (
  <section className="mb-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
    <div className="mb-5">
      <h3 className="text-lg font-bold text-slate-900">
        Inventory Management
      </h3>
      <p className="mt-1 text-sm text-slate-500">
        Monitor product stock and adjust quantities.
      </p>
    </div>

    <div className="mb-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
      <div className="rounded-xl border border-slate-100 bg-slate-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-slate-500">Total stock units</p><p className="mt-1 text-2xl font-bold text-slate-900">{inventoryUnits.toLocaleString("en-IN")}</p><p className="text-xs text-slate-500">{products.length} products tracked</p></div>
      <div className="rounded-xl border border-amber-100 bg-amber-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-amber-700">Low stock</p><p className="mt-1 text-2xl font-bold text-amber-900">{lowStockProductCount}</p><p className="text-xs text-amber-700">1–10 units remaining</p></div>
      <div className="rounded-xl border border-red-100 bg-red-50 p-4"><p className="text-xs font-semibold uppercase tracking-wide text-red-700">Out of stock</p><p className="mt-1 text-2xl font-bold text-red-900">{outOfStockProductCount}</p><p className="text-xs text-red-700">Products needing immediate restock</p></div>
    </div>

    <form
      onSubmit={updateStock}
      className="mb-6 grid grid-cols-1 gap-4 rounded-xl bg-slate-50 p-4 sm:grid-cols-3"
    >
      <select
        required
        value={stockProductId}
        onChange={(e) => setStockProductId(e.target.value)}
        className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
      >
        <option value="">Select product</option>
        {products.map((product) => (
          <option key={product._id} value={product._id}>
            {product.name} — Stock: {product.stock_quantity ?? 0}
          </option>
        ))}
      </select>

      <input
        required
        type="number"
        step="1"
        value={stockChange}
        onChange={(e) => setStockChange(e.target.value)}
        placeholder="Quantity change (+5 or -2)"
        className="rounded-lg border border-slate-200 bg-white px-3 py-3 text-sm"
      />

      <button
        type="submit"
        disabled={stockSaving || products.length === 0}
        className="rounded-lg bg-indigo-600 px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
      >
        {stockSaving ? "Updating..." : "Update Stock"}
      </button>

      {stockMessage && (
        <p className="text-sm sm:col-span-3">{stockMessage}</p>
      )}
    </form>

    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-[minmax(0,1fr)_190px]">
      <input value={inventorySearch} onChange={(e) => setInventorySearch(e.target.value)} placeholder="Search inventory by product, category or vendor..." className="w-full rounded-xl border border-slate-200 px-4 py-3 text-sm outline-none focus:border-indigo-500" />
      <select value={inventoryStatusFilter} onChange={(e) => setInventoryStatusFilter(e.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-3 text-sm"><option>All</option><option>In stock</option><option>Low stock</option><option>Out of stock</option></select>
    </div>
    <p className="mb-3 text-xs text-slate-500">Showing {filteredInventoryProducts.length} of {products.length} products · Low-stock threshold: 10 units</p>
    <div className="overflow-x-auto">
      <table className="w-full min-w-[600px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase text-slate-500">
          <tr>
            <th className="px-4 py-3">Product</th>
            <th className="px-4 py-3">Category</th>
            <th className="px-4 py-3">Current Stock</th>
            <th className="px-4 py-3">Stock Status</th>
          </tr>
        </thead>
        <tbody>
          {filteredInventoryProducts.map((product) => {
            const quantity = Number(product.stock_quantity || 0);
            const status =
              quantity === 0
                ? "Out of Stock"
                : quantity <= 10
                  ? "Low Stock"
                  : "In Stock";

            return (
              <tr key={product._id} className="border-t border-slate-100">
                <td className="px-4 py-4 font-semibold text-slate-800">
                  {product.name}
                </td>
                <td className="px-4 py-4">{product.category || "—"}</td>
                <td className="px-4 py-4 font-semibold">{quantity}</td>
                <td className="px-4 py-4">
                  <span
                    className={`rounded-full px-3 py-1.5 text-xs font-semibold ${
                      quantity === 0
                        ? "bg-red-50 text-red-700"
                        : quantity <= 10
                          ? "bg-amber-50 text-amber-700"
                          : "bg-emerald-50 text-emerald-700"
                    }`}
                  >
                    {status}
                  </span>
                </td>
              </tr>
            );
          })}

          {!loading && filteredInventoryProducts.length === 0 && (
            <tr>
              <td colSpan={4} className="px-4 py-8 text-center text-slate-500">
                No products available. Add a product first.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
        {/* Smart Reorder Recommendations */}
    <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-5">
      <div className="flex flex-wrap items-center justify-between gap-2"><div><h3 className="text-lg font-bold text-amber-900">Smart Reorder Recommendations</h3><p className="mt-1 text-sm text-amber-700">Based on recent sales, lead time and target stock coverage.</p></div><button type="button" onClick={loadReorderRecommendations} disabled={reorderLoading} className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-amber-800 disabled:opacity-60">{reorderLoading ? "Refreshing..." : "Refresh suggestions"}</button></div>
      {reorderError && <p className="mt-3 text-sm text-red-700">{reorderError}</p>}
      {reorderLoading && reorderRecommendations.length === 0 && <p className="mt-3 text-sm text-amber-800">Loading reorder suggestions...</p>}
      {!reorderLoading && reorderRecommendations.length === 0 && !reorderError && <p className="mt-3 text-sm text-emerald-700">No reorder action is currently recommended.</p>}
      <div className="mt-4 space-y-3">{reorderRecommendations.map((item) => <div key={item.product_id} className="flex flex-col gap-2 rounded-lg bg-white p-3 sm:flex-row sm:items-center sm:justify-between"><div><p className="font-semibold text-slate-800">{item.product_name}</p><p className="text-xs text-slate-500">{item.category} · Current stock: {item.current_stock} · Suggested reorder: {item.suggested_reorder_quantity} units</p><p className="mt-1 text-xs text-slate-500">{item.recommendation_note || (item.days_remaining == null ? "Limited sales history; minimum-stock fallback applied." : "Estimated " + item.days_remaining + " days of stock remaining · " + item.units_sold_in_period + " units sold in 30 days.")}</p></div><span className="w-fit rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800">Reorder suggested</span></div>)}</div>
    </div>
    {/* Stock Movements History */}
<div className="mt-6 rounded-2xl border border-slate-100 bg-white p-5">
  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
    <div>
      <h3 className="text-lg font-bold text-slate-900">
        Stock Movements History
      </h3>
      <p className="text-sm text-slate-500">
        Track all stock additions and deductions.
      </p>
    </div>
    <span className="rounded-full bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700">
      {stockMovements.length} Movements
    </span>
  </div>

  <div className="overflow-x-auto">
    <table className="w-full min-w-[650px] text-left text-sm">
      <thead className="bg-slate-50 text-xs uppercase text-slate-500">
        <tr>
          <th className="px-4 py-3">Product</th>
          <th className="px-4 py-3">Action</th>
          <th className="px-4 py-3">Quantity</th>
          <th className="px-4 py-3">Previous Stock</th>
          <th className="px-4 py-3">New Stock</th>
          <th className="px-4 py-3">Date</th>
        </tr>
      </thead>
      <tbody>
        {stockMovements.map((movement) => (
          <tr key={movement._id} className="border-t border-slate-100">
            <td className="px-4 py-3 font-semibold text-slate-800">
              {movement.product_name}
            </td>
            <td className="px-4 py-3">
              <span className={`rounded-full px-2 py-1 text-xs font-semibold ${
                movement.action === "restock"
                  ? "bg-emerald-50 text-emerald-700"
                  : "bg-amber-50 text-amber-700"
              }`}>
                {movement.action}
              </span>
            </td>
            <td className="px-4 py-3 font-semibold">
              {movement.quantity}
            </td>
            <td className="px-4 py-3">{movement.previous_stock}</td>
            <td className="px-4 py-3">{movement.new_stock}</td>
            <td className="px-4 py-3 text-slate-500">
              {movement.created_at
                ? new Date(movement.created_at).toLocaleString("en-IN")
                : "—"}
            </td>
          </tr>
        ))}

        {stockMovements.length === 0 && (
          <tr>
            <td colSpan={6} className="px-4 py-6 text-center text-slate-500">
              No stock movements recorded yet.
            </td>
          </tr>
        )}
      </tbody>
    </table>
  </div>
</div>
  </section>
)}




        {active !== "Dashboard" && (
          <div className="mb-6 rounded-2xl border border-indigo-100 bg-indigo-50 p-4 text-sm text-indigo-800">
            <strong>{active}</strong> section selected.
            {active === "Vendors" && ` ${vendors.length} vendors registered.`}
            {active === "Products" && ` ${products.length} products listed.`}
            {active === "Inventory" && ` ${inventoryUnits} total units; ${lowStockProductCount + outOfStockProductCount} low/out-of-stock products (10-unit threshold).`}
            {active === "Transactions" && ` ${transactions.length} transactions recorded.`}
            {active === "Analytics" && ` Revenue: ${formatMoney(summary?.total_revenue)}; units sold: ${summary?.total_units_sold || 0}.`}
          </div>
        )}

        {active === "Dashboard" && (
          <>
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {stats.map((stat) => {
            const destination = {
              "Total Revenue": "Analytics",
              "Total Orders": "Transactions",
              "Active Vendors": "Vendors",
              "Total Products": "Products",
              "Low Stock Alerts": "Inventory",
            }[stat.label] || "Dashboard";

            return (
              <button
                key={stat.label}
                type="button"
                onClick={() => setActive(destination)}
                aria-label={`Open ${destination} section`}
                className="w-full rounded-2xl border border-slate-100 bg-white p-5 text-left shadow-sm transition hover:-translate-y-1 hover:border-indigo-200 hover:shadow-md focus:outline-none focus:ring-2 focus:ring-indigo-400 focus:ring-offset-2"
              >
                <div className="flex items-start justify-between">
                  <p className="text-sm font-medium text-slate-500">
                    {stat.label}
                  </p>
                  <div
                    className="flex h-11 w-11 items-center justify-center rounded-xl text-xl font-bold"
                    style={{ background: stat.tone, color: stat.ink }}
                  >
                    {stat.icon}
                  </div>
                </div>
                <h3 className="mt-4 break-words text-2xl font-bold tracking-tight text-slate-900">
                  {stat.value}
                </h3>
                <p className="mt-3 text-xs text-slate-500">{stat.description}</p>
                <div className="mt-3 flex items-center justify-between">
                  <span className="rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700">
                    Live data
                  </span>
                  <span className="text-xs font-semibold text-indigo-600">
                    Open section →
                  </span>
                </div>
              </button>
            );
          })}
        </section>

        <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-4">
            <h3 className="text-lg font-bold text-slate-900">Quick Actions</h3>
            <p className="mt-1 text-sm text-slate-500">Jump straight to common admin tasks.</p>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            <button type="button" onClick={() => { setActive("Products"); setShowProductForm(true); }} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-indigo-300 hover:bg-indigo-50 focus:outline-none focus:ring-2 focus:ring-indigo-400">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-indigo-100 text-xl text-indigo-700">＋</span>
              <span><span className="block text-sm font-semibold text-slate-800">Add Product</span><span className="mt-1 block text-xs text-slate-500">List a new product</span></span>
            </button>
            <button type="button" onClick={() => { setActive("Vendors"); setShowVendorForm(true); }} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-violet-300 hover:bg-violet-50 focus:outline-none focus:ring-2 focus:ring-violet-400">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-violet-100 text-xl text-violet-700">♙</span>
              <span><span className="block text-sm font-semibold text-slate-800">Add Vendor</span><span className="mt-1 block text-xs text-slate-500">Register a vendor</span></span>
            </button>
            <button type="button" onClick={() => setActive("Inventory")} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-emerald-300 hover:bg-emerald-50 focus:outline-none focus:ring-2 focus:ring-emerald-400">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-100 text-xl text-emerald-700">▤</span>
              <span><span className="block text-sm font-semibold text-slate-800">Manage Inventory</span><span className="mt-1 block text-xs text-slate-500">Review and update stock</span></span>
            </button>
            <button type="button" onClick={() => setActive("Transactions")} className="flex items-center gap-3 rounded-xl border border-slate-200 p-4 text-left transition hover:border-amber-300 hover:bg-amber-50 focus:outline-none focus:ring-2 focus:ring-amber-400">
              <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-amber-100 text-xl text-amber-700">↔</span>
              <span><span className="block text-sm font-semibold text-slate-800">View Transactions</span><span className="mt-1 block text-xs text-slate-500">Open transaction ledger</span></span>
            </button>
          </div>
        </section>

        <section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Recent Activity</h3>
              <p className="mt-1 text-sm text-slate-500">Latest transactions, stock changes, product additions and vendor registrations.</p>
            </div>
            <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">Latest 8 events</span>
          </div>
          {recentActivity.length ? (
            <div className="relative">
              <div className="absolute bottom-5 left-5 top-5 w-px bg-slate-200" />
              <div className="space-y-5">
                {recentActivity.map((item) => (
                  <div key={item.id} className="relative flex items-start gap-3">
                    <span className={`relative z-10 flex h-10 w-10 shrink-0 items-center justify-center rounded-full text-base ${item.tone}`}>{item.icon}</span>
                    <div className="min-w-0 flex-1 pt-0.5">
                      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
                        <p className="text-sm font-semibold text-slate-800">{item.title}</p>
                        <time className="text-xs text-slate-400">{new Date(item.date).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</time>
                      </div>
                      <p className="mt-1 break-words text-sm text-slate-500">{item.detail}</p>
                    </div>
                    <button type="button" onClick={() => setActive(item.action)} className="shrink-0 rounded-lg px-2 py-1 text-xs font-semibold text-indigo-600 transition hover:bg-indigo-50">View</button>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="rounded-xl bg-slate-50 px-4 py-8 text-center">
              <p className="text-sm font-medium text-slate-600">{loading ? "Loading recent activity…" : "No dated activity available yet."}</p>
              <p className="mt-1 text-xs text-slate-400">New records will appear here when their timestamps are available.</p>
            </div>
          )}
        </section>

        <section className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-3">
          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6 xl:col-span-2">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Sales overview</h3>
                <p className="mt-1 text-sm text-slate-500">
                  Units sold and sales activity
                </p>
              </div>
              <select
                value={period}
                onChange={(event) => setPeriod(event.target.value)}
                className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-400"
              >
                <option>This week</option>
                <option>This month</option>
                <option>This year</option>
              </select>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-3">
              <div className="rounded-xl bg-indigo-50 p-4">
                <p className="text-sm text-slate-500">Total units sold</p>
                <p className="mt-2 text-2xl font-bold text-indigo-700">
                  {summary?.total_units_sold ?? (loading ? "…" : 0)}
                </p>
              </div>
              <div className="rounded-xl bg-emerald-50 p-4">
                <p className="text-sm text-slate-500">Revenue</p>
                <p className="mt-2 break-words text-xl font-bold text-emerald-700">
                  {formatMoney(summary?.total_revenue)}
                </p>
              </div>
              <div className="rounded-xl bg-violet-50 p-4">
                <p className="text-sm text-slate-500">Transactions</p>
                <p className="mt-2 text-2xl font-bold text-violet-700">
                  {summary?.total_transactions ?? (loading ? "…" : 0)}
                </p>
              </div>
            </div>


<div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
  <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
    <h4 className="text-sm font-semibold text-slate-700">Revenue Trend</h4>
    <span className="text-xs text-slate-400">{period}</span>
  </div>

  {revenueChartData.some((item) => item.revenue > 0) ? (
    <ResponsiveContainer width="100%" height={280}>
      <LineChart data={revenueChartData} margin={{ top: 8, right: 12, left: 8, bottom: 4 }}>
        <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
        <XAxis dataKey="day" tick={{ fontSize: 12 }} />
        <YAxis
          tick={{ fontSize: 11 }}
          tickFormatter={formatCompactMoney}
          domain={[0, "auto"]}
          width={76}
        />
        <Tooltip formatter={(value) => [formatMoney(value), "Revenue"]} />
        <Legend />
        <Line
          type="monotone"
          dataKey="revenue"
          name="Revenue"
          stroke="#4F46E5"
          strokeWidth={3}
          dot={{ r: 3 }}
          activeDot={{ r: 6 }}
        />
      </LineChart>
    </ResponsiveContainer>
  ) : (
    <p className="flex h-[280px] items-center justify-center rounded-xl bg-slate-50 px-5 text-center text-sm text-slate-500">
      No recorded sales in this time range. Choose another period to view revenue activity.
    </p>
  )}
</div>

</div>

<div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
  <div className="rounded-xl border border-slate-200 bg-white p-5">
    <p className="text-sm text-slate-500">Revenue — Last 7 Days</p>
    <h3 className="mt-2 text-2xl font-bold text-green-600">
      ₹{last7DaysRevenue.toLocaleString("en-IN")}
    </h3>
  </div>

  <div className="rounded-xl border border-slate-200 bg-white p-5">
    <p className="text-sm text-slate-500">Revenue — Last 30 Days</p>
    <h3 className="mt-2 text-2xl font-bold text-blue-600">
      ₹{last30DaysRevenue.toLocaleString("en-IN")}
    </h3>
  </div>
</div>

          <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
            <h3 className="text-lg font-bold text-slate-900">Marketplace health</h3>

            <p className="mt-1 text-sm text-slate-500">Live inventory snapshot</p>

            <div className="mt-7 space-y-6">
              {[
                {
                  label: "Active vendors",
                  value: activeVendors,
                  percent: vendors.length
                    ? Math.min(100, (activeVendors / vendors.length) * 100)
                    : 0,
                  color: "bg-indigo-500",
                },
                {
                  label: "Products listed",
                  value: products.length,
                  percent: products.length ? 100 : 0,
                  color: "bg-emerald-500",
                },
                {
                  label: "Units in stock",
                  value: totalStock,
                  percent: totalStock ? 100 : 0,
                  color: "bg-violet-500",
                },
              ].map((item) => (
                <div key={item.label}>
                  <div className="mb-2 flex items-center justify-between gap-3 text-sm">
                    <span className="text-slate-500">{item.label}</span>
                    <span className="font-semibold text-slate-800">
                      {item.value}
                    </span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div
                      className={`h-full rounded-full ${item.color}`}
                      style={{ width: `${item.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 rounded-xl bg-indigo-50 p-4">
              <p className="text-sm font-semibold text-indigo-900">
                Inventory insight ✨
              </p>
              <p className="mt-1 text-xs leading-5 text-indigo-700">
                {lowStock
                  ? `${lowStock} products need a stock check.`
                  : "Keep monitoring inventory to maintain smooth operations."}
              </p>
              <button
                onClick={() => setActive("Inventory")}
                className="mt-3 text-xs font-semibold text-indigo-700 hover:underline"
              >
                View inventory →
              </button>
            </div>
          </div>
        </section>
{/* Product & Category Analysis */}
<section className="mt-6 rounded-2xl border border-slate-100 bg-white p-5 shadow-sm sm:p-6">
  <div className="flex flex-wrap items-start justify-between gap-3">
    <div>
      <h3 className="text-lg font-bold text-slate-900">Product &amp; Category Analysis</h3>
      <p className="mt-1 text-sm text-slate-500">Explore category mix, product sales and stock health from live marketplace data.</p>
    </div>
    <button onClick={() => setActive("Products")} className="rounded-xl px-3 py-2 text-sm font-semibold text-indigo-600 hover:bg-indigo-50">Manage products →</button>
  </div>

  <div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-3">
    <div className="rounded-xl bg-indigo-50 p-4">
      <p className="text-sm text-slate-600">Total products</p>
      <p className="mt-1 text-2xl font-bold text-indigo-700">{products.length.toLocaleString("en-IN")}</p>
      <p className="mt-1 text-xs text-slate-500">Across all categories</p>
    </div>
    <div className="rounded-xl bg-emerald-50 p-4">
      <p className="text-sm text-slate-600">Categories</p>
      <p className="mt-1 text-2xl font-bold text-emerald-700">{new Set(products.map((product) => String(product.category || "Uncategorized").trim().toLowerCase()).filter(Boolean)).size}</p>
      <p className="mt-1 text-xs text-slate-500">Distinct product groups</p>
    </div>
    <div className="rounded-xl bg-amber-50 p-4">
      <p className="text-sm text-slate-600">Products to check</p>
      <p className="mt-1 text-2xl font-bold text-amber-700">{productAnalytics.filter((product) => Number(product.stock_quantity || 0) <= 5).length}</p>
      <p className="mt-1 text-xs text-slate-500">Stock at or below 5 units</p>
    </div>
  </div>

  <div className="mt-6 grid grid-cols-1 gap-6 xl:grid-cols-2">
    <div>
      <div className="mb-3 flex items-center justify-between gap-3">
        <div><h4 className="font-semibold text-slate-900">Category distribution</h4><p className="text-xs text-slate-500">Number of listed products per category</p></div>
      </div>
      {(() => {
        const distribution = Object.values(productAnalytics.reduce((groups, product) => {
          const raw = String(product.category || "Uncategorized").trim();
          const key = raw.toLowerCase();
          const name = key === "electronics" ? "Electronics" : key === "mobiles" ? "Mobiles" : raw || "Uncategorized";
          if (!groups[key]) groups[key] = { name, count: 0 };
          groups[key].count += 1;
          return groups;
        }, {})).sort((a, b) => b.count - a.count);
        return distribution.length ? <div className="space-y-3">
          {distribution.map((category) => <button key={category.name} onClick={() => setProductCategoryFilter(category.name)} className="w-full rounded-xl p-3 text-left transition hover:bg-slate-50">
            <div className="mb-1 flex items-center justify-between gap-3 text-sm"><span className="font-medium text-slate-700">{category.name}</span><span className="font-semibold text-slate-900">{category.count} products</span></div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(3, category.count / Math.max(1, products.length) * 100)}%` }} /></div>
          </button>)}
        </div> : <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">Products will appear here when added.</p>;
      })()}
    </div>

    <div>
      <div className="mb-3"><h4 className="font-semibold text-slate-900">Top-selling products</h4><p className="text-xs text-slate-500">Ranked by units sold in recorded transactions</p></div>
      {topSellingProducts.length ? <div className="space-y-3">
        {topSellingProducts.map((product, index) => <div key={product._id || product.name} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 p-3">
          <div className="min-w-0"><p className="truncate text-sm font-semibold text-slate-800">{index + 1}. {product.name}</p><p className="mt-1 text-xs text-slate-500">{product.unitsSold} units sold</p></div>
          <p className="shrink-0 text-sm font-semibold text-emerald-700">{formatMoney(product.revenue)}</p>
        </div>)}
      </div> : <p className="rounded-xl bg-slate-50 p-5 text-sm text-slate-500">No product sales are recorded yet.</p>}
    </div>
  </div>

  <div className="mt-6 border-t border-slate-100 pt-5">
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h4 className="font-semibold text-slate-900">Product performance</h4><p className="text-xs text-slate-500">Filter products by category and compare sales with available stock.</p></div>
      <div className="flex flex-wrap gap-2">
        <button onClick={() => setProductCategoryFilter("All")} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${productCategoryFilter === "All" ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>All</button>
        {[...new Map(productAnalytics.map((product) => { const raw = String(product.category || "Uncategorized").trim(); const key = raw.toLowerCase(); const label = key === "electronics" ? "Electronics" : key === "mobiles" ? "Mobiles" : raw || "Uncategorized"; return [key, label]; })).values()].map((category) => <button key={category} onClick={() => setProductCategoryFilter(category)} className={`rounded-lg px-3 py-1.5 text-xs font-semibold ${productCategoryFilter === category ? "bg-indigo-600 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"}`}>{category}</button>)}
      </div>
    </div>
    <div className="mt-4 overflow-x-auto">
      <table className="w-full min-w-[650px] text-left text-sm">
        <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="rounded-l-lg px-4 py-3">Product</th><th className="px-4 py-3">Category</th><th className="px-4 py-3">Units sold</th><th className="px-4 py-3">Revenue</th><th className="rounded-r-lg px-4 py-3">Stock</th></tr></thead>
        <tbody>
          {productAnalytics.filter((product) => productCategoryFilter === "All" || String(product.category || "Uncategorized").trim().toLowerCase() === productCategoryFilter.toLowerCase()).sort((a, b) => b.unitsSold - a.unitsSold).map((product) => {
            const stock = Number(product.stock_quantity || 0);
            const stockTone = stock <= 5 ? "bg-red-50 text-red-700" : stock <= 10 ? "bg-amber-50 text-amber-700" : "bg-emerald-50 text-emerald-700";
            return <tr key={product._id || product.name} className="border-t border-slate-100"><td className="px-4 py-3 font-medium text-slate-800">{product.name || "Unnamed product"}</td><td className="px-4 py-3 text-slate-500">{product.category || "Uncategorized"}</td><td className="px-4 py-3 tabular-nums">{product.unitsSold.toLocaleString("en-IN")}</td><td className="px-4 py-3 font-semibold text-slate-800">{formatMoney(product.revenue)}</td><td className="px-4 py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${stockTone}`}>{stock} units</span></td></tr>;
          })}
          {productAnalytics.filter((product) => productCategoryFilter === "All" || String(product.category || "Uncategorized").trim().toLowerCase() === productCategoryFilter.toLowerCase()).length === 0 && <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-500">No products in this category.</td></tr>}
        </tbody>
      </table>
    </div>
    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500"><span>Showing {productAnalytics.filter((product) => productCategoryFilter === "All" || String(product.category || "Uncategorized").trim().toLowerCase() === productCategoryFilter.toLowerCase()).length} products</span><button onClick={() => setActive("Inventory")} className="font-semibold text-indigo-600 hover:underline">Review inventory →</button></div>
  </div>
</section>
        <section className="mt-6 overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-5 sm:px-6">
            <div>
              <h3 className="text-lg font-bold text-slate-900">Recent transactions</h3>
              <p className="mt-1 text-sm text-slate-500">
                Latest transactions stored in MongoDB
              </p>
            </div>
            <button
              onClick={() => setActive("Transactions")}
              className="rounded-xl px-3 py-2 text-sm font-semibold text-indigo-600 transition hover:bg-indigo-50"
            >
              View all →
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[650px] text-left text-sm">
              <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
                <tr>
                  <th className="px-6 py-4 font-semibold">Transaction ID</th>
                  <th className="px-6 py-4 font-semibold">Product</th>
                  <th className="px-6 py-4 font-semibold">Vendor</th>
                  <th className="px-6 py-4 font-semibold">Amount</th>
                  <th className="px-6 py-4 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {recentTransactions.map((transaction) => (
                  <tr
                    key={transaction._id}
                    className="border-t border-slate-100 transition hover:bg-slate-50/70"
                  >
                    <td className="px-6 py-4 font-semibold text-indigo-600">
                      {transaction._id
                        ? `#${transaction._id.slice(-6).toUpperCase()}`
                        : "—"}
                    </td>
                    <td className="px-6 py-4 font-medium text-slate-800">
                      {getProductName(transaction)}
                    </td>
                    <td className="px-6 py-4 text-slate-500">
                      {getVendorName(transaction.vendor_id)}
                    </td>
                    <td className="px-6 py-4 font-semibold text-slate-800">
                      {formatMoney(transaction.total_amount)}
                    </td>
                    <td className="px-6 py-4">
                      <span className="rounded-full bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700">
                        {transaction.payment_status || "Recorded"}
                      </span>
                    </td>
                  </tr>
                ))}
                {!loading && recentTransactions.length === 0 && (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-slate-500">
                      No transactions recorded yet.
                    </td>
                  </tr>
                )}
                {loading && (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-slate-500">
                      Loading transactions…
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="border-t border-slate-100 px-6 py-4 text-xs text-slate-500">
            Data is fetched from your ShopSense backend.
          </div>
        </section>

        <footer className="py-7 text-center text-xs text-slate-500">
          © 2026 ShopSense · Multi-Vendor Commerce Analytics
        </footer>
          </>
        )}

        {active === "Transactions" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Total transactions</p><p className="mt-2 text-2xl font-bold text-slate-900">{transactions.length.toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-slate-400">All recorded transaction entries</p></div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Transaction value</p><p className="mt-2 break-words text-2xl font-bold text-emerald-700">{formatMoney(transactions.reduce((sum, item) => sum + Number(item.total_amount || 0), 0))}</p><p className="mt-1 text-xs text-slate-400">Across all loaded transactions</p></div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Filtered results</p><p className="mt-2 text-2xl font-bold text-indigo-700">{filteredTransactions.length.toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-slate-400">Value: {formatMoney(filteredTransactionRevenue)}</p></div>
            </div>
            <div className="overflow-hidden rounded-2xl border border-slate-100 bg-white shadow-sm">
              <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div><h3 className="text-lg font-bold text-slate-900">Transaction ledger</h3><p className="mt-1 text-sm text-slate-500">Search and review marketplace transaction records.</p></div>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input value={transactionSearch} onChange={(event) => setTransactionSearch(event.target.value)} placeholder="Search ID, product, vendor..." className="w-full rounded-xl border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-indigo-400 sm:w-64" />
                  <select value={transactionStatus} onChange={(event) => setTransactionStatus(event.target.value)} className="rounded-xl border border-slate-200 bg-white px-3 py-2.5 text-sm outline-none focus:border-indigo-400"><option value="All">All statuses</option>{transactionStatuses.map((status) => <option key={status} value={status}>{status}</option>)}</select>
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[900px] text-left text-sm">
                  <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500"><tr><th className="px-5 py-4">Transaction</th><th className="px-5 py-4">Product</th><th className="px-5 py-4">Vendor</th><th className="px-5 py-4">Quantity</th><th className="px-5 py-4">Amount</th><th className="px-5 py-4">Payment status</th><th className="px-5 py-4">Date</th></tr></thead>
                  <tbody>
                    {filteredTransactions.map((transaction) => {
                      const status = transaction.payment_status || "Recorded";
                      const statusTone = /complete|paid|success/i.test(status) ? "bg-emerald-50 text-emerald-700" : /cancel|fail|refund/i.test(status) ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-700";
                      return <tr key={transaction._id} className="border-t border-slate-100 hover:bg-slate-50/70"><td className="px-5 py-4 font-semibold text-indigo-600">#{String(transaction._id || "").slice(-8).toUpperCase() || "—"}</td><td className="px-5 py-4 font-medium text-slate-800">{getProductName(transaction)}</td><td className="px-5 py-4 text-slate-600">{getVendorName(transaction.vendor_id)}</td><td className="px-5 py-4 tabular-nums">{Number(transaction.quantity || 0).toLocaleString("en-IN")}</td><td className="px-5 py-4 font-semibold text-slate-800">{formatMoney(transaction.total_amount)}</td><td className="px-5 py-4"><span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusTone}`}>{status}</span></td><td className="px-5 py-4 text-slate-500">{transaction.created_at ? new Date(transaction.created_at).toLocaleString("en-IN") : "—"}</td></tr>;
                    })}
                    {!loading && filteredTransactions.length === 0 && <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">No transactions match these filters.</td></tr>}
                    {loading && <tr><td colSpan={7} className="px-5 py-12 text-center text-slate-500">Loading transaction records…</td></tr>}
                  </tbody>
                </table>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 px-5 py-4 text-xs text-slate-500"><span>Showing {filteredTransactions.length} of {transactions.length} records</span><button onClick={() => { setTransactionSearch(""); setTransactionStatus("All"); }} className="font-semibold text-indigo-600 hover:underline">Clear filters</button></div>
            </div>
          </section>
        )}

        {active === "Analytics" && (
          <section className="space-y-6">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Total revenue</p><p className="mt-2 break-words text-2xl font-bold text-slate-900">{formatMoney(summary?.total_revenue)}</p><p className="mt-1 text-xs text-slate-400">Lifetime recorded sales</p></div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Units sold</p><p className="mt-2 text-2xl font-bold text-indigo-700">{Number(summary?.total_units_sold || 0).toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-slate-400">From sales summary</p></div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Average transaction</p><p className="mt-2 break-words text-2xl font-bold text-emerald-700">{formatMoney(transactions.length ? transactions.reduce((sum, item) => sum + Number(item.total_amount || 0), 0) / transactions.length : 0)}</p><p className="mt-1 text-xs text-slate-400">Revenue divided by transaction count</p></div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm"><p className="text-sm text-slate-500">Active vendors</p><p className="mt-2 text-2xl font-bold text-violet-700">{activeVendors.toLocaleString("en-IN")}</p><p className="mt-1 text-xs text-slate-400">Currently active vendor accounts</p></div>
            </div>
            <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <div className="mb-4"><h3 className="font-bold text-slate-900">Revenue trend</h3><p className="text-sm text-slate-500">Select a time range to explore recorded sales.</p></div>
                <select value={period} onChange={(event) => setPeriod(event.target.value)} className="mb-3 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm"><option>This week</option><option>This month</option><option>This year</option></select>
                {revenueChartData.some((item) => item.revenue > 0) ? (
                  <ResponsiveContainer width="100%" height={280}>
                    <LineChart data={revenueChartData} margin={{ top: 8, right: 12, left: 12, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="day" tick={{ fontSize: 12 }} />
                      <YAxis width={76} tick={{ fontSize: 11 }} tickFormatter={formatCompactMoney} />
                      <Tooltip formatter={(value) => formatMoney(value)} />
                      <Line type="monotone" dataKey="revenue" name="Revenue" stroke="#4F46E5" strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} />
                    </LineChart>
                  </ResponsiveContainer>
                ) : <p className="flex h-[280px] items-center justify-center rounded-xl bg-slate-50 px-5 text-center text-sm text-slate-500">No recorded sales in this time range. Try another period to view revenue activity.</p>}
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <h3 className="font-bold text-slate-900">Revenue by category</h3><p className="mb-4 text-sm text-slate-500">Category totals from loaded product transactions.</p>
                {categorySales.length ? <ResponsiveContainer width="100%" height={280}><BarChart data={categorySales} margin={{ top: 8, right: 16, left: 12, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" /><XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} /><YAxis width={76} tick={{ fontSize: 11 }} tickFormatter={formatCompactMoney} /><Tooltip formatter={(value) => formatMoney(value)} /><Bar dataKey="revenue" name="Revenue" fill="#10B981" radius={[6, 6, 0, 0]} /></BarChart></ResponsiveContainer> : <p className="flex h-[280px] items-center justify-center rounded-xl bg-slate-50 px-5 text-center text-sm text-slate-500">Category revenue will appear when sales are available.</p>}
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <h3 className="font-bold text-slate-900">Top-selling products</h3><p className="mb-4 text-sm text-slate-500">Ranked by units sold in recorded transactions. Products with no recorded sales are excluded.</p>
                {topSellingProducts.length ? <div className="space-y-4">{topSellingProducts.map((product, index) => <div key={product._id || product.name}><div className="mb-1 flex items-center justify-between gap-3 text-sm"><span className="min-w-0 truncate font-medium text-slate-700">{index + 1}. {product.name}</span><span className="shrink-0 font-semibold text-slate-900">{product.unitsSold.toLocaleString("en-IN")} units</span></div><div className="h-2 overflow-hidden rounded-full bg-slate-100"><div className="h-full rounded-full bg-indigo-500" style={{ width: `${Math.max(2, product.unitsSold / Math.max(1, topSellingProducts[0]?.unitsSold || 1) * 100)}%` }} /></div><p className="mt-1 text-xs text-slate-400">{formatMoney(product.revenue)} revenue</p></div>)}</div> : <p className="py-16 text-center text-sm text-slate-500">Product performance will appear when sales are available.</p>}
              </div>
              <div className="rounded-2xl border border-slate-100 bg-white p-5 shadow-sm">
                <h3 className="font-bold text-slate-900">Top vendors by transaction value</h3><p className="mb-4 text-sm text-slate-500">Based on the vendor IDs recorded on transactions.</p>
                {analyticsVendorData.length ? <ResponsiveContainer width="100%" height={280}><BarChart data={analyticsVendorData} layout="vertical" margin={{ top: 4, right: 20, left: 12, bottom: 4 }}><CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" /><XAxis type="number" tick={{ fontSize: 11 }} tickFormatter={formatCompactMoney} /><YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11 }} /><Tooltip formatter={(value) => formatMoney(value)} /><Bar dataKey="revenue" name="Transaction value" fill="#8B5CF6" radius={[0, 6, 6, 0]} /></BarChart></ResponsiveContainer> : <p className="flex h-[280px] items-center justify-center rounded-xl bg-slate-50 px-5 text-center text-sm text-slate-500">Vendor revenue will appear when transactions are available.</p>}
              </div>
            </div>
            <p className="text-xs leading-5 text-slate-400">Analytics are calculated from the transactions, products and sales summary currently returned by the backend. They are descriptive metrics, not forecasts.</p>
          </section>
        )}

        <footer className="py-7 text-center text-xs text-slate-500">
          © 2026 ShopSense · Multi-Vendor Commerce Analytics
        </footer>
      </main>
    </div>
  );
}
