import React, { useState, useCallback, useRef, useEffect } from "react";
import { reservationApi, inventoryApi } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { useAuth } from "../context/AuthContext";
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
  ShoppingCart,
  CheckCircle,
  XCircle,
  Clock,
  Loader2,
  Calendar,
  User,
  Plus,
  Trash2,
} from "lucide-react";

const Reservations = () => {
  const { user } = useAuth();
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

  const [reservationForm, setReservationForm] = useState({
    customer: { name: "", phone: "", email: "", location: "" },
    items: [{ inventoryId: "", quantity: 1, unitPrice: 0 }],
    notes: "",
  });

  useEffect(() => {
    if (showCreateModal) fetchInventoryForReservation();
  }, [showCreateModal]);

  const fetchInventoryForReservation = async () => {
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

  const fetchReservations = useCallback(async () => {
    try {
      setIsSearching(true);
      const params = new URLSearchParams();
      if (activeSearch) params.append("search", activeSearch);
      if (statusFilter !== "all") params.append("status", statusFilter);
      const response = await reservationApi.getAll(params);
      let reservations = [];
      if (response.data?.reservations)
        reservations = response.data.reservations;
      else if (response.data?.data?.reservations)
        reservations = response.data.data.reservations;
      else if (Array.isArray(response.data)) reservations = response.data;
      return Array.isArray(reservations) ? reservations : [];
    } catch (error) {
      return [];
    } finally {
      setIsSearching(false);
    }
  }, [activeSearch, statusFilter]);

  const {
    data: reservationsData,
    loading,
    refresh,
  } = usePolling(fetchReservations, { interval: 15000 });
  const reservations = Array.isArray(reservationsData) ? reservationsData : [];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const handleCancel = async (id) => {
    if (window.confirm("Cancel this reservation? Stock will be released.")) {
      try {
        await reservationApi.cancel(id);
        refresh();
      } catch (error) {
        alert(
          "Failed to cancel: " +
            (error.response?.data?.message || error.message),
        );
      }
    }
  };

  const handleConvert = async (id) => {
    if (
      window.confirm("Convert to order? Stock will be permanently deducted.")
    ) {
      try {
        await reservationApi.convert(id);
        refresh();
      } catch (error) {
        alert(
          "Failed to convert: " +
            (error.response?.data?.message || error.message),
        );
      }
    }
  };

  const addReservationItem = () =>
    setReservationForm((prev) => ({
      ...prev,
      items: [...prev.items, { inventoryId: "", quantity: 1, unitPrice: 0 }],
    }));
  const removeReservationItem = (index) =>
    setReservationForm((prev) => ({
      ...prev,
      items: prev.items.filter((_, i) => i !== index),
    }));
  const updateReservationItem = (index, field, value) =>
    setReservationForm((prev) => ({
      ...prev,
      items: prev.items.map((item, i) =>
        i === index ? { ...item, [field]: value } : item,
      ),
    }));

  const handleInventorySelect = (index, inventoryId) => {
    const selected = inventory.find((inv) => inv._id === inventoryId);
    updateReservationItem(index, "inventoryId", inventoryId);
    if (selected?.product?.unitPrice)
      updateReservationItem(index, "unitPrice", selected.product.unitPrice);
  };

  const calculateReservationTotal = () =>
    reservationForm.items.reduce(
      (sum, item) => sum + item.quantity * item.unitPrice,
      0,
    );

  const handleCreateReservation = async (e) => {
    e.preventDefault();
    setCreateError("");
    if (!reservationForm.customer.name.trim()) {
      setCreateError("Customer name is required");
      return;
    }
    const validItems = reservationForm.items.filter(
      (item) => item.inventoryId && item.quantity > 0,
    );
    if (validItems.length === 0) {
      setCreateError("Add at least one valid item");
      return;
    }
    setCreateLoading(true);
    try {
      await reservationApi.create({
        customer: reservationForm.customer,
        items: validItems.map((item) => ({
          inventoryId: item.inventoryId,
          quantity: parseInt(item.quantity),
          unitPrice: parseFloat(item.unitPrice),
        })),
        notes: reservationForm.notes,
      });
      setShowCreateModal(false);
      setReservationForm({
        customer: { name: "", phone: "", email: "", location: "" },
        items: [{ inventoryId: "", quantity: 1, unitPrice: 0 }],
        notes: "",
      });
      refresh();
    } catch (error) {
      setCreateError(
        error.response?.data?.message || "Failed to create reservation",
      );
    } finally {
      setCreateLoading(false);
    }
  };

  const getStatusBadge = (status) => {
    const config = {
      active: { variant: "info", label: "Active", icon: Clock },
      expired: { variant: "warning", label: "Expired", icon: Clock },
      converted: { variant: "success", label: "Converted", icon: CheckCircle },
      cancelled: { variant: "danger", label: "Cancelled", icon: XCircle },
    };
    const c = config[status] || {
      variant: "default",
      label: status,
      icon: Clock,
    };
    return (
      <Badge variant={c.variant}>
        <c.icon className="h-3 w-3 mr-1" />
        {c.label}
      </Badge>
    );
  };

  const columns = [
    {
      key: "reservationNumber",
      header: "Reservation #",
      width: "160px",
      render: (item) => (
        <span className="text-sm font-mono font-medium text-blue-700 dark:text-blue-400">
          {item.reservationNumber}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0 h-9 w-9 rounded-full bg-gradient-to-br from-purple-50 to-purple-100 dark:from-purple-900/30 dark:to-purple-800/30 flex items-center justify-center">
            <User className="h-4 w-4 text-purple-600 dark:text-purple-400" />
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
      width: "130px",
      render: (item) => getStatusBadge(item.status),
    },
    {
      key: "expiresAt",
      header: "Expires",
      width: "110px",
      render: (item) => (
        <div className="flex items-center gap-1.5 text-sm text-gray-500 dark:text-gray-400">
          <Calendar className="h-3.5 w-3.5" />
          {formatDate(item.expiresAt)}
        </div>
      ),
    },
    {
      key: "agent",
      header: "Agent",
      width: "120px",
      render: (item) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {item.agent?.name || "N/A"}
        </span>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      width: "200px",
      render: (item) => (
        <div className="flex items-center gap-2">
          {item.status === "active" && (
            <>
              {(user?.role === "admin" || user?.role === "warehouse") && (
                <Button
                  variant="success"
                  size="sm"
                  onClick={() => handleConvert(item._id)}
                  className="!py-1 !px-3 !text-xs"
                >
                  <CheckCircle className="h-3.5 w-3.5 mr-1" />
                  Convert
                </Button>
              )}
              <Button
                variant="danger"
                size="sm"
                onClick={() => handleCancel(item._id)}
                className="!py-1 !px-3 !text-xs"
              >
                <XCircle className="h-3.5 w-3.5 mr-1" />
                Cancel
              </Button>
            </>
          )}
        </div>
      ),
    },
  ];

  const activeCount = reservations.filter((r) => r.status === "active").length;
  const showSubtleLoading = (loading || isSearching) && reservations.length > 0;
  const showFullLoader = (loading || isSearching) && reservations.length === 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Reservations
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage stock reservations
            {showSubtleLoading && (
              <span className="ml-2 inline-flex items-center text-blue-600 dark:text-blue-400 text-xs">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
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
            New Reservation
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
                  placeholder="Search by reservation # or customer..."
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
                <option value="active">Active</option>
                <option value="converted">Converted</option>
                <option value="cancelled">Cancelled</option>
                <option value="expired">Expired</option>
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
                {reservations.length} result
                {reservations.length !== 1 ? "s" : ""}
              </span>
            </div>
          )}
        </div>
      </Card>

      {activeCount > 0 && (
        <div className="bg-blue-50 dark:bg-blue-900/20 border-l-4 border-blue-400 dark:border-blue-500 p-4 rounded-r-lg shadow-sm">
          <div className="flex items-center gap-3">
            <ShoppingCart className="h-5 w-5 text-blue-500 dark:text-blue-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-blue-800 dark:text-blue-300">
                Active Reservations
              </p>
              <p className="text-xs text-blue-700 dark:text-blue-400 mt-0.5">
                {activeCount} pending conversion or expiry
              </p>
            </div>
          </div>
        </div>
      )}

      <Card className="overflow-hidden shadow-sm">
        {showSubtleLoading && (
          <div className="h-0.5 bg-gradient-to-r from-purple-400 via-purple-500 to-purple-600 animate-pulse" />
        )}
        {showFullLoader ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <Spinner size="lg" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              Loading reservations...
            </p>
          </div>
        ) : (
          <>
            <Table
              columns={columns}
              data={reservations}
              loading={false}
              emptyMessage={
                activeSearch
                  ? `No reservations matching "${activeSearch}"`
                  : "No reservations found"
              }
            />
            {reservations.length > 0 && (
              <div className="px-6 py-2.5 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>
                  Showing{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {reservations.length}
                  </span>{" "}
                  reservation{reservations.length !== 1 ? "s" : ""}
                </span>
                <div className="flex items-center gap-4">
                  {activeCount > 0 && (
                    <span className="flex items-center gap-1 text-blue-600 dark:text-blue-400">
                      <ShoppingCart className="h-3 w-3" />
                      {activeCount} active
                    </span>
                  )}
                  <span className="flex items-center gap-1">
                    <RefreshCw className="h-3 w-3" />
                    Auto-updates every 15s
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
          title="New Reservation"
        >
          <form onSubmit={handleCreateReservation} className="space-y-5">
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
                    value={reservationForm.customer.name}
                    onChange={(e) =>
                      setReservationForm((prev) => ({
                        ...prev,
                        customer: { ...prev.customer, name: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Customer name"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Phone
                  </label>
                  <input
                    type="text"
                    value={reservationForm.customer.phone}
                    onChange={(e) =>
                      setReservationForm((prev) => ({
                        ...prev,
                        customer: { ...prev.customer, phone: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="07XX XXX XXX"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    value={reservationForm.customer.email}
                    onChange={(e) =>
                      setReservationForm((prev) => ({
                        ...prev,
                        customer: { ...prev.customer, email: e.target.value },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                    Location
                  </label>
                  <input
                    type="text"
                    value={reservationForm.customer.location}
                    onChange={(e) =>
                      setReservationForm((prev) => ({
                        ...prev,
                        customer: {
                          ...prev.customer,
                          location: e.target.value,
                        },
                      }))
                    }
                    className="w-full px-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                    placeholder="Delivery location"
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
                  onClick={addReservationItem}
                >
                  <Plus className="h-3.5 w-3.5 mr-1" />
                  Add Item
                </Button>
              </div>
              <div className="space-y-3">
                {reservationForm.items.map((item, index) => (
                  <div
                    key={index}
                    className="grid grid-cols-12 gap-2 items-end p-3 bg-gray-50 dark:bg-gray-700/50 rounded-lg"
                  >
                    <div className="col-span-5">
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Product
                      </label>
                      <select
                        value={item.inventoryId}
                        onChange={(e) =>
                          handleInventorySelect(index, e.target.value)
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
                          updateReservationItem(
                            index,
                            "quantity",
                            e.target.value,
                          )
                        }
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div className="col-span-3">
                      <label className="block text-xs font-medium text-gray-600 dark:text-gray-400 mb-1">
                        Unit Price (KES)
                      </label>
                      <input
                        type="number"
                        min="0"
                        value={item.unitPrice}
                        onChange={(e) =>
                          updateReservationItem(
                            index,
                            "unitPrice",
                            e.target.value,
                          )
                        }
                        className="w-full px-2 py-1.5 text-sm border border-gray-300 dark:border-gray-600 rounded bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100"
                      />
                    </div>
                    <div className="col-span-1 flex justify-center">
                      {reservationForm.items.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeReservationItem(index)}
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
              <div className="mt-3 text-right">
                <span className="text-sm font-bold text-gray-900 dark:text-white">
                  Total: {formatCurrency(calculateReservationTotal())}
                </span>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Notes
              </label>
              <textarea
                value={reservationForm.notes}
                onChange={(e) =>
                  setReservationForm((prev) => ({
                    ...prev,
                    notes: e.target.value,
                  }))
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
                    Create Reservation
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

export default Reservations;
