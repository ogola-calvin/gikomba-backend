import React, { useState, useCallback, useRef } from "react";
import { inventoryApi } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { formatCurrency } from "../utils/formatters";
import { Card } from "../components/ui/Card";
import { Badge } from "../components/ui/Badge";
import { Table } from "../components/ui/Table";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import {
  AlertTriangle,
  Search,
  RefreshCw,
  Package,
  X,
  Filter,
  TrendingUp,
  TrendingDown,
  Loader2,
} from "lucide-react";

const Inventory = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isSearching, setIsSearching] = useState(false);
  const [previousInventory, setPreviousInventory] = useState([]);
  const [changes, setChanges] = useState({});
  const searchInputRef = useRef(null);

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

  const fetchInventory = useCallback(async () => {
    try {
      setIsSearching(true);
      const params = new URLSearchParams();
      if (activeSearch) params.append("search", activeSearch);
      if (statusFilter !== "all") params.append("status", statusFilter);

      const response = await inventoryApi.getAll(params);

      let newInventory = [];
      if (response.data?.inventories) newInventory = response.data.inventories;
      else if (response.data?.data?.inventories)
        newInventory = response.data.data.inventories;
      else if (Array.isArray(response.data)) newInventory = response.data;
      else if (response.inventories) newInventory = response.inventories;
      else if (Array.isArray(response)) newInventory = response;

      if (!Array.isArray(newInventory)) newInventory = [];

      if (previousInventory.length > 0 && newInventory.length > 0) {
        const newChanges = {};
        newInventory.forEach((item) => {
          const prev = previousInventory.find((p) => p._id === item._id);
          if (prev) {
            const prevAvailable =
              prev.quantityAvailable - prev.quantityReserved;
            const newAvailable = item.quantityAvailable - item.quantityReserved;
            if (prevAvailable !== newAvailable) {
              newChanges[item._id] = {
                direction: newAvailable > prevAvailable ? "up" : "down",
                timestamp: Date.now(),
              };
            }
          }
        });
        setChanges(newChanges);
        setTimeout(() => setChanges({}), 3000);
      }

      setPreviousInventory(newInventory);
      return newInventory;
    } catch (error) {
      console.error("Failed to fetch inventory:", error);
      return previousInventory.length > 0 ? previousInventory : [];
    } finally {
      setIsSearching(false);
    }
  }, [activeSearch, statusFilter]);

  const {
    data: inventoryData,
    loading,
    refresh,
  } = usePolling(fetchInventory, {
    interval: 15000,
    enabled: true,
  });

  const inventory = Array.isArray(inventoryData) ? inventoryData : [];

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await refresh();
    setTimeout(() => setIsRefreshing(false), 500);
  };

  const getStatusBadge = (item) => {
    const available = item.quantityAvailable - item.quantityReserved;
    if (available <= 0) return <Badge variant="danger">Out of Stock</Badge>;
    else if (available <= item.reorderPoint)
      return <Badge variant="warning">Low Stock</Badge>;
    else return <Badge variant="success">In Stock</Badge>;
  };

  const getChangeIndicator = (itemId) => {
    const change = changes[itemId];
    if (!change || Date.now() - change.timestamp > 3000) return null;
    return (
      <span className="inline-flex items-center ml-2">
        {change.direction === "up" ? (
          <TrendingUp className="h-3 w-3 text-green-500 dark:text-green-400" />
        ) : (
          <TrendingDown className="h-3 w-3 text-red-500 dark:text-red-400" />
        )}
      </span>
    );
  };

  const columns = [
    {
      key: "product",
      header: "Product",
      render: (item) => (
        <div className="flex items-center gap-3">
          <div className="flex-shrink-0 h-10 w-10 rounded-lg bg-gradient-to-br from-blue-50 to-blue-100 dark:from-blue-900/30 dark:to-blue-800/30 flex items-center justify-center">
            <Package className="h-5 w-5 text-blue-600 dark:text-blue-400" />
          </div>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-medium text-gray-900 dark:text-white truncate flex items-center">
              {item.product?.name || "Unknown Product"}
              {getChangeIndicator(item._id)}
            </div>
            <div className="text-xs text-gray-500 dark:text-gray-400">
              SKU: {item.product?.sku || item.metadata?.sku || "N/A"}
            </div>
          </div>
        </div>
      ),
    },
    {
      key: "category",
      header: "Category",
      width: "150px",
      render: (item) => (
        <span className="text-sm text-gray-600 dark:text-gray-400">
          {item.product?.category?.name || "N/A"}
        </span>
      ),
    },
    {
      key: "available",
      header: "Available",
      width: "100px",
      render: (item) => {
        const available = item.quantityAvailable - item.quantityReserved;
        return (
          <span
            className={`text-sm font-mono font-medium transition-colors duration-300 ${
              changes[item._id]?.direction === "up"
                ? "text-green-600 dark:text-green-400"
                : changes[item._id]?.direction === "down"
                  ? "text-red-600 dark:text-red-400"
                  : "text-gray-900 dark:text-gray-100"
            }`}
          >
            {available}
          </span>
        );
      },
    },
    {
      key: "reserved",
      header: "Reserved",
      width: "100px",
      render: (item) => (
        <span className="text-sm font-mono text-gray-500 dark:text-gray-400">
          {item.quantityReserved}
        </span>
      ),
    },
    {
      key: "price",
      header: "Unit Price",
      width: "120px",
      render: (item) => (
        <span className="text-sm font-mono text-gray-900 dark:text-gray-100">
          {formatCurrency(item.product?.unitPrice || 0)}
        </span>
      ),
    },
    {
      key: "value",
      header: "Stock Value",
      width: "130px",
      render: (item) => {
        const available = item.quantityAvailable - item.quantityReserved;
        const value = available * (item.product?.unitPrice || 0);
        return (
          <span className="text-sm font-mono font-medium text-gray-900 dark:text-gray-100">
            {formatCurrency(value)}
          </span>
        );
      },
    },
    {
      key: "status",
      header: "Status",
      width: "120px",
      render: (item) => getStatusBadge(item),
    },
  ];

  const lowStockCount = inventory.filter(
    (item) =>
      item.quantityAvailable - item.quantityReserved <= item.reorderPoint,
  ).length;

  const showSubtleLoading = (loading || isSearching) && inventory.length > 0;
  const showFullLoader = (loading || isSearching) && inventory.length === 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Inventory
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Real-time stock levels across all warehouses
            {showSubtleLoading && (
              <span className="ml-2 inline-flex items-center text-blue-600 dark:text-blue-400 text-xs">
                <Loader2 className="h-3 w-3 mr-1 animate-spin" />
                Updating...
              </span>
            )}
          </p>
        </div>
        <Button
          variant="secondary"
          onClick={handleRefresh}
          disabled={isRefreshing}
          size="sm"
        >
          <RefreshCw
            className={`h-4 w-4 mr-2 ${isRefreshing ? "animate-spin" : ""}`}
          />
          {isRefreshing ? "Refreshing..." : "Refresh"}
        </Button>
      </div>

      {/* Search & Filters */}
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
                  placeholder="Search by product name or SKU..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500 transition-shadow duration-200"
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
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="all">All Status</option>
                <option value="low_stock">Low Stock</option>
                <option value="out_of_stock">Out of Stock</option>
                <option value="in_stock">In Stock</option>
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
                {inventory.length} result{inventory.length !== 1 ? "s" : ""}{" "}
                found
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Low Stock Alert */}
      {lowStockCount > 0 && (
        <div className="bg-yellow-50 dark:bg-yellow-900/20 border-l-4 border-yellow-400 dark:border-yellow-500 p-4 rounded-r-lg shadow-sm">
          <div className="flex items-center gap-3">
            <AlertTriangle className="h-5 w-5 text-yellow-500 dark:text-yellow-400 flex-shrink-0" />
            <div>
              <p className="text-sm font-medium text-yellow-800 dark:text-yellow-300">
                Low Stock Alert
              </p>
              <p className="text-xs text-yellow-700 dark:text-yellow-400 mt-0.5">
                {lowStockCount} product{lowStockCount !== 1 ? "s are" : " is"}{" "}
                below reorder point
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Inventory Table */}
      <Card className="overflow-hidden shadow-sm">
        {showSubtleLoading && (
          <div className="h-0.5 bg-gradient-to-r from-blue-400 via-blue-500 to-blue-600 animate-pulse" />
        )}

        {showFullLoader ? (
          <div className="flex flex-col items-center justify-center h-64 gap-3">
            <Spinner size="lg" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {isSearching ? "Searching inventory..." : "Loading inventory..."}
            </p>
          </div>
        ) : (
          <>
            <Table
              columns={columns}
              data={inventory}
              loading={false}
              emptyMessage={
                activeSearch
                  ? `No products found matching "${activeSearch}"`
                  : "No inventory items found."
              }
            />

            {inventory.length > 0 && (
              <div className="px-6 py-2.5 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
                <span>
                  Showing{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {inventory.length}
                  </span>{" "}
                  item{inventory.length !== 1 ? "s" : ""}
                </span>
                <div className="flex items-center gap-4">
                  {lowStockCount > 0 && (
                    <span className="flex items-center gap-1 text-yellow-600 dark:text-yellow-400">
                      <AlertTriangle className="h-3 w-3" />
                      {lowStockCount} low stock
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
    </div>
  );
};

export default Inventory;
