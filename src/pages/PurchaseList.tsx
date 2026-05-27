	// src/pages/PurchaseList.tsx
import { useEffect, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Button } from "../components/ui/button";
import { cn } from "../lib/utils";
import {
  AlertTriangle,
  ChevronLeft,
  ChevronRight,
  Eye,
  History,
  ShoppingCart,
  Timer,
  Trash2, // Ensure Trash2 is imported
  PackageCheck,
  XCircle,
  ChevronDown,
} from "lucide-react";
import { useNavigate } from "react-router-dom";

import {
  deletePurchaseOrder,
  getAllPurchaseOrders,
  type PurchaseOrderRecord,
} from "../api/purchaseOrder";
import { getPoWidgets, type PoWidgetResponse } from "../api/widgetsPo";
import { useAuthToken } from "../core/data/redux/hooks";
import BarsLoader from "../components/ui/barloader";
import { CustomCheckbox } from "../components/ui/checkbox";
import { useCan } from "../core/data/permission/useCan";
import { toast } from "sonner";

const statusBadge: Record<string, string> = {
  Approved: "tw:bg-green-100 tw:text-green-700 tw:border tw:border-green-200",
  Rejected: "tw:bg-red-100 tw:text-red-600 tw:border tw:border-red-200",
  Pending: "tw:bg-yellow-100 tw:text-yellow-700 tw:border tw:border-yellow-200",
  Expired: "tw:bg-blue-100 tw:text-blue-700 tw:border tw:border-blue-200",
};

interface PurchaseOrdersListProps {
  selectedMonth: number | null;
  selectedYear: number | null;
}

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// 🌟 BULK DELETE CHANGE: Updated Delete Modal State
interface DeleteModalState {
  open: boolean;
  id: number | null; // For single delete
  // poNumber?: string; // Removed this field for simplicity and to match the implementation logic
  bulk: boolean; // True for bulk delete
}

