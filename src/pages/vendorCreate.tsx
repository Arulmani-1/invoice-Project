import React, { useEffect, useState, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { useAuthToken } from "../core/data/redux/hooks";
import {
  createVendor,
  getVendors,
  updateVendor,
  deleteVendor,
  getVendorById,
  type VendorRecord,
  type VendorRequest,
} from "../api/vendorMaster";
import {
  getVendorWidgets,
  type VendorWidgetResponse,
} from "../api/widgetsVendor";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import {
  Building2,
  Eye,
  Edit,
  Trash2,
  CircleCheck,
  CircleX,
  RefreshCw,
  Users,
  Mail,
  Phone,
  FileText,
  X,
  Contact,
  ChevronDown,
  AlertTriangle,
  ChevronRight,
  ChevronLeft,
  Globe as GlobeIcon,
  Home as HomeIcon,
  Calendar,
  LayoutGrid,
  List,
  UserPlus,
  ArrowRight,
} from "lucide-react";
import { cn } from "../lib/utils";
import { CustomPopover } from "../components/ui/popover";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Label } from "@radix-ui/react-label";
import { Input } from "../components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Button } from "../components/ui/button";
import { useNavigate } from "react-router-dom";
import { useCan } from "../core/data/permission/useCan";
import AppFooter from "../components/ui/AppFooter";
import BarsLoader from "../components/ui/barloader";

// 🌟 BULK DELETE FEATURE: New state interface for the delete modal
interface DeleteModalState {
  open: boolean;
  id: number | null; // ID of single vendor to delete, or null for bulk
  bulk: boolean; // True if performing bulk delete
}

// Official Indian GSTIN Regex
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

