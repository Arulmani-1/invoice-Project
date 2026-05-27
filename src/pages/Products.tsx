import { useEffect, useState, useMemo } from "react";
import {
  Trash2,
  AlertTriangle,
  PackagePlus,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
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
  deleteProduct,
  getProducts,
  type ProductRecord,
} from "../api/products";
import { useAuthToken } from "../core/data/redux/hooks";
import BarsLoader from "../components/ui/barloader";
// Assuming you have a CustomCheckbox component, like in the reference code
import { CustomCheckbox } from "../components/ui/checkbox";
import { useCan } from "../core/data/permission/useCan";
import { toast } from "sonner";
import { AppFooter } from "../components/ui/AppFooter";

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function Products() {
  const [products, setProducts] = useState<ProductRecord[]>([]); // Products for the current page
  const [totalProducts, setTotalProducts] = useState(0); // Total count from API
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [deleteModal, setDeleteModal] = useState({
    open: false,
    id: "",
    bulk: false, // Flag for bulk delete
  });
  const token = useAuthToken();

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [loading, setLoading] = useState(false);
  const [colSpan, setColSpan] = useState(0);
  const [productNameFilter, setProductNameFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [priceSort, setPriceSort] = useState<string>("");
  const [showProducts, setShowProducts] = useState(false);
  const [showUnits, setShowUnits] = useState(false);
  const [showStatus, setShowStatus] = useState(false);

  // New state for selected product IDs
  const [selectedProductIds, setSelectedProductIds] = useState<string[]>([]);

  // Sorting
  const [sortField, setSortField] = useState<
    "product_service_name" | "hsn_sac_code" | "unit_measurement" | null
  >(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  const pageSizeOptions = [10, 25, 50, 75, 100];

  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Products", "create");
  const canUpdate = useCan("Products", "write");
  const canDelete = useCan("Products", "delete");

  // Close dropdowns on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      if (!target.closest(".product-dropdown") && showProducts)
        setShowProducts(false);
      if (!target.closest(".unit-dropdown") && showUnits) setShowUnits(false);
      if (!target.closest(".status-dropdown") && showStatus)
        setShowStatus(false);
    };

    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showProducts, showUnits, showStatus]);

  // Tailwind breakpoints for table colSpan
  useEffect(() => {
    const updateColSpan = () => {
      // Total 10 columns including checkbox (new) and actions (existing 9 columns + 1 checkbox)
      // Checkbox column is typically narrow, but we need to account for it.
      if (window.innerWidth >= 1024) {
        setColSpan(10); // lg
      } else if (window.innerWidth >= 768) {
        setColSpan(6); // md (4 existing, 1 actions, 1 checkbox)
      } else {
        setColSpan(5); // sm (3 existing, 1 actions, 1 checkbox)
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  // Load products with server-side pagination
  const loadProducts = async (page: number, limit: number) => {
    setLoading(true);
    try {
      const skip = (page - 1) * limit;
      // NOTE: getProducts currently does not support filters/sorts, so filtering is done client-side below.
      // In a real app, filters/sorts/search should be passed to the API.
      const response = await getProducts(token, skip, limit);
      setProducts(response.products || response);

      // Estimate total if not returned
      const data = response.products || response;
      if (response.total) {
        setTotalProducts(response.total);
      } else if (data.length < limit) {
        setTotalProducts(skip + data.length);
      } else {
        setTotalProducts((prev) => Math.max(prev, skip + data.length + 1));
      }
    } catch (error) {
      console.error("Failed to load products");
    } finally {
      setLoading(false);
    }
  };

  const handleSort = (
    field: "product_service_name" | "hsn_sac_code" | "unit_measurement"
  ) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  useEffect(() => {
    loadProducts(currentPage, itemsPerPage);
  }, [currentPage, itemsPerPage, token]);

  const cancelDelete = () => {
    setDeleteModal({ open: false, id: "", bulk: false });
  };

  // Bulk Delete Handler
  const handleBulkDeleteClick = () => {
    if (!canDelete) {
      return toast.warning("You don't have permission to Delete Products.");
    }
    if (selectedProductIds.length > 0) {
      setDeleteModal({ open: true, id: "", bulk: true });
    }
  };

  // Consolidated Delete Logic (Single or Bulk)
  const confirmDelete = async () => {
    const idsToDelete = deleteModal.bulk
      ? selectedProductIds
      : deleteModal.id
      ? [deleteModal.id]
      : [];

    if (idsToDelete.length === 0) {
      setDeleteModal({ open: false, id: "", bulk: false });
      return;
    }

    setLoading(true);
    setDeleteModal({ open: false, id: "", bulk: false });

    try {
      // Use Promise.allSettled for parallel deletion and error handling
      const results = await Promise.allSettled(
        idsToDelete.map((id) => deleteProduct(id, token ,false))
      );

      const successfulDeletions = results.filter(
        (result) => result.status === "fulfilled"
      ).length;

      const failedDeletions = results.filter(
        (result) => result.status === "rejected"
      ).length;

      if (successfulDeletions > 0) {
        // Refresh the list and clear selection
        setSelectedProductIds((prevIds) =>
          prevIds.filter((id) => !idsToDelete.includes(id))
        );
        // Reload current page data after deletion
        loadProducts(currentPage, itemsPerPage);
        toast.success(`${successfulDeletions} product(s) deleted successfully.`);
      }

      if (failedDeletions > 0) {
      }
    } catch (error) {
      console.error("Failed during delete process:", error);
    } finally {
      setLoading(false);
    }
  };

  // Dropdown options (use current page products as a proxy, though ideally from all data)
  const productNameOptions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.product_service_name) set.add(p.product_service_name);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  const unitOptions = useMemo(() => {
    const set = new Set<string>();
    products.forEach((p) => {
      if (p.unit_measurement) set.add(p.unit_measurement);
    });
    return Array.from(set).sort((a, b) => a.localeCompare(b));
  }, [products]);

  // search and filter logic
  const filteredProducts = useMemo(() => {
    let list = [...products];

    // Search filter
    if (searchTerm.trim()) {
      const s = searchTerm.toLowerCase();
      list = list.filter(
        (p) =>
          (p.product_service_name || "").toLowerCase().includes(s) ||
          // The correct implementation for hsn_sac_code:
          (p.hsn_sac_code || "").toString().toLowerCase().includes(s)
      );
    }

    // Product Name filter
    if (productNameFilter) {
      list = list.filter((p) => p.product_service_name === productNameFilter);
    }

    // Status filter
    if (statusFilter) {
      list = list.filter(
        (p) =>
          String(p.Status || "").toLowerCase() === statusFilter.toLowerCase()
      );
    }

    // Unit filter (renamed from priceSort in the original for clarity)
    if (priceSort) {
      list = list.filter((p) => p.unit_measurement === priceSort);
    }

    return list;
  }, [products, searchTerm, productNameFilter, statusFilter, priceSort]);

  const sortedProducts = useMemo(() => {
    return [...filteredProducts].sort((a, b) => {
      if (!sortField) return 0;

      const A = (a[sortField] || "").toString().toLowerCase();
      const B = (b[sortField] || "").toString().toLowerCase();

      return sortOrder === "asc" ? A.localeCompare(B) : B.localeCompare(A);
    });
  }, [filteredProducts, sortField, sortOrder]);

  const totalPages = Math.ceil(totalProducts / itemsPerPage);

  // Generate page numbers: 1 2 3 4 ... 12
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

  // --- Checkbox Handlers ---
  const handleSelectAll = (checked: boolean) => {
    const currentPageIds = sortedProducts.map((p) => p.product_id);
    if (checked) {
      // Add all current page IDs to selection set
      setSelectedProductIds((prevIds) =>
        Array.from(new Set([...prevIds, ...currentPageIds]))
      );
    } else {
      // Remove all current page IDs from selection set
      setSelectedProductIds((prevIds) =>
        prevIds.filter((id) => !currentPageIds.includes(id))
      );
    }
  };

  const handleSelectRow = (id: string, checked: boolean) => {
    setSelectedProductIds((prevIds) =>
      checked
        ? [...prevIds, id]
        : prevIds.filter((productId) => productId !== id)
    );
  };

  // Derived state for the header checkbox
  const currentPageProductIds = sortedProducts.map((p) => p.product_id);
  const allPageSelected =
    currentPageProductIds.length > 0 &&
    currentPageProductIds.every((id) => selectedProductIds.includes(id));
  const somePageSelected =
    currentPageProductIds.some((id) => selectedProductIds.includes(id)) &&
    !allPageSelected;

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
        {/* Header */}
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-15">
          <div>
            <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
              Products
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
              <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
                Products
              </span>
            </nav>
          </div>
          <button
            onClick={() => {
              if (!canCreate) {
                return toast.warning(
                  "You don't have permission to Create Products."
                );
              }
              navigate("/addproducts");
            }}
            className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2 tw:focus:ring-2 tw:focus:ring-blue-900"
          >
            <PackagePlus className="tw:mr-2 tw:h-4 tw:w-4" />
            Add Product
          </button>
        </div>

        {/* Products Table */}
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

            {/* Product Name Dropdown (Filters) */}
            <div className="product-dropdown tw:relative tw:w-full tw:md:w-[200px] tw:mt-0 tw:md:mt-0">
              <div
                onClick={() => setShowProducts(!showProducts)}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">
                  {productNameFilter || "All Products"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showProducts ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>
              {showProducts && (
                <div
                  className="tw:absolute tw:mt-1 tw:w-full tw:bg-white  tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10"
                  style={{
                    maxHeight:
                      productNameOptions.length >= 5 ? "150px" : "auto",
                    overflowY:
                      productNameOptions.length >= 5 ? "auto" : "visible",
                  }}
                >
                  <div
                    onClick={() => {
                      setProductNameFilter("");
                      setShowProducts(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      productNameFilter === ""
                        ? "tw:bg-gray-100 tw:dark:bg-gray-900 tw:font-medium"
                        : ""
                    }`}
                  >
                    All Product
                  </div>
                  {productNameOptions.map((name) => (
                    <div
                      key={name}
                      onClick={() => {
                        setProductNameFilter(name);
                        setShowProducts(false);
                      }}
                      className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                        productNameFilter === name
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

            {/* Status Dropdown (Filters) */}
            <div className="status-dropdown tw:relative tw:w-full tw:md:w-[200px] tw:mt-0 tw:md:mt-0">
              <div
                onClick={() => setShowStatus(!showStatus)}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">
                  {statusFilter || "All Status"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showStatus ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>
              {showStatus && (
                <div className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10">
                  <div
                    onClick={() => {
                      setStatusFilter("");
                      setShowStatus(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      statusFilter === "" ? "tw:bg-gray-100 tw:dark:bg-gray-900 tw:font-medium" : ""
                    }`}
                  >
                    All Status
                  </div>
                  <div
                    onClick={() => {
                      setStatusFilter("Active");
                      setShowStatus(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      statusFilter === "Active"
                        ? "tw:bg-gray-100 tw:font-medium"
                        : ""
                    }`}
                  >
                    Active
                  </div>
                  <div
                    onClick={() => {
                      setStatusFilter("Inactive");
                      setShowStatus(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      statusFilter === "Inactive"
                        ? "tw:bg-gray-100 tw:font-medium"
                        : ""
                    }`}
                  >
                    Inactive
                  </div>
                </div>
              )}
            </div>

            {/* Unit dropdown (Filters) */}
            <div className="unit-dropdown tw:relative tw:w-full tw:md:w-[200px] tw:mt-0 tw:md:mt-0">
              <div
                onClick={() => setShowUnits(!showUnits)}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">{priceSort || "All Unit"}</span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showUnits ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>
              {showUnits && (
                <div
                  className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10"
                  style={{
                    maxHeight: unitOptions.length >= 5 ? "150px" : "auto",
                    overflowY: unitOptions.length >= 5 ? "auto" : "visible",
                  }}
                >
                  <div
                    onClick={() => {
                      setPriceSort("");
                      setShowUnits(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      priceSort === "" ? "tw:bg-gray-100 tw:dark:bg-gray-900 tw:font-medium" : ""
                    }`}
                  >
                    All Unit
                  </div>
                  {unitOptions.map((u) => (
                    <div
                      key={u}
                      onClick={() => {
                        setPriceSort(u);
                        setShowUnits(false);
                      }}
                      className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                        priceSort === u ? "tw:bg-gray-100 tw:font-medium" : ""
                      }`}
                    >
                      {u}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
            <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
              <div className="tw:flex tw:items-center tw:justify-between">
                {/* Left: Title */}
                <div className="tw:flex tw:items-center tw:gap-2">
                  <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                    All Products ({totalProducts})
                  </CardTitle>
                </div>

                {/* Right: Delete Selected Button */}
                <div className="tw:pr-4 tw:py-3.5">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDeleteClick}
                    disabled={selectedProductIds.length === 0}
                    className={
                      "tw:text-xs tw:h-7 tw:px-3 tw:flex tw:items-center tw:gap-1 tw:rounded-md " +
                      "tw:bg-red-500 hover:tw:bg-red-600 tw:text-white " +
                      "tw:disabled:bg-red-300 disabled:tw:cursor-not-allowed disabled:tw:opacity-70"
                    }
                  >
                    <Trash2 className="tw:h-3.5 tw:w-3.5" />
                    Delete Selected ({selectedProductIds.length})
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="tw:mt-0 tw:overflow-x-auto hide-scrollbar">
              <Table className="tw:sm:w-full tw:min-w-[1250px] tw:table-fixed">
                <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                  <TableRow>
                    {/* NEW: Checkbox Header */}
                    <TableHead className="row-header tw:w-[50px] tw:px-4">
                      <CustomCheckbox
                        checked={allPageSelected}
                        onCheckedChange={handleSelectAll}
                        indeterminate={somePageSelected}
                        className="tw:border-gray-400 tw:w-4 tw:h-4"
                      />
                    </TableHead>

                    {/* Name Sort */}
                    <TableHead
                      className="row-header tw:px-4 tw:cursor-pointer tw:w-[150px]"
                      onClick={() => handleSort("product_service_name")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Name
                        <span>
                          {sortField !== "product_service_name"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : "↓"}
                        </span>
                      </div>
                    </TableHead>

                    {/* HSN Sort */}
                    <TableHead
                      className="row-header tw:cursor-pointer tw:w-[120px]"
                      onClick={() => handleSort("hsn_sac_code")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        HSN Code
                        <span>
                          {sortField !== "hsn_sac_code"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : "↓"}
                        </span>
                      </div>
                    </TableHead>

                    {/* Unit Sort */}
                    <TableHead
                      className="row-header tw:cursor-pointer tw:w-[100px]"
                      onClick={() => handleSort("unit_measurement")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Unit
                        <span>
                          {sortField !== "unit_measurement"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : "↓"}
                        </span>
                      </div>
                    </TableHead>

                    <TableHead className="row-header tw:w-[120px]">
                      Unit Price
                    </TableHead>
                    <TableHead className="row-header tw:w-[90px]">
                      SGST Rate
                    </TableHead>
                    <TableHead className="row-header tw:w-[90px]">
                      CGST Rate
                    </TableHead>
                    <TableHead className="row-header tw:w-[90px]">
                      IGST Rate
                    </TableHead>
                    <TableHead className="row-header tw:w-[80px]">
                      Status
                    </TableHead>
                    <TableHead className="row-header tw:w-[100px]">
                      Actions
                    </TableHead>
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
                  ) : sortedProducts.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan}
                        className="tw:text-center tw:text-gray-500 tw:dark:text-gray-100 tw:py-4"
                      >
                        No products found. Add your first product to get started
                        or adjust your filters.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortedProducts.map((product) => (
                      <TableRow
                        key={product.product_id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:text-black-950"
                      >
                        {/* NEW: Individual Row Checkbox */}
                        <TableCell className="tw:py-4 tw:px-4">
                          <CustomCheckbox
                            checked={selectedProductIds.includes(
                              product.product_id
                            )}
                            onCheckedChange={(checked: any) =>
                              handleSelectRow(product.product_id, !!checked)
                            }
                            className="tw:border-gray-400 tw:w-4 tw:h-4"
                          />
                        </TableCell>

                        {/* Existing cells... */}
                        <TableCell className="tw:py-4 tw:px-4">
                          {product.product_service_name}
                        </TableCell>
                        <TableCell>{product.hsn_sac_code || "-"}</TableCell>
                        <TableCell>{product.unit_measurement}</TableCell>
                        <TableCell className="tw:text-left tw:font-medium">
                          ₹{formatINR(product.unit_price)}
                        </TableCell>
                        <TableCell className="tw:text-left">
                          {product.sgst_rate ? `${product.sgst_rate}%` : "0"}
                        </TableCell>
                        <TableCell className="tw:text-left">
                          {product.cgst_rate ? `${product.cgst_rate}%` : "0"}
                        </TableCell>
                        <TableCell className="tw:text-left">
                          {product.igst_rate ? `${product.igst_rate}%` : "0"}
                        </TableCell>
                        <TableCell>{product.Status}</TableCell>
                        <TableCell className="tw:text-right">
                          <div className="tw:flex tw:justify tw:gap-2">
                            <button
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
                              onClick={() => {
                                if (!canUpdate) {
                                  return toast.warning(
                                    "You don't have permission to Edit Products."
                                  );
                                }
                                navigate("/editproduct/" + product.product_id);
                              }}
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
            </CardContent>
          </Card>

          {/* Pagination & Page Size - Below Card (Unchanged) */}
          {totalProducts > 0 && (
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
                  className="tw:h-6 tw:border tw:border-gray-300 tw:rounded-md tw:pl-2 tw:pr-4 tw:text-xs tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition tw:appearance-none tw:bg-[right_0.4rem_center] tw:bg-[length:0.65rem] tw:bg-no-repeat"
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

        {/* Delete Modal (Updated for Bulk Delete) */}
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
                      {deleteModal.bulk
                        ? "Bulk Delete Products"
                        : "Delete Product"}
                    </h2>
                    <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                      Are you sure you want to delete{" "}
                      {deleteModal.bulk
                        ? `${selectedProductIds.length} selected products`
                        : "this product"}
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
}
