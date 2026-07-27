import React, { useState, useEffect, useCallback } from "react";
import { reportApi } from "../services/api";
import { formatCurrency, formatDate } from "../utils/formatters";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Spinner } from "../components/ui/Spinner";
import {
  TrendingUp,
  Package,
  Clock,
  Download,
  Calendar,
  DollarSign,
  FileText,
  BarChart3,
  Loader2,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";

const COLORS = [
  "#3B82F6",
  "#10B981",
  "#F59E0B",
  "#EF4444",
  "#8B5CF6",
  "#EC4899",
];

const Reports = () => {
  const [activeTab, setActiveTab] = useState("sales");
  const [salesData, setSalesData] = useState(null);
  const [stockData, setStockData] = useState(null);
  const [reservationData, setReservationData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [appliedDateRange, setAppliedDateRange] = useState({
    startDate: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
      .toISOString()
      .split("T")[0],
    endDate: new Date().toISOString().split("T")[0],
  });
  const [dateRange, setDateRange] = useState({ ...appliedDateRange });

  const fetchReportData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        startDate: appliedDateRange.startDate,
        endDate: appliedDateRange.endDate,
      };

      let response;
      switch (activeTab) {
        case "sales":
          response = await reportApi.getSalesSummary(params);
          setSalesData(response.data?.data || response.data || null);
          break;
        case "stock":
          response = await reportApi.getStockMovement(params);
          setStockData(response.data?.data || response.data || null);
          break;
        case "reservations":
          response = await reportApi.getReservationReport(params);
          setReservationData(response.data?.data || response.data || null);
          break;
      }
    } catch (err) {
      console.error("Failed to fetch report data:", err);
      setError("Failed to load report data. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [appliedDateRange, activeTab]);

  useEffect(() => {
    fetchReportData();
  }, [fetchReportData]);

  const handleApplyDate = () => {
    setAppliedDateRange({ ...dateRange });
  };

  const handleExport = (format) => {
    let exportData;
    let filename;
    switch (activeTab) {
      case "sales":
        exportData = salesData?.salesData || [];
        filename = "sales-summary";
        break;
      case "stock":
        exportData = stockData?.movements || [];
        filename = "stock-movement";
        break;
      case "reservations":
        exportData = reservationData?.reservationStats || [];
        filename = "reservation-report";
        break;
      default:
        exportData = [];
        filename = "report";
    }

    if (format === "csv") {
      const csv = convertToCSV(exportData);
      downloadFile(
        csv,
        `${filename}-${new Date().toISOString().split("T")[0]}.csv`,
        "text/csv",
      );
    } else {
      const json = JSON.stringify(exportData, null, 2);
      downloadFile(
        json,
        `${filename}-${new Date().toISOString().split("T")[0]}.json`,
        "application/json",
      );
    }
  };

  const convertToCSV = (data) => {
    if (!data || data.length === 0) return "";
    const headers = Object.keys(data[0]);
    const rows = data.map((row) =>
      headers
        .map((header) => {
          const value = row[header]?.toString() || "";
          return value.includes(",") ? `"${value}"` : value;
        })
        .join(","),
    );
    return [headers.join(","), ...rows].join("\n");
  };

  const downloadFile = (content, filename, type) => {
    const blob = new Blob([content], { type });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const ChartTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-white dark:bg-gray-800 p-3 border border-gray-200 dark:border-gray-700 rounded-lg shadow-lg">
          <p className="text-sm font-medium text-gray-900 dark:text-white mb-1">
            {label}
          </p>
          {payload.map((entry, index) => (
            <div key={index} className="flex items-center gap-2 text-sm">
              <div
                className="h-2.5 w-2.5 rounded-full"
                style={{ backgroundColor: entry.color }}
              />
              <span className="text-gray-600 dark:text-gray-400">
                {entry.name}:
              </span>
              <span className="font-medium text-gray-900 dark:text-white">
                {entry.name?.toLowerCase().includes("revenue")
                  ? formatCurrency(entry.value)
                  : entry.value}
              </span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  const tabs = [
    { id: "sales", label: "Sales Summary", icon: TrendingUp },
    { id: "stock", label: "Stock Movement", icon: Package },
    { id: "reservations", label: "Reservations", icon: Clock },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Reports
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Analyze your business performance and inventory trends
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleExport("csv")}
          >
            <Download className="h-4 w-4 mr-2" />
            CSV
          </Button>
          <Button
            variant="secondary"
            size="sm"
            onClick={() => handleExport("json")}
          >
            <Download className="h-4 w-4 mr-2" />
            JSON
          </Button>
        </div>
      </div>

      {/* Date Range Filter */}
      <Card>
        <div className="p-4 flex flex-col sm:flex-row gap-3 items-end">
          <div className="flex-1 flex flex-col sm:flex-row gap-3">
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                Start Date
              </label>
              <input
                type="date"
                value={dateRange.startDate}
                onChange={(e) =>
                  setDateRange((prev) => ({
                    ...prev,
                    startDate: e.target.value,
                  }))
                }
                className="w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
              />
            </div>
            <div className="flex-1">
              <label className="block text-xs font-medium text-gray-700 dark:text-gray-300 mb-1">
                End Date
              </label>
              <input
                type="date"
                value={dateRange.endDate}
                onChange={(e) =>
                  setDateRange((prev) => ({ ...prev, endDate: e.target.value }))
                }
                className="w-full rounded-md border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 shadow-sm focus:border-blue-500 focus:ring-blue-500 text-sm"
              />
            </div>
          </div>
          <Button onClick={handleApplyDate} disabled={loading}>
            {loading ? (
              <Loader2 className="h-4 w-4 mr-2 animate-spin" />
            ) : (
              <Calendar className="h-4 w-4 mr-2" />
            )}
            Apply
          </Button>
        </div>
      </Card>

      {/* Tabs */}
      <div className="border-b border-gray-200 dark:border-gray-700">
        <nav className="flex space-x-6">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center py-3 px-1 border-b-2 font-medium text-sm transition-colors duration-150 ${
                activeTab === tab.id
                  ? "border-blue-500 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 hover:border-gray-300 dark:hover:border-gray-600"
              }`}
            >
              <tab.icon className="h-4 w-4 mr-2" />
              {tab.label}
            </button>
          ))}
        </nav>
      </div>

      {/* Error */}
      {error && (
        <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Loading */}
      {loading ? (
        <div className="flex flex-col items-center justify-center h-64 gap-3">
          <Spinner size="lg" />
          <p className="text-sm text-gray-500 dark:text-gray-400">
            Loading report data...
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Sales Report */}
          {activeTab === "sales" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <Card className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-green-100 dark:bg-green-900/30">
                      <DollarSign className="h-5 w-5 text-green-600 dark:text-green-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Total Revenue
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(salesData?.summary?.totalRevenue || 0)}
                  </p>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-blue-100 dark:bg-blue-900/30">
                      <FileText className="h-5 w-5 text-blue-600 dark:text-blue-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Total Orders
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {salesData?.summary?.totalOrders || 0}
                  </p>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-purple-100 dark:bg-purple-900/30">
                      <BarChart3 className="h-5 w-5 text-purple-600 dark:text-purple-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Avg. Order Value
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(
                      (salesData?.summary?.totalRevenue || 0) /
                        (salesData?.summary?.totalOrders || 1),
                    )}
                  </p>
                </Card>
                <Card className="p-5">
                  <div className="flex items-center gap-3 mb-3">
                    <div className="p-2 rounded-lg bg-yellow-100 dark:bg-yellow-900/30">
                      <TrendingUp className="h-5 w-5 text-yellow-600 dark:text-yellow-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
                      Max Order Value
                    </p>
                  </div>
                  <p className="text-2xl font-bold text-gray-900 dark:text-white">
                    {formatCurrency(salesData?.summary?.maxOrderValue || 0)}
                  </p>
                </Card>
              </div>

              <Card className="p-6">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  Sales Trend
                </h3>
                {salesData?.salesData && salesData.salesData.length > 0 ? (
                  <ResponsiveContainer width="100%" height={400}>
                    <LineChart
                      data={salesData.salesData}
                      margin={{ top: 10, right: 30, left: 10, bottom: 10 }}
                    >
                      <CartesianGrid
                        strokeDasharray="3 3"
                        stroke="#374151"
                        opacity={0.15}
                      />
                      <XAxis
                        dataKey="date"
                        stroke="#9CA3AF"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        yAxisId="left"
                        stroke="#3B82F6"
                        fontSize={12}
                        tickFormatter={(v) => formatCurrency(v)}
                        tickLine={false}
                        axisLine={false}
                      />
                      <YAxis
                        yAxisId="right"
                        orientation="right"
                        stroke="#10B981"
                        fontSize={12}
                        tickLine={false}
                        axisLine={false}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Legend />
                      <Line
                        yAxisId="left"
                        type="monotone"
                        dataKey="revenue"
                        stroke="#3B82F6"
                        strokeWidth={2}
                        name="Revenue"
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                      <Line
                        yAxisId="right"
                        type="monotone"
                        dataKey="orders"
                        stroke="#10B981"
                        strokeWidth={2}
                        name="Orders"
                        dot={{ r: 3 }}
                        activeDot={{ r: 5 }}
                      />
                    </LineChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[400px] text-gray-400 dark:text-gray-500">
                    No sales data available for the selected period
                  </div>
                )}
              </Card>
            </>
          )}

          {/* Stock Movement */}
          {activeTab === "stock" && (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <Card className="p-6">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  Movement by Type
                </h3>
                {stockData?.summaryByType &&
                stockData.summaryByType.length > 0 ? (
                  <ResponsiveContainer width="100%" height={350}>
                    <PieChart>
                      <Pie
                        data={stockData.summaryByType}
                        dataKey="count"
                        nameKey="_id"
                        cx="50%"
                        cy="50%"
                        outerRadius={120}
                        innerRadius={60}
                        paddingAngle={2}
                        label={({ _id, count }) => `${_id}: ${count}`}
                      >
                        {stockData.summaryByType.map((entry, index) => (
                          <Cell
                            key={`cell-${index}`}
                            fill={COLORS[index % COLORS.length]}
                          />
                        ))}
                      </Pie>
                      <Tooltip content={<ChartTooltip />} />
                      <Legend />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-[350px] text-gray-400 dark:text-gray-500">
                    No movement data available
                  </div>
                )}
              </Card>

              <Card className="p-6">
                <h3 className="text-lg font-medium text-gray-900 dark:text-white mb-4">
                  Recent Movements
                </h3>
                <div className="space-y-2 max-h-[350px] overflow-y-auto">
                  {stockData?.movements?.slice(0, 15).map((movement, index) => (
                    <div
                      key={index}
                      className="flex items-center justify-between py-2.5 px-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">
                          {movement.product?.name || "Unknown Product"}
                        </p>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-xs text-gray-500 dark:text-gray-400 capitalize">
                            {movement.type}
                          </span>
                          <span className="text-xs text-gray-300 dark:text-gray-600">
                            •
                          </span>
                          <span className="text-xs text-gray-400 dark:text-gray-500">
                            {formatDate(movement.createdAt)}
                          </span>
                        </div>
                      </div>
                      <span
                        className={`text-sm font-medium ml-3 ${movement.quantity > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
                      >
                        {movement.quantity > 0 ? "+" : ""}
                        {movement.quantity}
                      </span>
                    </div>
                  ))}
                  {(!stockData?.movements ||
                    stockData.movements.length === 0) && (
                    <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
                      No movements recorded
                    </p>
                  )}
                </div>
              </Card>
            </div>
          )}

          {/* Reservations */}
          {activeTab === "reservations" && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {reservationData?.reservationStats?.map((stat, index) => (
                  <Card key={index} className="p-5">
                    <div className="flex items-center gap-3 mb-3">
                      <div
                        className="p-2 rounded-lg"
                        style={{
                          backgroundColor: `${COLORS[index % COLORS.length]}20`,
                        }}
                      >
                        <Clock
                          className="h-5 w-5"
                          style={{ color: COLORS[index % COLORS.length] }}
                        />
                      </div>
                      <p className="text-sm font-medium text-gray-600 dark:text-gray-400 capitalize">
                        {stat._id}
                      </p>
                    </div>
                    <p className="text-3xl font-bold text-gray-900 dark:text-white">
                      {stat.count}
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      {formatCurrency(stat.totalValue)}
                    </p>
                  </Card>
                ))}
              </div>

              <Card className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-lg font-medium text-gray-900 dark:text-white">
                      Reservation Conversion Rate
                    </h3>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      Percentage of reservations converted to orders
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-5xl font-bold text-blue-600 dark:text-blue-400">
                      {reservationData?.conversionRate?.toFixed(1) || 0}%
                    </p>
                    <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                      conversion rate
                    </p>
                  </div>
                </div>
                <div className="mt-4 h-2 bg-gray-100 dark:bg-gray-700 rounded-full overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-blue-500 to-blue-600 rounded-full transition-all duration-500"
                    style={{
                      width: `${Math.min(reservationData?.conversionRate || 0, 100)}%`,
                    }}
                  />
                </div>
              </Card>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export default Reports;
