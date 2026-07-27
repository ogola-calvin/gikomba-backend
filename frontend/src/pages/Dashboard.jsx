import React from "react";
import { dashboardApi } from "../services/api";
import { usePolling } from "../hooks/usePolling";
import { Card } from "../components/ui/Card";
import { Spinner } from "../components/ui/Spinner";
import { formatCurrency } from "../utils/formatters";
import {
  TrendingUp,
  TrendingDown,
  Package,
  AlertTriangle,
  DollarSign,
  ShoppingCart,
  Clock,
  ArrowUpRight,
  ArrowDownRight,
  Minus,
} from "lucide-react";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Cell,
} from "recharts";

const StatCard = ({ title, value, icon: Icon, color, trend, trendLabel }) => (
  <Card className="p-6 hover:shadow-lg transition-all duration-200 group">
    <div className="flex items-start justify-between">
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <div
            className={`p-2 rounded-lg ${color.replace("text-", "bg-").replace("600", "100").replace("500", "100")} dark:bg-opacity-20`}
          >
            <Icon className={`h-5 w-5 ${color}`} />
          </div>
          <p className="text-sm font-medium text-gray-600 dark:text-gray-400">
            {title}
          </p>
        </div>
        <p className="text-3xl font-bold text-gray-900 dark:text-white pl-1">
          {value}
        </p>
        {trend !== undefined && (
          <div className="flex items-center gap-1.5 pl-1">
            {trend > 0 ? (
              <div className="flex items-center gap-1 text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/30 px-2 py-0.5 rounded-full">
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span className="text-xs font-medium">{Math.abs(trend)}%</span>
              </div>
            ) : trend < 0 ? (
              <div className="flex items-center gap-1 text-red-600 dark:text-red-400 bg-red-50 dark:bg-red-900/30 px-2 py-0.5 rounded-full">
                <ArrowDownRight className="h-3.5 w-3.5" />
                <span className="text-xs font-medium">{Math.abs(trend)}%</span>
              </div>
            ) : (
              <div className="flex items-center gap-1 text-gray-500 dark:text-gray-400 bg-gray-100 dark:bg-gray-700 px-2 py-0.5 rounded-full">
                <Minus className="h-3.5 w-3.5" />
                <span className="text-xs font-medium">0%</span>
              </div>
            )}
            {trendLabel && (
              <span className="text-xs text-gray-400 dark:text-gray-500">
                {trendLabel}
              </span>
            )}
          </div>
        )}
      </div>
    </div>
  </Card>
);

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
              {entry.name === "Revenue"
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

const CustomAxisTick = ({ x, y, payload }) => {
  let displayName = payload.value;
  if (displayName.length > 12)
    displayName = displayName.substring(0, 12) + "...";
  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={16}
        textAnchor="middle"
        fill="currentColor"
        fontSize={11}
        className="text-gray-500 dark:text-gray-400"
        style={{ fontWeight: 500 }}
      >
        {displayName}
      </text>
    </g>
  );
};