const Vendors: React.FC = () => {
  const navigate = useNavigate();
  const token = useAuthToken();
  const [searchParams, setSearchParams] = useSearchParams();
  const [colSpan, setColSpan] = useState(0);
  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Vendor Master", "create");
  const canUpdate = useCan("Vendor Master", "write");
  const canDelete = useCan("Vendor Master", "delete");

  // Tabs
  const [activeTab, setActiveTab] = useState<"form" | "grid" | "list">("list");

  // Sync tab with URL
  useEffect(() => {
    const tabFromUrl =
      (searchParams.get("tab") as "form" | "grid" | "list") || "list";
    setActiveTab(tabFromUrl);
  }, [searchParams]);

  // UI Utilities and State Management
  useEffect(() => {
    const updateColSpan = () => {
      // Total 7 columns: checkbox + 6 existing
      if (window.innerWidth >= 1024) {
        setColSpan(8);
      } else if (window.innerWidth >= 768) {
        setColSpan(4);
      } else {
        setColSpan(3);
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  useEffect(() => {
    setSearchParams({ tab: activeTab }, { replace: true });
  }, [activeTab, setSearchParams]);

  // Data
  const [vendors, setVendors] = useState<VendorRecord[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [visibleCount, setVisibleCount] = useState(9);

  // Stats
  const [stats, setStats] = useState<VendorWidgetResponse | null>(null);
  const [statsLoading, setStatsLoading] = useState(true);
  const [statsError, setStatsError] = useState(false);
  const [forceLoading, setForceLoading] = useState(true);
  const [gstError, setGstError] = useState<string>("");
  const [gstValid, setGstValid] = useState<boolean>(false);

  // Pagination (List View)
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const pageSizeOptions = [ 10, 25, 50, 75, 100];

  // Drawer
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerMode, setDrawerMode] = useState<"view" | "edit">("view");
  const [selectedVendor, setSelectedVendor] = useState<VendorRecord | null>(
    null
  );

  // Delete Modal
  // FIX: Initialize deleteModal state correctly
  const [deleteModal, setDeleteModal] = useState<DeleteModalState>({
    open: false,
    id: null,
    bulk: false,
  });

  // 🌟 BULK DELETE FEATURE: Initialize state for selected vendor IDs
  // FIX: Initialize selectedVendorIds state
  const [selectedVendorIds, setSelectedVendorIds] = useState<number[]>([]);

  // Filters (List View)
  const [selectedCompanies, setSelectedCompanies] = useState<VendorRecord[]>(
    []
  );
  const [selectedStatus, setSelectedStatus] = useState<
    "all" | "active" | "inactive"
  >("all");
  const [date, setDate] = useState("");
  const [openCompany, setOpenCompany] = useState(false);
  const [openStatus, setOpenStatus] = useState(false);
  const companyDropdownRef = useRef<HTMLDivElement>(null);
  const statusDropdownRef = useRef<HTMLDivElement>(null);

  // Grid View Date Filter (independent)
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const monthYearFilterRef = useRef<HTMLDivElement>(null);

  // List View Date Filter (separate state - does NOT affect Grid)
  const [listSelectedMonth, setListSelectedMonth] = useState<number | null>(
    null
  );
  const [listSelectedYear, setListSelectedYear] = useState<number | null>(null);
  const [isListFilterOpen, setIsListFilterOpen] = useState(false);
  const listFilterRef = useRef<HTMLDivElement>(null);

  // Sorting
  const [sortKey, setSortKey] = useState<
    "company" | "contact" | "email" | null
  >(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");

  // Form States
  const [newVendor, setNewVendor] = useState({
    companyName: "",
    contactPerson: "",
    email: "",
    phoneNumber: "",
    gst: "",
    status: "Active",
    companyAddress: "",
    companyWebsite: "",
  });
  const [formData, setFormData] = useState({
    companyName: "",
    contactPerson: "",
    email: "",
    phoneNumber: "",
    gst: "",
    status: "Active",
    companyWebsite: "",
    companyAddress: "",
  });

  //email validation
  const [emailError, setEmailError] = useState<string>("");

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];
  const years = Array.from(
    { length: 10 },
    (_, i) => new Date().getFullYear() - i
  );

  const handleCancel = () => {
    // Optional: Clear form to match Reset's "fresh start" feel
    setNewVendor({
      companyName: "",
      contactPerson: "",
      email: "",
      phoneNumber: "",
      gst: "",
      status: "Active",
      companyAddress: "",
      companyWebsite: "",
    });
    setGstError("");
    setGstValid(false);

    // Exit to list view
    setActiveTab("list");
  };

  // Grid View: Current filter label + handlers
  const currentFilterLabel = useMemo(() => {
    if (selectedMonth && selectedYear)
      return `${monthNames[selectedMonth - 1]} ${selectedYear}`;
    if (selectedMonth) return monthNames[selectedMonth - 1];
    if (selectedYear) return `${selectedYear}`;
    return "Filter by Date";
  }, [selectedMonth, selectedYear]);

  const handleMonthSelect = (monthIndex: number) => {
    setSelectedMonth(monthIndex + 1);
    if (selectedYear) setIsFilterOpen(false);
  };

  const handleYearSelect = (year: number) => {
    setSelectedYear(year);
    if (selectedMonth) setIsFilterOpen(false);
  };

  const handleClearFilter = () => {
    setSelectedMonth(null);
    setSelectedYear(null);
    setIsFilterOpen(false);
  };

  const handleClearListFilter = () => {
    setListSelectedMonth(null);
    setListSelectedYear(null);
    setIsListFilterOpen(false);
    // NEW: Refresh data on clear
    fetchVendors();
  };

  // Grid Filtered Vendors
  const gridFilteredVendors = useMemo(() => {
    return vendors.filter((v) => {
      const matchesSearch =
        searchTerm === "" ||
        v.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.contact_person.toLowerCase().includes(searchTerm.toLowerCase()) ||
        v.email_address.toLowerCase().includes(searchTerm.toLowerCase());

      if (selectedMonth || selectedYear) {
        const createdDate = new Date(v.created_at || new Date());
        const vendorMonth = createdDate.getMonth() + 1;
        const vendorYear = createdDate.getFullYear();
        if (selectedMonth && vendorMonth !== selectedMonth) return false;
        if (selectedYear && vendorYear !== selectedYear) return false;
      }
      return matchesSearch;
    });
  }, [vendors, searchTerm, selectedMonth, selectedYear]);

  // List View Filtered Vendors
  const listFilteredVendors = useMemo(() => {
    let filtered = vendors;

    if (searchTerm) {
      filtered = filtered.filter(
        (v) =>
          v.company_name.toLowerCase().includes(searchTerm.toLowerCase()) ||
          v.contact_person.toLowerCase().includes(searchTerm.toLowerCase()) ||
          v.email_address.toLowerCase().includes(searchTerm.toLowerCase())
      );
    }

    if (selectedCompanies.length > 0) {
      filtered = filtered.filter((v) =>
        selectedCompanies.some((c) => c.vendor_id === v.vendor_id)
      );
    }

    if (selectedStatus !== "all") {
      filtered = filtered.filter((v) =>
        selectedStatus === "active" ? v.status : !v.status
      );
    }

    if (date) {
      filtered = filtered.filter((v) => {
        const vendorDate = new Date(v.created_at || "")
          .toISOString()
          .split("T")[0];
        return vendorDate === date;
      });
    }

    if (listSelectedMonth || listSelectedYear) {
      filtered = filtered.filter((v) => {
        const createdDate = new Date(v.created_at || new Date());
        const vendorMonth = createdDate.getMonth() + 1;
        const vendorYear = createdDate.getFullYear();
        if (listSelectedMonth && vendorMonth !== listSelectedMonth)
          return false;
        if (listSelectedYear && vendorYear !== listSelectedYear) return false;
        return true;
      });
    }

    return filtered;
  }, [
    vendors,
    searchTerm,
    selectedCompanies,
    selectedStatus,
    date,
    listSelectedMonth,
    listSelectedYear,
  ]);

  const totalProducts = listFilteredVendors.length;
  const totalPages = Math.ceil(totalProducts / itemsPerPage);

  const generatePageNumbers = useMemo(() => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);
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
  }, [currentPage, totalPages]);

  // Fetch Vendors
  const fetchVendors = async () => {
    const data = await getVendors(token, 0, 100);
    if (data) setVendors(data);
  };

  // Fetch Stats
  const fetchVendorStats = async () => {
    if (!token) return;
    try {
      setStatsLoading(true);
      setStatsError(false);
      const monthToUse =
        activeTab === "list" ? listSelectedMonth : new Date().getMonth() + 1;
      const yearToUse =
        activeTab === "list" ? listSelectedYear : new Date().getFullYear();
      const result = await getVendorWidgets(monthToUse, yearToUse, token);
      setStats(result);
    } catch (err) {
      console.error("Failed to fetch vendor stats:", err);
      setStatsError(true);
    } finally {
      setStatsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => setForceLoading(false), 800);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    if (token) {
      fetchVendors();
      fetchVendorStats();
    }
  }, [token]);

  useEffect(() => {
    if (token && activeTab === "list") {
      fetchVendorStats();
    }
  }, [listSelectedMonth, listSelectedYear, activeTab, token]);

  useEffect(() => {
    setCurrentPage(1);
  }, [listFilteredVendors, itemsPerPage]);

  // Outside click handlers
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        companyDropdownRef.current &&
        !companyDropdownRef.current.contains(e.target as Node) &&
        statusDropdownRef.current &&
        !statusDropdownRef.current.contains(e.target as Node)
      ) {
        setOpenCompany(false);
        setOpenStatus(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        isFilterOpen &&
        monthYearFilterRef.current &&
        !monthYearFilterRef.current.contains(e.target as Node)
      ) {
        setIsFilterOpen(false);
      }
      if (
        isListFilterOpen &&
        listFilterRef.current &&
        !listFilterRef.current.contains(e.target as Node)
      ) {
        setIsListFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [isFilterOpen, isListFilterOpen]);

  useEffect(() => {
    setVisibleCount(9);
  }, [selectedMonth, selectedYear, searchTerm]);

  // Handlers
  const handleCreateVendor = async () => {
    if (!newVendor.companyName || !newVendor.email || !newVendor.phoneNumber) {
      toast.error("Please fill all required fields");
      return;
    }
    const payload: VendorRequest = {
      company_name: newVendor.companyName,
      contact_person: newVendor.contactPerson,
      email_address: newVendor.email,
      phone_number: Number(newVendor.phoneNumber) || 0,
      GSTIN: newVendor.gst,
      status: newVendor.status === "Active",
      company_website: newVendor.companyWebsite,
      company_address: newVendor.companyAddress,
    };
    const created = await createVendor(payload, token);
    if (created) {
      fetchVendors();
      fetchVendorStats();
      setActiveTab("list");
      setNewVendor({
        companyName: "",
        contactPerson: "",
        email: "",
        phoneNumber: "",
        gst: "",
        status: "Active",
        companyAddress: "",
        companyWebsite: "",
      });
    }
  };

  const companiesForDropdown = useMemo(() => {
    if (listSelectedMonth === null && listSelectedYear === null) {
      return vendors; // Overall: show all
    }
    return vendors.filter((v) => {
      const createdDate = new Date(v.created_at || new Date());
      const vendorMonth = createdDate.getMonth() + 1;
      const vendorYear = createdDate.getFullYear();
      if (listSelectedMonth && vendorMonth !== listSelectedMonth) return false;
      if (listSelectedYear && vendorYear !== listSelectedYear) return false;
      return true;
    });
  }, [vendors, listSelectedMonth, listSelectedYear]);

  const openDrawer = async (vendor: VendorRecord, mode: "view" | "edit") => {
    const details = await getVendorById(vendor.vendor_id, token);
    if (details) {
      setSelectedVendor(details);
      setFormData({
        companyName: details.company_name,
        contactPerson: details.contact_person,
        email: details.email_address,
        phoneNumber: details.phone_number.toString(),
        gst: details.GSTIN,
        status: details.status ? "Active" : "Inactive",
        companyAddress: details.company_address || "",
        companyWebsite: details.company_website || "",
      });
      setDrawerMode(mode);
      setDrawerOpen(true);
    } else {
      toast.error("Failed to load vendor details");
    }
  };

  const closeDrawer = () => {
    setDrawerOpen(false);
    setSelectedVendor(null);
    setDrawerMode("view");
  };

  const handleUpdate = async () => {
    if (!selectedVendor) return;

    // 🔥 Validate BEFORE sending API request
    if (!formData.companyName || !formData.email) {
      toast.error("Please fill all required fields");
      return;
    }
    if (formData.phoneNumber.length < 10) {
      toast.error("Phone Number must be 10 digit");
      return;
    }

    const payload: VendorRequest = {
      company_name: formData.companyName,
      contact_person: formData.contactPerson,
      email_address: formData.email,
      phone_number: Number(formData.phoneNumber) || 0,
      GSTIN: formData.gst,
      status: formData.status === "Active",
      company_address: formData.companyAddress,
      company_website: formData.companyWebsite,
    };

    const updated = await updateVendor(
      selectedVendor.vendor_id,
      payload,
      token
    );

    if (updated) {
      toast.success("Vendor updated successfully!");
      fetchVendors();
      fetchVendorStats();
      closeDrawer();
    } else {
      toast.error("Failed to update vendor");
    }
  };

  // 🌟 BULK DELETE FEATURE: Delete modal logic update
  const openDeleteModal = (id: number | null, bulk: boolean) => {
    setDeleteModal({ open: true, id, bulk });
  };

  const closeDeleteModal = () => {
    setDeleteModal({ open: false, id: null, bulk: false });
  };

  const handleDelete = async () => {
    const idsToDelete = deleteModal.bulk
      ? selectedVendorIds
      : deleteModal.id !== null
      ? [deleteModal.id]
      : [];

    if (idsToDelete.length === 0 || !token) {
      closeDeleteModal();
      return;
    }

    try {
      closeDeleteModal();
      setForceLoading(true);

      const results = await Promise.allSettled(
        idsToDelete.map((id) => deleteVendor(id, token, false))
      );

      const successfulDeletions = results.filter(
        (result) => result.status === "fulfilled"
      ).length;
      const failedDeletions = results.length - successfulDeletions;

      if (successfulDeletions > 0) {
        await fetchVendors();
        await fetchVendorStats();
        setSelectedVendorIds((prev) =>
          prev.filter((id) => !idsToDelete.includes(id))
        );
        toast.success(
          `${successfulDeletions} Vendor${
            successfulDeletions > 1 ? "s" : ""
          } deleted successfully.`
        );
      }
      if (failedDeletions > 0) {
        console.error(`Failed to delete ${failedDeletions} Vendor(s).`);
      }
    } catch (error) {
      console.error("An error occurred during the deletion process.");
    } finally {
      setForceLoading(false);
    }
  };

  const handleBulkDeleteClick = () => {
    if (!canDelete) {
      return toast.warning("You don't have permission to Delete Vendor.");
    }
    if (selectedVendorIds.length > 0) {
      openDeleteModal(null, true); // Trigger bulk delete modal
    }
  };

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    return emailRegex.test(email);
  };

  const handleNewVendorChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value } = e.target;
    setNewVendor((prev) => ({ ...prev, [name]: value }));
    if (name === "email") {
      if (!value) {
        setEmailError("Email is required");
      } else if (!validateEmail(value)) {
        setEmailError("Please enter a valid email address");
      } else {
        setEmailError("");
      }
    }
  };

  const isEmailValid =
    newVendor.email && !emailError && validateEmail(newVendor.email);
  // phonenumber max 10
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only digits and limit to 10
    if (value === "" || (/^\d+$/.test(value) && value.length <= 10)) {
      handleNewVendorChange(e);
    }
  };

  const handleEditPhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only digits and limit to 10
    if (value === "" || (/^\d+$/.test(value) && value.length <= 10)) {
      handleInputChange(e);
    }
  };

  const handleGstChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/gi, "");
    if (value.length > 15) value = value.slice(0, 15);

    setNewVendor((prev) => ({ ...prev, gst: value }));

    if (value === "") {
      // setGstError("GST Number is required");
      setGstValid(false);
    } else if (value.length !== 15) {
      setGstError("GST number must be exactly 15 characters");
      setGstValid(false);
    } else if (!GST_REGEX.test(value)) {
      setGstError("Invalid GST format (e.g. 27AABCU9603R1ZN)");
      setGstValid(false);
    } else {
      setGstError("");
      setGstValid(true);
    }
  };

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  // 🔥 GST CHANGE HANDLER FOR EDIT MODE (same validation as create mode)
  const handleEditGstChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/gi, "");
    if (value.length > 15) value = value.slice(0, 15);

    // Update formData.gst
    setFormData((prev) => ({ ...prev, gst: value }));

    // Validation
    if (value === "") {
      setGstError("GST Number is required");
      setGstValid(false);
    } else if (value.length !== 15) {
      setGstError("GST number must be exactly 15 characters");
      setGstValid(false);
    } else if (!GST_REGEX.test(value)) {
      setGstError("Invalid GST format (e.g. 27AABCU9603R1ZN)");
      setGstValid(false);
    } else {
      setGstError("");
      setGstValid(true);
    }
  };

  const toggleNewStatus = () =>
    setNewVendor((prev) => ({
      ...prev,
      status: prev.status === "Active" ? "Inactive" : "Active",
    }));
  const toggleStatus = () =>
    setFormData((prev) => ({
      ...prev,
      status: prev.status === "Active" ? "Inactive" : "Active",
    }));

  const toggleCompany = (company: VendorRecord) => {
    setSelectedCompanies((prev) =>
      prev.some((c) => c.vendor_id === company.vendor_id)
        ? prev.filter((c) => c.vendor_id !== company.vendor_id)
        : [...prev, company]
    );
  };

  const toggleSort = (key: "company" | "contact" | "email") => {
    if (sortKey === key) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortKey(key);
      setSortOrder("asc");
    }
  };

  const sortedVendors = [...listFilteredVendors].sort((a, b) => {
    if (!sortKey) return 0;
    let aVal = "",
      bVal = "";
    if (sortKey === "company") {
      aVal = a.company_name;
      bVal = b.company_name;
    }
    if (sortKey === "contact") {
      aVal = a.contact_person;
      bVal = b.contact_person;
    }
    if (sortKey === "email") {
      aVal = a.email_address;
      bVal = b.email_address;
    }
    return sortOrder === "asc"
      ? aVal.localeCompare(bVal)
      : bVal.localeCompare(aVal);
  });

  const paginatedVendors = sortedVendors.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const isLoading = forceLoading || statsLoading;

  const currentListFilterLabel = useMemo(() => {
    if (listSelectedMonth === null && listSelectedYear === null)
      return "Select Month";
    const effectiveMonth = listSelectedMonth ?? new Date().getMonth() + 1;
    const effectiveYear = listSelectedYear ?? new Date().getFullYear();
    return `${monthNames[effectiveMonth - 1]} ${effectiveYear}`;
  }, [listSelectedMonth, listSelectedYear]);

  // 🌟 BULK DELETE FEATURE: Checkbox handlers
  const visibleVendorIds = paginatedVendors.map((v) => v.vendor_id);
  const allVisibleSelected =
    visibleVendorIds.length > 0 &&
    visibleVendorIds.every((id) => selectedVendorIds.includes(id));
  const someVisibleSelected =
    visibleVendorIds.some((id) => selectedVendorIds.includes(id)) &&
    !allVisibleSelected;

  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedVendorIds((prevIds) =>
        Array.from(new Set([...prevIds, ...visibleVendorIds]))
      );
    } else {
      setSelectedVendorIds((prevIds) =>
        prevIds.filter((id) => !visibleVendorIds.includes(id))
      );
    }
  };

  const handleSelectRow = (id: number, checked: boolean) => {
    setSelectedVendorIds((prevIds) =>
      checked ? [...prevIds, id] : prevIds.filter((vendorId) => vendorId !== id)
    );
  };

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      {/* HEADER */}
      <div className="tw:flex tw:flex-col tw:lg:flex-row tw:lg:items-center tw:lg:justify-between tw:gap-4">
        {/* Left: Title + Breadcrumb */}
        <div className="tw:flex tw:items-center tw:gap-3 tw:sm:gap-6 tw:shrink-0">
          <div className="tw:flex tw:flex-col tw:gap-0.5">
            <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
              Vendor Master
            </h5>
            <nav className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:whitespace-nowrap">
              <a
                onClick={() => navigate("/dashboard")}
                className="tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
              >
                Dashboard
              </a>
              <span className="tw:text-gray-400">/</span>
              <span className="tw:text-gray-400 tw:font-semibold">Vendor Master</span>
            </nav>
          </div>
        </div>

        {/* Right: All controls – always one line, no scroll */}
        <div className="tw:flex tw:items-center tw:gap-2 tw:sm:gap-3 tw:shrink-0">
          {/* View Toggle – smaller on mobile */}
          <div className="tw:flex tw:items-center tw:gap-0.5 tw:p-0.5 tw:bg-gray-100 tw:dark:bg-gray-800 tw:rounded-md">
            {[
              { type: "grid", icon: LayoutGrid, label: "Grid View" },
              { type: "list", icon: List, label: "Vendor List" },
            ].map(({ type, icon: Icon, label }) => (
              <button
                key={type}
                onClick={() => setActiveTab(type === "grid" ? "grid" : "list")}
                title={label}
                className={cn(
                  "tw:p-1 tw:sm:p-1.5 tw:rounded tw:transition-all",
                  activeTab === type
                    ? "tw:bg-white tw:text-indigo-600 tw:shadow-sm tw:dark:bg-gray-50 tw:dark:text-indigo-400"
                    : "tw:text-gray-500 hover:tw:text-gray-700 tw:dark:hover:tw:text-gray-300"
                )}
              >
                <Icon className="tw:w-4 tw:h-4 tw:sm:w-4 tw:sm:h-4" />
              </button>
            ))}
          </div>

          {/* Month/Year Filter – only in list view */}
          {activeTab === "list" && (
            <div className="tw:relative" ref={listFilterRef}>
              <button
                onClick={() => setIsListFilterOpen(!isListFilterOpen)}
                className="tw:flex tw:items-center tw:gap-1.5 tw:h-8 tw:px-2.5 tw:py-1.5 tw:rounded-md tw:bg-gray-100 tw:dark:bg-gray-800 tw:text-xs tw:sm:text-sm tw:font-medium tw:text-gray-700 tw:dark:text-gray-300 tw:hover:bg-gray-200 tw:dark:hover:bg-gray-700 tw:transition-colors tw:whitespace-nowrap"
              >
                <Calendar className="tw:w-3.5 tw:h-3.5 tw:sm:w-4 tw:sm:h-4" />

                <span className="tw:hidden tw:lg:inline">
                  {" "}
                  {currentListFilterLabel}{" "}
                </span>
                {/* Short text: visible on sm and below (xs → sm → md) */}
                <span className="tw:inline tw:lg:hidden">
                  {currentListFilterLabel}
                </span>

                <ChevronDown
                  className={cn(
                    "tw:w-3.5 tw:h-3.5 tw:sm:w-4 tw:sm:h-4 tw:transition-transform",
                    isListFilterOpen && "tw:rotate-180"
                  )}
                />
              </button>
              {/* FIX: Wrapped in AnimatePresence for smooth exit on clear/close */}
              <AnimatePresence>
                {isListFilterOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ duration: 0.15 }}
                    className="tw:absolute tw:left-0 tw:lg:right-0 tw:top-full tw:mt-2 tw:w-62 tw:p-4 tw:rounded-lg tw:shadow-xl tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:z-50"
                  >
                    {/* dropdown content – unchanged */}
                    <div className="tw:grid tw:grid-cols-4 tw:gap-2 tw:mb-4">
                      {monthNames.map((month, i) => (
                        // FIX: Always close on month select
                        <button
                          key={i + 1}
                          onClick={() => {
                            setListSelectedMonth(i + 1);
                            setIsListFilterOpen(false); // Always close now—no 'if'!
                          }}
                          className={cn(
                            "tw:py-2 tw:rounded tw:text-sm tw:font-medium",
                            listSelectedMonth === i + 1
                              ? "tw:bg-blue-600 tw:text-white"
                              : "tw:bg-gray-100 hover:tw:bg-gray-200 tw:dark:bg-gray-800 tw:dark:hover:bg-gray-700"
                          )}
                        >
                          {month}
                        </button>
                      ))}
                    </div>
                    <select
                      value={listSelectedYear ?? new Date().getFullYear()} // NEW: Fallback for visual
                      // FIX: Always close on year change
                      onChange={(e) => {
                        const newYear = Number(e.target.value);
                        setListSelectedYear(newYear || null);
                        setIsListFilterOpen(false); // Always close now—no 'if'!
                      }}
                      className="tw:w-full tw:h-10 tw:px-3 tw:rounded-md tw:border tw:border-gray-300 tw:bg-gray-50 tw:text-sm tw:dark:bg-gray-800 tw:dark:border-gray-700"
                    >
                      {years.map((y) => (
                        <option key={y} value={y}>
                          {y}
                        </option>
                      ))}
                    </select>
                    {/* FIX: Now uses the new handler—condition checks !== null for truthy */}
                    {(listSelectedMonth !== null ||
                      listSelectedYear !== null) && (
                      <button
                        onClick={handleClearListFilter}
                        className="tw:w-full tw:mt-3 tw:h-9 tw:rounded-md tw:text-sm tw:font-medium tw:text-red-600 tw:border tw:border-red-300 hover:tw:bg-red-50 tw:transition-colors tw:dark:border-red-600 tw:dark:hover:bg-red-900/20"
                      >
                        Clear Filter
                      </button>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          {/* Add Vendor Button – compact on mobile */}
          <button
            onClick={() => {
              if (!canCreate) {
                return toast.warning(
                  "You don't have permission to Create Vendor."
                );
              }
              setActiveTab("form");
            }}
            className="tw:inline-flex tw:items-center tw:gap-1.5 tw:h-8 tw:px-3 tw:rounded-md tw:bg-blue-600 tw:hover:bg-blue-700 tw:text-white tw:text-xs tw:sm:text-sm tw:font-medium tw:transition-colors tw:whitespace-nowrap"
          >
            <UserPlus className="tw:w-3.5 tw:h-3.5 tw:sm:w-4 tw:sm:h-4 tw:shrink-0" />
            <span className="tw:hidden tw:lg:inline">Add Vendor</span>

            {/* Short text: visible on sm and below (xs → sm → md) */}
            <span className="tw:inline tw:lg:hidden">Add</span>
          </button>
        </div>
      </div>
      {/* FORM VIEW */}
      {activeTab === "form" && (
        <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
          <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
            <CardTitle className="tw:text-lg tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5">
              Create Vendor
            </CardTitle>
          </CardHeader>
          <CardContent className="tw:mt-4">
            <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-4 tw:text-sm">
              <div>
                <Label
                  htmlFor="company_name"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Company Name <span className="text-danger">*</span>
                </Label>
                <Input
                  id="company_name"
                  name="companyName"
                  type="text"
                  required
                  maxLength={45}
                  placeholder="Enter company name"
                  value={newVendor.companyName}
                  onChange={handleNewVendorChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>
              <div>
                <Label
                  htmlFor="gst"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  GST Number
                </Label>
                <Input
                  id="gst"
                  name="gst"
                  type="text"
                  maxLength={15}
                  placeholder="e.g. 27AABCU9603R1ZN"
                  value={newVendor.gst}
                  onChange={handleGstChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
                {gstError && (
                  <p className="tw:mt-1 tw:text-xs tw:text-red-600 font-medium">
                    {gstError}
                  </p>
                )}
                {gstValid && !gstError && newVendor.gst && (
                  <p className="tw:mt-1 tw:text-xs tw:text-green-600">
                    Valid GST Number
                  </p>
                )}
              </div>
              <div>
                <Label
                  htmlFor="email"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Email <span className="text-danger">*</span>
                </Label>
                <div className="tw-relative">
                  <Input
                    id="email"
                    name="email"
                    type="email"
                    required
                    maxLength={45}
                    placeholder="Enter email"
                    value={newVendor.email}
                    onChange={handleNewVendorChange}
                    className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  />

                  {emailError && (
                    <p className="tw-mt-1 tw-text-xs tw:text-red-600 tw-font-medium">
                      {emailError}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <Label
                  htmlFor="contact_person"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Contact Person
                </Label>
                <Input
                  id="contact_person"
                  name="contactPerson"
                  type="text"
                  maxLength={45}
                  placeholder="Enter Contact Person"
                  value={newVendor.contactPerson}
                  onChange={handleNewVendorChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>

              <div>
                <Label
                  htmlFor="phone_number"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Contact Number <span className="text-danger">*</span>
                </Label>
                <Input
                  id="phone_number"
                  name="phoneNumber"
                  type="number"
                  placeholder="Enter contact number"
                  value={newVendor.phoneNumber}
                  onChange={handlePhoneChange} // ← custom handler
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>
              <div>
                <Label
                  htmlFor="company_website"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Company Website
                </Label>
                <Input
                  id="company_website"
                  name="companyWebsite"
                  type="text"
                  maxLength={100}
                  placeholder="Enter company website"
                  value={newVendor.companyWebsite}
                  onChange={handleNewVendorChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>
              <div>
                <Label
                  htmlFor="company_address"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Company Address
                </Label>
                <textarea
                  id="company_address"
                  name="companyAddress"
                  rows={3}
                  maxLength={200}
                  placeholder="Enter company address"
                  value={newVendor.companyAddress}
                  onChange={handleNewVendorChange}
                  className="tw:mt-2 tw:w-full tw:text-xs tw:font-semibold tw:placeholder-gray-400 tw:border tw:border-gray-300  tw:px-3 tw:py-2 tw:resize-none tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition-all"
                />
              </div>

              <div className="tw:flex tw:items-center tw:gap-3">
                <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm">
                  Active <span className="text-danger">*</span>
                </Label>
                <button
                  type="button"
                  onClick={toggleNewStatus}
                  className="tw:flex tw:items-center tw:justify-center tw:w-9 tw:h-9 tw:rounded-full tw:transition tw:duration-200 tw:border tw:border-gray-500 tw:hover:scale-105 tw:dark:border-gray-600"
                >
                  {newVendor.status === "Active" ? (
                    <CircleCheck className="tw:text-green-600 tw:w-6 tw:h-6" />
                  ) : (
                    <CircleX className="tw:text-gray-400 tw:w-6 tw:h-6" />
                  )}
                </button>
              </div>
            </div>
            <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end">
              <button
                onClick={() => {
                  setNewVendor({
                    companyName: "",
                    contactPerson: "",
                    email: "",
                    phoneNumber: "",
                    gst: "",
                    status: "Active",
                    companyAddress: "",
                    companyWebsite: "",
                  });
                  setGstError("");
                  setGstValid(false);
                  setEmailError("");
                }}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50"
              >
                Reset
              </button>
              <button
                onClick={() => setActiveTab("list")}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
              >
                Cancel
              </button>
              <button
                disabled={
                  (newVendor.gst !== "" && (gstError !== "" || !gstValid)) ||
                  !newVendor.email ||
                  !!emailError ||
                  isEmailValid === false
                }
                onClick={handleCreateVendor}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all tw:disabled:opacity-50 tw:disabled:cursor-not-allowed"
              >
                Save
              </button>
            </div>
          </CardContent>
        </Card>
      )}

      {/* GRID VIEW */}
      {activeTab === "grid" && (
        <>
          <div className="tw:w-full tw:mb-10">
            <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-4 tw:gap-4 tw:items-center ">
              <div className="tw:col-span-2 tw:lg:col-span-3">
                <label className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-1 tw:block">
                  Search
                </label>
                <div className="tw:relative">
                  <input
                    type="text"
                    placeholder="Search..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="tw:w-full tw:h-10 tw:pl-10 tw:pr-4 tw:border tw:border-gray-300 tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:rounded-lg tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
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
              <div
                className="tw:col-span-2 tw:lg:col-span-1 tw:relative"
                ref={monthYearFilterRef}
              >
                <label className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-1 tw:block">
                  Filter by Date
                </label>
                <button
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className={cn(
                    "tw:flex tw:items-center tw:justify-between tw:w-full tw:h-10 tw:gap-2 tw:rounded-lg tw:px-3 tw:py-2 tw:text-sm tw:font-medium  tw:border tw:border-gray-300 tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  )}
                >
                  <span>{currentFilterLabel}</span>
                  <ChevronDown
                    className={cn("tw:h-4 tw:w-4 tw:transition-transform", {
                      "tw:rotate-180": isFilterOpen,
                    })}
                  />
                </button>
                <AnimatePresence>
                  {isFilterOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.15 }}
                      className="tw:absolute tw:top-full tw:mt-2 tw:right-0 tw:w-80 tw:rounded-lg tw:border tw:border-gray-300 tw:p-5 tw:shadow-xl tw:bg-white tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:z-20"
                    >
                      <div className="tw:mb-5">
                        <h4 className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-2">
                          Select Month
                        </h4>
                        <div className="tw:grid tw:grid-cols-3 tw:gap-2">
                          {monthNames.map((m, i) => (
                            <button
                              key={i}
                              onClick={() => handleMonthSelect(i)}
                              className={cn(
                                "tw:rounded-lg tw:px-3 tw:py-2 tw:text-sm tw:font-medium tw:transition-colors",
                                selectedMonth === i + 1
                                  ? "tw:bg-indigo-600 tw:text-white hover:tw:bg-indigo-700"
                                  : "tw:bg-gray-100 hover:tw:bg-gray-200 tw:dark:bg-gray-700 tw:dark:hover:bg-gray-600 tw:text-gray-700 tw:dark:text-gray-300"
                              )}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div className="tw:mb-5">
                        <h4 className="tw:text-xs tw:font-medium tw:text-gray-600 tw:dark:text-gray-400 tw:mb-2">
                          Select Year
                        </h4>
                        <select
                          value={selectedYear || ""}
                          onChange={(e) =>
                            handleYearSelect(Number(e.target.value))
                          }
                          className="tw:w-full tw:h-10 tw:rounded-lg tw:border tw:border-gray-300 tw:px-3 tw:text-sm tw:bg-white tw:dark:bg-gray-700 tw:dark:border-gray-600 tw:dark:text-gray-300 focus:tw:outline-none focus:tw:ring-2 focus:tw:ring-indigo-500"
                        >
                          <option value="" disabled>
                            Select Year
                          </option>
                          {years.map((y) => (
                            <option key={y} value={y}>
                              {y}
                            </option>
                          ))}
                        </select>
                      </div>
                      {(selectedMonth || selectedYear) && (
                        <button
                          onClick={handleClearFilter}
                          className="tw:w-full tw:h-10 tw:rounded-lg tw:text-sm tw:font-medium tw:text-red-600 tw:border tw:border-red-300 hover:tw:bg-red-50 tw:transition tw:dark:hover:bg-red-900/20"
                        >
                          Clear Filter
                        </button>
                      )}
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>

          <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-3 tw:gap-5">
            {gridFilteredVendors.slice(0, visibleCount).map((v) => (
              <motion.div
                key={v.vendor_id}
                whileHover={{ y: -4, scale: 1.02 }}
                transition={{ duration: 0.15 }}
              >
                <Card className="tw:bg-white tw:h-80 hide-scrollbar tw:overflow-scroll  tw:rounded-2xl tw:shadow-md tw:hover:shadow-xl tw:transition tw:dark:bg-gray-900 tw:px-6 tw:pt-6 tw:pb-4  tw:border tw:border-gray-100 tw:dark:border-gray-800">
                  <CardContent>
                    <div className="tw:flex tw:justify-between tw:items-start">
                      <div className="tw:w-16 tw:h-16 tw:bg-indigo-100 tw:rounded-2xl tw:flex tw:items-center tw:justify-center tw:shadow-inner">
                        <Building2 className="tw:text-indigo-600 tw:w-8 tw:h-8" />
                      </div>
                      <div className="tw:flex tw:gap-3">
                        <button
                          onClick={() => openDrawer(v, "view")}
                          className="tw:p-1 tw:text-gray-600 hover:tw:text-blue-600 tw:transition"
                          title="view"
                        >
                          <Eye className="tw:w-4 tw:h-4" />
                        </button>

                        <CustomPopover
                          placement="bottom"
                          openOn="hover"
                          trigger={
                            <button
                              onClick={() => {
                                if (!canUpdate) {
                                  return toast.warning(
                                    "You don't have permission to Edit Vendor"
                                  );
                                }
                                openDrawer(v, "edit");
                              }}
                              className="tw:p-1 tw:text-gray-600 hover:tw:text-indigo-600 tw:transition"
                            >
                              <Edit className="tw:w-4 tw:h-4" />
                            </button>
                          }
                        >
                          <span>Edit</span>
                        </CustomPopover>
                        <CustomPopover
                          placement="bottom"
                          openOn="hover"
                          trigger={
                            <button
                              onClick={() => {
                                if (!canDelete) {
                                  return toast.warning(
                                    "You don't have permission to Delete Vendor"
                                  );
                                }
                                openDeleteModal(v.vendor_id, false);
                              }}
                              className="tw:p-1 tw:text-gray-600 hover:tw:text-red-600 tw:transition"
                            >
                              <Trash2 className="tw:w-4 tw:h-4" />
                            </button>
                          }
                        >
                          <span>Delete</span>
                        </CustomPopover>
                      </div>
                    </div>
                    <h3 className="tw:mt-4 tw:text-lg tw:text-gray-700 tw:font-bold tw:truncate">
                      {v.company_name}
                    </h3>
                    <p className="tw:text-sm tw:text-gray-700 tw:font-semibold tw:truncate">
                      {v.contact_person}
                    </p>
                    <div className="tw:mt-3 tw:space-y-1 tw:text-sm">
                      <div className="tw:flex tw:items-center tw:text-gray-700 tw:font-semibold tw:gap-2 tw:truncate">
                        <Mail className="tw:w-4 tw:h-4" /> {v.email_address}
                      </div>
                      <div className="tw:flex tw:items-center tw:text-gray-700 tw:font-semibold tw:gap-2 tw:truncate">
                        <Phone className="tw:w-4 tw:h-4" /> {v.phone_number}
                      </div>
                      <div className="tw:flex tw:items-center tw:text-gray-700 tw:font-semibold tw:gap-2 tw:truncate">
                        <GlobeIcon className="tw:w-4 tw:h-4" />{" "}
                        {v.company_website || "-"}
                      </div>
                      <div className="tw:flex tw:items-center tw:text-gray-700 tw:font-semibold tw:gap-2 tw:truncate">
                        <HomeIcon className="tw:w-4 tw:h-4" />{" "}
                        {v.company_address || "-"}
                      </div>
                      <span
                        className={cn(
                          "tw:mt-2 tw:inline-block tw:px-3 tw:py-1 tw:text-xs tw:rounded-full tw:font-medium",
                          v.status
                            ? "tw:bg-green-100 tw:text-green-700"
                            : "tw:bg-red-100 tw:text-red-700"
                        )}
                      >
                        {v.status ? "Active" : "Inactive"}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
          {visibleCount < gridFilteredVendors.length && (
            <div className="tw:text-center tw:mt-8">
              <button
                onClick={() => setVisibleCount((prev) => prev + 9)}
                className="tw:bg-blue-600 tw:text-white tw:px-5 tw:py-2.5 tw:rounded-lg tw:shadow hover:tw:bg-blue-700 tw:transition"
              >
                <RefreshCw className="tw:w-4 tw:h-4 tw:inline tw:mr-2" /> Load
                More
              </button>
            </div>
          )}
        </>
      )}

      {/* LIST VIEW WITH REAL STATS */}
      {activeTab === "list" && (
        <div>
          {/* REAL STATS FROM API */}
          <AnimatePresence>
            <motion.div
              initial={{ opacity: 0, y: 40 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.5 }}
              className="tw:grid tw:gap-4 tw:md:grid-cols-2 tw:lg:grid-cols-4"
            >
              {isLoading ? (
                <>
                  {[...Array(4)].map((_, i) => (
                    <div
                      key={i}
                      className="tw:bg-white tw:dark:bg-gray-900 tw:rounded-lg tw:shadow-md tw:p-6 tw:flex tw:items-center tw:justify-between tw:animate-pulse"
                    >
                      <div>
                        <div className="tw:h-4 tw:bg-gray-200 tw:rounded tw Evidence:w-24 tw:mb-2 dark:tw:bg-gray-700" />
                        <div className="tw:h-8 tw:bg-gray-300 tw:rounded tw:w-16 dark:tw:bg-gray-600" />
                      </div>
                      <div className="tw:w-12 tw:h-12 tw:bg-gray-200 tw:rounded-full dark:tw:bg-gray-700" />
                    </div>
                  ))}
                </>
              ) : statsError ? (
                <div className="tw:col-span-full tw:text-center tw:py-10 tw:text-red-600 tw:text-lg tw:font-medium">
                  Failed to load vendor statistics
                </div>
              ) : (
                <>
                  {[
                    {
                      title: "Total Vendors",
                      value: stats?.total ?? 0,
                      icon: Users,
                      bg: "tw:bg-gray-100 tw:dark:bg-gray-800",
                      color: "tw:text-gray-700 tw:dark:text-gray-300",
                    },
                    {
                      title: "Active Vendors",
                      value: stats?.active ?? 0,
                      icon: Users,
                      bg: "tw:bg-green-100 tw:dark:bg-green-900/30",
                      color: "tw:text-green-600 tw:dark:text-green-400",
                    },
                    {
                      title: "Inactive Vendors",
                      value: stats?.inactive ?? 0,
                      icon: Users,
                      bg: "tw:bg-orange-100 tw:dark:bg-orange-900/30",
                      color: "tw:text-orange-600 tw:dark:text-orange-400",
                    },
                    {
                      title: "New This Month",
                      value: stats?.new_join ?? 0,
                      icon: Users,
                      bg: "tw:bg-blue-100 tw:dark:bg-blue-900/30",
                      color: "tw:text-blue-600 tw:dark:text-blue-400",
                    },
                  ].map((stat, index) => {
                    const Icon = stat.icon;
                    return (
                      <motion.div
                        key={stat.title}
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 * index }}
                      >
                        <Card className="tw:bg-white tw:dark:bg-gray-900 tw:rounded-lg tw:shadow-md tw:p-6 tw:flex tw:items-center tw:justify-between tw:hover:shadow-indigo-700/30 tw:transition-shadow">
                          <div>
                            <CardTitle className="tw:text-sm tw:text-gray-500 tw:font-semibold tw:dark:text-gray-100">
                              {stat.title}
                            </CardTitle>
                            <CardContent className="tw:p-0 tw:text-2xl tw:font-bold tw:text-gray-800 tw:dark:text-gray-100">
                              {stat.value.toLocaleString()}
                            </CardContent>
                          </div>
                          <div
                            className={cn("tw:p-4 tw:rounded-full", stat.bg)}
                          >
                            <Icon className={cn("tw:w-4 tw:h-4", stat.color)} />
                          </div>
                        </Card>
                      </motion.div>
                    );
                  })}
                </>
              )}
            </motion.div>
          </AnimatePresence>
          {/* FILTER BAR - FULLY ANIMATED */}
          <motion.div
            className="tw:mb-6 tw:mt-5"
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
          >
            <div>
              <div className="tw:grid tw:grid-cols-1 tw:sm:grid-cols-2 tw:lg:grid-cols-5 tw:gap-4">
                {/* Search */}
                <div className="tw:col-span-1 tw:sm:col-span-2 tw:lg:col-span-2">
                  <div className="tw:relative">
                    <input
                      id="list-search"
                      type="text"
                      placeholder="e.g., name..."
                      value={searchTerm}
                      onChange={(e) => setSearchTerm(e.target.value)}
                      className="tw:w-full tw:h-10 tw:pl-10 tw:pr-4 tw:border tw:border-gray-300 tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                      aria-label="Search vendors"
                    />
                    <svg
                      className="tw:absolute tw:left-3 tw:top-3 tw:h-4 tw:w-4 tw:text-gray-400"
                      fill="none"
                      stroke="currentColor"
                      viewBox="0 0 24 24"
                      aria-hidden="true"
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

                {/* Company Multi-Select */}
                <div
                  className="tw:col-span-1 tw:lg:col-span-1 tw:relative"
                  ref={companyDropdownRef}
                >
                  <button
                    id="company-filter"
                    onClick={() => setOpenCompany(!openCompany)}
                    aria-expanded={openCompany}
                    aria-haspopup="listbox"
                    className="tw:w-full tw:h-10 tw:pl-3 tw:pr-10 tw:rounded-lg tw:border tw:border-gray-300 tw:bg-white tw:text-left tw:text-sm tw:font-medium tw:text-gray-700 tw:flex tw:items-center tw:justify-between tw:truncate tw:hover:bg-gray-50 focus:tw:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition-all tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-gray-300 tw:dark:hover:bg-gray-700"
                  >
                    <span className="tw:truncate">
                      {selectedCompanies.length === 0
                        ? "Select Company"
                        : selectedCompanies.length === 1
                        ? selectedCompanies[0].company_name
                        : `${selectedCompanies.length} selected`}
                    </span>
                    <ChevronDown
                      className={cn(
                        "tw:absolute tw:right-3 tw:h-4 tw:w-4 tw:text-gray-400 tw:transition-transform tw:duration-200",
                        openCompany && "tw:rotate-180"
                      )}
                      aria-hidden="true"
                    />
                  </button>
                  <AnimatePresence>
                    {openCompany && (
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.95 }}
                        transition={{ duration: 0.15, ease: "easeOut" }}
                        className="tw:absolute tw:top-full tw:left-0 tw:right-0 tw:mt-2 tw:max-h-60 tw:overflow-auto tw:rounded-lg tw:border tw:border-gray-300 tw:bg-white tw:shadow-xl tw:z-50 tw:dark:bg-gray-800 tw:dark:border-gray-600"
                        role="listbox"
                        aria-label="Company selection"
                      >
                        {companiesForDropdown.map((c) => {
                          // NEW: Filtered to match month/year
                          const checked = selectedCompanies.some(
                            (s) => s.vendor_id === c.vendor_id
                          );
                          const id = `company-${c.vendor_id}`;
                          return (
                            <label
                              key={c.vendor_id}
                              htmlFor={id}
                              className="tw:flex tw:items-center tw:px-3 tw:py-2 tw:hover:bg-gray-50 tw:cursor-pointer tw:transition-colors tw:dark:hover:bg-gray-700"
                              role="option"
                              aria-selected={checked}
                            >
                              <input
                                id={id}
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleCompany(c)}
                                className="tw:mr-2 tw:h-4 tw:w-4 tw:text-indigo-600 tw:rounded tw:border-gray-300 focus:tw:ring-2 focus:tw:ring-indigo-500 tw:dark:checked:bg-indigo-500"
                                aria-label={`Select ${c.company_name}`}
                              />
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">
                                {c.company_name}
                              </span>
                            </label>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Status Dropdown - ANIMATED */}
                <div
                  className="tw:col-span-1 tw:lg:col-span-1 tw:relative"
                  ref={statusDropdownRef}
                >
                  <button
                    id="status-filter"
                    onClick={() => setOpenStatus(!openStatus)}
                    aria-expanded={openStatus}
                    aria-haspopup="listbox"
                    className="tw:w-full tw:h-10 tw:pl-3 tw:pr-10 tw:rounded-lg tw:border tw:border-gray-300 tw:bg-white tw:text-left tw:text-sm tw:font-medium tw:text-gray-700 tw:flex tw:items-center tw:justify-between tw:truncate hover:tw:bg-gray-50 focus:tw:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition-all tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-gray-300 tw:dark:hover:bg-gray-700"
                  >
                    <span className="tw:truncate">
                      {selectedStatus === "all"
                        ? "All Status"
                        : selectedStatus === "active"
                        ? "Active"
                        : "Inactive"}
                    </span>
                    <ChevronDown
                      className={cn(
                        "tw:absolute tw:right-3 tw:h-4 tw:w-4 tw:text-gray-400 tw:transition-transform tw:duration-200",
                        openStatus && "tw:rotate-180"
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence>
                    {openStatus && (
                      <motion.div
                        initial={{ opacity: 0, y: -8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: -8, scale: 0.95 }}
                        transition={{ duration: 0.15, ease: "easeOut" }}
                        className="tw:absolute tw:top-full tw:left-0 tw:right-0 tw:mt-2 tw:rounded-lg tw:border tw:border-gray-300 tw:bg-white tw:shadow-xl tw:z-50 tw:dark:bg-gray-800 tw:dark:border-gray-600"
                        role="listbox"
                        aria-label="Status selection"
                      >
                        {[
                          { value: "all", label: "All Status" },
                          { value: "active", label: "Active" },
                          { value: "inactive", label: "Inactive" },
                        ].map((option) => {
                          const isSelected = selectedStatus === option.value;
                          return (
                            <button
                              key={option.value}
                              onClick={() => {
                                setSelectedStatus(option.value as any);
                                setOpenStatus(false);
                              }}
                              className={cn(
                                "tw:w-full tw:px-3 tw:py-2 tw:text-left tw:text-sm tw:font-medium tw:transition-colors",
                                isSelected
                                  ? "tw:bg-indigo-600 tw:text-white"
                                  : "tw:text-gray-700 hover:tw:bg-gray-50 tw:dark:text-gray-300 tw:dark:hover:bg-gray-700"
                              )}
                              role="option"
                              aria-selected={isSelected}
                            >
                              {option.label}
                            </button>
                          );
                        })}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>

                {/* Date */}
                <div className="tw:col-span-1 tw:lg:col-span-1">
                  <div className="tw:relative">
                    <input
                      id="date-filter"
                      type="date"
                      value={date}
                      onChange={(e) => setDate(e.target.value)}
                      className="tw:w-full tw:h-10 tw:pl-10 tw:pr-3 tw:border tw:border-gray-300 tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                      aria-label="Filter by creation date"
                    />
                  </div>
                </div>
              </div>
            </div>
          </motion.div>

          {/* Table */}
          <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
            <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
              <div className="tw:flex tw:items-center tw:justify-between">
                <div className="tw:flex tw:items-center tw:gap-2">
                  <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                    All Vendors ({gridFilteredVendors.length})
                  </CardTitle>
                </div>
                {/* 🌟 BULK DELETE FEATURE: Delete Selected Button */}
                <div className="tw:pr-4 tw:py-3.5 ">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDeleteClick}
                    disabled={selectedVendorIds.length === 0}
                    className={
                      "tw:text-xs tw:h-7 tw:px-3 tw:flex tw:items-center tw:gap-1 tw:rounded-md " +
                      "tw:bg-red-500 hover:tw:bg-red-600 tw:text-white " +
                      "tw:disabled:bg-red-300 disabled:tw:cursor-not-allowed disabled:tw:opacity-70"
                    }
                  >
                    <Trash2 className="tw:h-3.5 tw:w-3.5" />
                    Delete Selected ({selectedVendorIds.length})
                  </Button>
                </div>
              </div>
            </CardHeader>
            <CardContent className="tw:mt-0 tw:overflow-x-auto hide-scrollbar">
              <Table className="tw:w-full tw:min-w-[1550px] tw:table-fixed">
                <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                  <TableRow>
                    {/* <TableHead className="row-header tw:px-4">
                      Profile
                    </TableHead> */}

                    {/* 🌟 BULK DELETE FEATURE: Checkbox Header (using approx width to integrate) */}
                    <TableHead className="row-header tw:w-[50px] tw:px-4">
                      {/* Placeholder/simple checkbox logic if CustomCheckbox is unavailable */}
                      <input
                        type="checkbox"
                        checked={allVisibleSelected}
                        onChange={(e) => handleSelectAll(e.target.checked)}
                        // Simple class to mimic indeterminate style if needed
                        className={cn(
                          "tw:w-4 tw:h-4 tw:border-gray-400",
                          someVisibleSelected && "tw:opacity-50"
                        )}
                      />
                    </TableHead>

                    <TableHead
                      onClick={() => toggleSort("company")}
                      className="row-header tw:px-4 tw:cursor-pointer tw:select-none hover:tw:bg-gray-200 tw:dark:hover:bg-gray-600 tw:transition"
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Company
                        {sortKey !== "company" ? (
                          <span className="tw:ml-2 tw:text-gray-400">↕</span>
                        ) : (
                          <span className="tw:ml-2 tw:text-indigo-600 tw:font-bold">
                            {sortOrder === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </div>
                    </TableHead>

                    <TableHead
                      onClick={() => toggleSort("contact")}
                      className="row-header tw:cursor-pointer tw:select-none hover:tw:bg-gray-200 tw:dark:hover:bg-gray-600 tw:transition"
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Contact
                        {sortKey !== "contact" ? (
                          <span className="tw:ml-2 tw:text-gray-400">↕</span>
                        ) : (
                          <span className="tw:ml-2 tw:text-indigo-600 tw:font-bold">
                            {sortOrder === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </div>
                    </TableHead>

                    <TableHead
                      onClick={() => toggleSort("email")}
                      className="row-header tw:cursor-pointer tw:select-none hover:tw:bg-gray-200 tw:dark:hover:bg-gray-600 tw:transition"
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Email
                        {sortKey !== "email" ? (
                          <span className="tw:ml-2 tw:text-gray-400">↕</span>
                        ) : (
                          <span className="tw:ml-2 tw:text-indigo-600 tw:font-bold">
                            {sortOrder === "asc" ? "↑" : "↓"}
                          </span>
                        )}
                      </div>
                    </TableHead>

                    <TableHead className="row-header">Phone</TableHead>
                    <TableHead className="row-header">
                      Company Website
                    </TableHead>
                    <TableHead className="row-header">
                      Company Address
                    </TableHead>
                    <TableHead className="row-header">GST</TableHead>
                    <TableHead className="row-header">Status</TableHead>
                    <TableHead className="row-header">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {isLoading ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan}
                        className="tw:text-center tw:text-gray-500 tw:dark:text-gray-100 tw:py-4"
                      >
                        <BarsLoader />
                      </TableCell>
                    </TableRow>
                  ) : paginatedVendors.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan} // adjust if you add/remove columns (currently 10 columns)
                        className="tw:text-center tw:text-gray-500 tw:py-8"
                      >
                        No vendors found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    paginatedVendors.map((v) => (
                      <TableRow
                        key={v.vendor_id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:bg-white tw:dark:hover:text-gray-900 tw:transition"
                      >
                        {/* <TableCell>
                          <div className="tw:w-10 tw:h-10 tw:rounded-full tw:bg-indigo-100 tw:flex tw:items-center tw:justify-center tw:text-indigo-700 tw:font-bold">
                            {v.company_name[0]}
                          </div>
                        </TableCell> */}

                        {/* 🌟 BULK DELETE FEATURE: Individual Row Checkbox */}
                        <TableCell className="tw:py-4 tw:px-4">
                          <input
                            type="checkbox"
                            checked={selectedVendorIds.includes(v.vendor_id)}
                            onChange={(e) =>
                              handleSelectRow(v.vendor_id, e.target.checked)
                            }
                            className="tw:w-4 tw:h-4 tw:border-gray-400"
                          />
                        </TableCell>

                        <TableCell className="tw:py-4 tw:px-4 tw:truncate">
                          <div className="tw:group">
                            <span>{v.company_name}</span>

                            {/* Full name tooltip on hover */}
                            {v.company_name.length > 25 && (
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
                                {v.company_name}
                              </motion.div>
                            )}
                          </div>
                        </TableCell>

                        <TableCell className="tw:truncate">
                          {v.contact_person || "-"}
                        </TableCell>
                        <TableCell className="tw:text-indigo-600 tw:truncate">
                          {v.email_address}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {v.phone_number}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {v.company_website || "-"}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {v.company_address || "-"}
                        </TableCell>
                        <TableCell className="tw:font-mono tw:truncate">
                          {v.GSTIN || "-"}
                        </TableCell>

                        <TableCell>
                          <span
                            className={cn(
                              "tw:px-2 tw:py-1 tw:rounded-full tw:text-xs tw:font-medium tw:truncate",
                              v.status
                                ? "tw:bg-green-100 tw:text-green-800"
                                : "tw:bg-red-100 tw:text-red-800"
                            )}
                          >
                            {v.status ? "Active" : "Inactive"}
                          </span>
                        </TableCell>

                        <TableCell className="tw:text-right">
                          <div className="tw:flex tw:justify tw:gap-2">
                            <button
                              onClick={() => {
                                if (!canUpdate) {
                                  return toast.warning(
                                    "You don't have permission to Edit Vendor."
                                  );
                                }
                                openDrawer(v, "edit");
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
            </CardContent>
          </Card>

          {totalProducts > 0 && (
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
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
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
                {generatePageNumbers.map((page, idx) =>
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
        </div>
      )}

      {/* DRAWER - ENHANCED VISUALS */}
      <AnimatePresence>
        {drawerOpen && selectedVendor && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={closeDrawer}
              className="tw:fixed tw:inset-0 tw:h-screen tw:w-screen tw:bg-white/70  tw:z-40 tw:dark:bg-gray-900/70 tw:overscroll-contain"
              style={{ top: 0, left: 0, right: 0, bottom: 0 }}
            />

            {/* Drawer Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 320 }}
              className="tw:fixed tw:top-0 tw:right-0 tw:lg:w-[420px] tw:w-full  tw:h-full tw:bg-white/95 tw:backdrop-blur-md tw:shadow-2xl tw:z-50 tw:flex tw:flex-col tw:border-l tw:border-gray-200 tw:dark:bg-gray-900/95 tw:dark:border-gray-700"
            >
              {/* Header */}
              <div className="tw:flex tw:justify-between tw:items-center tw:px-6 tw:py-5 tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
                <h2 className="tw:text-xl tw:font-bold tw:text-gray-800 tw:dark:text-white">
                  {drawerMode === "view" ? "Vendor Details" : "Edit Vendor"}
                </h2>
                <motion.button
                  whileHover={{ scale: 1.1 }}
                  whileTap={{ scale: 0.95 }}
                  onClick={closeDrawer}
                  className="tw:p-1 tw:rounded-full hover:tw:bg-gray-100 tw:dark:hover:bg-gray-800 tw:transition"
                >
                  <X className="tw:w-5 tw:h-5 tw:text-gray-600 tw:dark:text-gray-400" />
                </motion.button>
              </div>

              {/* Scrollable Content */}
              <div className="tw:p-6 tw:overflow-y-auto tw:flex-1 tw:space-y-6">
                {/* Profile Header */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="tw:flex tw:items-center tw:gap-4 tw:pb-4 tw:border-b tw:border-gray-100 tw:dark:border-gray-800"
                >
                  <div className="tw:w-16  tw:h-16 tw:rounded-full tw:bg-gradient-to-br tw:from-indigo-500 tw:to-purple-600 tw:flex tw:items-center tw:justify-center tw:text-2xl tw:font-bold tw:text-white tw:shadow-lg">
                    {selectedVendor.company_name[0].toUpperCase()}
                  </div>
                  <div>
                    <h3 className="tw:text-lg tw:w-65 tw:truncate tw:font-bold tw:text-gray-900 tw:dark:text-white">
                      {selectedVendor.company_name}
                    </h3>
                    <p className="tw:text-sm tw:w-50 tw:truncate tw:text-gray-500 tw:dark:text-gray-400">
                      {selectedVendor.contact_person}
                    </p>
                  </div>
                </motion.div>

                {/* Content: View or Edit */}
                {drawerMode === "view" ? (
                  <div className="tw:space-y-5 tw:bg-gradient-to-br tw:from-gray-50/80 tw:to-gray-100/80 tw:p-6 tw:rounded-2xl tw:shadow-inner tw:dark:from-gray-800/50 tw:dark:to-gray-900/50">
                    {[
                      {
                        icon: Building2,
                        label: "Company",
                        value: selectedVendor.company_name,
                      },
                      {
                        icon: Contact,
                        label: "Contact",
                        value: selectedVendor.contact_person || "-",
                      },
                      {
                        icon: Mail,
                        label: "Email",
                        value: selectedVendor.email_address,
                      },
                      {
                        icon: Phone,
                        label: "Phone",
                        value: selectedVendor.phone_number,
                      },
                      {
                        icon: GlobeIcon,
                        label: "Website",
                        value: selectedVendor.company_website || "-",
                      },
                      {
                        icon: HomeIcon,
                        label: "Address",
                        value: selectedVendor.company_address || "-",
                      },
                      {
                        icon: FileText,
                        label: "GST",
                        value: selectedVendor.GSTIN || "-",
                      },
                    ].map((field, idx) => (
                      <motion.div
                        key={idx}
                        initial={{ opacity: 0, x: -20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: 0.15 + idx * 0.05 }}
                        className="tw:flex tw:items-center tw:gap-4"
                      >
                        <Label className="tw:w-40 tw:flex tw:items-center tw:gap-2 tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-300">
                          <field.icon className="tw:w-4 tw:h-4 tw:text-indigo-600 tw:dark:text-indigo-400" />
                          {field.label}
                        </Label>
                        <p className="tw:flex-1 tw:text-sm tw:font-medium tw:text-gray-900 tw:dark:text-gray-100 tw:truncate">
                          {field.value}
                        </p>
                      </motion.div>
                    ))}

                    {/* Status */}
                    <motion.div
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.5 }}
                      className="tw:flex tw:items-center tw:gap-4"
                    >
                      <Label className="tw:w-40 tw:text-sm tw:font-medium tw:text-gray-700 tw:dark:text-gray-300">
                        Status
                      </Label>
                      <span
                        className={cn(
                          "tw:px-3 tw:py-1.5 tw:rounded-full tw:text-xs tw:font-bold tw:shadow-sm",
                          selectedVendor.status
                            ? "tw:bg-green-100 tw:text-green-700"
                            : "tw:bg-red-100 tw:text-red-700"
                        )}
                      >
                        {selectedVendor.status ? "Active" : "Inactive"}
                      </span>
                    </motion.div>
                  </div>
                ) : (
                  /* EDIT MODE */
                  <div className="tw:space-y-5">
                    {/* ==== Company Name – Required (separate) ==== */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0 }}
                      className="tw:relative"
                    >
                      <Label className="tw:absolute tw:-top-2.5 tw:left-3 tw:px-1 tw:text-xs tw:font-medium tw:flex tw:items-center tw:gap-1 tw:bg-white tw:dark:bg-gray-900 tw:text-indigo-600 tw:dark:text-indigo-400">
                        <Building2 className="tw:inline tw:w-3 tw:h-3" />
                        Company Name <span className="tw:text-red-500">*</span>
                      </Label>
                      <Input
                        name="companyName"
                        type="text"
                        required
                        value={formData.companyName}
                        onChange={handleInputChange}
                        className="tw:h-12 tw:w-full tw:text-sm tw:border tw:border-gray-300 tw:rounded-xl tw:px-4 tw:pt-3 tw:pb-1 tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-indigo-500 tw:transition-all tw:duration-200 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-white"
                      />
                    </motion.div>

                    {/* ==== Email – Required (separate) ==== */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.05 }}
                      className="tw:relative"
                    >
                      <Label className="tw:absolute tw:-top-2.5 tw:left-3 tw:px-1 tw:text-xs tw:font-medium tw:flex tw:items-center tw:gap-1 tw:bg-white tw:dark:bg-gray-900 tw:text-indigo-600 tw:dark:text-indigo-400">
                        <Mail className="tw:inline tw:w-3 tw:h-3" />
                        Email <span className="tw:text-red-500">*</span>
                      </Label>
                      <Input
                        name="email"
                        type="email"
                        required
                        value={formData.email}
                        onChange={handleInputChange}
                        className="tw:h-12 tw:w-full tw:text-sm tw:border tw:border-gray-300 tw:rounded-xl tw:px-4 tw:pt-3 tw:pb-1 tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-indigo-500 tw:transition-all tw:duration-200 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-white"
                      />
                    </motion.div>

                    {/* ==== Phone Number – Required (already separate) ==== */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.1 }}
                      className="tw:relative"
                    >
                      <Label className="tw:absolute tw:-top-2.5 tw:left-3 tw:px-1 tw:text-xs tw:font-medium tw:flex tw:items-center tw:gap-1 tw:bg-white tw:dark:bg-gray-900 tw:text-indigo-600 tw:dark:text-indigo-400">
                        <Phone className="tw:inline tw:w-3 tw:h-3" />
                        Phone <span className="tw:text-red-500">*</span>
                      </Label>
                      <Input
                        name="phoneNumber"
                        type="text"
                        required
                        value={formData.phoneNumber}
                        onChange={handleEditPhoneChange}
                        placeholder="+91 98765 43210"
                        className="tw:h-12 tw:w-full tw:text-sm tw:border tw:border-gray-300 tw:rounded-xl tw:px-4 tw:pt-3 tw:pb-1 tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-indigo-500 tw:transition-all tw:duration-200 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-white"
                      />
                    </motion.div>

                    {/* ==== Remaining optional fields (loop) ==== */}
                    {[
                      {
                        icon: Contact,
                        name: "contactPerson",
                        label: "Contact Person",
                        type: "text",
                      },
                      {
                        icon: GlobeIcon,
                        name: "companyWebsite",
                        label: "Website",
                        type: "text",
                      },
                      {
                        icon: HomeIcon,
                        name: "companyAddress",
                        label: "Address",
                        type: "text",
                      },
                      {
                        icon: FileText,
                        name: "gst",
                        label: "GST",
                        type: "text",
                      },
                    ].map((field, idx) => (
                      <motion.div
                        key={field.name}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.15 + idx * 0.05 }}
                        className="tw:relative"
                      >
                        <Label className="tw:absolute tw:-top-2.5 tw:left-3 tw:px-1 tw:text-xs tw:font-medium tw:flex tw:items-center tw:gap-1 tw:bg-white tw:dark:bg-gray-900 tw:text-indigo-600 tw:dark:text-indigo-400">
                          <field.icon className="tw:inline tw:w-3 tw:h-3" />
                          {field.label}
                        </Label>
                        {/* ✅ SPECIAL CASE: GST FIELD USES VALIDATION INPUT */}
                        {field.name === "gst" ? (
                          <>
                            <Input
                              name="gst"
                              type="text"
                              maxLength={15}
                              placeholder="e.g. 27AABCU9603R1ZN"
                              value={formData.gst}
                              onChange={handleEditGstChange} // 🔥 VALIDATION APPLIED HERE
                              className="tw:h-12 tw:w-full tw:text-sm tw:border tw:border-gray-300 tw:rounded-xl tw:px-4 tw:pt-3 tw:pb-1 tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-indigo-500 tw:transition-all tw:duration-200 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-white"
                            />

                            {gstError && (
                              <p className="tw:mt-1 tw:text-xs tw:text-red-600 tw:font-medium">
                                {gstError}
                              </p>
                            )}

                            {gstValid && !gstError && formData.gst && (
                              <p className="tw:mt-1 tw:text-xs tw:text-green-600">
                                Valid GST Number
                              </p>
                            )}
                          </>
                        ) : (
                          /* ✅ DEFAULT INPUT FOR ALL OTHER FIELDS */
                          <Input
                            name={field.name}
                            type={field.type}
                            value={
                              formData[field.name as keyof typeof formData] ||
                              ""
                            }
                            onChange={handleInputChange}
                            className="tw:h-12 tw:w-full tw:text-sm tw:border tw:border-gray-300 tw:rounded-xl tw:px-4 tw:pt-3 tw:pb-1 tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-indigo-500 tw:transition-all tw:duration-200 tw:dark:bg-gray-800 tw:dark:border-gray-600 tw:dark:text-white"
                          />
                        )}
                      </motion.div>
                    ))}

                    {/* Status Toggle */}
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: 0.35 }}
                      className="tw:flex tw:items-center tw:gap-4"
                    >
                      <Label className="tw:w-40 tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-300">
                        Status
                      </Label>
                      <motion.button
                        whileHover={{ scale: 1.05 }}
                        whileTap={{ scale: 0.95 }}
                        onClick={toggleStatus}
                        className={cn(
                          "tw:w-12 tw:h-12 tw:rounded-full tw:border-2 tw:flex tw:items-center tw:justify-center tw:transition-all tw:duration-200",
                          formData.status === "Active"
                            ? "tw:bg-green-50 tw:dark:bg-green-900/20"
                            : "tw:border-red-500 tw:bg-red-50 tw:dark:bg-red-900/20"
                        )}
                      >
                        {formData.status === "Active" ? (
                          <CircleCheck className="tw:w-6 tw:h-6 tw:text-green-600" />
                        ) : (
                          <CircleX className="tw:w-6 tw:h-6 tw:text-red-600" />
                        )}
                      </motion.button>
                      <span className="tw:text-sm tw:font-medium tw:text-gray-700 tw:dark:text-gray-300">
                        {formData.status}
                      </span>
                    </motion.div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="tw:p-6 tw:border-t tw:bg-gradient-to-t tw:from-gray-50 tw:to-white tw:dark:from-gray-900 tw:dark:to-gray-900 tw:flex tw:gap-3">
                {drawerMode === "view" ? (
                  <motion.button
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => {
                      if (!canUpdate) {
                        return toast.warning(
                          "You don't have permission to Edit Vendor"
                        );
                      }
                      setDrawerMode("edit");
                    }}
                    className="tw:flex-1 btn btn-primary"
                  >
                    Edit Vendor
                  </motion.button>
                ) : (
                  <>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={handleUpdate}
                      className="tw:flex-1 btn btn-primary "
                    >
                      Save Changes
                    </motion.button>
                    <motion.button
                      whileHover={{ scale: 1.02 }}
                      whileTap={{ scale: 0.98 }}
                      onClick={closeDrawer}
                      className="tw:flex-1 btn btn-danger"
                    >
                      Cancel
                    </motion.button>
                  </>
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* DELETE MODAL */}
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

                  <h2 className="tw:text-lg tw:font-semibold tw:dark:text-gray-100">
                    {deleteModal.bulk ? "Bulk Delete Vendors" : "Delete Vendor"}
                  </h2>

                  <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">
                    Are you sure you want to delete this vendor?
                    <br className="tw:hidden md:tw:inline" />
                    <strong>
                      {deleteModal.bulk
                        ? `${selectedVendorIds.length} selected vendor${
                            selectedVendorIds.length > 1 ? "s" : ""
                          }`
                        : vendors.find((v) => v.vendor_id === deleteModal.id)
                            ?.company_name || "this vendor"}
                    </strong>
                    ? This action cannot be undone.
                  </p>

                  <div className="tw:flex tw:gap-3 tw:mt-4">
                    <Button
                      variant="outline"
                      onClick={closeDeleteModal}
                      className="btn btn-primary"
                    >
                      Cancel
                    </Button>
                    <Button
                      onClick={handleDelete}
                      variant="destructive"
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
};

export default Vendors;
