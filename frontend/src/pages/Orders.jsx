import React, { useState, useCallback, useRef, useEffect } from "react";
import { orderApi, inventoryApi } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { formatCurrency, formatDate } from "../utils/formatters";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Table } from "../components/ui/Table";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import { Modal } from "../components/ui/Modal";
import {
  Search,
  RefreshCw,
  X,
  Filter,
  FileText,
  User,
  CheckCircle,
  Clock,
  Truck,
  Package,
  XCircle,
  Loader2,
  Plus,
  Trash2,
} from "lucide-react";

const Orders = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [inventory, setInventory] = useState([]);
  const [createLoading, setCreateLoading] = useState(false);
  const [createError, setCreateError] = useState("");
  const searchInputRef = useRef(null);

  const [orderForm, setOrderForm] = useState({
    customer: { name: "", phone: "", email: "", location: "" },
    items: [{ product: "", quantity: 1, unitPrice: 0 }],
    paymentMethod: "cash",
    notes: "",
  });

  useEffect(() => {
    if (showCreateModal) fetchInventoryForOrder();
  }, [showCreateModal]);

  const fetchInventoryForOrder = async () => {
    try {
      const response = await inventoryApi.getAll({ status: "in_stock" });
      const items =
        response.data?.inventories || response.data?.data?.inventories || [];
      setInventory(Array.isArray(items) ? items : []);
    } catch (error) {
      console.error("Failed to fetch inventory:", error);
    }
  };

  const handleSearch = (e) => {
    e?.preventDefault();
    setActiveSearch(searchTerm.trim());
  };
  const handleClearSearch = () => {
    setSearchTerm("");
    setActiveSearch("");
    if (searchInputRef.current) searchInputRef.current.focus();
  };
  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const fetchOrders = useCallback(async () => {
    try {
      setIsSearching(true);
      const params = new URLSearchParams();
      if (activeSearch) params.append("search", activeSearch);
      if (statusFilter !== "all") params.append("status", statusFilter);
      const response = await orderApi.getAll(params);
      let orders = [];
      if (response.data?.orders) orders = response.data.orders;
      else if (response.data?.data?.orders) orders = response.data.data.orders;
      else if (Array.isArray(response.data)) orders = response.data;
      return Array.isArray(orders) ? orders : [];
    } catch (error) {
      return [];
    } finally {
      setIsSearching(false);
    }
  }, [activeSearch, statusFilter]);

  const {
    data: ordersData,
    loading,
    refresh,
  } = usePolling(fetchOrders, { interval: 20000 });
  const orders = Array.isArray(ordersData) ? ordersData : [];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const addOrderItem = () =>
    setOrderForm((prev) => ({
      ...prev,
      items: [...prev.items, { product: "", quantity: 1, unitPrice: 0 }],
    }));
  const removeOrderItem = (index) =>
    setOrderForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  const updateOrderItem = (index, field, value) =>
    setOrderForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    }));

  const handleProductSelect = (index, inventoryId) => {
    const selected = inventory.find((inv) => inv._id === inventoryId);
    updateOrderItem(index, "product", selected?.product?._id || "");
    if (selected?.product?.unitPrice)
      updateOrderItem(index, "unitPrice", selected.product.unitPrice);
  };

  const calculateOrderTotal = () =>
    orderForm.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );

  const handleCreateOrder = async (e) => {
    e.preventDefault();
    setCreateError("");
    if (!orderForm.customer.name.trim()) {
      setCreateError("Customer name is required");
      return;
    }
    const validItems = orderForm.items.filter(
      (item) => item.product && item.quantity > 0,
    );
    if (validItems.length === 0) {
      setCreateError("Add at least one valid item");
      return;
    }
    setCreateLoading(true);
    try {
      await orderApi.create({
        customer: orderForm.customer,
        items: validItems.map((item) => ({
          product: item.product,
          quantity: parseInt(item.quantity),
          unitPrice: parseFloat(item.unitPrice),
        })),
        paymentMethod: orderForm.paymentMethod,
        notes: orderForm.notes,
      });
      setShowCreateModal(false);
      setOrderForm({
        customer: { name: "", phone: "", email: "", location: "" },
        items: [{ product: "", quantity: 1, unitPrice: 0 }],
        paymentMethod: "cash",
        notes: "",
      });
      refresh();
    } catch (error) {
      setCreateError(error.response?.data?.message || "Failed to create order");
    } finally {
      setCreateLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const config = {
      pending: { variant: "warning", label: "Pending", icon: Clock },
      confirmed: { variant: "info", label: "Confirmed", icon: CheckCircle },
      processing: { variant: "info", label: "Processing", icon: Package },
      shipped: { variant: "info", label: "Shipped", icon: Truck },
      delivered: { variant: "success", label: "Delivered", icon: CheckCircle },
      cancelled: { variant: "danger", label: "Cancelled", icon: XCircle },
    };
    const c = config[status] || {
      variant: "default",
      label: status,
      icon: FileText,
    };
    return (
      <Badge variant={c.variant}>
        <c.icon className="h-3 w-3 mr-1" />
        {c.label}
      </Badge>
    );
  };

  const getPaymentBadge = (status) => {
    const config = {
      pending: { variant: "warning", label: "Pending" },
      partial: { variant: "info", label: "Partial" },
      paid: { variant: "success", label: "Paid" },
      refunded: { variant: "danger", label: "Refunded" },
    };
    const c = config[status] || { variant: "default", label: status };
    return <Badge variant={c.variant}>{c.label}</Badge>;
  };

  const columns = [
    {
      key: "orderNumber",
      header: "Order #",
      width: "160px",
      render: (item) => (
        <span className="text-sm font-mono font-medium text-green-700 dark:text-green-400">
          {item.orderNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0 h-9 w-9 rounded-full bg-gradient-to-br from-green-50 to-green-100 dark:from-green-900/30 dark:to-green-800/30 flex items-center justify-center">
            <User className="h-4 w-4 text-green-600 dark:text-green-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-gray-900 dark:text-white truncate">
              {item.customer?.name || "Walk-in"}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              {item.customer?.phone || "No phone"}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "items",
      header: "Items",
      width: "70px",
      render: (item) => (
        <span className="text-sm font-medium text-gray-700 dark:text-gray-300">
          {item.items?.length || 0}
        </span>
      ),
    },
    {
      key: "totalAmount",
      header: "Amount",
      width: "130px",
      render: (item) => (
        <span className="text-sm font-mono font-medium text-gray-900 dark:text-gray-100">
          {formatCurrency(item.totalAmount)}
        </span>
      ),
    },
    {
      key: "status",
      header: "Status",
      width: "140px",
      render: (item) => getStatusBadge(item.status),
    },
    {
      key: "paymentStatus",
      header: "Payment",
      width: "100px",
      render: (item) => getPaymentBadge(item.paymentStatus),
    },
    {
      key: "paymentMethod",
      header: "Method",
      width: "100px",
      render: (item) => (
        <span className="text-sm text-gray-600 dark:text-gray-400 capitalize">
          {item.paymentMethod?.replace("_", " ") || "N/A"}
        </span>
      ),
    },
    {
      key: "createdAt",
      header: "Date",
      width: "120px",
      render: (item) => (
        <span className="text-sm text-gray-500 dark:text-gray-400">
          {formatDate(item.createdAt)}
        </span>
      ),
    },
  ];

  const deliveredCount = orders.filter((o) => o.status === "delivered").length;
  const showSubtleLoading = (loading || isSearching) && orders.length > 0;
  const showFullLoader = (loading || isSearching) && orders.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Orders
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            View and manage orders
            {showSubtleLoading && (
              <span className="ml-2 text-blue-600 dark:text-blue-400 text-xs">
                <Loader2 className="h-3 w-3 mr-1 animate-spin inline" />
                Updating...
              </span>
            )}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={handleRefresh}
            disabled={isRefreshing}
          >
            <RefreshCw
              className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`}
            />
            {isRefreshing ? "Refreshing..." : "Refresh"}
          </Button>
          <Button onClick={() => setShowCreateModal(true)}>
            <Plus className="h-4 w-4 mr-2" />
            New Order
          </Button>
        </div>
      </div>

      <Card>
        <div className="p-4 space-y-3">
          <form
            onSubmit={handleSearch}
            className="flex flex-col sm:flex-row gap-3"
          >
            <div className="flex-1 flex gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                <input
                  ref={searchInputRef}
                  type="text"
                  placeholder="Search by order # or customer..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {searchTerm && (
                  <button
                    type="button"
                    onClick={handleClearSearch}
                    className="absolute right-2 top-1/2 transform -translate-y-1/2 text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1"
                  >
                    <X className="h-4 w-4" />
                  </button>
                )}
              </div>
              <Button type="submit" size="sm" disabled={isSearching}>
                {isSearching ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Search className="h-4 w-4" />
                )}
                <span className="ml-2 hidden sm:inline">Search</span>
              </Button>
            </div>
            <div className="relative sm:w-48">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Status</option>
                <option value="pending">Pending</option>
                <option value="confirmed">Confirmed</option>
                <option value="processing">Processing</option>
                <option value="shipped">Shipped</option>
                <option value="delivered">Delivered</option>
                <option value="cancelled">Cancelled</option>
              </select>
            </div>
          </form>
          {activeSearch && (
            <div className="flex items-center gap-2 text-sm">
              <span className="inline-flex items-center gap-1 px-3 py-1 bg-blue-50 dark:bg-blue-900/30 text-blue-700 dark:text-blue-400 rounded-full text-xs font-medium">
                <Search className="h-3 w-3" />"{activeSearch}"
                <button
                  onClick={handleClearSearch}
                  className="ml-1 hover:text-blue-900 dark:hover:text-blue-300"
                >
                  <X className="h-3 w-3" />
                </button>
              </span>
              <span className="text-gray-500 dark:text-gray-400 text-xs">
                {orders.length} result{orders.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}
        </div>
      </Card>

      {deliveredCount > 0 && (
        <div className="bg-green-50 dark:bg-green-900/20 border-l-4 border-green-400 dark:border-green-500 p-4 rounded-r-lg shadow-sm">
          <div className="flex items-center gap-3">
            <CheckCircle className="h-5 w-5 text-green-500 dark:text-green-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-green-800 dark:text-green-300">
                Completed
              </p>
              <p className="text-xs text-green-700 dark:text-green-400 mt-0.5">
                {deliveredCount} order{deliveredCount !== 1 ? "s" : ""}{" "}
                delivered
              </p>
            </div>
          </div>
        </div>
      )}

      <Card className="overflow-hidden shadow-sm">
        {showSubtleLoading && (
          <div className="h-0.5 bg-gradient-to-r from-green-400 via-green-500 to-green-600 animate-pulse" />
        )}
        {showFullLoader ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <Spinner size="lg" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Loading orders...
            </p>
          </div>
        ) : (
          <>
            <Table
              columns={columns}
              data={orders}
              loading={false}
              emptyMessage={
                activeSearch
                  ? `No orders matching "${activeSearch}"`
                  : "No orders found"
              }
            />
            {orders.length > 0 && (
              <div className="px-6 py-2.5 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>
                  Showing{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {orders.length}
                  </span>{" "}
                  order{orders.length !== 1 ? "s" : ""}
                </span>
                <div className="flex items-center gap-4">
                  {deliveredCount > 0 && (
                    <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                      <CheckCircle className="h-3 w-3" />
                      {deliveredCount} delivered
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <RefreshCw className="h-3 w-3" />
                    Auto-updates every 20s
                  </span>
                </div>
              </div>
            )}
          </>
        )}
      </Card>

      {showCreateModal && (
        <Modal
          onClose={() => setShowCreateModal(false)}
          size="lg"
          title="New Order"
        >
          <form onSubmit={handleCreateOrder} className="space-y-5">
            {createError && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                {createError}
              </div>
            )}
            <div>
              <h4 className="text-sm font-medium text-gray-900 dark:text-white mb-3">
                Customer Information
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Name *
                  </label>
                  <input
                    type="text"
                    value={orderForm.customer.name}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        customer: { ...prev.customer, name: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={orderForm.customer.phone}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        customer: { ...prev.customer, phone: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={orderForm.customer.email}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        customer: { ...prev.customer, email: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={orderForm.customer.location}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        customer: {
                          ...prev.customer,
                          location: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
            </div>
            <div>
              <div className="flex items-center justify-between mb-3">
                <h4 className="text-sm font-medium text-gray-900 dark:text-white">
                  Items
                </h4>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={addOrderItem}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Add Item
                </Button>
              </div>
              <div className="space-y-3">
                {orderForm.items.map((item, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-12 gap-2 items-end p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                  >
                    <div className="col-span-5">
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Product
                      </label>
                      <select
                        value={
                          inventory.find(
                            (inv) => inv.product?._id === item.product,
                          )?._id || ""
                        }
                        onChange={(e) =>
                          handleProductSelect(index, e.target.value)
                        }
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-1 focus:ring-blue-500"
                      >
                        <option value="">Select product</option>
                        {inventory.map((inv) => (
                          <option key={inv._id} value={inv._id}>
                            {inv.product?.name} (Available:{" "}
                            {inv.quantityAvailable - inv.quantityReserved})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="col-span-2">
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Qty
                      </label>
                      <input
                        type="number"
                        min="1"
                        value={item.quantity}
                        onChange={(e) =>
                          updateOrderItem(index, "quantity", e.target.value)
                        }
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Unit Price
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateOrderItem(index, "unitPrice", e.target.value)
                        }
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      {orderForm.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeOrderItem(index)}
                          className="text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300 p-1"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                    <div className="col-span-1 text-right">
                      <span className="text-xs font-medium text-gray-700 dark:text-gray-300">
                        {formatCurrency(item.quantity * item.unitPrice)}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
              <div className="mt-3 flex justify-between items-center">
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Payment Method
                  </label>
                  <select
                    value={orderForm.paymentMethod}
                    onChange={(e) =>
                      setOrderForm((prev) => ({
                        ...prev,
                        paymentMethod: e.target.value,
                      }))
                    }
                    className="px-3 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                  >
                    <option value="cash">Cash</option>
                    <option value="mpesa">M-Pesa</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit">Credit</option>
                  </select>
                </div>
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  Total: {formatCurrency(calculateOrderTotal())}
                </span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notes
              </label>
              <textarea
                value={orderForm.notes}
                onChange={(e) =>
                  setOrderForm((prev) => ({ ...prev, notes: e.target.value }))
                }
                rows={2}
                className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500"
                placeholder="Optional notes..."
              />
            </div>
            <div className="flex justify-end gap-3 pt-2 border-t border-gray-100 dark:border-gray-700">
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={createLoading}>
                {createLoading ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <Plus className="h-4 w-4 mr-2" />
                    Create Order
                  </>
                )}
              </Button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
};

export default Orders;
