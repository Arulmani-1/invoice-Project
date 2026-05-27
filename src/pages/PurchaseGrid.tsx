// File: PurchaseOrderList.tsx
import React, { useEffect, useState, useCallback, useMemo } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle, Download } from "lucide-react";
import { Card } from "../components/ui/card";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import {
  getAllPurchaseOrders,
  deletePurchaseOrder,
  type PurchaseOrderRecord,
} from "../api/purchaseOrder";
import { useAuthToken } from "../core/data/redux/hooks";
import { Button } from "../components/ui/button";
import { useCan } from "../core/data/permission/useCan";


// Status badge styles (unchanged)
const statusStyles: Record<string, string> = {
  Draft: "tw:bg-gray-100 tw:text-gray-800",
  Sent: "tw:bg-blue-100 tw:text-blue-800",
  Approved: "tw:bg-green-100 tw:text-green-800",
  Rejected: "tw:bg-red-100 tw:text-red-800",
  Closed: "tw:bg-purple-100 tw:text-purple-800",
  default: "tw:bg-gray-100 tw:text-gray-800",
};

// CSV Export - Fixed to use grand_total_amount
const exportToCSV = (data: PurchaseOrderRecord[], token: string | null) => {
  if (!token) {
    toast.error("Authentication required for export");
    return;
  }

  const headers = [
    "PO Number",
    "Vendor",
    "PO Date",
    "Expected Delivery",
    "Status",
    "Total Amount (incl. GST)",
  ];

  const rows = data.map((po) => [
    po.po_number,
    po.vendor.company_name,
    po.po_date,
    po.expected_delivery_date,
    po.status,
    po.grand_total_amount.toFixed(2), // Correct field
  ]);

  const csvContent = [headers, ...rows].map((row) => row.join(",")).join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.setAttribute("href", url);
  link.setAttribute(
    "download",
    `PurchaseOrders_${new Date().toISOString().slice(0, 10)}.csv`
  );
  link.style.visibility = "hidden";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  toast.success("CSV exported successfully");
};

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const PurchaseGrid: React.FC = () => {
  const navigate = useNavigate();
  const token = useAuthToken();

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

  // 🔐 Permission checks for Clients module
  const canDelete = useCan("Purchases", "delete");

  const [purchaseOrders, setPurchaseOrders] = useState<PurchaseOrderRecord[]>(
    []
  );
  const [filtered, setFiltered] = useState<PurchaseOrderRecord[]>([]);
  const [search, setSearch] = useState("");
  const [selectedDate, setSelectedDate] = useState("");
  const [loading, setLoading] = useState(true);
  const [deleteId, setDeleteId] = useState<number | null>(null);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  // Fetch Purchase Orders
  const fetchPOs = useCallback(async () => {
    if (!token) {
      toast.error("Please login to view purchase orders");
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      const data = await getAllPurchaseOrders(token, 0, 1000);
      if (data) {
        setPurchaseOrders(data);
        setFiltered(data);
      }
    } catch (err) {
      toast.error("Failed to load purchase orders");
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    fetchPOs();
  }, [fetchPOs]);

  // Filtering Logic (optimized with useMemo)
  const filteredPOs = useMemo(() => {
    let result = [...purchaseOrders];

    if (search.trim()) {
      const term = search.toLowerCase();
      result = result.filter(
        (po) =>
          po.po_number.toLowerCase().includes(term) ||
          po.vendor.company_name.toLowerCase().includes(term) ||
          po.purchase_order_items.some((item) =>
            item.vendor_item?.item_name?.toLowerCase().includes(term)
          )
      );
    }

    if (selectedDate) {
      result = result.filter((po) => po.po_date === selectedDate);
    }

    return result;
  }, [purchaseOrders, search, selectedDate]);

  // Sync filtered state
  useEffect(() => {
    setFiltered(filteredPOs);
  }, [filteredPOs]);

  // Delete Handlers
  const openDeleteModal = (po_id: number) => {
    setDeleteId(po_id);
    setIsDeleteModalOpen(true);
  };

  const handleDelete = async () => {
    if (deleteId === null) return;

    try {
      await deletePurchaseOrder(deleteId, token);
      setPurchaseOrders((prev) => prev.filter((p) => p.po_id !== deleteId));
      toast.success("Purchase Order deleted");
    } catch (error) {
      toast.error("Failed to delete Purchase Order");
    } finally {
      setIsDeleteModalOpen(false);
      setDeleteId(null);
    }
  };

  if (loading) {
    return (
      <div className="tw-flex tw-justify-center tw-items-center tw-h-64">
        {/* Spinner - same as before */}
      </div>
    );
  }

  return (
    <>
      {/* Search & Filters - EXACT SAME UI */}
      <Card className="tw:p-4 tw:rounded-xl tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-4 tw:bg-white tw:dark:bg-gray-900 tw:shadow-sm">
        <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-5 tw:gap-4">
          <div className="tw:col-span-7 tw:sm:col-span-2 tw:lg:col-span-2">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.5 }}
            >
              <input
                type="text"
                placeholder="Search PO, Vendor, Item..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="tw:w-full tw:lg:max-w-[400px] tw:h-10 tw:px-4 tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:text-sm tw:placeholder-gray-500 focus:tw:outline-none focus:tw:border-indigo-500 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-white"
              />
            </motion.div>
          </div>

          <div className="tw:col-span-1">
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2, duration: 0.5 }}
            >
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="tw:w-full tw:h-10 tw:px-3 tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:text-sm tw:dark:bg-gray-800 tw:dark:text-gray-200"
              />
            </motion.div>
          </div>

          <motion.div
            initial={{ opacity: 0, y: 40 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3, duration: 0.5 }}
            className="tw:col-span-1 tw:flex "
          >
            <button
              onClick={() => exportToCSV(filtered, token)}
              className="tw:flex tw:items-center tw:gap-2 tw:bg-orange-500 tw:text-white tw:px-4 tw:py-2 tw:rounded-lg tw:text-sm tw:hover:bg-orange-600 transition"
            >
              <Download size={16} /> CSV
            </button>
          </motion.div>
        </div>
      </Card>

      {/* PO List - EXACT SAME STRUCTURE */}
      <div className="tw:space-y-4 tw:mt-6">
        {filtered.length === 0 ? (
          <div className="tw:text-center tw:py-12 tw:text-gray-500">
            No Purchase Orders found
          </div>
        ) : (
          filtered.map((item, index) => {
            const totalAmount = item.grand_total_amount; // Use correct field

            return (
              <motion.div
                key={item.po_id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: index * 0.05, duration: 0.4 }}
              >
                <Card className="tw:p-4 tw:bg-white tw:dark:bg-gray-900 tw:rounded-xl tw:shadow-md tw:transition-all tw:hover:shadow-lg">
                  <div className="tw:flex tw:items-start tw:justify-between">
                    <div>
                      <div className="tw:text-sm tw:font-semibold tw:text-gray-800 dark:tw:text-gray-200">
                        {item.po_number}
                      </div>
                      <div className="tw:text-sm tw:font-medium tw:text-gray-600 dark:tw:text-gray-300 tw:mt-1">
                        {item.vendor.company_name}
                      </div>
                      <div className="tw:text-xs tw:text-gray-400 tw:mt-1">
                        {formatDate(item.po_date)} •{" "}
                        {formatDate(item.expected_delivery_date)}
                      </div>
                    </div>

                    <div className="tw:flex tw:flex-col tw:items-end tw:gap-2">
                      <div className="tw:text-sm tw:font-semibold tw:text-gray-900 dark:tw:text-gray-200">
                        ₹{formatINR(totalAmount)}
                      </div>
                      <span
                        className={`tw:text-xs tw:px-2 tw:py-1 tw:rounded-full ${
                          statusStyles[item.status] || statusStyles.default
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                  </div>

                  <div className="tw:mt-4 tw:flex tw:justify-end tw:gap-6">
                    <button
                      className="tw:text-indigo-600 hover:tw:underline tw:text-sm"
                      onClick={() => navigate(`/purchases-View/${item.po_id}`)} // Fixed
                    >
                      View
                    </button>
                    <button
                      onClick={() => {
                        if (!canDelete) {
                          return toast.warning(
                            "You don't have permission to Delete Order"
                          );
                        }
                        openDeleteModal(item.po_id);
                      }}
                      className="tw:text-red-600 hover:tw:underline tw:text-sm"
                    >
                      Delete
                    </button>
                  </div>
                </Card>
              </motion.div>
            );
          })
        )}
      </div>

      {/* Delete Modal - MOVED OUTSIDE MAP (critical fix) */}
      <AnimatePresence>
        {isDeleteModalOpen && (
          <motion.div
            className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="tw:max-w-sm tw:w-full"
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.8, opacity: 0 }}
              transition={{ duration: 0.2 }}
            >
              <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
                <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
                  <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
                  <p className="tw:mt-3 tw:text-sm">
                    Delete this Purchase? This action cannot be undone.
                  </p>
                  <div className="tw:flex tw:gap-3 tw:mt-6">
                    <Button
                      variant="outline"
                      onClick={() => setIsDeleteModalOpen(false)}
                      className="btn btn-primary tw:border tw:border-gray-300 hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700 tw:px-4 tw:py-2 tw:rounded-md"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleDelete}
                      className="tw:bg-red-600 tw:text-white"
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
    </>
  );
};

export default PurchaseGrid;
