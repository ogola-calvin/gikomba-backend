import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { authService } from "../services/auth";
import { Card } from "../components/ui/Card";
import { Button } from "../components/ui/Button";
import { Badge } from "../components/ui/Badge";
import { Spinner } from "../components/ui/Spinner";
import {
  Search,
  RefreshCw,
  UserPlus,
  UserX,
  UserCheck,
  Shield,
  UsersIcon,
  X,
  Loader2,
  Mail,
  Key,
  User,
  Filter,
  Package,
} from "lucide-react";

const UsersPage = () => {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAddForm, setShowAddForm] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [activeSearch, setActiveSearch] = useState("");
  const [isSearching, setIsSearching] = useState(false);
  const [roleFilter, setRoleFilter] = useState("all");
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    role: "agent",
    password: "",
  });
  const [formErrors, setFormErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);
  const [successMessage, setSuccessMessage] = useState("");
  const searchInputRef = useRef(null);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const response = await authService.getAgents();
      const userList =
        response.data?.agents || response.data?.data?.agents || [];
      setUsers(Array.isArray(userList) ? userList : []);
    } catch (error) {
      console.error("Failed to fetch users:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleRefresh = async () => {
    setIsRefreshing(true);
    await fetchUsers();
    setTimeout(() => setIsRefreshing(false), 500);
  };
  const handleSearch = (e) => {
    e?.preventDefault();
    setIsSearching(true);
    setActiveSearch(searchTerm.trim());
    setTimeout(() => setIsSearching(false), 300);
  };
  const handleClearSearch = () => {
    setSearchTerm("");
    setActiveSearch("");
    if (searchInputRef.current) searchInputRef.current.focus();
  };
  const handleKeyDown = (e) => {
    if (e.key === "Enter") handleSearch();
  };

  const validateForm = () => {
    const errors = {};
    if (!formData.name.trim()) errors.name = "Name is required";
    if (!formData.email.trim()) errors.email = "Email is required";
    else if (!formData.email.includes("@"))
      errors.email = "Invalid email format";
    if (!formData.password) errors.password = "Password is required";
    else if (formData.password.length < 8)
      errors.password = "Password must be at least 8 characters";
    setFormErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleAddUser = async (e) => {
    e.preventDefault();
    if (!validateForm()) return;
    setSubmitting(true);
    try {
      await authService.register(formData);
      setShowAddForm(false);
      setFormData({ name: "", email: "", role: "agent", password: "" });
      setFormErrors({});
      setSuccessMessage(`${formData.name} has been added successfully!`);
      setTimeout(() => setSuccessMessage(""), 3000);
      fetchUsers();
    } catch (error) {
      setFormErrors({
        submit: error.response?.data?.message || "Failed to add user",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleUser = async (id, name, isActive) => {
    const action = isActive ? "deactivate" : "activate";
    if (window.confirm(`Are you sure you want to ${action} ${name}?`)) {
      try {
        await authService.toggleAgent(id);
        setSuccessMessage(`${name} has been ${action}d successfully!`);
        setTimeout(() => setSuccessMessage(""), 3000);
        fetchUsers();
      } catch (error) {
        alert("Failed to update user status");
      }
    }
  };

  const getRoleBadge = (role) => {
    const config = {
      admin: { variant: "danger", label: "Admin", icon: Shield },
      warehouse: { variant: "warning", label: "Warehouse", icon: Package },
      agent: { variant: "info", label: "Agent", icon: User },
    };
    const c = config[role] || { variant: "default", label: role, icon: User };
    return (
      <Badge variant={c.variant}>
        <c.icon className="h-3 w-3 mr-1" />
        {c.label}
      </Badge>
    );
  };

  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      activeSearch === "" ||
      u.name?.toLowerCase().includes(activeSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(activeSearch.toLowerCase());
    const matchesRole = roleFilter === "all" || u.role === roleFilter;
    return matchesSearch && matchesRole;
  });

  if (loading) {
    return (
      <div className="flex justify-center items-center h-64">
        <Spinner size="lg" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-gray-900 dark:text-white">
            Users
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Manage user accounts and permissions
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
          <Button onClick={() => setShowAddForm(true)}>
            <UserPlus className="h-4 w-4 mr-2" />
            Add User
          </Button>
        </div>
      </div>

      {/* Success Message */}
      {successMessage && (
        <div className="bg-green-50 dark:bg-green-900/20 border border-green-200 dark:border-green-800 text-green-700 dark:text-green-400 px-4 py-3 rounded-lg text-sm flex items-center gap-2">
          <UserCheck className="h-4 w-4 flex-shrink-0" />
          {successMessage}
          <button onClick={() => setSuccessMessage("")} className="ml-auto">
            <X className="h-4 w-4" />
          </button>
        </div>
      )}

      {/* Add User Form */}
      {showAddForm && (
        <Card className="p-6 border-2 border-blue-100 dark:border-blue-900/50 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-lg font-medium text-gray-900 dark:text-white flex items-center gap-2">
              <UserPlus className="h-5 w-5 text-blue-600 dark:text-blue-400" />
              Add New User
            </h3>
            <button
              onClick={() => setShowAddForm(false)}
              className="text-gray-400 dark:text-gray-500 hover:text-gray-600 dark:hover:text-gray-300 p-1"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <form onSubmit={handleAddUser} className="space-y-4">
            {formErrors.submit && (
              <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-400 px-4 py-3 rounded-lg text-sm">
                {formErrors.submit}
              </div>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Full Name <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <input
                    type="text"
                    value={formData.name}
                    onChange={(e) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    className={`w-full pl-9 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 transition-shadow ${formErrors.name ? "border-red-300 dark:border-red-500" : "border-gray-300 dark:border-gray-600"}`}
                    placeholder="John Doe"
                  />
                </div>
                {formErrors.name && (
                  <p className="text-xs text-red-500 dark:text-red-400 mt-1">
                    {formErrors.name}
                  </p>
                )}
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Email Address <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <input
                    type="email"
                    value={formData.email}
                    onChange={(e) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    className={`w-full pl-9 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 transition-shadow ${formErrors.email ? "border-red-300 dark:border-red-500" : "border-gray-300 dark:border-gray-600"}`}
                    placeholder="john@example.com"
                  />
                </div>
                {formErrors.email && (
                  <p className="text-xs text-red-500 dark:text-red-400 mt-1">
                    {formErrors.email}
                  </p>
                )}
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Role
                </label>
                <div className="relative">
                  <Shield className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <select
                    value={formData.role}
                    onChange={(e) =>
                      setFormData({ ...formData, role: e.target.value })
                    }
                    className="w-full pl-9 pr-3 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  >
                    <option value="agent">Agent - Field Sales</option>
                    <option value="warehouse">Warehouse Staff</option>
                    <option value="admin">Admin - Full Access</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Password <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Key className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
                  <input
                    type="password"
                    value={formData.password}
                    onChange={(e) =>
                      setFormData({ ...formData, password: e.target.value })
                    }
                    className={`w-full pl-9 pr-3 py-2 text-sm border rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 transition-shadow ${formErrors.password ? "border-red-300 dark:border-red-500" : "border-gray-300 dark:border-gray-600"}`}
                    placeholder="Minimum 8 characters"
                  />
                </div>
                {formErrors.password && (
                  <p className="text-xs text-red-500 dark:text-red-400 mt-1">
                    {formErrors.password}
                  </p>
                )}
              </div>
            </div>
            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={submitting}>
                {submitting ? (
                  <>
                    <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                    Creating...
                  </>
                ) : (
                  <>
                    <UserPlus className="h-4 w-4 mr-2" />
                    Create User
                  </>
                )}
              </Button>
              <Button
                type="button"
                variant="secondary"
                onClick={() => setShowAddForm(false)}
              >
                Cancel
              </Button>
            </div>
          </form>
        </Card>
      )}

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
                  placeholder="Search users by name or email..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  onKeyDown={handleKeyDown}
                  className="w-full pl-9 pr-8 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-shadow"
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
            <div className="relative sm:w-44">
              <Filter className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-gray-400 dark:text-gray-500" />
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value)}
                className="w-full pl-9 pr-4 py-2 text-sm border border-gray-300 dark:border-gray-600 rounded-md bg-white dark:bg-gray-700 text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="all">All Roles</option>
                <option value="admin">Admin</option>
                <option value="warehouse">Warehouse</option>
                <option value="agent">Agent</option>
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
                {filteredUsers.length} user
                {filteredUsers.length !== 1 ? "s" : ""} found
              </span>
            </div>
          )}
        </div>
      </Card>

      {/* Users Table */}
      <Card className="overflow-hidden shadow-sm">
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-gray-200 dark:divide-gray-700">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  User
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Email
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Role
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Status
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wider">
                  Actions
                </th>
              </tr>
            </thead>
            <tbody className="bg-white dark:bg-gray-800 divide-y divide-gray-200 dark:divide-gray-700">
              {filteredUsers.map((u) => (
                <tr
                  key={u._id}
                  className="hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-3">
                      <div
                        className={`h-9 w-9 rounded-full flex items-center justify-center ${
                          u.role === "admin"
                            ? "bg-red-100 dark:bg-red-900/30"
                            : u.role === "warehouse"
                              ? "bg-yellow-100 dark:bg-yellow-900/30"
                              : "bg-blue-100 dark:bg-blue-900/30"
                        }`}
                      >
                        <span
                          className={`text-sm font-medium ${
                            u.role === "admin"
                              ? "text-red-600 dark:text-red-400"
                              : u.role === "warehouse"
                                ? "text-yellow-600 dark:text-yellow-400"
                                : "text-blue-600 dark:text-blue-400"
                          }`}
                        >
                          {u.name?.charAt(0)?.toUpperCase() || "U"}
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-medium text-gray-900 dark:text-white">
                          {u.name}
                        </p>
                        {u._id === currentUser?.id && (
                          <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">
                            (You)
                          </span>
                        )}
                      </div>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500 dark:text-gray-400">
                    {u.email}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {getRoleBadge(u.role)}
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <Badge variant={u.isActive ? "success" : "danger"}>
                      {u.isActive ? (
                        <>
                          <UserCheck className="h-3 w-3 mr-1" />
                          Active
                        </>
                      ) : (
                        <>
                          <UserX className="h-3 w-3 mr-1" />
                          Inactive
                        </>
                      )}
                    </Badge>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    {u._id !== currentUser?.id && (
                      <Button
                        variant={u.isActive ? "danger" : "success"}
                        size="sm"
                        onClick={() =>
                          handleToggleUser(u._id, u.name, u.isActive)
                        }
                      >
                        {u.isActive ? (
                          <>
                            <UserX className="h-3.5 w-3.5 mr-1" />
                            Deactivate
                          </>
                        ) : (
                          <>
                            <UserCheck className="h-3.5 w-3.5 mr-1" />
                            Activate
                          </>
                        )}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {filteredUsers.length === 0 && (
          <div className="text-center py-12">
            <UsersIcon className="h-12 w-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <p className="text-sm text-gray-500 dark:text-gray-400">
              {activeSearch
                ? `No users match "${activeSearch}"`
                : "No users found"}
            </p>
          </div>
        )}

        {filteredUsers.length > 0 && (
          <div className="px-6 py-2.5 bg-gray-50 dark:bg-gray-800/50 border-t border-gray-100 dark:border-gray-700 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400">
            <span>
              Showing{" "}
              <span className="font-medium text-gray-700 dark:text-gray-300">
                {filteredUsers.length}
              </span>{" "}
              user{filteredUsers.length !== 1 ? "s" : ""}
            </span>
            <div className="flex items-center gap-3">
              <span className="flex items-center gap-1 text-green-600 dark:text-green-400">
                <UserCheck className="h-3 w-3" />
                {users.filter((u) => u.isActive).length} active
              </span>
              <span className="flex items-center gap-1">
                <UsersIcon className="h-3 w-3" />
                {users.length} total
              </span>
            </div>
          </div>
        )}
      </Card>
    </div>
  );
};

export default UsersPage;
