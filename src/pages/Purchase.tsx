// src/pages/PurchaseOrdersPage.tsx
import { useEffect, useMemo, useState, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Card, CardContent, CardHeader } from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Textarea } from "../components/ui/textarea";
import {
  Building2,
  Phone,
  Mail,
  Landmark,
  CalendarDays,
  LayoutGrid,
  PackagePlus,
  Contact,
  Trash2,
  ChevronDown,
  ListCheck,
  Calendar,
} from "lucide-react";
import PurchaseOrdersList from "./PurchaseList";
import PurchaseGrid from "./PurchaseGrid";
import { useAuthToken } from "../core/data/redux/hooks";
import { createPurchaseOrder } from "../api/purchaseOrder";
import { createPurchaseOrderItem } from "../api/purchaseOrderItems";
import { getVendors } from "../api/vendorMaster";
import { getVendorItems } from "../api/vendorItems";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import { useNavigate } from "react-router-dom";
import { useCan } from "../core/data/permission/useCan";
import { AppFooter } from "../components/ui/AppFooter";

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PurchaseOrdersPage() {
  const token = useAuthToken();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"add" | "list" | "grid">("list");
  const [step, setStep] = useState<"order-from" | "item-details">("order-from");

  const [isSaving, setIsSaving] = useState(false);

  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Purchases", "create");

  // ── Order Form Fields ─────────────────────────────────────
  const [orderDate, setOrderDate] = useState("");
  const [deliveryDate, setDeliveryDate] = useState("");
  const [companyId, setCompanyId] = useState("");
  const [paymentMethod, setPaymentMethod] = useState("");
  const [notes, setNotes] = useState("");
  const [intervalDays, setIntervalDays] = useState(0);

  // ── Items & Charges ───────────────────────────────────────
  const [items, setItems] = useState<any[]>([]);
  const [vendors, setVendors] = useState<any[]>([]);
  const [vendorItems, setVendorItems] = useState<any[]>([]);

  const [cgstRate, setCgstRate] = useState(0);
  const [sgstRate, setSgstRate] = useState(0);
  const [igstRate, setIgstRate] = useState(0);
  // GST RULE FLAGS
  // Rule 1: BOTH cgst & sgst > 0
  const bothCgstAndSgstEnabled = cgstRate > 0 && sgstRate > 0;

  // Rule 2: IGST > 0
  const igstEnabled = igstRate > 0;

  const [discount, setDiscount] = useState(0);
  const [freight, setFreight] = useState(0);
  const [insurance, setInsurance] = useState(0);
  const [serviceCharge, setServiceCharge] = useState(0);

  const [poId, setPoId] = useState<number | null>(null);

  // Dropdowns
  const [open, setOpen] = useState(false);
  const [openPayment, setOpenPayment] = useState(false);
  const [openProduct, setOpenProduct] = useState(false);

  // ── Month/Year Filter (Only visible in List View) ─────────────────────────────────────
  const today = new Date();
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const filterRef = useRef<HTMLDivElement>(null);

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
  const years = Array.from({ length: 6 }, (_, i) => today.getFullYear() - i);

  // Close filter on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (filterRef.current && !filterRef.current.contains(e.target as Node)) {
        setIsFilterOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Selected Vendor Info ─────────────────────────────────────
  const selectedCompany = useMemo(() => {
    const v = vendors.find((c) => String(c?.vendor_id) === String(companyId));
    if (!v) return null;
    return {
      contact: v?.contact_person ?? "",
      email: v?.email_address ?? "",
      phone: v?.phone_number ?? "",
      gstin: v?.GSTIN ?? "",
      name: v?.company_name ?? "",
    };
  }, [companyId, vendors]);

  // ── Calculations ─────────────────────────────────────
  const subTotal = useMemo(
    () => items.reduce((sum, i) => sum + i.qty * i.unitPrice, 0),
    [items]
  );
  const discountValue = useMemo(
    () => subTotal * (discount / 100),
    [subTotal, discount]
  );
  const taxableAmount = useMemo(
    () => subTotal - discountValue,
    [subTotal, discountValue]
  );
  const totalGstRate = useMemo(
    () => cgstRate + sgstRate + igstRate,
    [cgstRate, sgstRate, igstRate]
  );
  const totalGstAmount = useMemo(
    () => (taxableAmount * totalGstRate) / 100,
    [taxableAmount, totalGstRate]
  );
  const grandTotal = useMemo(
    () => taxableAmount + totalGstAmount,
    [taxableAmount, totalGstAmount]
  );

  // ── Load Vendors & Vendor Items ─────────────────────────────────────
  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const v = await getVendors(token);
        if (Array.isArray(v)) setVendors(v);
      } catch (e) {
        console.error("Failed to load vendors:", e);
      }

      try {
        const vi: any = await getVendorItems(token);
        const arr = Array.isArray(vi)
          ? vi
          : Array.isArray(vi?.vendor_items)
          ? vi.vendor_items
          : [];
        setVendorItems(arr);
      } catch (e) {
        console.error("Failed to load vendor items:", e);
      }
    })();
  }, [token]);

  // ── Add Product Row ─────────────────────────────────────
  const onSelectProduct = (vendor_item_id: string) => {
    const item = vendorItems.find(
      (p) => String(p.vendor_item_id) === vendor_item_id
    );
    if (!item) return;

    const newRow = {
      id: crypto.randomUUID(),
      productName: item?.item_name || "Unknown",
      HSN_SAC_code: String(item?.HSN_SAC_code || "-"),
      qty: 0,
      unitPrice: Number(item?.unit_cost) || 0,
      gsm: Number(item?.gsm) || 0,
      size: item?.size || "-",
      uom: item?.uom || "",
      vendor_item_id: item?.vendor_item_id,
    };

    setItems((prev) => [...prev, newRow]);
  };

  const removeRow = (id: string) => {
    setItems((prev) => prev.filter((r) => r.id !== id));
  };

  const updateRow = (id: string, field: string, value: any) => {
    setItems((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              [field]: ["qty", "unitPrice", "gsm"].includes(field)
                ? Number(value) || 0
                : value,
            }
          : r
      )
    );
  };

  const resetAll = () => {
    setOrderDate("");
    setDeliveryDate("");
    setCompanyId("");
    setPaymentMethod("");
    setNotes("");
    setIntervalDays(0);
    setItems([]);
    setDiscount(0);
    setCgstRate(0);
    setSgstRate(0);
    setIgstRate(0);
    setFreight(0);
    setInsurance(0);
    setServiceCharge(0);
    setPoId(null);
    setStep("order-from");
  };

  const onSaveOrderFrom = async () => {
    if (!token || !companyId || !orderDate || !deliveryDate || !paymentMethod) {
      toast.error("Please fill all required fields");
      return;
    }
    setIsSaving(true);
    try {
      const payload = {
        vendor_id: Number(companyId),
        po_date: orderDate,
        expected_delivery_date: deliveryDate,
        payment_terms: paymentMethod || "",
        note: notes || "",
        interval_days: intervalDays,
      };
      const resp = await createPurchaseOrder(payload, token);
      if (!resp?.po_id) throw new Error("PO not created");
      setPoId(resp.po_id);
      setStep("item-details");
    } catch {
      toast.error("Failed to create PO");
    } finally {
      setIsSaving(false);
    }
  };

  const onSaveItems = async () => {
    if (!token || !poId || items.length === 0) {
      toast.error("Add at least one item");
      return;
    }
    setIsSaving(true);
    try {
      for (const item of items) {
        const payload = {
          vendor_item_id: item.vendor_item_id,
          quantity: item.qty,
          unit_price: item.unitPrice,
          size: item.size,
          gsm: item.gsm,
          sgst_rate: sgstRate,
          cgst_rate: cgstRate,
          igst_rate: igstRate,
          overall_discount: discount,
          overall_freight: freight,
          overall_insurance: insurance,
          overall_service_charge: serviceCharge,
        };
        await createPurchaseOrderItem(poId, payload, token);
      }
      toast.success("Purchase Order created successfully!");
      resetAll();
      setActiveTab("list");
    } catch {
      toast.error("Failed to save items");
    } finally {
      setIsSaving(false);
    }
  };

  const handleClearListFilter = () => {
    setSelectedMonth(null);
    setSelectedYear(null);
    setIsFilterOpen(false);
  };

  // FIXED: Corrected logic to use selectedMonth/selectedYear directly
  const currentListFilterLabel = useMemo(() => {
    if (selectedMonth === null && selectedYear === null) return "Select Month";

    const effectiveMonth = selectedMonth ?? new Date().getMonth() + 1;
    const effectiveYear = selectedYear ?? new Date().getFullYear();
    return `${monthNames[effectiveMonth - 1]} ${effectiveYear}`;
  }, [selectedMonth, selectedYear]);

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
        {/* Header – Responsive with tw: prefixes */}
        <div className="tw:flex tw:flex-col tw:lg:flex-row tw:lg:items-center tw:lg:justify-between tw:gap-4 tw:mb-5">
          {/* Title + Breadcrumb */}
          <div>
            <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
              Purchase Orders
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
                Orders
              </span>
            </nav>
          </div>

          {/* Right Side Actions – Stacks on mobile, horizontal on lg+ */}
          <div className="tw:flex  tw:items-center tw:gap-2 tw:sm:gap-3 tw:shrink-0">
            {/* View Mode Switcher */}
            <div className="tw:flex tw:items-center tw:gap-1 tw:p-1 tw:bg-gray-100 tw:dark:bg-gray-800 tw:rounded-md">
              {[
                { type: "list" as const, icon: ListCheck, label: "List View" },
                { type: "grid" as const, icon: LayoutGrid, label: "Grid View" },
              ].map(({ type, icon: Icon, label }) => (
                <button
                  key={type}
                  onClick={() => setActiveTab(type)}
                  title={label}
                  className={`tw:p-2 tw:rounded tw:transition-all ${
                    activeTab === type
                      ? "tw:bg-white tw:text-indigo-600 tw:shadow-sm tw:dark:bg-gray-700 tw:dark:text-indigo-400"
                      : "tw:text-gray-500 hover:tw:text-gray-700 tw:dark:hover:text-gray-300"
                  }`}
                >
                  <Icon className="tw:w-4 tw:h-4" />
                </button>
              ))}
            </div>

            {/* Add Order Button */}
            <button
              onClick={() => {
                if (!canCreate) {
                  return toast.warning(
                    "You don't have permission to Create Order"
                  );
                }
                setActiveTab("add");
              }}
              className="tw:flex tw:items-center tw:gap-2 tw:px-4 tw:py-2 tw:bg-blue-600 tw:text-white tw:rounded-md tw:text-sm tw:font-medium hover:tw:bg-blue-700 tw:transition-all"
            >
              <PackagePlus className="tw:h-4 tw:w-4" />
              <span className="tw:hidden tw:lg:inline">Add Order</span>

              {/* Short text: visible on sm and below (xs → sm → md) */}
              <span className="tw:inline tw:lg:hidden">Add</span>
            </button>

            {/* Month/Year Filter – Only in List View */}
            {activeTab === "list" && (
              <div className="tw:relative" ref={filterRef}>
                <button
                  onClick={() => setIsFilterOpen(!isFilterOpen)}
                  className="tw:flex tw:items-center tw:gap-2 tw:h-9 tw:px-3 tw:py-2 tw:rounded-md tw:bg-gray-100 tw:dark:bg-gray-800 tw:text-sm tw:font-medium tw:text-gray-700 tw:dark:text-gray-300 hover:tw:bg-gray-200 tw:dark:hover:bg-gray-700 tw:transition-colors"
                >
                  <Calendar className="tw:w-4 tw:h-4" />
                  <span className="tw:whitespace-nowrap">
                    {currentListFilterLabel}
                  </span>
                  <ChevronDown
                    className={cn(
                      "tw:w-4 tw:h-4 tw:transition-transform",
                      isFilterOpen && "tw:rotate-180"
                    )}
                  />
                </button>

                {/* Dropdown */}
                <AnimatePresence>
                  {isFilterOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      transition={{ duration: 0.15 }}
                      className="tw:absolute tw:right-0 tw:top-full tw:mt-2 tw:w-72 tw:p-4 tw:rounded-lg tw:shadow-xl tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:z-50"
                    >
                      <div className="tw:grid tw:grid-cols-4 tw:gap-2 tw:mb-4">
                        {monthNames.map((month, i) => (
                          <button
                            key={i + 1}
                            onClick={() => {
                              setSelectedMonth(i + 1);
                              setIsFilterOpen(false);
                            }}
                            className={cn(
                              "tw:py-2 tw:rounded tw:text-sm tw:font-medium",
                              selectedMonth === i + 1
                                ? "tw:bg-blue-600 tw:text-white"
                                : "tw:bg-gray-100 hover:tw:bg-gray-200 tw:dark:bg-gray-800 tw:dark:hover:bg-gray-700"
                            )}
                          >
                            {month}
                          </button>
                        ))}
                      </div>

                      <select
                        value={selectedYear ?? ""}
                        onChange={(e) => {
                          const year = Number(e.target.value) || null;
                          setSelectedYear(year);
                          setIsFilterOpen(false);
                        }}
                        className="tw:w-full tw:h-10 tw:px-3 tw:rounded-md tw:border tw:border-gray-300 tw:bg-gray-50 tw:text-sm tw:dark:bg-gray-800 tw:dark:border-gray-700"
                      >
                        <option value="">All Years</option>
                        {years.map((y) => (
                          <option key={y} value={y}>
                            {y}
                          </option>
                        ))}
                      </select>
                      {/* Button shows if changed from defaults */}
                      {(selectedMonth !== null || selectedYear !== null) && (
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
          </div>
        </div>

        {/* Tab Content */}
        {activeTab === "list" && (
          <PurchaseOrdersList
            selectedMonth={selectedMonth}
            selectedYear={selectedYear}
          />
        )}
        {activeTab === "grid" && <PurchaseGrid />}

        {/* ── ADD ORDER FORM ─────────────────────────────── */}
        {activeTab === "add" && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5, delay: 0.3 }}
          >
            <Card className="tw:bg-gradient-to-br tw:from-white tw:via-gray-50 tw:to-white tw:dark:from-gray-900 tw:dark:via-gray-800 tw:dark:to-gray-900 tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:rounded-xl tw:shadow-xl">
              <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700 tw:p-6">
                <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between">
                  <div>
                    <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
                      Purchase Order
                    </h5>
                    <p className="tw:text-xs tw:text-muted-foreground">
                      Create a new PO
                    </p>
                  </div>
                  <div className="tw:text-sm tw:space-y-2 tw:w-full tw:md:w-80 tw:mt-4 tw:md:mt-0">
                    <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                      <Label className="tw:flex tw:min-w-[150px] tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        PO Create Date: <span className="text-danger">*</span>
                      </Label>
                      <Input
                        type="date"
                        value={orderDate}
                        onChange={(e) => setOrderDate(e.target.value)}
                        readOnly={step !== "order-from"}
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      />
                    </div>
                    <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                      <Label className="tw:flex tw:min-w-[150px] tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium tw:whitespace-nowrap">
                        Expected Delivery:{" "}
                        <span className="text-danger">*</span>
                      </Label>
                      <Input
                        type="date"
                        value={deliveryDate}
                        onChange={(e) => setDeliveryDate(e.target.value)}
                        readOnly={step !== "order-from"}
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      />
                    </div>
                  </div>
                </div>
              </CardHeader>

              <CardContent className="tw:p-8 tw:space-y-8">
                {/* ── ORDER FROM ── */}
                <div>
                  <h3 className="tw:text-lg tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-4">
                    Order To:
                    {step !== "order-from" && (
                      <span className="tw:text-sm tw:font-normal tw:text-green-600 tw:ml-2">
                        (Submitted - Locked)
                      </span>
                    )}
                  </h3>
                  <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-4 tw:text-sm">
                    <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                      <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        <Building2 className="tw:h-4 tw:w-4" /> Vendor Name
                        <span className="text-danger">*</span>
                      </Label>

                      {step === "order-from" ? (
                        <div className="tw:relative tw:w-full">
                          <button
                            onClick={() => setOpen(!open)}
                            className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:flex tw:items-center tw:justify-between tw:bg-white tw:dark:bg-gray-800 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                          >
                            {companyId
                              ? vendors.find((v) => v.vendor_id === companyId)
                                  ?.company_name
                              : "-- select --"}
                            <svg
                              className={`tw:w-4 tw:h-4 tw:transition-transform ${
                                open ? "tw:rotate-180" : ""
                              }`}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6 9l6 6 6-6"
                              />
                            </svg>
                          </button>

                          {open && (
                            <div className="tw:absolute tw:mt-1 tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:dark:bg-gray-800 tw:shadow-lg tw:z-20 tw:max-h-48 tw:overflow-y-auto">
                              {vendors.map((v) => (
                                <div
                                  key={v.vendor_id}
                                  onClick={() => {
                                    setCompanyId(v.vendor_id);
                                    setOpen(false);
                                  }}
                                  className="tw:px-3 tw:py-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-700 tw:cursor-pointer"
                                >
                                  {v.company_name}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <Input
                          readOnly
                          value={selectedCompany?.name ?? ""}
                          className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                        />
                      )}
                    </div>
                    <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                      <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        <Contact className="tw:h-4 tw:w-4" /> Contact Person
                      </Label>
                      <Input
                        readOnly
                        value={selectedCompany?.contact ?? ""}
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      />
                    </div>

                    <div className="tw:flex tw:flex-col tw:sm:flex-row tw:items-start tw:sm:items-center tw:gap-2">
                      <Label className="tw:flex tw:w-32 tw:sm:w-40 tw:md:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        <Landmark className="tw:h-4 tw:w-4" /> GSTIN
                      </Label>
                      <Input
                        readOnly
                        value={selectedCompany?.gstin ?? ""}
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      />
                    </div>

                    <div className="tw:flex tw:flex-col tw:sm:flex-row tw:items-start tw:sm:items-center tw:gap-2">
                      <Label className="tw:flex tw:w-32 tw:sm:w-40 tw:md:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        <Mail className="tw:h-4 tw:w-4" /> Email
                      </Label>
                      <Input
                        readOnly
                        value={selectedCompany?.email ?? ""}
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      />
                    </div>

                    <div className="tw:flex tw:flex-col tw:sm:flex-row tw:items-start tw:sm:items-center tw:gap-2">
                      <Label className="tw:flex tw:w-32 tw:sm:w-40 tw:md:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        <Phone className="tw:h-4 tw:w-4" /> Phone Num
                      </Label>
                      <Input
                        readOnly
                        value={selectedCompany?.phone ?? ""}
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      />
                    </div>

                    <div className="tw:flex tw:flex-col tw:sm:flex-row tw:items-start tw:sm:items-center tw:gap-2">
                      <Label className="tw:flex tw:w-32 tw:sm:w-40 tw:md:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        <CalendarDays className="tw:h-4 tw:w-4" /> Payment{" "}
                        <span className="text-danger">*</span>
                      </Label>

                      {step === "order-from" ? (
                        <div className="tw:relative tw:w-full">
                          <button
                            onClick={() => setOpenPayment(!openPayment)}
                            className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:flex tw:items-center tw:justify-between tw:bg-white tw:dark:bg-gray-800 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                          >
                            {paymentMethod
                              ? paymentMethod
                                  .replace("_", " ")
                                  .replace(/\b\w/g, (l) => l.toUpperCase())
                              : "-- select --"}
                            <svg
                              className={`tw:w-4 tw:h-4 tw:transition-transform ${
                                openPayment ? "tw:rotate-180" : ""
                              }`}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6 9l6 6 6-6"
                              />
                            </svg>
                          </button>

                          {openPayment && (
                            <div className="tw:absolute tw:mt-1 tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:dark:bg-gray-800 tw:shadow-lg tw:z-20 tw:max-h-48 tw:overflow-y-auto">
                              {[
                                { value: "Credit Card", label: "Credit Card" },
                                { value: "Debit Card", label: "Debit Card" },
                                { value: "Net Banking", label: "Net Banking" },
                                { value: "UPI", label: "UPI" },
                                { value: "Cash", label: "Cash" },
                              ].map((item) => (
                                <div
                                  key={item.value}
                                  onClick={() => {
                                    setPaymentMethod(item.value);
                                    setOpenPayment(false);
                                  }}
                                  className="tw:px-3 tw:py-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-700 tw:cursor-pointer"
                                >
                                  {item.label}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      ) : (
                        <Input
                          readOnly
                          value={
                            paymentMethod
                              ? paymentMethod
                                  .replace("_", " ")
                                  .replace(/\b\w/g, (l) => l.toUpperCase())
                              : "—"
                          }
                          className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                        />
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Notes
                  </h3>
                  <Textarea
                    rows={4}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    readOnly={step !== "order-from"}
                    className="tw:w-full tw:min-h-[90px] tw:border tw:rounded tw:p-2 tw:text-sm tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                  />
                </div>

                {step === "order-from" && (
                  <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end">
                    <Button
                      type="button"
                      variant="outline"
                      className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                      onClick={resetAll}
                    >
                      Reset
                    </Button>
                    <Button
                      type="button"
                      className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all"
                      onClick={onSaveOrderFrom}
                      disabled={isSaving || !companyId}
                    >
                      {isSaving ? "Saving..." : "Submit From"}
                    </Button>
                  </div>
                )}

                {/* ── ITEM DETAILS ── */}
                <AnimatePresence>
                  {step === "item-details" && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      exit={{ opacity: 0, height: 0 }}
                      transition={{ duration: 0.3 }}
                      className="tw:border-t tw:border-gray-300 tw:pt-8 tw:space-y-6"
                    >
                      <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:mb-4 tw:relative">
                        <h3 className="tw:text-lg tw:font-bold tw:text-gray-700 tw:dark:text-gray-100">
                          Item Details:
                        </h3>

                        {/* Custom Dropdown (replaces <select>) */}
                        <div className="tw:relative tw:w-full tw:md:w-80">
                          <button
                            onClick={() => setOpenProduct((prev) => !prev)}
                            className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:flex tw:items-center tw:justify-between tw:bg-white tw:dark:bg-gray-800 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                          >
                            -- Select / Add Item --
                            <svg
                              className={`tw:w-4 tw:h-4 tw:transition-transform ${
                                openProduct ? "tw:rotate-180" : ""
                              }`}
                              fill="none"
                              stroke="currentColor"
                              strokeWidth="2"
                              viewBox="0 0 24 24"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                d="M6 9l6 6 6-6"
                              />
                            </svg>
                          </button>

                          {openProduct && (
                            <div className="tw:absolute tw:mt-1 tw:w-full tw:max-w-[95vw] tw:border tw:border-gray-300 tw:rounded-lg tw:bg-white tw:dark:bg-gray-800 tw:shadow-lg tw:z-20 tw:max-h-48 tw:overflow-y-auto">
                              {vendorItems.map((p) => (
                                <div
                                  key={p.vendor_item_id}
                                  onClick={() => {
                                    onSelectProduct(String(p.vendor_item_id)); // ← SAME LOGIC AS BEFORE
                                    setOpenProduct(false);
                                  }}
                                  className="tw:px-3 tw:py-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-700 tw:cursor-pointer"
                                >
                                  {p.item_name} - ₹
                                  {formatINR(Number(p.unit_cost))}
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      {items.length > 0 ? (
                        <div>
                          <Table className="tw:w-full tw:overflow-hidden">
                            <TableHeader className="tw:bg-gray-200 tw:dark:bg-gray-500">
                              <TableRow>
                                <TableHead className="row-header">
                                  S.No
                                </TableHead>
                                <TableHead className="row-header">
                                  Description
                                </TableHead>
                                  <TableHead className="row-header">
                                  Size
                                </TableHead>
                                <TableHead className="row-header">
                                  Size
                                </TableHead>
                                <TableHead className="row-header">
                                  HSN
                                </TableHead>
                                <TableHead className="row-header">
                                  Qty
                                </TableHead>
                                <TableHead className="row-header">
                                  Unit Price
                                </TableHead>
                                <TableHead className="row-header">
                                  GSM
                                </TableHead>
                                <TableHead className="row-header">
                                  Total
                                </TableHead>
                                <TableHead className="row-header tw:text-center">
                                  Action
                                </TableHead>
                              </TableRow>
                            </TableHeader>

                            <TableBody>
                              {items.map((row, index) => {
                                const lineTotal = row.qty * row.unitPrice;
                                const displayName =
                                  row.productName.length > 50
                                    ? row.productName.slice(0, 50) + "..."
                                    : row.productName;

                                return (
                                  <TableRow
                                    key={row.id}
                                    className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:text-black-950"
                                  >
                                    <TableCell className="tw:px-4 tw:text-gray-700">
                                      {index + 1}
                                    </TableCell>
                                    <TableCell
                                      className="tw:px-2 tw:truncate tw:text-gray-700"
                                      title={row.productName}
                                    >
                                      {displayName}
                                    </TableCell>
                                    <TableCell className="tw:text-gray-700">
                                      <Input
                                        type="string"
                                        value={row.size}
                                        onChange={(e) =>
                                          updateRow(
                                            row.id,
                                            "size",
                                            e.target.value
                                          )
                                        }
                                        className="tw:w-20 tw:rounded"
                                      />
                                    </TableCell>
                                    <TableCell className="tw:text-gray-700">
                                      {row.HSN_SAC_code || "-"}
                                    </TableCell>
                                    <TableCell>
                                      <Input
                                        type="string"
                                        value={row.qty}
                                        onChange={(e) =>
                                          updateRow(
                                            row.id,
                                            "qty",
                                            e.target.value
                                          )
                                        }
                                        className="tw:w-20 tw:rounded"
                                      />
                                    </TableCell>
                                    <TableCell className="tw:text-gray-700">
                                      ₹{formatINR(Number(row.unitPrice))}
                                    </TableCell>
                                    <TableCell className="tw:text-gray-700">
                                      <Input
                                        type="text"
                                        value={row.gsm}
                                        onChange={(e) =>
                                          updateRow(
                                            row.id,
                                            "gsm",
                                            e.target.value
                                          )
                                        }
                                        className="tw:w-20 tw:rounded"
                                      />
                                    </TableCell>
                                    <TableCell className="tw:font-medium">
                                      ₹{formatINR(lineTotal)}
                                    </TableCell>
                                    <TableCell className="tw:text-center">
                                      <button
                                        onClick={() => removeRow(row.id)}
                                        className="tw:text-red-600 hover:tw:text-red-800"
                                      >
                                        <Trash2 className="tw:h-4 tw:w-4" />
                                      </button>
                                    </TableCell>
                                  </TableRow>
                                );
                              })}
                            </TableBody>
                          </Table>
                        </div>
                      ) : (
                        <div className="tw:text-center tw:py-10 tw:text-gray-500">
                          <p>
                            No items added yet. Select an item from the dropdown
                            above.
                          </p>
                        </div>
                      )}

                      {/* ── SUMMARY ── */}
                      {items.length > 0 && (
                        <div className="tw:flex tw:justify-end">
                          <div className="tw:w-64 tw:space-y-2">
                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                                Sub Total:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                                ₹{formatINR(subTotal)}
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                Discount %:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                <Input
                                  type="string"
                                  value={discount}
                                  onChange={(e) =>
                                    setDiscount(Number(e.target.value) ?? 0)
                                  }
                                  className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                Insurance:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                <Input
                                  type="string"
                                  value={insurance}
                                  onChange={(e) =>
                                    setInsurance(Number(e.target.value) ?? 0)
                                  }
                                  className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                CGST %:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                <Input
                                  type="string"
                                  value={cgstRate}
                                  disabled={igstEnabled} // Rule 2 disable
                                  onChange={(e) => {
                                    const val = Number(e.target.value) ?? 0;
                                    setCgstRate(val);

                                    // Rule 1 trigger → BOTH CGST & SGST set => disable IGST
                                    if (val > 0 && sgstRate > 0) {
                                      setIgstRate(0);
                                    }
                                  }}
                                  className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>
                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                SGST %:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                <Input
                                  type="string"
                                  value={sgstRate}
                                  disabled={igstEnabled} // Rule 2 disable
                                  onChange={(e) => {
                                    const val = Number(e.target.value) ?? 0;
                                    setSgstRate(val);

                                    // Rule 1 — BOTH required
                                    if (val > 0 && cgstRate > 0) {
                                      setIgstRate(0);
                                    }
                                  }}
                                  className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>
                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                IGST %:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                <Input
                                  type="string"
                                  value={igstRate}
                                  disabled={bothCgstAndSgstEnabled} // Rule 1 disable
                                  onChange={(e) => {
                                    const val = Number(e.target.value) ?? 0;
                                    setIgstRate(val);

                                    // Rule 2
                                    if (val > 0) {
                                      setCgstRate(0);
                                      setSgstRate(0);
                                    }
                                  }}
                                  className="tw:w-20 tw:rounded tw:h-7 tw:text-right tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                Freight:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                ₹{" "}
                                <Input
                                  type="string"
                                  value={freight}
                                  onChange={(e) =>
                                    setFreight(Number(e.target.value) ?? 0)
                                  }
                                  className="tw:w-24 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                Service Charge:
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                                ₹{" "}
                                <Input
                                  type="string"
                                  value={serviceCharge}
                                  onChange={(e) =>
                                    setServiceCharge(
                                      Number(e.target.value) ?? 0
                                    )
                                  }
                                  className="tw:w-24 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                                />
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between">
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                                Total GST ({totalGstRate}%):
                              </span>
                              <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                                ₹{formatINR(totalGstAmount)}
                              </span>
                            </div>

                            <div className="tw:flex tw:justify-between tw:border-t tw:pt-2">
                              <span className="tw:font-semibold tw:text-indigo-600 tw:dark:text-indigo-400">
                                Grand Total:
                              </span>
                              <span className="tw:font-bold tw:text-indigo-600 tw:dark:text-indigo-400">
                                ₹{formatINR(grandTotal)}
                              </span>
                            </div>
                          </div>
                        </div>
                      )}
                      {/* Bottom Button */}
                      <div className="tw:flex tw:flex-col tw:md:flex-row  tw:md:items-center tw:justify-between tw:pt-6">
                        {/* LEFT — INLINE MESSAGE */}
                        <div className="text-danger tw:text-sm  tw:font-semibold tw:mb-3 tw:md:mb-0">
                          {bothCgstAndSgstEnabled &&
                            "* IGST disabled because CGST & SGST are entered."}
                          {igstEnabled &&
                            "* CGST & SGST disabled because IGST is entered."}
                        </div>

                        {/* RIGHT — BUTTONS */}
                        <div className="tw:flex tw:gap-3">
                          <Button
                            type="button"
                            variant="outline"
                            className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                            onClick={resetAll}
                          >
                            <span className="tw:hidden tw:lg:inline">
                              Reset All
                            </span>

                            {/* Short text: visible on sm and below (xs → sm → md) */}
                            <span className="tw:inline tw:lg:hidden">
                              Reset
                            </span>
                          </Button>

                          <Button
                            onClick={onSaveItems}
                            type="button"
                            className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all"
                            disabled={isSaving || items.length === 0}
                          >
                            {isSaving ? "Saving..." : "Submit Items"}
                          </Button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </div>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}