export default function PurchaseOrdersList({
  selectedMonth,
  selectedYear,
}: PurchaseOrdersListProps) {
  const [search, setSearch] = useState("");
  const [allPOs, setAllPOs] = useState<PurchaseOrderRecord[]>([]);
  const [filteredPOs, setFilteredPOs] = useState<PurchaseOrderRecord[]>([]);
  const [poStats, setPoStats] = useState<PoWidgetResponse>({
    total: 0,
    pending: 0,
    approved: 0,
    reject: 0,
  });
  const [loadingStats, setLoadingStats] = useState(true);
  const [loadingPOs, setLoadingPOs] = useState(true);
  // Updated colSpan calculation is fine, will be set on mount
  const [, setColSpan] = useState(5);

  const navigate = useNavigate();
  const token = useAuthToken();

  // Filters
  const [vendorFilter, setVendorFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [createdAtDate, setCreatedAtDate] = useState(""); // ← SINGLE DATE ONLY
  const [showVendors, setShowVendors] = useState(false);
  const [showStatus, setShowStatus] = useState(false);

  // NEW STATE: Selected PO IDs
  const [selectedPoIds, setSelectedPoIds] = useState<number[]>([]);

  // 🔐 Permission checks for Clients module
  const canDelete = useCan("Purchases", "delete");

  // Delete Modal
  // 🌟 BULK DELETE CHANGE: Use the new interface without poNumber in state.
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    open: false,
    id: null,
    bulk: false,
  });

  // Sorting & Pagination
  const [sortField, setSortField] = useState<
    "poNumber" | "vendor" | "date" | "amount" | "status" | null
  >(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const pageSizeOptions = [10, 25, 50, 75, 100];

  const formatDate = (dateString: string): string => {
    try {
      const date = new Date(dateString);

      // Check if the date is valid
      if (isNaN(date.getTime())) return dateString;

      const day = String(date.getDate()).padStart(2, "0");
      const month = String(date.getMonth() + 1).padStart(2, "0"); // months are 0-based
      const year = date.getFullYear();

      return `${day}-${month}-${year}`;
    } catch {
      return dateString;
    }
  };

  useEffect(() => {
    const fetchStats = async () => {
      if (!token) return;

      try {
        setLoadingStats(true);

        // --- Start Logic from Reference Code ---
        let monthToUse: number | null = null;
        let yearToUse: number | null = null;

        // Assuming you have access to 'activeTab', 'listSelectedMonth', and 'listSelectedYear'
        const activeTab = "list"; // Replace with actual state/prop
        const listSelectedMonth = selectedMonth; // Using your current dependency
        const listSelectedYear = selectedYear; // Using your current dependency

        if (activeTab === "list") {
          // Use your selected month/year if available, fall back to current year for list
          monthToUse = listSelectedMonth ?? null;
          yearToUse = listSelectedYear ?? new Date().getFullYear();
        } else {
          // Use current month/year for other tabs (e.g., if 'activeTab' is not 'list')
          monthToUse = new Date().getMonth() + 1; // JS month is 0-indexed, API usually expects 1-indexed
          yearToUse = new Date().getFullYear();
        }

        const data = await getPoWidgets(
          monthToUse, // Pass the determined month (can be null)
          yearToUse, // Pass the determined year (should not be null based on logic)
          token
        );
        setPoStats(data);
      } catch (error) {
        // Handle error gracefully
        console.error("Failed to fetch PO stats:", error);
      } finally {
        setLoadingStats(false);
      }
    };
    fetchStats();
  }, [selectedMonth, selectedYear, token, loadingPOs]);

  // 1. Fetch All POs
  const refreshPOs = async () => {
    if (!token) return;
    try {
      setLoadingPOs(true);
      const data = await getAllPurchaseOrders(token);
      setAllPOs(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Failed to fetch POs:", error);
    } finally {
      setLoadingPOs(false);
    }
  };

  useEffect(() => {
    refreshPOs();
  }, [token]);

  // Tailwind breakpoints:
  useEffect(() => {
    const updateColSpan = () => {
      // 8 columns total (1 checkbox + 7 data/action columns)
      if (window.innerWidth >= 1024) {
        setColSpan(8); // lg
      } else if (window.innerWidth >= 768) {
        setColSpan(5); // md (approx)
      } else {
        setColSpan(4); // sm (approx)
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  useEffect(() => {
    if (!allPOs) return;

    const filtered = allPOs.filter((po) => {
      if (!po.po_date) return false;
      const poDate = new Date(po.po_date);
      const poYear = poDate.getFullYear();
      const poMonth = poDate.getMonth() + 1;

      // Condition 1: Year must match (if selectedYear is set)
      const isYearMatch = selectedYear ? poYear === selectedYear : true;

      // Condition 2: Month must match OR selectedMonth is null (showing full year)
      const isMonthMatch = selectedMonth === null || poMonth === selectedMonth;

      return isYearMatch && isMonthMatch;
    });

    setFilteredPOs(filtered);
  }, [allPOs, selectedMonth, selectedYear]);

  // 3. Unique Vendor Names
  // Optimization: Wrapped in useMemo so it doesn't recalculate on every render
  const vendorNames = useMemo(() => {
    return Array.from(
      new Set(filteredPOs.map((po) => po.vendor?.company_name).filter(Boolean))
    ).sort();
  }, [filteredPOs]);

  const statusOptions = ["Approved", "Pending", "Rejected"];

  // 4. Close dropdowns on outside click (Unchanged)
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".vendor-dropdown") && showVendors)
        setShowVendors(false);
      if (!target.closest(".status-dropdown") && showStatus)
        setShowStatus(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, [showVendors, showStatus]);

  // 5. Reset page when filters change (Unchanged)
  useEffect(() => {
    setCurrentPage(1);
  }, [
    search,
    vendorFilter,
    statusFilter,
    createdAtDate,
    selectedMonth,
    selectedYear,
  ]);

  // Final filtered + sorted data (unchanged logic)
  const dataForTable = useMemo(() => {
    let result = filteredPOs.filter((po) => {
      const matchesSearch =
        po.po_number.toLowerCase().includes(search.toLowerCase()) ||
        po.vendor.company_name.toLowerCase().includes(search.toLowerCase());

      const matchesVendor =
        !vendorFilter || po.vendor.company_name === vendorFilter;
      const matchesStatus = !statusFilter || po.status === statusFilter;
      const matchesDate = !createdAtDate || po.po_date === createdAtDate;

      return matchesSearch && matchesVendor && matchesStatus && matchesDate;
    });

    if (sortField) {
      result = [...result].sort((a, b) => {
        let A: string | number = "";
        let B: string | number = "";
        switch (sortField) {
          case "poNumber":
            A = a.po_number;
            B = b.po_number;
            break;
          case "vendor":
            A = a.vendor.company_name;
            B = b.vendor.company_name;
            break;
          case "date":
            A = a.po_date;
            B = b.po_date;
            break;
          case "amount":
            A = a.grand_total_amount ?? 0;
            B = b.grand_total_amount ?? 0;
            break;
          case "status":
            A = a.status;
            B = b.status;
            break;
        }
        if (typeof A === "string" && typeof B === "string") {
          return sortOrder === "asc" ? A.localeCompare(B) : B.localeCompare(A);
        }
        return sortOrder === "asc" ? (A > B ? 1 : -1) : A < B ? 1 : -1;
      });
    }
    return result;
  }, [
    filteredPOs,
    search,
    vendorFilter,
    statusFilter,
    createdAtDate,
    sortField,
    sortOrder,
  ]);

  const totalPages = Math.ceil(dataForTable.length / itemsPerPage);
  const paginatedPOs = dataForTable.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const generatePageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) start = Math.max(1, end - maxVisible + 1);
    if (start > 1) {
      pages.push(1);
      if (start > 2) pages.push("...");
    }
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages) {
      if (end < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  const handleSort = (field: typeof sortField) => {
    if (sortField === field) {
      setSortOrder((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  // --- Bulk/Single Delete Logic ---

  // 🌟 BULK DELETE CHANGE: Simplified open modal function
  // For single delete, we pass the ID and set bulk to false.
  // For bulk delete, we call handleBulkDeleteClick, which sets id to null and bulk to true.
  const openDeleteModal = (id: number | null, bulk: boolean) => {
    setDeleteModal({ open: true, id, bulk });
  };

  // Function to close the modal (used by the modal UI)
  const closeDeleteModal = () => {
    setDeleteModal({ open: false, id: null, bulk: false });
  };

  // 🌟 BULK DELETE CHANGE: Handler for the Bulk Delete Button click
  const handleBulkDeleteClick = () => {
    if (!canDelete) {
      return toast.warning("You don't have permission to Delete Vendor");
    }
    if (selectedPoIds.length > 0) {
      openDeleteModal(null, true); // Open modal for bulk delete
    }
  };

  const confirmDelete = async () => {
    const idsToDelete = deleteModal.bulk
      ? selectedPoIds
      : deleteModal.id !== null
      ? [deleteModal.id]
      : [];

    if (idsToDelete.length === 0 || !token) {
      closeDeleteModal();
      return;
    }

    try {
      // Optimistically set loading to prevent double-click
      setLoadingPOs(true);
      closeDeleteModal();

      const results = await Promise.allSettled(
        idsToDelete.map((id) => deletePurchaseOrder(id, token ,false))
      );

      const successfulDeletions = results.filter(
        (result) => result.status === "fulfilled"
      ).length;
      const failedDeletions = results.length - successfulDeletions;

      if (successfulDeletions > 0) {
        // Refresh all POs to get the updated list and apply filters correctly
        await refreshPOs();
        setSelectedPoIds((prev) =>
          prev.filter((id) => !idsToDelete.includes(id))
        );
        toast.success(`${successfulDeletions} purchase order(s) deleted successfully.`);
      }
      if (failedDeletions > 0) {
      }
    } catch {
    } finally {
      setLoadingPOs(false);
    }
  };

  // --- Checkbox Handlers ---
  const visiblePoIds = paginatedPOs.map((po) => po.po_id);
  const allVisibleSelected =
    visiblePoIds.length > 0 &&
    visiblePoIds.every((id) => selectedPoIds.includes(id));
  const someVisibleSelected =
    visiblePoIds.some((id) => selectedPoIds.includes(id)) &&
    !allVisibleSelected;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedPoIds((prevIds) =>
        Array.from(new Set([...prevIds, ...visiblePoIds]))
      );
    } else {
      setSelectedPoIds((prevIds) =>
        prevIds.filter((id) => !visiblePoIds.includes(id))
      );
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    setSelectedPoIds((prevIds) =>
      checked ? [...prevIds, id] : prevIds.filter((poId) => poId !== id)
    );
  };

  // --- Render ---

  const POStats = [
    {
      title: "Total POs",
      value: poStats.total,
      icon: ShoppingCart,
      bg: "tw:bg-red-100 tw:dark:bg-red-900/30",
      color: "tw:text-red-600 tw:dark:text-red-400",
    },
    {
      title: "Approved",
      value: poStats.approved,
      icon: PackageCheck,
      bg: "tw:bg-green-100 tw:dark:bg-green-900/30",
      color: "tw:text-green-600 tw:dark:text-green-400",
    },
    {
      title: "Pending",
      value: poStats.pending,
      icon: Timer,
      bg: "tw:bg-yellow-100 tw:dark:bg-yellow-900/30",
      color: "tw:text-yellow-600 tw:dark:text-yellow-400",
    },
    {
      title: "Rejected",
      value: poStats.reject,
      icon: XCircle,
      bg: "tw:bg-purple-100 tw:dark:bg-purple-900/30",
      color: "tw:text-purple-600 tw:dark:text-purple-400",
    },
  ];

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Stats Cards - Unchanged */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <div className="tw:grid tw:gap-4 tw:md:grid-cols-2 tw:lg:grid-cols-4">
          {loadingStats
            ? [...Array(4)].map((_, i) => (
                <div
                  key={i}
                  className="tw:bg-white tw:dark:bg-gray-900 tw:rounded-lg tw:shadow-md tw:p-6 tw:flex tw:items-center tw:justify-between tw:animate-pulse"
                >
                  <div>
                    <div className="tw:h-4 tw:bg-gray-200 tw:rounded tw:w-24 tw:mb-2"></div>
                    <div className="tw:h-8 tw:bg-gray-300 tw:rounded tw:w-16"></div>
                  </div>
                  <div className="tw:w-12 tw:h-12 tw:bg-gray-200 tw:rounded-full"></div>
                </div>
              ))
            : POStats.map((stat, index) => {
                const Icon = stat.icon;
                return (
                  <motion.div
                    key={stat.title}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.05 * index }}
                  >
                    <Card className="tw:bg-white tw:dark:bg-gray-900 tw:rounded-lg tw:shadow-md tw:p-6 tw:flex tw:items-center tw:justify-between tw:hover:shadow-indigo-700/30">
                      <div>
                        <CardTitle className="tw:text-sm tw:text-gray-500 tw:font-semibold tw:dark:text-gray-100">
                          {stat.title}
                        </CardTitle>
                        <CardContent className="tw:p-0 tw:text-3xl tw:font-bold tw:text-gray-800 tw:dark:text-gray-100">
                          {stat.value}
                        </CardContent>
                      </div>
                      <div className={cn("tw:p-4 tw:rounded-full", stat.bg)}>
                        <Icon className={cn("tw:w-4 tw:h-4 ", stat.color)} />
                      </div>
                    </Card>
                  </motion.div>
                );
              })}
        </div>
      </motion.div>

      {/* Search & Filters – Unchanged */}
      <div className="tw:flex tw:flex-wrap tw:items-center tw:gap-3 tw:w-full tw:mb-5">
        {/* Search */}
        <input
          type="text"
          placeholder="Search PO or Vendor..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="tw:flex-1 tw:min-w-[240px] tw:h-10 tw:text-sm tw:border tw:border-gray-300 tw:bg-white tw:dark:bg-gray-900 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
        />

        {/* Vendor Dropdown - Unchanged */}
        <div className="vendor-dropdown tw:relative tw:w-full tw:md:w-[200px]">
          <div
            onClick={() => {
              setShowVendors((v) => !v);
              setShowStatus(false);
            }}
            className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900"
          >
            <span className="tw:truncate">{vendorFilter || "All Vendors"}</span>
            <ChevronDown
              size={18}
              className={cn(
                "tw:transition-transform",
                showVendors && "tw:rotate-180"
              )}
            />
          </div>
          {showVendors && (
            <div className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:rounded-md tw:shadow-lg tw:z-10 tw:max-h-48 tw:overflow-y-auto">
              <div
                onClick={() => {
                  setVendorFilter("");
                  setShowVendors(false);
                }}
                className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                  !vendorFilter && "tw:bg-gray-100 tw:font-medium"
                }`}
              >
                All Vendors
              </div>
              {vendorNames.map((name) => (
                <div
                  key={name}
                  onClick={() => {
                    setVendorFilter(name);
                    setShowVendors(false);
                  }}
                  className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                    vendorFilter === name && "tw:bg-gray-100 tw:font-medium"
                  }`}
                >
                  {name}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Status Dropdown - Unchanged */}
        <div className="status-dropdown tw:relative tw:w-full tw:md:w-[200px]">
          <div
            onClick={() => {
              setShowStatus((v) => !v);
              setShowVendors(false);
            }}
            className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900"
          >
            <span className="tw:truncate">{statusFilter || "All Status"}</span>
            <ChevronDown
              size={18}
              className={cn(
                "tw:transition-transform",
                showStatus && "tw:rotate-180"
              )}
            />
          </div>
          {showStatus && (
            <div className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:rounded-md tw:shadow-lg tw:z-10">
              <div
                onClick={() => {
                  setStatusFilter("");
                  setShowStatus(false);
                }}
                className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                  !statusFilter && "tw:bg-gray-100 tw:font-medium"
                }`}
              >
                All Status
              </div>
              {statusOptions.map((s) => (
                <div
                  key={s}
                  onClick={() => {
                    setStatusFilter(s);
                    setShowStatus(false);
                  }}
                  className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                    statusFilter === s && "tw:bg-gray-100 tw:font-medium"
                  }`}
                >
                  {s}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Created At – SINGLE DATE ONLY - Unchanged */}
        <div className="tw:col-span-1 tw:lg:col-span-1">
          <div className="tw:relative">
            <input
              type="date"
              value={createdAtDate}
              onChange={(e) => setCreatedAtDate(e.target.value)}
              className="tw:h-10 tw:w-[180px] tw:text-sm tw:border tw:border-gray-300 tw:bg-white tw:dark:bg-gray-900 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
            />
            {createdAtDate && (
              <button
                onClick={() => setCreatedAtDate("")}
                className="tw:absolute tw:right-2 tw:top-1/2 -tw-translate-y-1/2 tw:text-gray-500 hover:tw:text-red-600"
              ></button>
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1 }}
      >
        <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
          <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
            <div className="tw:flex tw:items-center tw:justify-between">
              <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                All Purchase Orders ({dataForTable.length})
              </CardTitle>
              {/* 🌟 BULK DELETE CHANGE: Bulk Delete Button */}
              <div className="tw:pr-4 tw:py-3.5 ">
                <Button
                  variant="destructive"
                  size="sm"
                  onClick={handleBulkDeleteClick}
                  disabled={selectedPoIds.length === 0}
                  className={
                    "tw:text-xs tw:h-7 tw:px-3 tw:flex tw:items-center tw:gap-1 tw:rounded-md " +
                    "tw:bg-red-500 hover:tw:bg-red-600 tw:text-white " +
                    "tw:disabled:bg-red-300 disabled:tw:cursor-not-allowed disabled:tw:opacity-70"
                  }
                >
                  <Trash2 className="tw:h-3.5 tw:w-3.5" />
                  Delete Selected ({selectedPoIds.length})
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent className="tw:mt-0 tw:overflow-x-auto hide-scrollbar">
            <Table className="tw:w-full tw:min-w-[900px] tw:table-fixed">
              <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                <TableRow>
                  {/* Checkbox Header - Unchanged */}
                  <TableHead className="row-header tw:w-[50px] tw:px-4">
                    <CustomCheckbox
                      checked={allVisibleSelected}
                      onCheckedChange={handleSelectAll}
                      indeterminate={someVisibleSelected}
                      className="tw:border-gray-400 tw:w-4 tw:h-4"
                    />
                  </TableHead>

                  <TableHead
                    className="row-header tw:px-4 tw:w-[200px] tw:cursor-pointer"
                    onClick={() => handleSort("poNumber")}
                  >
                    <div className="tw:flex tw:items-center tw:gap-1">
                      Order Number{" "}
                      {sortField !== "poNumber"
                        ? "↕"
                        : sortOrder === "asc"
                        ? "↑"
                        : "↓"}
                    </div>
                  </TableHead>
                  <TableHead
                    className="row-header tw:w-[150px] tw:cursor-pointer"
                    onClick={() => handleSort("vendor")}
                  >
                    <div className="tw:flex tw:items-center tw:gap-1">
                      Vendor{" "}
                      {sortField !== "vendor"
                        ? "↕"
                        : sortOrder === "asc"
                        ? "↑"
                        : "↓"}
                    </div>
                  </TableHead>
                  <TableHead className="row-header">Payment Terms</TableHead>
                  <TableHead
                    className="row-header tw:cursor-pointer"
                    onClick={() => handleSort("date")}
                  >
                    <div className="tw:flex tw:items-center tw:gap-1">
                      Date{" "}
                      {sortField !== "date"
                        ? "↕"
                        : sortOrder === "asc"
                        ? "↑"
                        : "↓"}
                    </div>
                  </TableHead>
                  <TableHead
                    className="row-header tw:cursor-pointer"
                    onClick={() => handleSort("amount")}
                  >
                    <div className="tw:flex tw:items-center tw:gap-1">
                      Amount{" "}
                      {sortField !== "amount"
                        ? "↕"
                        : sortOrder === "asc"
                        ? "↑"
                        : "↓"}
                    </div>
                  </TableHead>
                  <TableHead
                    className="row-header tw:cursor-pointer"
                    onClick={() => handleSort("status")}
                  >
                    <div className="tw:flex tw:items-center tw:gap-1">
                      Status{" "}
                      {sortField !== "status"
                        ? "↕"
                        : sortOrder === "asc"
                        ? "↑"
                        : "↓"}
                    </div>
                  </TableHead>
                  <TableHead className="row-header tw:text-center ">
                    Action
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loadingPOs ? (
                  <TableRow>
                    <TableCell
                      // The column span is dynamically calculated, but 8 is the max for all columns
                      colSpan={8}
                      className="tw:text-center tw:text-gray-500 tw:dark:text-gray-100 tw:py-4"
                    >
                      <BarsLoader />
                    </TableCell>
                  </TableRow>
                ) : paginatedPOs.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={8}
                      className="tw:text-center tw:py-12 tw:text-gray-500"
                    >
                      No purchase orders found
                    </TableCell>
                  </TableRow>
                ) : (
                  paginatedPOs.map((po) => (
                    <TableRow
                      key={po.po_id}
                      className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:bg-white tw:dark:hover:text-gray-900 tw:transition"
                    >
                      {/* Individual Row Checkbox - Unchanged */}
                      <TableCell className="tw:py-4 tw:px-4">
                        <CustomCheckbox
                          checked={selectedPoIds.includes(po.po_id)}
                          onCheckedChange={(checked: any) =>
                            handleSelectRow(po.po_id, !!checked)
                          }
                          className="tw:border-gray-400 tw:w-4 tw:h-4"
                        />
                      </TableCell>

                      <TableCell className="tw:py-4 tw:px-4">
                        {po.po_number}
                      </TableCell>
                      <TableCell className="tw:truncate">
                        {po.vendor.company_name}
                      </TableCell>
                      <TableCell>{po.payment_terms}</TableCell>
                      <TableCell>{formatDate(po.po_date)}</TableCell>
                      <TableCell className="tw:truncate">
                        ₹{formatINR(Number(po.grand_total_amount ?? 0))}
                      </TableCell>
                      <TableCell>
                        <span
                          className={cn(
                            "tw:px-2.5 tw:py-1 tw:text-xs tw:rounded-full",
                            statusBadge[po.status] ?? "tw:bg-gray-200"
                          )}
                        >
                          {po.status}
                        </span>
                      </TableCell>
                      <TableCell className="tw:py-4 tw:px-4">
                        <div className="tw:flex tw:justify-center ">
                          <button
                            className="
      tw:flex tw:items-center
      tw:bg-white/10 tw:backdrop-blur-md
      tw:border tw:border-white/20
      tw:rounded-full
      tw:text-blue-700 tw:dark:text-orange-400
      tw:shadow-lg tw:shadow-black/10
      tw:transition-all tw:duration-300
      hover:tw:bg-white/20

      tw:px-4 tw:py-1 tw:text-xs tw:font-semibold tw:tracking-wide
    "
                          >
                            {/* LEFT — View */}
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/purchases-View/${po.po_id}`);
                              }}
                              className="tw:flex tw:items-center tw:gap-1 tw:cursor-pointer"
                            >
                              <Eye className="tw:h-3 tw:w-3" />
                            </div>

                            {/* CENTER DIVIDER */}
                            <div className="tw:w-[1px] tw:h-5 tw:bg-black/60 tw:mx-3"></div>

                            {/* RIGHT — History */}
                            <div
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`/dispatchhistory/${po.po_id}`);
                              }}
                              className="tw:flex tw:items-center tw:cursor-pointer"
                            >
                              <History className="tw:h-3 tw:w-3" />
                            </div>
                          </button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </CardContent>
        </Card>

        {/* Pagination - Unchanged */}
        {dataForTable.length > 0 && (
          <div className="tw:flex tw:items-center tw:justify-between tw:mt-4 tw:px-1">
            <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
              <span>Show max.</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(Number(e.target.value));
                  setCurrentPage(1);
                }}
                className="tw:h-6 tw:border tw:border-gray-300 tw:rounded-md tw:pl-2 tw:pr-4 tw:text-xs tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition tw:appearance-none tw:bg-[right_0.4rem_center] tw:bg-[length:0.65rem] tw:bg-no-repeat"
                style={{
                  backgroundImage:
                    "url(\"data:image/svg+xml;utf8,<svg fill='none' stroke='%235364EB' stroke-width='2' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'><path stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7'/></svg>\")",
                }}
              >
                {pageSizeOptions.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div className="tw:flex tw:items-center tw:gap-2">
              <button
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                disabled={currentPage === 1}
                className="tw:text-gray-600 tw:hover:text-blue-600 tw:disabled:opacity-40 tw:disabled:cursor-not-allowed tw:transition"
              >
                <ChevronLeft className="tw:w-4 tw:h-5 tw:dark:text-gray-100" />
              </button>
              {generatePageNumbers().map((p, i) =>
                p === "..." ? (
                  <span key={i} className="tw:px-2 tw:text-gray-500">
                    ...
                  </span>
                ) : (
                  <button
                    key={p}
                    onClick={() => setCurrentPage(p as number)}
                    className={`tw:w-6 tw:h-6 tw:rounded-full tw:flex tw:items-center tw:justify-center tw:text-xs tw:font-medium transition-all ${
                      currentPage === p
                        ? "tw:bg-indigo-600 tw:text-white tw:dark:bg-indigo-500 tw:dark:text-gray-100"
                        : "tw:border tw:border-gray-300 tw:text-gray-700 tw:dark:text-gray-100 tw:hover:bg-indigo-500"
                    }`}
                  >
                    {p}
                  </button>
                )
              )}
              <button
                onClick={() =>
                  setCurrentPage((p) => Math.min(totalPages, p + 1))
                }
                disabled={currentPage === totalPages}
                className="tw:text-gray-600 tw:hover:text-blue-600 tw:disabled:opacity-40 tw:disabled:cursor-not-allowed tw:transition"
              >
                <ChevronRight className="tw:w-4 tw:h-5 tw:dark:text-gray-100" />
              </button>
            </div>
          </div>
        )}
      </motion.div>

      {/* Delete Confirmation Modal (Updated to reflect Bulk/Single) */}
      <AnimatePresence>
        {deleteModal.open && (
          <motion.div
            className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm tw:bg-gray-900/50"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="tw:max-w-sm tw:w-full"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
            >
              <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
                <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
                  <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
                  <h2 className="tw:text-lg tw:font-semibold tw:dark:tw:text-gray-100">
                    {deleteModal.bulk
                      ? "Bulk Delete Orders"
                      : "Delete Purchase Order"}
                  </h2>
                  <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                    Are you sure you want to delete{" "}
                    <strong>
                      {deleteModal.bulk
                        ? `${selectedPoIds.length} selected orders`
                        : // 🌟 BULK DELETE CHANGE: Lookup poNumber if single delete is triggered
                          paginatedPOs.find((po) => po.po_id === deleteModal.id)
                            ?.po_number || "this order"}
                    </strong>
                    ? This action cannot be undone.
                  </p>
                  <div className="tw:flex tw:gap-3 tw:mt-4">
                    <button
                      onClick={closeDeleteModal}
                      className="btn btn-primary tw:border tw:border-gray-300 hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700 tw:px-4 tw:py-2 tw:rounded-md"
                    >
                      Cancel
                    </button>
                    <Button
                      variant="destructive"
                      onClick={confirmDelete}
                      className="tw:ms-2 btn btn-danger tw:px-4 tw:py-2 tw:rounded-md"
                    >
                      Delete
                    </Button>
                  </div>
                </div>
              </Card>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
