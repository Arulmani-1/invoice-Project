// src/pages/vendoritems/VendorItems.tsx
import { useEffect, useState, useMemo, useRef } from "react";
import {
  Pencil,
  Trash2,
  AlertTriangle,
  PackagePlus,
  ChevronRight,
  ChevronLeft,
  Table as TableIcon,
  ChevronDown,
  ListCollapse,
  ArrowRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "../components/ui/button";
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
import { useNavigate } from "react-router-dom";
import { Input } from "../components/ui/input";
import {
  CubeIcon,
  CurrencyRupeeIcon,
  CheckCircleIcon,
} from "@heroicons/react/24/outline";

// API & Types
import {
  getVendorItems,
  deleteVendorItem,
  type VendorItemRecord,
} from "../api/vendorItems";

// Redux token
import { useAuthToken } from "../core/data/redux/hooks";
import { cn } from "../lib/utils";
import BarsLoader from "../components/ui/barloader";
import { CustomCheckbox } from "../components/ui/checkbox";
import { useCan } from "../core/data/permission/useCan";
import { toast } from "sonner";
import AppFooter from "../components/ui/AppFooter";

type ViewType = "table" | "accordion";

// --- Dropdown Component (Unchanged) ---
const fmtHSN = (code: number | null): string =>
  code != null ? code.toString() : "-";

const Dropdown = ({
  value,
  onChange,
  options,
  displayValue,
  label,
}: {
  value: string;
  onChange: (val: string) => void;
  options: string[];
  displayValue: (val: string) => string;
  label: string;
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div className="tw:col-span-1" ref={ref}>
      <label className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-1 tw:block">
        {label}
      </label>
      <div className="tw:relative">
        <button
          onClick={() => setOpen(!open)}
          className="tw:w-full tw:h-10 tw:px-3 tw:py-2 tw:flex tw:items-center tw:justify-between tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:text-sm tw:transition-all focus:tw:outline-none focus:tw:ring-2 focus:tw:ring-indigo-500 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-gray-200"
        >
          <span className={value === "all" ? "tw:text-gray-500" : ""}>
            {displayValue(value)}
          </span>
          <ChevronDown
            className={`tw:w-4 tw:h-4 tw:text-gray-500 tw:transition-transform ${
              open ? "tw:rotate-180" : ""
            }`}
          />
        </button>

        {open && (
          <div className="tw:absolute tw:top-full tw:left-0 tw:right-0 tw:mt-1 tw:max-h-60 tw:overflow-y-auto tw:rounded-lg tw:border tw:border-gray-300 tw:bg-white tw:shadow-lg tw:z-50 tw:dark:bg-gray-800 tw:dark:border-gray-600">
            {options.map((option) => (
              <div
                key={option}
                onClick={() => {
                  onChange(option);
                  setOpen(false);
                }}
                className="tw:px-3 tw:py-2.5 tw:text-sm tw:cursor-pointer hover:tw:bg-indigo-50 tw:dark:hover:bg-gray-700 tw:transition-colors"
              >
                {displayValue(option)}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};


export default function VendorItems() {
  const [items, setItems] = useState<VendorItemRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [colSpan, setColSpan] = useState(0);
  const navigate = useNavigate();
  const token = useAuthToken();

  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Vendor Items", "create");
  const canUpdate = useCan("Vendor Items", "write");
  const canDelete = useCan("Vendor Items", "delete");

  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [viewMode, setViewMode] = useState<ViewType>("table");

  const [filterItemName, setFilterItemName] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [filterUOM, setFilterUOM] = useState<string>("all");
  const [filterDate, setFilterDate] = useState<string>("");

  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    id: number | null;
    bulk: boolean;
  }>({
    open: false,
    id: null,
    bulk: false,
  });

  const [selectedItemIds, setSelectedItemIds] = useState<number[]>([]);

  const [sortColumn, setSortColumn] = useState<
    "item_name" | "unit_cost" | null
  >(null);
  const [sortDirection, setSortDirection] = useState<"asc" | "desc">("asc");

  const pageSizeOptions = [10, 25, 50, 75, 100];

  // FETCH ALL ITEMS
  useEffect(() => {
    const loadItems = async () => {
      if (!token) {
        setLoading(false);
        return;
      }
      setLoading(true);
      try {
        const data = await getVendorItems(token, 0, 1000);
        setItems(data);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };
    loadItems();
  }, [token]);

  // Tailwind breakpoints (ColSpan updated for the new column)
  useEffect(() => {
    const updateColSpan = () => {
      // Total 7 columns (1 checkbox + 6 existing)
      if (window.innerWidth >= 1024) {
        setColSpan(7); // lg
      } else if (window.innerWidth >= 768) {
        setColSpan(4); // md (approx. 4 main columns + 1 checkbox + 1 action)
      } else {
        setColSpan(3); // sm
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  // DELETE HANDLER
  const handleDeleteClick = (id: number) =>
    setDeleteModal({ open: true, id, bulk: false });

  const handleBulkDeleteClick = () => {
    if (selectedItemIds.length === 0) return;
    if (!canDelete) {
      return toast.warning("You don't have permission to Delete Vendor");
    }
    setDeleteModal({ open: true, id: null, bulk: true });
  };

  const cancelDelete = () =>
    setDeleteModal({ open: false, id: null, bulk: false });

  const confirmDelete = async () => {
    const idsToDelete = deleteModal.bulk
      ? selectedItemIds
      : deleteModal.id !== null
      ? [deleteModal.id]
      : [];

    if (idsToDelete.length === 0 || !token) {
      cancelDelete();
      return;
    }

    setLoading(true);
    cancelDelete();

    try {
      const results = await Promise.allSettled(
        idsToDelete.map((id) => deleteVendorItem(id, token , false))
      );

      const successfulDeletions = results.filter(
        (result) => result.status === "fulfilled"
      ).length;
      const failedDeletions = results.length - successfulDeletions;

      if (successfulDeletions > 0) {
        // Update local state by removing deleted items
        setItems((prev) =>
          prev.filter((i) => !idsToDelete.includes(i.vendor_item_id))
        );
        // Remove deleted items from selection state
        setSelectedItemIds((prev) =>
          prev.filter((id) => !idsToDelete.includes(id))
        );
        toast.success(`${successfulDeletions} vendor item(s) deleted successfully.`);
      }

      if (failedDeletions > 0) {
      }
    } catch (error) {
    } finally {
      setLoading(false);
    }
  };
  // --- END DELETE HANDLER ---

  const handleEdit = (id: number) => navigate(`/editvendoritem/${id}`);

  // FILTERING
  const uniqueItemNames = Array.from(
    new Set(items.map((i) => i.item_name))
  ).sort();
  const uniqueUOMs = Array.from(
    new Set(items.map((i) => i.uom).filter(Boolean))
  ).sort();

  const filteredItems = useMemo(() => {
    return items.filter((i) => {
      const matchesSearch = i.item_name
        .toLowerCase()
        .includes(searchTerm.toLowerCase());

      if (viewMode === "table") {
        const matchesItemName =
          filterItemName === "all" || i.item_name === filterItemName;
        const matchesStatus =
          filterStatus === "all" ||
          (filterStatus === "active" && i.is_active) ||
          (filterStatus === "inactive" && !i.is_active);
        const matchesUOM = filterUOM === "all" || i.uom === filterUOM;
        return matchesSearch && matchesItemName && matchesStatus && matchesUOM;
      }

      if (viewMode === "accordion") {
        if (!filterDate) return matchesSearch;
        const itemDateStr = i.created_at?.split("T")[0];
        return matchesSearch && itemDateStr === filterDate;
      }

      return matchesSearch;
    });
  }, [
    items,
    searchTerm,
    viewMode,
    filterItemName,
    filterStatus,
    filterUOM,
    filterDate,
  ]);

  // SORTING
  const sortedItems = useMemo(() => {
    if (!sortColumn || viewMode !== "table") return filteredItems;

    return [...filteredItems].sort((a, b) => {
      let aVal: any = a[sortColumn];
      let bVal: any = b[sortColumn];

      if (sortColumn === "item_name") {
        aVal = aVal?.toLowerCase() || "";
        bVal = bVal?.toLowerCase() || "";
      }

      if (aVal == null) return sortDirection === "asc" ? 1 : -1;
      if (bVal == null) return sortDirection === "asc" ? -1 : 1;

      const comparison = aVal > bVal ? 1 : aVal < bVal ? -1 : 0;
      return sortDirection === "asc" ? comparison : -comparison;
    });
  }, [filteredItems, sortColumn, sortDirection, viewMode]);

  // PAGINATION
  const totalItems = sortedItems.length;
  const totalPages = Math.ceil(totalItems / itemsPerPage);
  const paginatedItems = sortedItems.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const generatePageNumbers = () => {
    const pages: (number | string)[] = [];
    const max = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + max - 1);
    if (end - start + 1 < max) start = Math.max(1, end - max + 1);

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

  const handleSort = (column: "item_name" | "unit_cost") => {
    if (sortColumn === column) {
      setSortDirection((prev) => (prev === "asc" ? "desc" : "asc"));
    } else {
      setSortColumn(column);
      setSortDirection("asc");
    }
  };

  // Bulk Delete

  const visibleItemIds = paginatedItems.map((i) => i.vendor_item_id);
  const allVisibleSelected =
    visibleItemIds.length > 0 &&
    visibleItemIds.every((id) => selectedItemIds.includes(id));
  const someVisibleSelected =
    visibleItemIds.some((id) => selectedItemIds.includes(id)) &&
    !allVisibleSelected;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedItemIds((prevIds) =>
        Array.from(new Set([...prevIds, ...visibleItemIds]))
      );
    } else {
      setSelectedItemIds((prevIds) =>
        prevIds.filter((id) => !visibleItemIds.includes(id))
      );
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    setSelectedItemIds((prevIds) =>
      checked ? [...prevIds, id] : prevIds.filter((itemId) => itemId !== id)
    );
  };

  // Consistent Sort Indicator (↑ ↓ ↕) - same as Quotes & PO pages
  const SortIndicator = ({ column }: { column: "item_name" | "unit_cost" }) => {
    if (sortColumn !== column) {
      return <span className="tw:ml-2 tw:text-gray-400">↕</span>;
    }
    return (
      <span className="tw:ml-2 tw:text-indigo-600 tw:font-bold">
        {sortDirection === "asc" ? "↑" : "↓"}
      </span>
    );
  };


  // --- END CHECKBOX LOGIC ---

  // STATS
  const totalCount = items.length;
  const activeCount = items.filter((i) => i.is_active).length;
  const avgCost =
    totalCount > 0
      ? items.reduce((sum, i) => sum + i.unit_cost, 0) / totalCount
      : 0;
  const activePercentage =
    totalCount > 0 ? (activeCount / totalCount) * 100 : 0;

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* HEADER */}
      <div className="tw:flex tw:items-center tw:justify-between tw:mb-6">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Vendor Items
          </h5>
          <nav className="tw:flex tw:items-center tw:gap-1 tw:mt-1">
            <a
              onClick={() => navigate("/dashboard")}
              className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
            >
              Dashboard
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Vendor Items
            </span>
          </nav>
        </div>

        <div className="tw:flex tw:items-center tw:gap-3">
          <div className="tw:flex tw:items-center tw:gap-1 tw:p-1 tw:bg-gray-100 tw:dark:bg-gray-800 tw:rounded-md">
            {[
              { type: "table" as ViewType, icon: TableIcon, label: "Table" },
              {
                type: "accordion" as ViewType,
                icon: ListCollapse,
                label: "Accordion",
              },
            ].map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={() => setViewMode(type)}
                title={label}
                className={`tw:p-1.5 tw:rounded tw:transition-all ${
                  viewMode === type
                    ? "tw:bg-white tw:text-indigo-600 tw:shadow-sm tw:dark:bg-gray-700 tw:dark:text-indigo-400"
                    : "tw:text-gray-500 hover:tw:text-gray-700 tw:dark:hover:text-gray-300"
                }`}
              >
                <Icon className="tw:w-4 tw:h-4" />
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              if (!canCreate) {
                return toast.warning(
                  "You don't have permission to Create Vendor"
                );
              }
              navigate("/addvendoritem");
            }}
            className="tw:flex tw:items-center tw:gap-2 tw:px-4 tw:py-2 tw:bg-blue-600 tw:text-white tw:rounded-md tw:text-sm tw:font-medium hover:tw:bg-blue-700 tw:transition-all"
          >
            <PackagePlus className="tw:h-4 tw:w-4" />
            <span className="tw:hidden tw:lg:inline">Add Item</span>

            {/* Short text: visible on sm and below (xs → sm → md) */}
            <span className="tw:inline tw:lg:hidden">Item</span>
          </button>
        </div>
      </div>

      {/* STATS CARDS (Unchanged) */}
      {viewMode === "table" && (
        <motion.div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-3 tw:gap-3 tw:mb-4">
          <motion.div
            className="tw:bg-white tw:text-blue-600 tw:p-4 tw:rounded-lg tw:shadow-md tw:relative tw:overflow-hidden tw:border tw:border-gray-100 tw:dark:bg-gray-800 tw:dark:text-blue-400 tw:dark:border-gray-700"
            whileHover={{ scale: 1.03 }}
          >
            <div className="tw:absolute tw:top-2 tw:right-2 tw:p-2 tw:bg-blue-50 tw:rounded-md tw:opacity-85 tw:dark:bg-blue-900/30">
              <CubeIcon className="tw:h-7 tw:w-7" />
            </div>
            <div className="tw:pr-10">
              <div className="tw:text-xs tw:font-medium tw:opacity-80">
                Total Items
              </div>
              <div className="tw:text-2xl tw:font-bold tw:mt-0.5">
                {totalCount}
              </div>
              <div className="tw:text-xs tw:mt-1 tw:opacity-70">Registered</div>
            </div>
          </motion.div>

          <motion.div
            className="tw:bg-white tw:text-green-600 tw:p-4 tw:rounded-lg tw:shadow-md tw:relative tw:overflow-hidden tw:border tw:border-gray-100 tw:dark:bg-gray-800 tw:dark:text-green-400 tw:dark:border-gray-700"
            whileHover={{ scale: 1.03 }}
          >
            <div className="tw:absolute tw:top-2 tw:right-2 tw:p-2 tw:bg-green-50 tw:rounded-md tw:opacity-85 tw:dark:bg-green-900/30">
              <CurrencyRupeeIcon className="tw:h-7 tw:w-7" />
            </div>
            <div className="tw:pr-10">
              <div className="tw:text-xs tw:font-medium tw:opacity-80">
                Avg Cost
              </div>
              <div className="tw:text-2xl tw:font-bold tw:mt-0.5">
                ₹{avgCost.toFixed(0)}
              </div>
              <div className="tw:text-xs tw:mt-1 tw:opacity-70">Per unit</div>
            </div>
          </motion.div>

          <motion.div
            className="tw:bg-white tw:text-purple-600 tw:p-4 tw:rounded-lg tw:shadow-md tw:relative tw:overflow-hidden tw:border tw:border-gray-100 tw:dark:bg-gray-800 tw:dark:text-purple-400 tw:dark:border-gray-700"
            whileHover={{ scale: 1.03 }}
          >
            <div className="tw:absolute tw:top-2 tw:right-2 tw:p-2 tw:bg-purple-50 tw:rounded-md tw:opacity-85 tw:dark:bg-purple-900/30">
              <CheckCircleIcon className="tw:h-7 tw:w-7" />
            </div>
            <div className="tw:pr-10">
              <div className="tw:text-xs tw:font-medium tw:opacity-80">
                Active
              </div>
              <div className="tw:text-2xl tw:font-bold tw:mt-0.5">
                {activePercentage.toFixed(0)}%
              </div>
              <div className="tw:text-xs tw:mt-1 tw:opacity-70">
                {activeCount} / {totalCount}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}

      {/* FILTERS (Unchanged) */}
      <motion.div className="tw:mb-6">
        <div>
          {viewMode === "table" && (
            <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-5 tw:gap-4">
              <div className="tw:col-span-1 tw:sm:col-span-2 tw:lg:col-span-2">
                <label className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-1 tw:block">
                  Search by Name
                </label>
                <div className="tw:relative">
                  <Input
                    placeholder="e.g., Paper, Box..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="tw:w-full tw:h-10 tw:pl-10 tw:pr-4 tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:text-sm tw:placeholder-gray-500 focus:tw:outline-none focus:tw:ring-2 focus:tw:ring-indigo-500 tw:dark:bg-gray-800 tw:dark:border-gray-600"
                  />
                  <svg
                    className="tw:absolute tw:left-3 tw:top-3 tw:h-4 tw:w-4 tw:text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>

              <Dropdown
                value={filterItemName}
                onChange={setFilterItemName}
                options={["all", ...uniqueItemNames]}
                displayValue={(val) => (val === "all" ? "All Items" : val)}
                label="Item Name"
              />
              <Dropdown
                value={filterStatus}
                onChange={(val) => setFilterStatus(val as any)}
                options={["all", "active", "inactive"]}
                displayValue={(val) =>
                  val === "all"
                    ? "All"
                    : val.charAt(0).toUpperCase() + val.slice(1)
                }
                label="Status"
              />
              <Dropdown
                value={filterUOM}
                onChange={setFilterUOM}
                options={["all", ...uniqueUOMs]}
                displayValue={(val) => (val === "all" ? "All" : val)}
                label="UOM"
              />
            </div>
          )}

          {viewMode === "accordion" && (
            <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-5 tw:gap-4">
              <div className="tw:lg:col-span-2">
                <label className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-1 tw:block">
                  Search by Name
                </label>
                <div className="tw:relative">
                  <Input
                    placeholder="e.g., Paper, Box..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="tw:w-full tw:h-10 tw:pl-10 tw:pr-4 tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:text-sm tw:placeholder-gray-500 focus:tw:outline-none focus:tw:ring-2 focus:tw:ring-indigo-500 tw:dark:bg-gray-800 tw:dark:border-gray-600"
                  />
                  <svg
                    className="tw:absolute tw:left-3 tw:top-3 tw:h-4 tw:w-4 tw:text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
                    />
                  </svg>
                </div>
              </div>
              <div className="tw:lg:col-span-1">
                <label className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-1 tw:block">
                  Created At
                </label>
                <div className="tw:relative">
                  <Input
                    type="date"
                    value={filterDate}
                    onChange={(e) => setFilterDate(e.target.value)}
                    className="tw:w-full tw:h-10 tw:pl-10 tw:pr-4 tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:text-sm focus:tw:outline-none focus:tw:ring-2 focus:tw:ring-indigo-500 tw:dark:bg-gray-800 tw:dark:border-gray-600"
                  />
                  <svg
                    className="tw:absolute tw:left-3 tw:top-3 tw:h-4 tw:w-4 tw:text-gray-400"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                </div>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* MAIN CONTENT */}
      <motion.div>
        <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
          <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
            <div className="tw:flex tw:items-center tw:justify-between">
              <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                All Vendor Items ({totalItems})
              </CardTitle>
              {/* BULK DELETE BUTTON - ONLY VISIBLE IN TABLE VIEW */}
              {viewMode === "table" && (
                <div className="tw:pr-4 tw:py-3.5">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDeleteClick}
                    disabled={selectedItemIds.length === 0}
                    className={
                      "tw:text-xs tw:h-7 tw:px-3 tw:flex tw:items-center tw:gap-1 tw:rounded-md " +
                      "tw:bg-red-500 hover:tw:bg-red-600 tw:text-white " +
                      "tw:disabled:bg-red-300 disabled:tw:cursor-not-allowed disabled:tw:opacity-70"
                    }
                  >
                    <Trash2 className="tw:h-3.5 tw:w-3.5" /> Delete Selected (
                    {selectedItemIds.length})
                  </Button>
                </div>
              )}
            </div>
          </CardHeader>

          <CardContent className="tw:p-0">
            {/* TABLE VIEW */}
            {viewMode === "table" && (
              <div className="tw:overflow-x-auto hide-scrollbar">
                <Table className="tw:w-full tw:min-w-[900px] tw:table-fixed">
                  <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                    <TableRow>
                      <TableHead className="row-header tw:w-[50px] tw:px-4">
                        <CustomCheckbox
                          checked={allVisibleSelected}
                          onCheckedChange={handleSelectAll}
                          indeterminate={someVisibleSelected}
                          className="tw:border-gray-400 tw:w-4 tw:h-4"
                        />
                      </TableHead>
                      <TableHead
                        className="row-header tw:cursor-pointer"
                        onClick={() => handleSort("item_name")}
                      >
                        <div className="tw:flex tw:items-center tw:px-2 tw:gap-1">
                          Item Name
                          <SortIndicator column="item_name" />
                        </div>
                      </TableHead>
                      <TableHead className="row-header">HSN/SAC Code</TableHead>
                      <TableHead
                        className="row-header  tw:cursor-pointer"
                        onClick={() => handleSort("unit_cost")}
                      >
                        <div className="tw:flex tw:items-center tw:gap-1">
                          Unit Cost
                          <SortIndicator column="unit_cost" />
                        </div>
                      </TableHead>
                      <TableHead className="row-header">UOM</TableHead>
                      <TableHead className="row-header">Status</TableHead>
                      <TableHead className="row-header">Actions</TableHead>
                    </TableRow>
                  </TableHeader>

                  <TableBody>
                    {loading ? (
                      <TableRow>
                        <TableCell
                          colSpan={colSpan}
                          className="tw:text-center tw:py-8"
                        >
                          <BarsLoader />
                        </TableCell>
                      </TableRow>
                    ) : paginatedItems.length === 0 ? (
                      <TableRow>
                        <TableCell
                          colSpan={7}
                          className="tw:text-center tw:text-gray-500 tw:py-8"
                        >
                          No items found.
                        </TableCell>
                      </TableRow>
                    ) : (
                      paginatedItems.map((item) => (
                        <TableRow
                          key={item.vendor_item_id}
                          className="tw:hover:bg-gray-50 tw:dark:hover:text-gray-900"
                        >
                          <TableCell className="tw:py-4 tw:px-4">
                            <CustomCheckbox
                              checked={selectedItemIds.includes(
                                item.vendor_item_id
                              )}
                              onCheckedChange={(checked: any) =>
                                handleSelectRow(item.vendor_item_id, !!checked)
                              }
                              className="tw:border-gray-400 tw:w-4 tw:h-4"
                            />
                          </TableCell>
                          <TableCell className="tw:py-4 tw:px-4 tw:max-w-xs">
                            <div className="tw:relative tw:group">
                              <span className="tw:block tw:truncate tw:text-sm tw:font-medium">
                                {item.item_name}
                              </span>
                              {item.item_name.length > 30 && (
                                <motion.div
                                  initial={{ opacity: 0, y: -4 }}
                                  className={cn(
                                    "tw:absolute tw:left-0 tw:top-full tw:mt-1 tw:px-3 tw:py-2",
                                    "tw:bg-gray-900 tw:text-white tw:text-xs tw:rounded-md tw:shadow-xl",
                                    "tw:pointer-events-none tw:z-50 tw:border tw:border-gray-700",
                                    "tw:whitespace-normal tw:max-w-sm tw:leading-snug",
                                    "tw:opacity-0 tw:group-hover:opacity-100 tw:transition-opacity tw:duration-200"
                                  )}
                                  whileHover={{ opacity: 1, y: 0 }}
                                  transition={{ duration: 0.2 }}
                                >
                                  {item.item_name}
                                </motion.div>
                              )}
                            </div>
                          </TableCell>
                          <TableCell>{item.HSN_SAC_code || "-"}</TableCell>
                          <TableCell className="tw:font-medium">
                            ₹{item.unit_cost.toFixed(2)}
                          </TableCell>
                          <TableCell>{item.uom}</TableCell>
                          <TableCell>
                            <span
                              className={`tw:px-2 tw:py-0.5 tw:rounded-full tw:text-xs tw:font-medium ${
                                item.is_active
                                  ? "tw:bg-green-100 tw:text-green-800"
                                  : "tw:bg-red-100 tw:text-red-800"
                              }`}
                            >
                              {item.is_active ? "Active" : "Inactive"}
                            </span>
                          </TableCell>
                          <TableCell>
                            <div className="tw:flex tw:gap-2">
                              <button
                                onClick={() => {
                                  if (!canUpdate) {
                                    return toast.warning(
                                      "You don't have permission to Edit Vendor"
                                    );
                                  }
                                  handleEdit(item.vendor_item_id);
                                }}
                                className="
  tw:flex tw:items-center tw:gap-2
  tw:px-3 tw:py-1
  tw:rounded-full
  tw:text-xs tw:font-semibold
  tw:tracking-wide

  tw:bg-white/10
  tw:backdrop-blur-md
  tw:border tw:border-white/20
  tw:text-blue-700 tw:dark:text-orange-400

  tw:shadow-lg tw:shadow-black/10
  tw:transition-all tw:duration-300

  hover:tw:bg-white/20
"
                              >
                                Edit
                                <ArrowRight className="tw:h-3 tw:w-3 tw:transition-transform tw:duration-300 group-hover:translate-x-1" />
                              </button>
                            </div>
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>
            )}

            {/* ACCORDION VIEW (Delete icon removed here to fulfill the requirement) */}
            {viewMode === "accordion" && (
              <div className="tw:p-4">
                {paginatedItems.length === 0 ? (
                  <p className="tw:py-8 tw:text-center tw:text-gray-500">
                    No items found.
                  </p>
                ) : (
                  <div className="tw:space-y-3">
                    {paginatedItems.map((item) => {
                      const status = item.is_active ? "Active" : "Inactive";
                      const badge = item.is_active
                        ? "tw:bg-green-100 tw:text-green-800"
                        : "tw:bg-red-100 tw:text-red-800";

                      return (
                        <motion.div
                          key={item.vendor_item_id}
                          className="tw:group tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:rounded-lg tw:bg-white tw:dark:bg-gray-800 tw:overflow-hidden tw:shadow-sm"
                          whileHover={{ scale: 1.02 }}
                          transition={{ duration: 0.2, ease: "easeOut" }}
                        >
                          <details className="tw:cursor-pointer">
                           <summary className="tw:flex tw:items-center tw:justify-between tw:p-4 tw:list-none tw:select-none">
                              <div className="tw:flex-1 tw:grid tw:grid-cols-5 tw:gap-4 tw:text-sm">
                                <div className="tw:font-medium tw:text-gray-900 tw:dark:text-gray-100 tw:truncate">
                                  {item.item_name}
                                </div>
                                <div className="tw:text-gray-700 tw:dark:text-gray-300 tw:truncate">
                                  {fmtHSN(item.HSN_SAC_code)}
                                </div>
                                <div className="tw:text-gray-700 tw:truncate tw:dark:text-gray-300">
                                  ₹{item.unit_cost.toFixed(2)}
                                </div>
                                <div className="tw:text-gray-700 tw:dark:text-gray-300">
                                  {item.uom}
                                </div>
                                <div className="tw:flex tw:items-center tw:gap-3   ">
                                  <span
                                    className={`tw:px-2.5 tw:py-0.5 tw:rounded-full tw:text-xs tw:font-medium ${badge}`}
                                  >
                                    {status}
                                  </span>
                                </div>
                              </div>
                              <ChevronDown className="tw:lg:w-5 tw:lg:h-5 tw:w-4 tw:ml-8 tw:lg:ml-0 tw:text-gray-400 tw:transition-transform tw:group-open:rotate-180" />
                            </summary>

                            <div className="tw:border-t tw:border-gray-200 tw:dark:border-gray-700 tw:bg-gray-50 tw:dark:bg-gray-900 tw:p-4">
                              <div className="tw:grid tw:grid-cols-2 tw:gap-6 tw:text-sm">
                                <div>
                                  <strong>HSN/SAC Code:</strong>{" "}
                                  {fmtHSN(item.HSN_SAC_code)}
                                </div>
                                <div>
                                  <strong>Unit Cost:</strong> ₹
                                  {item.unit_cost.toFixed(2)}
                                </div>
                                <div>
                                  <strong>UOM:</strong> {item.uom}
                                </div>
                                <div>
                                  <strong>Status:</strong>{" "}
                                  <span
                                    className={`tw:px-2.5 tw:py-0.5 tw:rounded-full tw:text-xs tw:font-medium ${badge}`}
                                  >
                                    {status}
                                  </span>
                                </div>
                              </div>
                              <div className="tw:flex tw:gap-2 tw:mt-4">
                                <button
                                  onClick={(e) => {
                                    if (!canUpdate) {
                                      return toast.warning(
                                        "You don't have permission to Edit Vendor"
                                      );
                                    }
                                    e.stopPropagation();
                                    handleEdit(item.vendor_item_id);
                                  }}
                                  className="tw:flex tw:items-center tw:gap-1 tw:px-3 tw:py-1.5 tw:text-xs tw:font-medium tw:text-indigo-600 tw:bg-indigo-50 tw:rounded hover:tw:bg-indigo-100"
                                >
                                  <Pencil className="tw:w-3.5 tw:h-3.5" /> Edit
                                </button>
                                <button
                                  onClick={(e) => {
                                    if (!canDelete) {
                                      return toast.warning(
                                        "You don't have permission to Delete Vendor"
                                      );
                                    }
                                    e.stopPropagation();
                                    handleDeleteClick(item.vendor_item_id);
                                  }}
                                  className="tw:flex tw:items-center tw:gap-1 tw:px-3 tw:py-1.5 tw:text-xs tw:font-medium tw:text-red-600 tw:bg-red-50 tw:rounded hover:tw:bg-red-100"
                                >
                                  <Trash2 className="tw:h-3.5 tw:w-3.5" />{" "}
                                  Delete
                                </button>
                              </div>
                            </div>
                          </details>
                        </motion.div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>

        {/* PAGINATION (Unchanged) */}
        {totalItems > 0 && (
          <div className="tw:flex tw:items-center tw:justify-between tw:mt-4 tw:px-1">
            <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
              <span>Show max.</span>
              <select
                value={itemsPerPage}
                onChange={(e) => {
                  setItemsPerPage(parseInt(e.target.value));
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

      {/* DELETE MODAL (Dynamic for single/bulk delete) */}
      <AnimatePresence>
        {deleteModal.open && (
          <motion.div
            className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="tw:max-w-sm tw:w-full"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.8 }}
            >
              <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
                <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
                  <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
                  <h2 className="tw:text-lg tw:font-semibold">
                    {deleteModal.bulk
                      ? "Bulk Delete Vendor Items"
                      : "Delete Vendor Item"}
                  </h2>
                  <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">
                    Are you sure you want to delete **
                    {deleteModal.bulk
                      ? `${selectedItemIds.length} selected items`
                      : "this vendor item"}
                    ** ? This action cannot be undone.
                  </p>
                  <div className="tw:flex tw:gap-3 tw:mt-4">
                    <button onClick={cancelDelete} className="btn btn-primary">
                      Cancel
                    </button>
                    <Button
                      variant="destructive"
                      onClick={confirmDelete}
                      className="btn btn-danger"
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
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}