const Dashboard = () => {
  const fetchDashboardData = async () => {
    const response = await dashboardApi.getStats();
    if (response.data?.data) return response.data.data;
    else if (response.data) return response.data;
    return response;
  };

  const { data, loading } = usePolling(fetchDashboardData, { interval: 30000 });

  const calculateTrend = (revenueData) => {
    if (!revenueData || revenueData.length < 2) return 0;
    const lastTwo = revenueData.slice(-2);
    const current = lastTwo[1]?.amount || 0;
    const previous = lastTwo[0]?.amount || 0;
    if (previous === 0) return 0;
    return Math.round(((current - previous) / previous) * 100);
  };

  const revenueTrend = calculateTrend(data?.revenueData);

  if (loading && !data) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900 dark:text-white">
          Dashboard
        </h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Overview of your inventory and sales performance
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard
          title="Total Revenue (7d)"
          value={formatCurrency(data?.totalRevenue || 0)}
          icon={DollarSign}
          color="text-green-600"
          trend={revenueTrend}
          trendLabel="vs yesterday"
        />
        <StatCard
          title="Today's Revenue"
          value={formatCurrency(data?.todayRevenue || 0)}
          icon={TrendingUp}
          color="text-blue-600"
          trend={data?.todayRevenue > 0 ? 8 : 0}
          trendLabel="from yesterday"
        />
        <StatCard
          title="Active Reservations"
          value={data?.activeReservations || 0}
          icon={ShoppingCart}
          color="text-purple-600"
          trend={data?.activeReservations > 0 ? 12 : 0}
          trendLabel="pending"
        />
        <StatCard
          title="Low Stock Items"
          value={data?.lowStockItems || 0}
          icon={AlertTriangle}
          color="text-yellow-600"
          trend={data?.lowStockItems > 0 ? -5 : 0}
          trendLabel="needs attention"
        />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              7-Day Revenue Trend
            </h3>
            {revenueTrend !== 0 && (
              <div
                className={`flex items-center gap-1 text-sm font-medium ${revenueTrend > 0 ? "text-green-600 dark:text-green-400" : "text-red-600 dark:text-red-400"}`}
              >
                {revenueTrend > 0 ? (
                  <TrendingUp className="h-4 w-4" />
                ) : (
                  <TrendingDown className="h-4 w-4" />
                )}
                {Math.abs(revenueTrend)}%
              </div>
            )}
          </div>
          <div className="flex-1 min-h-0">
            {data?.revenueData && data.revenueData.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <AreaChart
                  data={data.revenueData}
                  margin={{ top: 10, right: 20, left: 10, bottom: 10 }}
                >
                  <defs>
                    <linearGradient
                      id="colorRevenue"
                      x1="0"
                      y1="0"
                      x2="0"
                      y2="1"
                    >
                      <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                      <stop
                        offset="95%"
                        stopColor="#3B82F6"
                        stopOpacity={0.02}
                      />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#374151"
                    opacity={0.2}
                  />
                  <XAxis
                    dataKey="date"
                    stroke="#9CA3AF"
                    fontSize={12}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#9CA3AF"
                    fontSize={12}
                    tickFormatter={(v) => formatCurrency(v)}
                    width={80}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Area
                    type="monotone"
                    dataKey="amount"
                    stroke="#3B82F6"
                    strokeWidth={2.5}
                    fill="url(#colorRevenue)"
                    name="Revenue"
                    dot={{ fill: "#3B82F6", r: 3 }}
                    activeDot={{ r: 5 }}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[350px] text-gray-400 dark:text-gray-500">
                No revenue data available
              </div>
            )}
          </div>
        </Card>

        <Card className="p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white">
              Top Selling Products
            </h3>
            <span className="text-xs text-gray-400 dark:text-gray-500">
              Last 7 days
            </span>
          </div>
          <div className="flex-1 min-h-0">
            {data?.topProducts && data.topProducts.length > 0 ? (
              <ResponsiveContainer width="100%" height={350}>
                <BarChart
                  data={data.topProducts}
                  margin={{ top: 10, right: 20, left: 10, bottom: 40 }}
                  barSize={40}
                  barGap={12}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    stroke="#374151"
                    opacity={0.2}
                    vertical={false}
                  />
                  <XAxis
                    dataKey="name"
                    tick={<CustomAxisTick />}
                    height={50}
                    interval={0}
                    stroke="#9CA3AF"
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke="#9CA3AF"
                    fontSize={12}
                    width={40}
                    tickLine={false}
                    axisLine={false}
                  />
                  <Tooltip content={<ChartTooltip />} />
                  <Bar
                    dataKey="quantity"
                    radius={[6, 6, 0, 0]}
                    maxBarSize={50}
                    name="Units Sold"
                  >
                    {data.topProducts.map((entry, index) => (
                      <Cell
                        key={`cell-${index}`}
                        fill={
                          [
                            "#3B82F6",
                            "#10B981",
                            "#F59E0B",
                            "#EF4444",
                            "#8B5CF6",
                          ][index % 5]
                        }
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex items-center justify-center h-[350px] text-gray-400 dark:text-gray-500">
                No product data available
              </div>
            )}
          </div>
        </Card>
      </div>

      <Card className="p-6">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-lg font-medium text-gray-900 dark:text-white">
            Recent Activity
          </h3>
          <span className="text-xs text-gray-400 dark:text-gray-500">
            Latest 10 transactions
          </span>
        </div>
        <div className="space-y-1">
          {data?.recentActivity?.map((activity, index) => (
            <div
              key={index}
              className="flex items-center justify-between py-3 px-3 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <div className="flex items-center gap-3">
                <div
                  className={`p-2 rounded-full ${
                    activity.status === "delivered"
                      ? "bg-green-100 dark:bg-green-900/30"
                      : activity.status === "cancelled"
                        ? "bg-red-100 dark:bg-red-900/30"
                        : activity.status === "confirmed"
                          ? "bg-blue-100 dark:bg-blue-900/30"
                          : "bg-gray-100 dark:bg-gray-700"
                  }`}
                >
                  <Clock
                    className={`h-4 w-4 ${
                      activity.status === "delivered"
                        ? "text-green-600 dark:text-green-400"
                        : activity.status === "cancelled"
                          ? "text-red-600 dark:text-red-400"
                          : activity.status === "confirmed"
                            ? "text-blue-600 dark:text-blue-400"
                            : "text-gray-600 dark:text-gray-400"
                    }`}
                  />
                </div>
                <div>
                  <p className="text-sm font-medium text-gray-900 dark:text-white">
                    {activity.description}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400">
                    {activity.user} · {new Date(activity.time).toLocaleString()}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <span className="text-sm font-medium text-gray-900 dark:text-white">
                  {formatCurrency(activity.amount)}
                </span>
                <p className="text-xs text-gray-400 dark:text-gray-500 capitalize">
                  {activity.status}
                </p>
              </div>
            </div>
          ))}
          {(!data?.recentActivity || data.recentActivity.length === 0) && (
            <p className="text-sm text-gray-500 dark:text-gray-400 text-center py-8">
              No recent activity to display
            </p>
          )}
        </div>
      </Card>
    </div>
  );
};

export default Dashboard;
