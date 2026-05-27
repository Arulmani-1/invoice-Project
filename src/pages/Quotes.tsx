import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
// Ensure CustomCheckbox import matches the path in your project
import { CustomCheckbox } from "../components/ui/checkbox";
import {
  Trash2,
  AlertTriangle,
  LucideCircleFadingPlus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "../components/ui/card";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../components/ui/table";
import { Input } from "../components/ui/input";
import { Button } from "../components/ui/button";
import {
  getQuotes,
  deleteQuote,
  type QuoteListResponse,
} from "../api/quoteManagement";

import { getClientById } from "../api/clients";
import { getAllRevisionItems } from "../api/revision";
import { useAuthToken } from "../core/data/redux/hooks";
import BarsLoader from "../components/ui/barloader";
import { useCan } from "../core/data/permission/useCan";
import { toast } from "sonner";
import { AppFooter } from "../components/ui/AppFooter";

// Interfaces
interface ClientDetails {
  name: string;
}
interface QuoteDisplay {
  id: number;
  quoteNumber: string;
  clientDetails: ClientDetails;
  quoteDate: string;
  validUntil: string;
  grandTotal: number;
  revision: number;
}

// Date formatting helper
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

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

const Quotes: React.FC = () => {
  const navigate = useNavigate();
  const token = useAuthToken();
  const [quotes, setQuotes] = useState<QuoteDisplay[]>([]);
  const [filteredQuotes, setFilteredQuotes] = useState<QuoteDisplay[]>([]);
  const [searchTerm, setSearchTerm] = useState<string>("");
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    id: number | null;
    bulk: boolean;
  }>({
    open: false,
    id: null,
    bulk: false,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [colSpan, setColSpan] = useState(0);

  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Quotes", "create");
  const canDelete = useCan("Quotes", "delete");

  // Pagination states
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [totalQuotes, setTotalQuotes] = useState(0);

  // Checkbox Selection State
  const [selectedQuoteIds, setSelectedQuoteIds] = useState<number[]>([]);

  // Filters & Dropdowns
  const [showQuoteNumbers, setShowQuoteNumbers] = useState(false);
  const [showClients, setShowClients] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);

  const [quoteNumberFilter, setQuoteNumberFilter] = useState("");
  const [clientFilter, setClientFilter] = useState("");
  const [dateFilter, setDateFilter] = useState("");

  // Sorting
  const [sortField, setSortField] = useState<
    "quoteNumber" | "client" | "date" | null
  >(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const pageSizeOptions = [10, 25, 50, 75, 100];

  // ----------------------------------------------------------
  // CORE FUNCTION: FETCH QUOTES (Refreshes data from API)
  // ----------------------------------------------------------
  const refreshQuotes = async () => {
    try {
      setLoading(true);
      const { quotes: quoteList, total }: QuoteListResponse = await getQuotes(
        token
      );
      setTotalQuotes(total || 0);

      const allRevisions = await getAllRevisionItems(token);

      const clientPromises = quoteList.map(async (quote) => {
        let clientName = "Unknown";
        if (quote.client_id) {
          try {
            const client = await getClientById(quote.client_id, token);
            clientName = client.client_name || `Client ${quote.client_id}`;
          } catch (err) {
            console.warn(`Failed to fetch client ${quote.client_id}`, err);
          }
        }

        const grandTotal = quote.quote_for_revision
          ? quote.quote_for_revision.total_amount
          : quote.quote_item_data?.reduce(
              (sum, item) => sum + (item.total_amount || 0),
              0
            ) ?? 0;

        const revisionCount = allRevisions.filter(
          (rev) => rev.quote_id === quote.quote_id
        ).length;

        return {
          id: quote.quote_id,
          quoteNumber: quote.quote_number,
          clientName,
          quoteDate: quote.quote_date,
          validUntil: quote.valid_until,
          grandTotal,
          revisionCount,
        };
      });

      const quotesWithClients = await Promise.all(clientPromises);

      const transformedQuotes: QuoteDisplay[] = quotesWithClients.map(
        (quote) => ({
          id: quote.id,
          quoteNumber: quote.quoteNumber,
          clientDetails: { name: quote.clientName },
          quoteDate: quote.quoteDate,
          validUntil: quote.validUntil,
          grandTotal: quote.grandTotal,
          revision: quote.revisionCount,
        })
      );
      setQuotes(transformedQuotes);
      setFilteredQuotes(transformedQuotes);
      setCurrentPage(1); // Reset page on full data refresh/load
    } catch (error) {
      console.error("Failed to fetch quotes:", error);
    } finally {
      setLoading(false);
    }
  };

  // Initial Fetch
  useEffect(() => {
    refreshQuotes();
  }, [token]);

  // UI Utilities and State Management
  useEffect(() => {
    const updateColSpan = () => {
      // Total 7 columns: checkbox + 6 existing
      if (window.innerWidth >= 1024) {
        setColSpan(7);
      } else if (window.innerWidth >= 768) {
        setColSpan(5);
      } else {
        setColSpan(3);
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  const quoteNumbers = Array.from(
    new Set(quotes.map((q) => q.quoteNumber).filter(Boolean))
  );
  const clientNames = Array.from(
    new Set(quotes.map((q) => q.clientDetails.name).filter(Boolean))
  );

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".quote-dropdown") && showQuoteNumbers)
        setShowQuoteNumbers(false);
      if (!target.closest(".client-dropdown") && showClients)
        setShowClients(false);
      if (!target.closest(".date-dropdown") && showDatePicker)
        setShowDatePicker(false);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showQuoteNumbers, showClients, showDatePicker]);

  // Filtering Logic
  useEffect(() => {
    const filtered = quotes.filter((quote) => {
      const matchSearch =
        quote.quoteNumber.toLowerCase().includes(searchTerm.toLowerCase()) ||
        quote.clientDetails.name
          .toLowerCase()
          .includes(searchTerm.toLowerCase());

      const matchQuoteNumber =
        !quoteNumberFilter || quote.quoteNumber === quoteNumberFilter;

      const matchClient =
        !clientFilter || quote.clientDetails.name === clientFilter;

      const matchDate = !dateFilter || quote.quoteDate.startsWith(dateFilter);

      return matchSearch && matchQuoteNumber && matchClient && matchDate;
    });

    setFilteredQuotes(filtered);
    setCurrentPage(1);
  }, [searchTerm, quotes, quoteNumberFilter, clientFilter, dateFilter]);

  // Sorting Logic
  const handleSort = (field: "quoteNumber" | "client" | "date") => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  const sortedQuotes = useMemo(() => {
    return [...filteredQuotes].sort((a, b) => {
      if (!sortField) return 0;

      let A: string | number = "";
      let B: string | number = "";

      if (sortField === "quoteNumber") {
        A = a.quoteNumber.toLowerCase();
        B = b.quoteNumber.toLowerCase();
      } else if (sortField === "client") {
        A = a.clientDetails.name.toLowerCase();
        B = b.clientDetails.name.toLowerCase();
      } else if (sortField === "date") {
        A = new Date(a.quoteDate).getTime();
        B = new Date(b.quoteDate).getTime();
      }

      let comparison: number;
      if (typeof A === "string" && typeof B === "string") {
        comparison = A.localeCompare(B);
      } else if (typeof A === "number" && typeof B === "number") {
        comparison = A - B;
      } else {
        comparison = 0;
      }

      return sortOrder === "asc" ? comparison : -comparison;
    });
  }, [filteredQuotes, sortField, sortOrder]);

  // Pagination Logic
  const totalPages = Math.ceil(sortedQuotes.length / itemsPerPage);

  const paginatedQuotes = sortedQuotes.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const generatePageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }

    if (start > 1) {
      pages.push(1);
      if (start > 2) pages.push("...");
    }

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (end < totalPages) {
      if (end < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }

    return pages;
  };

  // Checkbox Handlers
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      const allPageIds = paginatedQuotes.map((quote) => quote.id);
      setSelectedQuoteIds((prevIds) =>
        Array.from(new Set([...prevIds, ...allPageIds]))
      );
    } else {
      const pageIds = paginatedQuotes.map((quote) => quote.id);
      setSelectedQuoteIds((prevIds) =>
        prevIds.filter((id) => !pageIds.includes(id))
      );
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    setSelectedQuoteIds((prevIds) =>
      checked ? [...prevIds, id] : prevIds.filter((quoteId) => quoteId !== id)
    );
  };

  // Derived state for the header checkbox
  const pageQuoteIds = paginatedQuotes.map((q) => q.id);
  const allPageSelected =
    pageQuoteIds.length > 0 &&
    pageQuoteIds.every((id) => selectedQuoteIds.includes(id));
  const somePageSelected =
    pageQuoteIds.some((id) => selectedQuoteIds.includes(id)) &&
    !allPageSelected;

  // Delete Handler (Refactored for robustness)
  const confirmDelete = async () => {
    const idsToDelete = deleteModal.bulk
      ? selectedQuoteIds
      : deleteModal.id !== null
      ? [deleteModal.id]
      : [];

    if (idsToDelete.length === 0) {
      setDeleteModal({ open: false, id: null, bulk: false });
      return;
    }

    setLoading(true);
    setDeleteModal({ open: false, id: null, bulk: false });

    try {
      // Use Promise.allSettled to track success/failure of each deletion
      const results = await Promise.allSettled(
        idsToDelete.map((id) => deleteQuote(id, token, false))
      );

      const successfulDeletions = results.filter(
        (result) => result.status === "fulfilled"
      ).length;

      const failedDeletions = results.filter(
        (result) => result.status === "rejected"
      ).length;

      if (successfulDeletions > 0) {
        await refreshQuotes(); // Refresh the list to reflect database state
        toast.success(`${successfulDeletions} quote(s) deleted successfully.`);
      }

      if (failedDeletions > 0) {
      }

      // Clear selection for the IDs attempted
      setSelectedQuoteIds((prevIds) =>
        prevIds.filter((id) => !idsToDelete.includes(id))
      );
    } catch (error) {
      console.error("Failed during delete process:", error);
    } finally {
      setLoading(false);
    }
  };

  const cancelDelete = () => {
    setDeleteModal({ open: false, id: null, bulk: false });
  };

  const handleBulkDeleteClick = () => {
    if (!canDelete) {
      return toast.warning("You don't have permission to Delete Quotes.");
    }
    if (selectedQuoteIds.length > 0) {
      setDeleteModal({ open: true, id: null, bulk: true });
    }
  };

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* Header */}
      <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-15">
          <div>
            <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
              Quotes
            </h5>
            <nav
              className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
              aria-label="Breadcrumb"
            >
              <a
                onClick={() => navigate("/dashboard")}
                className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
              >
                Dashboard
              </a>
              <span className="tw:text-xs tw:text-gray-400">/</span>
              <span className="tw:text-xs tw:text-gray-400 tw:dark:text-white tw:font-semibold">
                Quotes
              </span>
            </nav>
          </div>
          <button
            onClick={() => {
              if (!canCreate) {
                return toast.warning(
                  "You don't have permission to Create Quotes."
                );
              }
              navigate("/quotes/new");
            }}
            className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2 tw:focus:ring-2 tw:focus:ring-blue-900"
          >
            <LucideCircleFadingPlus className="tw:mr-2 tw:h-4 tw:w-4" /> Create
            Quote
          </button>
        </div>

        {/* Quotes Table */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
        >
          {/* Filters Row */}
          <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:w-full tw:mb-5 tw:mt-3">
            {/* Search */}
            <Input
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="tw:flex-1 tw:min-w-[240px] tw:h-10 tw:text-sm tw:border tw:border-gray-300 tw:dark:border-none tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
            />

            {/* Quote Number Dropdown */}
            <div className="quote-dropdown tw:relative tw:w-full tw:md:w-[200px]">
              <div
                onClick={() => {
                  setShowQuoteNumbers((v) => !v);
                  setShowClients(false);
                  setShowDatePicker(false);
                }}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">
                  {quoteNumberFilter || "All Quote Numbers"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showQuoteNumbers ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>
              {showQuoteNumbers && (
                <div
                  className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10"
                  style={{
                    maxHeight: quoteNumbers.length >= 5 ? "150px" : "auto",
                    overflowY: quoteNumbers.length >= 5 ? "auto" : "visible",
                  }}
                >
                  <div
                    onClick={() => {
                      setQuoteNumberFilter("");
                      setShowQuoteNumbers(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      quoteNumberFilter === ""
                        ? "tw:bg-gray-100 tw:dark:bg-gray-900 tw:font-medium"
                        : ""
                    }`}
                  >
                    All Quote Numbers
                  </div>
                  {quoteNumbers.map((num) => (
                    <div
                      key={num}
                      onClick={() => {
                        setQuoteNumberFilter(num);
                        setShowQuoteNumbers(false);
                      }}
                      className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                        quoteNumberFilter === num
                          ? "tw:bg-gray-100  tw:font-medium"
                          : ""
                      }`}
                    >
                      {num}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Client Dropdown */}
            <div className="client-dropdown tw:relative tw:w-full tw:md:w-[200px]">
              <div
                onClick={() => {
                  setShowClients((v) => !v);
                  setShowQuoteNumbers(false);
                  setShowDatePicker(false);
                }}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">
                  {clientFilter || "All Clients"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showClients ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>

              {showClients && (
                <div
                  className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10"
                  style={{
                    maxHeight: clientNames.length >= 5 ? "150px" : "auto",
                    overflowY: clientNames.length >= 5 ? "auto" : "visible",
                  }}
                >
                  <div
                    onClick={() => {
                      setClientFilter("");
                      setShowClients(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      clientFilter === "" ? "tw:bg-gray-100 tw:dark:bg-gray-900 tw:font-medium" : ""
                    }`}
                  >
                    All Clients
                  </div>

                  {clientNames.map((name) => (
                    <div
                      key={name}
                      onClick={() => {
                        setClientFilter(name);
                        setShowClients(false);
                      }}
                      className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                        clientFilter === name
                          ? "tw:bg-gray-100 tw:font-medium"
                          : ""
                      }`}
                    >
                      {name}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Date Picker */}
            <div className="date-dropdown tw:relative tw:w-full tw:md:w-[200px]">
              <input
                type="date"
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100 "
              />
            </div>
          </div>

          <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
            <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
              {/* The main container uses tw:justify-between to push items to the edges */}
              <div className="tw:flex tw:items-center tw:justify-between">
                {/* LEFT SIDE: All Quotes Title */}
                <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                  All Quotes ({totalQuotes})
                </CardTitle>

                {/* RIGHT SIDE: Delete Selected Button (Always Visible, Dynamically Disabled) */}
                <div className="tw:pr-4 tw:py-3.5 ">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDeleteClick}
                    // 🎯 CORE CHANGE: Always render, but set the 'disabled' prop dynamically
                    disabled={selectedQuoteIds.length === 0}
                    className={
                      "tw:text-xs tw:h-7 tw:px-3 tw:flex tw:items-center tw:gap-1 tw:rounded-md " +
                      // Apply active red colors, but use disabled utility for the non-clickable state
                      "tw:bg-red-500 hover:tw:bg-red-600 tw:text-white " +
                      "tw:disabled:bg-red-300 disabled:tw:cursor-not-allowed disabled:tw:opacity-70"
                    }
                  >
                    {/* The Trash2 icon remains visible */}
                    <Trash2 className="tw:h-3.5 tw:w-3.5" />
                    {/* Label always visible, showing 0 when nothing is selected */}
                    Delete Selected ({selectedQuoteIds.length})
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="tw:mt-0 tw:overflow-x-auto hide-scrollbar">
              <Table className="tw:w-full tw:min-w-[900px] tw:table-fixed">
                <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                  <TableRow>
                    {/* Checkbox Header */}
                    <TableHead className="row-header tw:w-[50px] tw:px-4">
                      <CustomCheckbox
                        checked={allPageSelected}
                        onCheckedChange={handleSelectAll}
                        indeterminate={somePageSelected}
                        className="tw:border-gray-400 tw:w-4 tw:h-4"
                      />
                    </TableHead>

                    {/* Quote Number Sort */}
                    <TableHead
                      className="row-header tw:px-4 tw:w-[200px] tw:cursor-pointer"
                      onClick={() => handleSort("quoteNumber")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Quote Number
                        <span>
                          {sortField !== "quoteNumber"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : "↓"}
                        </span>
                      </div>
                    </TableHead>

                    {/* Client Sort */}
                    <TableHead
                      className="row-header  tw:w-[200px] tw:cursor-pointer"
                      onClick={() => handleSort("client")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Client
                        <span>
                          {sortField !== "client"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : "↓"}
                        </span>
                      </div>
                    </TableHead>

                    {/* Date Sort */}
                    <TableHead
                      className="row-header tw:cursor-pointer"
                      onClick={() => handleSort("date")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Date
                        <span>
                          {sortField !== "date"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : "↓"}
                        </span>
                      </div>
                    </TableHead>

                    <TableHead className="row-header">Valid Until</TableHead>
                    <TableHead className="row-header">Amount</TableHead>
                    <TableHead className="row-header">Actions</TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan}
                        className="tw:text-center tw:text-gray-500 tw:dark:text-gray-100 tw:py-4"
                      >
                        <BarsLoader />
                      </TableCell>
                    </TableRow>
                  ) : paginatedQuotes.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan}
                        className="tw:text-center tw:text-gray-500 tw:py-4"
                      >
                        {searchTerm
                          ? "No quotes found matching your search."
                          : "No quotes found. Create your first quote to get started."}
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedQuotes.map((quote) => (
                      <TableRow
                        key={quote.id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:bg-white tw:dark:hover:text-gray-900 tw:transition"
                      >
                        {/* Individual Row Checkbox */}
                        <TableCell className="tw:py-4 tw:px-4">
                          <CustomCheckbox
                            checked={selectedQuoteIds.includes(quote.id)}
                            onCheckedChange={(checked: any) =>
                              handleSelectRow(quote.id, !!checked)
                            }
                            className="tw:border-gray-400 tw:w-4 tw:h-4"
                          />
                        </TableCell>

                        <TableCell className="tw:py-4 tw:px-4">
                          <div className="tw:flex tw:items-center tw:gap-2">
                            <span>{quote.quoteNumber}</span>
                            {quote.revision > 0 && (
                              <span className="tw:inline-flex tw:items-center tw:justify-center tw:px-2 tw:py-0.5 tw:text-[9px] tw:font-semibold tw:rounded-full tw:bg-indigo-100 tw:text-indigo-700 tw:border tw:border-indigo-200 tw:dark:bg-indigo-900 tw:dark:text-indigo-100 tw:dark:border-indigo-700">
                                Rev {quote.revision}
                              </span>
                            )}
                          </div>
                        </TableCell>
                        <TableCell>{quote.clientDetails.name}</TableCell>
                        <TableCell>{formatDate(quote.quoteDate)}</TableCell>
                        <TableCell>{formatDate(quote.validUntil)}</TableCell>
                        <TableCell className="tw:text-left tw:font-medium">
                          ₹{formatINR(quote.grandTotal)}
                        </TableCell>
                        <TableCell className="tw:text-right">
                          <div className="tw:flex tw:justify ">
                            <button
                              onClick={() => navigate("/quotes/" + quote.id)}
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
                              View
                              <ArrowRight className="tw:h-3 tw:w-3 tw:transition-transform tw:duration-300 group-hover:translate-x-1" />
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
          {/* Pagination & Page Size - Below Card */}
          {totalQuotes > 0 && (
            <div className="tw:flex tw:items-center tw:justify-between tw:mt-4 tw:px-1">
              {/* Left: Show max. X from Y */}
              <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
                <span>Show max.</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(parseInt(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="tw:h-6 tw:border tw:border-gray-300 tw:rounded-md tw:pl-2 tw:pr-4 tw:text-xs tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition tw:appearance-none tw:bg:[right_0.4rem_center] tw:bg:[length:0.65rem] tw:bg-no-repeat"
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml;utf8,<svg fill='none' stroke='%235364EB' stroke-width='2' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'><path stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7'/></svg>\")",
                  }}
                >
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>

              {/* Right: Pagination */}
              <div className="tw:flex tw:items-center tw:gap-2">
                {/* Previous */}
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="tw:text-gray-600 tw:hover:text-blue-600 tw:disabled:opacity-40 tw:disabled:cursor-not-allowed tw:transition"
                >
                  <ChevronLeft className="tw:w-4 tw:h-5 tw:dark:text-gray-100" />
                </button>

                {/* Page Numbers */}
                {generatePageNumbers().map((page, idx) =>
                  page === "..." ? (
                    <span key={idx} className="tw:px-2 tw:text-gray-500">
                      ...
                    </span>
                  ) : (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page as number)}
                      className={`tw:w-6 tw:h-6 tw:rounded-full tw:flex tw:items-center tw:justify-center tw:text-xs tw:font-medium transition-all ${
                        currentPage === page
                          ? "tw:bg-indigo-600 tw:text-white tw:dark:bg-indigo-500 tw:dark:text-gray-100"
                          : "tw:border tw:border-gray-300 tw:text-gray-700 tw:dark:text-gray-100 tw:hover:bg-indigo-500"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}

                {/* Next */}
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

        {/* Delete Modal */}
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
                initial={{ scale: 0.8, opacity: 0 }}
                animate={{ scale: 1, opacity: 1 }}
                exit={{ scale: 0.8, opacity: 0 }}
                transition={{ duration: 0.2 }}
              >
                <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
                  <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
                    <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
                    <h2 className="tw:text-lg tw:font-semibold tw:dark:tw:text-gray-100">
                      {deleteModal.bulk ? "Bulk Delete Quotes" : "Delete Quote"}
                    </h2>
                    <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                      Are you sure you want to delete{" "}
                      {deleteModal.bulk
                        ? `${selectedQuoteIds.length} selected quotes`
                        : "this quote"}
                      ? This action cannot be undone.
                    </p>
                    <div className="tw:flex tw:gap-3 tw:mt-4">
                      <button
                        onClick={cancelDelete}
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
      </div>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
};

export default Quotes;
