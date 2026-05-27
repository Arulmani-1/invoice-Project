import { useEffect, useState, useMemo, useRef } from "react";
import { useParams, useNavigate, Link } from "react-router-dom";
import {
  ArrowLeft,
  ChevronDown,
  Trash2,
  X,
  Building2,
  Mail,
  PhoneCall,
  MapPinHouse,
  MapPinned,
  Pin,
  Signpost,
  Warehouse,
  LucideCircleFadingPlus,
  Pencil,
} from "lucide-react";
import {
  getQuoteById,
  deleteQuote,
  type QuoteRecord,
  type QuoteUpdate,
  updateQuote,
} from "../api/quoteManagement";
import {
  getRevisionItemById,
  getAllRevisionItems,
  type RevisionItemRecord,
  updateRevisionItem,
  deleteRevisionItem,
  postRevisionItem,
} from "../api/revision";
import { getClientById, updateClient, type ClientUpdate } from "../api/clients";
import { Button } from "../components/ui/button";
import { Card, CardContent, CardHeader } from "../components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../components/ui/dropdown-menu";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { AlertTriangle } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { getProducts, type ProductRecord } from "../api/products";
import { toast } from "sonner";
import { updateQuoteItem, type QuoteItemUpdate } from "../api/quoteItem";
import { useAuthToken } from "../core/data/redux/hooks";
import { Download } from "lucide-react";
import html2pdf, { type Html2PdfOptions } from "html2pdf.js";
import Spinner from "../components/ui/spinner";
import { useCan } from "../core/data/permission/useCan";
import { AppFooter } from "../components/ui/AppFooter";
import {
  getAllSettings,
  getCompanyLogo,
  type SettingRecord,
} from "../api/settings";

// Interface for clientDetails
interface ClientDetails {
  name: string | null;
  address: string;
  email: string;
  industry: string | null;
  pinCode: string | null;
  gstin: string;
  city: string | null;
  timeZone: string | null;
  client_id?: number;
  contact_person?: string;
  phone_number?: number;
  address_line_1?: string;
  address_line_2?: string;
  state?: string | null;
  is_active?: boolean;
}

// Interface for lineItems
interface LineItem {
  igst_rate: number | null;
  sgst_rate: number | null;
  cgst_rate: number | null;
  id: string | number;
  product_id: string | null;
  productName: string;
  hsnSacCode: number | null;
  quantity: number | null;
  unit: string;
  unitPrice: number;
  amount: number;
  gstRate: number;
  gstAmount: number;
  totalAmount: number;
  discount?: number | null;
  isRevision?: boolean;
  revisionId?: number;
}

// Enhanced QuoteRecord
interface EnhancedQuoteRecord extends QuoteRecord {
  isRevision: number;
  clientDetails: ClientDetails;
  lineItems: LineItem[];
  subtotal: number;
  totalGst: number;
  grandTotal: number;
  total_tax?: number; // ✅ added
  discount_total?: number; // ✅ added
  totalAmount?: number;
}

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// ---- GST helper for line items (applies rules + recalculates GST) ----
function applyGSTRulesToLineItem(item: LineItem): LineItem {
  const cgst = item.cgst_rate ?? 0;
  const sgst = item.sgst_rate ?? 0;
  // const igst = item.igst_rate ?? 0;

  const updated: LineItem = { ...item };

  // Rule 1 — BOTH CGST & SGST > 0 => IGST → 0
  if (cgst > 0 && sgst > 0) {
    updated.igst_rate = 0;
  }

  // Rule 2 — IGST > 0 => CGST & SGST → 0
  if (updated.igst_rate && updated.igst_rate > 0) {
    updated.cgst_rate = 0;
    updated.sgst_rate = 0;
  }

  // Recalculate GST fields
  const base = (updated.quantity ?? 0) * updated.unitPrice;
  const discPct = updated.discount ?? 0;
  const discAmt = (base * discPct) / 100;
  const taxable = base - discAmt;

  const cgstAmt = (taxable * (updated.cgst_rate ?? 0)) / 100;
  const sgstAmt = (taxable * (updated.sgst_rate ?? 0)) / 100;
  const igstAmt = (taxable * (updated.igst_rate ?? 0)) / 100;

  const gstAmt = cgstAmt + sgstAmt + igstAmt;

  updated.gstRate =
    (updated.cgst_rate ?? 0) +
    (updated.sgst_rate ?? 0) +
    (updated.igst_rate ?? 0);
  updated.gstAmount = gstAmt;
  updated.totalAmount = taxable + gstAmt;

  return updated;
}

export default function QuoteView() {
  const printableRef = useRef<HTMLDivElement>(null);
  const token = useAuthToken();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [quote, setQuote] = useState<EnhancedQuoteRecord | null>(null);
  const [revisions, setRevisions] = useState<RevisionItemRecord[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    id?: number;
  }>({ open: false });
  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Quotes", "create");
  const canExport = useCan("Quotes", "export");
  const canUpdate = useCan("Quotes", "write");
  const canDelete = useCan("Quotes", "delete");

  // Revision Modal State
  const [editingRevisionId, setEditingRevisionId] = useState<number | null>(
    null
  );
  const [revisionModal, setRevisionModal] = useState<boolean>(false);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [selectedProductId, setSelectedProductId] = useState<string>("");
  const [quantity, setQuantity] = useState<number>(0);
  const [unitPrice, setUnitPrice] = useState<number | null>(0);
  const [discount, setDiscount] = useState<number | null>(0);
  const [description, setDescription] = useState<string>("");
  const [cgstRate, setCgstRate] = useState<number | null>(0);
  const [sgstRate, setSgstRate] = useState<number | null>(0);
  const [igstRate, setIgstRate] = useState<number | null>(0);
  const [hsnCode, setHsnCode] = useState<string | number>("");

  // Inline Edit Mode
  const [isEditing, setIsEditing] = useState(false);
  const [isUpdating, setIsUpdating] = useState(false);

  // Dynamic data for PDF
  const [company, setCompany] = useState<SettingRecord | null>(null);
  const [companyLogoBase64, setCompanyLogoBase64] = useState<string>("");

  // Version selector
  const [selectedVersion, setSelectedVersion] = useState<
    { type: "original" } | { type: "revision"; rev: RevisionItemRecord }
  >({ type: "original" });

  const buildLineItem = (
    base: any,
    product?: ProductRecord,
    isRevision = false,
    revisionId?: number
  ): LineItem => {
    const qty = base.quantity ?? 0;
    const price = base.unit_price ?? 0;
    const baseAmt = qty * price;
    const discPct = base.discount ?? 0;
    const discAmt = (baseAmt * discPct) / 100;
    const taxable = baseAmt - discAmt;
    const cgst = (taxable * (base.cgst_rate ?? 0)) / 100;
    const sgst = (taxable * (base.sgst_rate ?? 0)) / 100;
    const igst = (taxable * (base.igst_rate ?? 0)) / 100;
    const gstAmt = cgst + sgst + igst;

    // ✅ PRIORITY 1: Use nested product_quote_data.hsn_sac_code
    let hsnCode: number | null = null;
    if (
      base.product_quote_data?.hsn_sac_code !== undefined &&
      base.product_quote_data?.hsn_sac_code !== null
    ) {
      hsnCode = Number(base.product_quote_data.hsn_sac_code);
    }
    // ✅ PRIORITY 2: Use product from products list
    else if (
      product?.hsn_sac_code !== undefined &&
      product?.hsn_sac_code !== null
    ) {
      hsnCode = Number(product.hsn_sac_code);
    }
    // ✅ PRIORITY 3: Use base.hsn_sac_code
    else if (base.hsn_sac_code !== undefined && base.hsn_sac_code !== null) {
      hsnCode = Number(base.hsn_sac_code);
    }
    return {
      id: isRevision
        ? `rev-${revisionId}`
        : base.id_quote_items ?? base.product_id,
      // ✅ keep as string or null (always consistent)
      product_id: base.product_id ?? product?.product_id ?? null,

      // ✅ lookup product name safely
      productName:
        base.product_quote_data?.product_service_name ?? // ✅ NEW: Use nested data
        product?.product_service_name ??
        base.product_service_name ??
        "",
      hsnSacCode: hsnCode,
      quantity: qty,
      unit: product?.unit_measurement ?? "Nos",
      unitPrice: price,
      amount: baseAmt,
      discount: discPct,
      gstRate:
        (base.cgst_rate ?? 0) + (base.sgst_rate ?? 0) + (base.igst_rate ?? 0),
      gstAmount: gstAmt,
      totalAmount: taxable + gstAmt,
      cgst_rate: base.cgst_rate ?? null,
      sgst_rate: base.sgst_rate ?? null,
      igst_rate: base.igst_rate ?? null,
      isRevision,
      revisionId,
    };
  };
  // Load quote + client + revisions + products
  useEffect(() => {
    if (!token) {
      toast("Please log in");
      navigate("/login");
      return;
    }
    if (!id) {
      toast("Invalid quote ID");
      setIsLoading(false);
      return;
    }
    const loadData = async () => {
      setIsLoading(true);
      try {
        const quoteData = await getQuoteById(Number(id), token);
        let clientDetails: ClientDetails = {
          name: null,
          address: "",
          email: "",
          industry: null,
          pinCode: null,
          gstin: "",
          city: null,
          timeZone: null,
        };
        if (quoteData.client_id) {
          const client = await getClientById(quoteData.client_id, token);
          clientDetails = {
            name: client.client_name,
            address: `${client.address_line_1 || ""}${
              client.address_line_2 ? ", " + client.address_line_2 : ""
            }`,
            email: client.email || "",
            industry: client.state || null,
            pinCode: client.pin_code || null,
            gstin: client.gst_number || "",
            city: client.city || null,
            timeZone: client.phone_number?.toString() || null,
            client_id: client.client_id,
            contact_person: client.contact_person || "",
            phone_number: client.phone_number,
            address_line_1: client.address_line_1,
            address_line_2: client.address_line_2,
            state: client.state || "",
            is_active: client.is_active,
          };
        }

        // ✅ Load products FIRST, then build line items
        const prodData = await getProducts(token);
        setProducts(prodData.products || []);

        const lineItems: LineItem[] = (quoteData.quote_item_data || []).map(
          (item: any) => {
            const product = products.find(
              (p) => p.product_id === item.product_id
            );
            return buildLineItem(item, product, false);
          }
        );

        const subtotal = lineItems.reduce((s, i) => s + i.amount, 0);
        const totalGst = lineItems.reduce((s, i) => s + i.gstAmount, 0);
        const grandTotal = subtotal + totalGst;

        setQuote({
          ...(quoteData as QuoteRecord),
          clientDetails,
          lineItems,
          subtotal,
          totalGst,
          grandTotal,
        } as EnhancedQuoteRecord);

        const allRevs = await getAllRevisionItems(token);
        const quoteRevs = (allRevs || []).filter(
          (r) => r.quote_id === Number(id)
        );
        setRevisions(quoteRevs);

        try {
          const prodData = await getProducts(token);
          setProducts(prodData.products || []);
        } catch {
          setProducts([]);
        }

        if (quoteRevs.length > 0) {
          const latestRev = quoteRevs.sort(
            (a, b) =>
              new Date(b.created_at).getTime() -
              new Date(a.created_at).getTime()
          )[0];
          setSelectedVersion({ type: "revision", rev: latestRev });
        } else {
          setSelectedVersion({ type: "original" });
        }
      } catch (error: any) {
        console.error("Failed to load quote");
      } finally {
        setIsLoading(false);
      }
    };
    loadData();
  }, [id, token, navigate]);

  const convertBlobUrlToBase64 = (blobUrl: string): Promise<string> => {
    return new Promise((resolve) => {
      const xhr = new XMLHttpRequest();
      xhr.onload = function () {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result as string);
        reader.readAsDataURL(xhr.response);
      };
      xhr.open("GET", blobUrl);
      xhr.responseType = "blob";
      xhr.send();
    });
  };

  useEffect(() => {
    if (!token) return;

    (async () => {
      try {
        const res = await getAllSettings(token);
        if (res.settings.length > 0) {
          const setting = res.settings[0];
          setCompany(setting);

          // Fetch logo as Blob → convert to Base64
          if (setting.company_logo) {
            const blobUrl = await getCompanyLogo(setting.idsetting, token);
            const base64 = await convertBlobUrlToBase64(blobUrl);
            setCompanyLogoBase64(base64);
          }
        }
      } catch (err) {
        console.error("Failed to load company settings:", err);
      }
    })();
  }, [token]);

  // ✅ Reload quote data (used after update)
  const refreshQuoteData = async () => {
    if (!id || !token) return;

    try {
      const quoteData = await getQuoteById(Number(id), token);
      let clientDetails: ClientDetails = {
        name: null,
        address: "",
        email: "",
        industry: null,
        pinCode: null,
        gstin: "",
        city: null,
        timeZone: null,
      };

      if (quoteData.client_id) {
        const client = await getClientById(quoteData.client_id, token);
        clientDetails = {
          name: client.client_name,
          address: `${client.address_line_1 || ""}${
            client.address_line_2 ? ", " + client.address_line_2 : ""
          }`,
          email: client.email || "",
          industry: client.state || null,
          pinCode: client.pin_code || null,
          gstin: client.gst_number || "",
          city: client.city || null,
          timeZone: client.phone_number?.toString() || null,
          client_id: client.client_id,
          contact_person: client.contact_person || "",
          phone_number: client.phone_number,
          address_line_1: client.address_line_1,
          address_line_2: client.address_line_2,
          state: client.state || "",
          is_active: client.is_active,
        };
      }

      // ✅ Load products FIRST, then build line items
      const prodData = await getProducts(token);
      setProducts(prodData.products || []);

      const lineItems: LineItem[] = (quoteData.quote_item_data || []).map(
        (item: any) => {
          const product = products.find(
            (p) => p.product_id === item.product_id
          );
          return buildLineItem(item, product, false);
        }
      );

      const subtotal = lineItems.reduce((s, i) => s + i.amount, 0);
      const totalGst = lineItems.reduce((s, i) => s + i.gstAmount, 0);
      const grandTotal = subtotal + totalGst;

      setQuote({
        ...(quoteData as QuoteRecord),
        clientDetails,
        lineItems,
        subtotal,
        totalGst,
        grandTotal,
      } as EnhancedQuoteRecord);
    } catch (error) {
      console.error("Failed to refresh quote", error);
    }
  };

  // Delete
  const handleDelete = async () => {
    if (!deleteModal.id) return;
    try {
      await deleteQuote(deleteModal.id, token);
      navigate("/quotes");
    } catch {
    } finally {
      setDeleteModal({ open: false });
    }
  };

  // Open revision modal for editing
  const openRevisionModalForEdit = async (revision: RevisionItemRecord) => {
    try {
      const fullRev = await getRevisionItemById(revision.revision_id, token);
      setSelectedProductId(fullRev.product_id);
      setQuantity(fullRev.quantity);
      setUnitPrice(fullRev.unit_price);
      setDiscount(fullRev.discount ?? 0);
      setHsnCode(fullRev.rev_product?.hsn_sac_code || "");
      setCgstRate(fullRev.cgst_rate || 0);
      setSgstRate(fullRev.sgst_rate || 0);
      setIgstRate(fullRev.igst_rate || 0);
      setEditingRevisionId(fullRev.revision_id);
      setRevisionModal(true);
      setDescription("");
    } catch (error) {
      console.error("Failed to load revision data");
    }
  };

  const resetRevisionForm = () => {
    setSelectedProductId("");
    setQuantity(1);
    setUnitPrice(0);
    setDiscount(0);
    setHsnCode("");
    setCgstRate(0);
    setSgstRate(0);
    setIgstRate(0);
  };

  const handleDeleteRevision = async (revision_id: number) => {
    if (!canDelete) {
      return toast.warning(
        "You don't have permission, Enable Quotes Delete Permission"
      );
    }
    if (!confirm("Are you sure you want to delete this revision item?")) return;
    try {
      await deleteRevisionItem(revision_id, token);
      setRevisions((prev) => prev.filter((r) => r.revision_id !== revision_id));
    } catch (error) {}
  };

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

  // Save whole quote (inline edit)
  const handleSaveWholeQuote = async () => {
    if (!token || !quote) return;
    if (!quote.quote_date || !quote.valid_until) {
      toast.error("Please Enter the Valid Date");
      return;
    }

    setIsUpdating(true);
    try {
      // Update quote
      const qPayload: QuoteUpdate = {
        quote_id: quote.quote_id,
        client_id: quote.client_id,
        quote_date: quote.quote_date,
        valid_until: quote.valid_until,
        reference_number: quote.reference_number ?? null,
        descriptions: quote.descriptions ?? null,
        terms_conditions: quote.terms_conditions ?? "",
      };
      await updateQuote(qPayload, token);

      // Update client
      const cPayload: ClientUpdate = {
        client_id: quote.clientDetails.client_id!,
        client_name: quote.clientDetails.name!,
        email: quote.clientDetails.email!,
        city: quote.clientDetails.city ?? null,
        address_line_1: quote.clientDetails.address_line_1 ?? "",
        address_line_2: quote.clientDetails.address_line_2 ?? "",
        phone_number: Number(quote.clientDetails.timeZone) || 0,
        gst_number: quote.clientDetails.gstin ?? "",
        state: quote.clientDetails.state ?? null,
        pin_code: quote.clientDetails.pinCode ?? null,
        contact_person: quote.clientDetails.contact_person ?? "",
        is_active: true,
      };
      await updateClient(cPayload, token);

      // Update original line items only if editing original version
      if (selectedVersion.type === "original") {
        for (const it of quote.lineItems) {
          const payload: QuoteItemUpdate = {
            id_quote_items: Number(it.id),
            product_id: String(it.product_id ?? ""),
            quantity: it.quantity ?? 0,
            unit_price: it.unitPrice,
            discount: it.discount ?? 0,
            description: it.hsnSacCode !== null ? String(it.hsnSacCode) : "",
            cgst_rate: it.cgst_rate ?? 0,
            sgst_rate: it.sgst_rate ?? 0,
            igst_rate: it.igst_rate ?? 0,
          };
          await updateQuoteItem(payload, token);
        }
      }
      setIsEditing(false);
      await refreshQuoteData();
    } catch (e) {
      console.error("Failed to save quote");
    } finally {
      setIsUpdating(false);
    }
  };

  // Version dropdown
  const versionItems = (() => {
    const items: { label: string; value: any; date: string }[] = [];
    if (quote?.created_at) {
      items.push({
        label: "Original",
        value: { type: "original" },
        date: formatDate(quote.created_at),
      });
    }
    const sortedRevs = [...revisions].sort(
      (a, b) =>
        new Date(a.created_at).getTime() - new Date(b.created_at).getTime()
    );
    sortedRevs.forEach((rev, idx) => {
      items.push({
        label: `Rev(${idx + 1})`,
        value: { type: "revision", rev },
        date: formatDate(rev.created_at),
      });
    });
    return items;
  })();

  // Displayed line items
  const displayedLineItems = useMemo(() => {
    if (!quote) return [];

    // ✅ Use live quote.lineItems when editing
    if (isEditing && selectedVersion.type === "original") {
      return quote.lineItems;
    }
    if (selectedVersion.type === "original") {
      return quote.quote_item_data.map((orig) => {
        const prod = products.find((p) => p.product_id === orig.product_id);
        return buildLineItem(orig, prod, false);
      });
    }
    if (selectedVersion.type === "revision") {
      const selRev = selectedVersion.rev;
      const sameGroup = revisions.filter(
        (r) => r.revision_id === selRev.revision_id
      );
      return sameGroup.map((rev) => {
        const prod = products.find((p) => p.product_id === rev.product_id);
        return buildLineItem(rev, prod, true, rev.revision_id);
      });
    }
    return [];
  }, [quote, revisions, products, selectedVersion, isEditing]);

  const displayedSubtotal = displayedLineItems.reduce((sum, item) => {
    const base = (item.quantity ?? 0) * item.unitPrice;
    const discAmt = item.discount ? (base * item.discount) / 100 : 0;
    const taxable = base - discAmt;
    return sum + taxable;
  }, 0);

  const displayedTotalGst = displayedLineItems.reduce((sum, item) => {
    const base = (item.quantity ?? 0) * item.unitPrice;
    const discAmt = item.discount ? (base * item.discount) / 100 : 0;
    const taxable = base - discAmt;
    const cgst = (taxable * (item.cgst_rate ?? 0)) / 100;
    const sgst = (taxable * (item.sgst_rate ?? 0)) / 100;
    const igst = (taxable * (item.igst_rate ?? 0)) / 100;
    return sum + cgst + sgst + igst;
  }, 0);

  const displayedGrandTotal = displayedSubtotal + displayedTotalGst;
  const hasRevisionItems = displayedLineItems.some((item) => item.isRevision);

  // GST flags for Revision Modal
  const modalCGST = cgstRate ?? 0;
  const modalSGST = sgstRate ?? 0;
  const modalIGST = igstRate ?? 0;

  const modalBothCGSTSGST = modalCGST > 0 && modalSGST > 0; // Rule 1
  const modalIGSTApplied = modalIGST > 0; // Rule 2

  /* --------------------------------------------------------------
   REPLACE THE ENTIRE handleDownloadPDF WITH THIS ONE
   -------------------------------------------------------------- */
  const handleDownloadPDF = async () => {
    if (!quote) return;
    if (!canExport) {
      return toast.warning("You don't have permission to Download Quotes.");
    }

    try {
      // --------------------------------------------------------------
      // 1. Build the line-items that are currently shown on the screen
      // --------------------------------------------------------------
      const items = displayedLineItems.map((it, i) => ({
        index: i + 1,
        productName: it.productName,
        hsnSacCode: it.hsnSacCode,
        quantity: it.quantity,
        unit: it.unit,
        unitPrice: it.unitPrice,
        amount: it.amount,
        discount: it.discount ?? 0,
        gstRate: it.gstRate,
        gstAmount: it.gstAmount,
        totalAmount: it.totalAmount,
      }));

      const companyPhone = company?.phone_number || "";
      const companyEmail = company?.email || "";
      const companyWebsite = company?.website || "";

      // --------------------------------------------------------------
      // 2. Build the HTML string – NEW LEFT-ALIGNED HEADER (static)
      // --------------------------------------------------------------
      const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>Quote ${quote.quote_number}</title>
  <style>
    @page { margin: 0; }
    body { font-family: 'Outfit', Arial, sans-serif; margin:0; padding:0; background:#fff; }
    .container { width:210mm; min-height:297mm; padding:20mm 15mm; box-sizing:border-box; }
    .header { border-bottom:2px solid #e5e7eb; padding-bottom:12px; margin-bottom:20px; }
    .header-inner { display:flex; align-items:center; gap:12px; }
    .logo { height:100px; }
    .company { font-size:12px; color:#374151; }
    .company h1 { margin:0 0 2px; font-size:22px; font-weight:600; color:#f97316; }
    .company p { margin:0; }
    .info { display:flex; justify-content:space-between; margin-bottom:20px; }
    .info div { width:48%; }
    .info h3 { margin:0 0 6px; color:#2563eb; font-size:14px; }
    .info p { margin:0; font-size:13px; }
    .desc { margin-bottom:16px; }
    .desc p { margin:0; font-size:13px; }
    table { width:100%; border-collapse:collapse; font-size:12px; margin-bottom:20px; }
    th { background:#2563eb; color:#fff; padding:8px; text-align:left; }
    th.qty, th.rate, th.amt { text-align:center; }
    td { padding:8px; border:1px solid #e5e7eb; }
    tr:nth-child(even) td { background:#f9fafb; }
    .totals { text-align:right; margin-top:20px; }
    .totals p { margin:4px 0; font-size:13px; }
    .totals h2 { margin:8px 0 0; color:#2563eb; font-size:16px; }
    .terms { margin-top:24px; font-size:12px; }
    .terms h5 { color:#2563eb; margin-bottom:8px; }
    .terms ol { padding-left:18px; margin:0; }
    .footer { margin-top:32px; text-align:center; font-size:11px; color:#6b7280; }
    .footer hr { border:none; border-top:1px solid #e5e7eb; margin-bottom:6px; }
  </style>
</head>
<body>
  <div class="container">

    <!-- NEW LEFT-ALIGNED HEADER (STATIC) -->
    <div class="header">
      <div class="header-inner">
        <img src="${companyLogoBase64}"
     class="logo"
     alt="Company Logo"
     crossorigin="anonymous"
     referrerpolicy="no-referrer"/>
        <div class="company">
          <h1>GANESH CARTONS INDIA PRIVATE LIMITED</h1>
          <p>Phone: +91 ${escapeHtml(String(companyPhone))}</p>
          <p>Email: ${escapeHtml(companyEmail)}</p>
          <p>Website: ${escapeHtml(companyWebsite || "-")}</p>
        </div>
      </div>
    </div>

    <!-- BILL TO & DETAILS -->
    <div class="info">
      <div>
        <h3>Quote To</h3>
        <p>${quote.clientDetails.name || ""}</p>
        <p>${quote.clientDetails.address_line_1 || ""}</p>
        <p>${
          quote.clientDetails.address_line_2
            ? quote.clientDetails.address_line_2 + "<br>"
            : ""
        }${quote.clientDetails.city || ""} - ${
        quote.clientDetails.pinCode || ""
      }</p>
        <p>Email: ${quote.clientDetails.email || ""}</p>
        <p>GSTIN: ${quote.clientDetails.gstin || ""}</p>
      </div>
      <div style="text-align:right;">
        <h3>Quotation Details</h3>
        <p><strong>Quotation No:</strong> ${quote.quote_number || "N/A"}</p>
        <p><strong>Date:</strong> ${formatDate(quote.quote_date)}</p>
        <p><strong>Valid Until:</strong> ${formatDate(quote.valid_until)}</p>
        ${
          quote.reference_number
            ? `<p><strong>Reference:</strong> ${quote.reference_number}</p>`
            : ""
        }
      </div>
    </div>

    <!-- DESCRIPTION -->
    ${
      quote.descriptions
        ? `<div class="desc"><p><strong>Description:</strong> ${quote.descriptions}</p></div>`
        : ""
    }

    <!-- TABLE -->
    <table>
      <thead>
        <tr>
          <th>S.No</th>
          <th>Description</th>
          <th>HSN/SAC</th>
          <th class="qty">Qty</th>
          <th class="rate">Unit Price</th>
          <th class="amt">Amount</th>
          <th class="amt">Discount</th>
          <th class="amt">GST</th>
          <th class="amt">Total</th>
        </tr>
      </thead>
      <tbody>
        ${items
          .map(
            (it) => `
        <tr>
          <td style="text-align:center;">${it.index}</td>
          <td>${it.productName}</td>
          <td style="text-align:center;">${it.hsnSacCode ?? "-"}</td>
          <td style="text-align:center;">${it.quantity} ${it.unit}</td>
          <td style="text-align:right;">₹${formatINR(it.unitPrice)}</td>
          <td style="text-align:right;">₹${formatINR(it.amount)}</td>
          <td style="text-align:center;">${
            it.discount ? `${it.discount}%` : "-"
          }</td>
          <td style="text-align:right;">₹${formatINR(it.gstAmount)} (${
              it.gstRate
            }%)</td>
          <td style="text-align:right;">₹${formatINR(it.totalAmount)}</td>
        </tr>`
          )
          .join("")}
      </tbody>
    </table>

    <!-- TOTALS -->
    <div class="totals">
      <p><strong>Subtotal:</strong> ₹${formatINR(displayedSubtotal)}</p>
      <p><strong>Total GST:</strong> ₹${formatINR(displayedTotalGst)}</p>
      <h2>Grand Total: ₹${formatINR(displayedGrandTotal)}</h2>
    </div>

    <!-- TERMS -->
    ${
      quote.terms_conditions
        ? `
    <div class="terms">
      <h5>Terms &amp; Conditions</h5>
      <p>${quote.terms_conditions.replace(/\n/g, "<br>")}</p>
    </div>`
        : ""
    }

    <!-- FOOTER -->
    <div class="footer">
      <hr>
      <p>Thank you for your business.</p>
      <p>GANESH CARTONS INDIA PRIVATE LTD</p>
      <p>Generated on ${new Date().toLocaleDateString("en-IN")}</p>
    </div>

  </div>
</body>
</html>
`;

      // --------------------------------------------------------------
      // 3. Generate PDF (A4, portrait, high quality)
      // --------------------------------------------------------------
      const opt: Html2PdfOptions = {
        margin: [0, 0, 0, 0] as [number, number, number, number],
        filename: `Quote_${quote.quote_number || "Unknown"}.pdf`,
        image: { type: "jpeg", quality: 0.98 },
        html2canvas: {
          scale: 2,
          useCORS: true,
          allowTaint: true,
          imageTimeout: 0,
          backgroundColor: "#ffffff",
        },
        jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
      };

      const worker = html2pdf().from(html).set(opt).toPdf();

      await worker.get("pdf").then((pdf: any) => {
        const totalPages = pdf.internal.getNumberOfPages();
        for (let i = totalPages; i > 1; i--) {
          pdf.deletePage(i);
        }
      });

      await worker.save();
      toast.success("PDF downloaded successfully");
    } catch (err) {
      console.error("PDF generation failed:", err);
      toast.error("Failed to generate PDF");
    }
  };

  // small helper functions for PDF escaping and date formatting
  function escapeHtml(str: string | number | null | undefined) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replaceAll("&", "&amp;")
      .replaceAll("<", "&lt;")
      .replaceAll(">", "&gt;")
      .replaceAll('"', "&quot;")
      .replaceAll("'", "&#039;");
  }

  if (isLoading)
    return (
      <div
        className="
    tw:flex 
    tw:justify-center 
    tw:items-center 
    tw:min-h-[calc(100vh-100px)] 
    tw:w-full
  "
      >
        <Spinner size="sm" />
      </div>
    );

  if (!quote) {
    return (
      <div className="tw:flex tw:h-96 tw:items-center tw:justify-center">
        <p className="tw:text-muted-foreground">Quote not found</p>
      </div>
    );
  }

  return (
    <div className="tw:space-y-6">
      {/* Header Buttons */}
      <div className="tw:flex tw:flex-col tw:lg:flex-row tw:lg:items-center tw:lg:justify-between tw:gap-4">
        <div className="tw:flex tw:items-center tw:gap-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Link to="/quotes">
              <button className="tw:p-1.5 tw:rounded tw:dark:border-gray-600 tw:dark:text-gray-100">
                <ArrowLeft className=" tw:h-4 tw:w-4 tw:sm:h-5 tw:sm:w-5" />
              </button>
            </Link>
          </motion.div>
          <div className="tw:flex tw:flex-col tw:gap-0.5">
            <motion.h5
              className="tw:font-semibold tw:text-indigo-500 tw:dark:text-gray-100 tw:mb-1"
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, delay: 0.1 }}
            >
              Quote Revision
            </motion.h5>
            <nav
              className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-gray-400 tw:dark:text-gray-200 tw:font-semibold"
              aria-label="Breadcrumb"
            >
              <Link
                to="/dashboard"
                className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
              >
                Dashboard
              </Link>
              <span>/</span>
              <Link
                to="/quotes"
                className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
              >
                Quotes
              </Link>
            </nav>
          </div>
        </div>
        <div className="tw:flex tw:gap-2.5 ">
          {versionItems.length > 1 && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <button className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:cursor-pointer tw:px-4 tw:py-2 tw:ml-5.5">
                  {selectedVersion.type === "original"
                    ? "Original"
                    : versionItems.find(
                        (i) =>
                          i.value.type === "revision" &&
                          i.value.rev.revision_id ===
                            selectedVersion.rev.revision_id
                      )?.label}{" "}
                  {/* ({versionItems.length - 1} rev
                  {versionItems.length > 2 ? "s" : ""}) */}
                  <ChevronDown className="tw:ml-1 tw:h-4 tw:w-4" />
                </button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="tw:dark:bg-gray-800 tw:bg-gray-100 tw:cursor-pointer tw:rounded-lg tw:shadow-md">
                {versionItems.map((it, idx) => (
                  <DropdownMenuItem
                    key={idx}
                    onClick={() => setSelectedVersion(it.value)}
                    className="tw:flex tw:justify-between"
                  >
                    <span>{it.label}</span>
                    <span className="tw:text-xs tw:text-gray-500 tw:ml-4">
                      {it.date}
                    </span>
                  </DropdownMenuItem>
                ))}
              </DropdownMenuContent>
            </DropdownMenu>
          )}

          {/* Revision Button */}
          {!isEditing ? (
            <button
              className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
              onClick={() => {
                if (!canCreate) {
                  return toast.warning(
                    "You don't have Permission, Enable Quotes Create Permission"
                  );
                }
                let sourceItems: LineItem[] = [];
                if (selectedVersion.type === "revision") {
                  const rev = selectedVersion.rev;
                  const sameGroup = revisions.filter(
                    (r) => r.revision_id === rev.revision_id
                  );
                  sourceItems = sameGroup.map((r) => {
                    const prod = products.find(
                      (p) => p.product_id === r.product_id
                    );
                    return buildLineItem(r, prod, true, r.revision_id);
                  });
                } else {
                  sourceItems = quote.lineItems;
                }
                if (sourceItems.length > 0) {
                  const first = sourceItems[0];
                  const prod =
                    products.find(
                      (p) =>
                        String(p.product_service_name) ===
                          String(first.productName) ||
                        String(p.product_id) === String(first.productName)
                    ) || null;

                  setSelectedProductId(prod?.product_id || "");
                  setQuantity(first.quantity ?? 0);
                  setUnitPrice(first.unitPrice);
                  setDiscount(first.discount ?? 0);
                  setHsnCode(first.hsnSacCode?.toString() ?? "");
                  setCgstRate(first.cgst_rate ?? 0);
                  setSgstRate(first.sgst_rate ?? 0);
                  setIgstRate(first.igst_rate ?? 0);
                }

                setEditingRevisionId(null);
                setRevisionModal(true);
              }}
            >
              <LucideCircleFadingPlus className="tw:mr-2 tw:h-4 tw:w-4" />{" "}
              Revision
            </button>
          ) : null}

          {/* NEW DOWNLOAD BUTTON */}
          {!isEditing ? (
            <button
              onClick={handleDownloadPDF}
              className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
              title="Download PDF"
            >
              <Download className="tw:h-4 tw:w-4" />
            </button>
          ) : null}

          {/* Edit / Save / Cancel */}
          {!isEditing ? (
            <button
              onClick={() => {
                if (!canUpdate) {
                  return toast.warning(
                    "You don't have permission to Edit Quotes."
                  );
                }
                setIsEditing(true);
              }}
              className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
            >
              <Pencil className="tw:mr-2 tw:h-3 tw:w-3" /> Edit
            </button>
          ) : (
            <div className="tw:flex tw:gap-3  tw:justify-end">
              <Button
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                variant="outline"
                onClick={() => setIsEditing(false)}
              >
                Cancel
              </Button>
              <Button
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                onClick={handleSaveWholeQuote}
                disabled={isUpdating}
              >
                {isUpdating ? "Saving..." : "Save"}
              </Button>
            </div>
          )}
        </div>
      </div>
      {/* Quote Card */}
      <motion.div
        ref={printableRef}
        // className="tw:ml-0 tw:md:ml-0.5 tw:px-2"
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, delay: 0.2 }}
      >
        <Card className="tw:bg-gradient-to-br tw:from-white tw:via-gray-50 tw:to-white tw:dark:from-gray-900 tw:dark:via-gray-800 tw:dark:to-gray-900 tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:rounded-xl  tw:transition-transform tw:dark:bg-gray-900">
          <CardHeader className="tw:from-indigo-100 tw:to-white tw:dark:from-indigo-900 tw:dark:to-gray-900 tw:border-b tw:border-gray-200 tw:dark:border-gray-700 tw:p-6">
            <div className="tw:flex tw:flex-col tw:lg:flex-row tw:lg:items-center tw:lg:justify-between tw:gap-4">
              <div className="tw:flex tw:flex-col tw:sm:flex-row tw:sm:items-center tw:sm:gap-4">
                <div>
                  <motion.h3
                    className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:border-b-2 tw:border-indigo-500 tw:pb-1"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.3 }}
                  >
                    QUOTATION
                  </motion.h3>
                  <motion.p
                    className="tw:text-sm tw:text-muted-foreground"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                  >
                    {quote.quote_number}{" "}
                    {quote.isRevision > 0 && `Rev ${quote.isRevision}`}
                  </motion.p>
                </div>
              </div>
              <div className="tw:mt-4 tw:lg:mt-0">
                {isEditing ? (
                  <>
                    <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
                      <Label className="tw:w-20 tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                        Date:
                      </Label>
                      <Input
                        className="tw:w-full tw:border  tw:border-gray-300  tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                        type="date"
                        value={quote.quote_date?.split("T")[0] ?? ""}
                        onChange={(e) =>
                          setQuote({ ...quote, quote_date: e.target.value })
                        }
                      />
                    </div>
                    <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
                      <Label className="tw:w-20 tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                        Valid:
                      </Label>
                      <Input
                        className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                        type="date"
                        value={quote.valid_until?.split("T")[0] ?? ""}
                        onChange={(e) =>
                          setQuote({ ...quote, valid_until: e.target.value })
                        }
                      />
                    </div>
                    <div className="tw:flex tw:items-center tw:gap-2">
                      <Label className="tw:w-20 tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                        Ref:
                      </Label>
                      <Input
                        className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                        type="text"
                        value={quote.reference_number ?? ""}
                        onChange={(e) =>
                          setQuote({
                            ...quote,
                            reference_number: e.target.value || null,
                          })
                        }
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <p className="tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                      <span>Date:</span> {formatDate(quote.quote_date)}
                    </p>
                    <p className="tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                      <span>Valid Until:</span> {formatDate(quote.valid_until)}
                    </p>
                    {quote.reference_number && (
                      <p className="tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                        <span>Reference:</span> {quote.reference_number}
                      </p>
                    )}
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="tw:p-4 tw:md:p-8 tw:space-y-8">
            {/* Quote To */}
            <div>
              <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                Quote To:
              </h3>
              {isEditing ? (
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-3 tw:text-sm">
                  <div className="tw:flex  tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Building2 className="tw:w-4 tw:h-4" />
                      Client{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="Name"
                      maxLength={45}
                      value={quote.clientDetails.name ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            name: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex  tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Mail className="tw:w-4 tw:h-4" />
                      Email{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500  tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="Email"
                      maxLength={45}
                      value={quote.clientDetails.email ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            email: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <MapPinHouse className="tw:w-4 tw:h-4" /> Address 1
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="Address Line 1"
                      maxLength={80}
                      value={quote.clientDetails.address_line_1 ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            address_line_1: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex  tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <MapPinHouse className="tw:w-4 tw:h-4" />
                      Address 2
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="Address Line 2"
                      maxLength={80}
                      value={quote.clientDetails.address_line_2 ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            address_line_2: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Signpost className="tw:w-4 tw:h-4" /> City{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="City"
                      maxLength={45}
                      value={quote.clientDetails.city ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            city: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <MapPinned className="tw:w-4 tw:h-4" /> State{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="State"
                      maxLength={45}
                      value={quote.clientDetails.state ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            state: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Pin className="tw:w-4 tw:h-4" /> Pincode{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="Pin Code"
                      maxLength={10}
                      value={quote.clientDetails.pinCode ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            pinCode: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Warehouse className="tw:w-4 tw:h-4" /> GST Num{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="GSTIN"
                      maxLength={15}
                      value={quote.clientDetails.gstin ?? ""}
                      onChange={(e) =>
                        setQuote({
                          ...quote,
                          clientDetails: {
                            ...quote.clientDetails,
                            gstin: e.target.value,
                          },
                        })
                      }
                    />
                  </div>
                  <div className="tw:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <PhoneCall className="tw:h-4 tw:w-4" /> Phone{" "}
                    </Label>
                    <Input
                      className="tw:w-full tw:border  tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      placeholder="Phone"
                      type="number"
                      value={quote.clientDetails.timeZone ?? ""}
                      onChange={(e) => {
                        const value = e.target.value;

                        // Prevent invalid characters and enforce 10-digit limit
                        if (
                          value === "" ||
                          (/^\d+$/.test(value) && value.length <= 10)
                        ) {
                          setQuote({
                            ...quote,
                            clientDetails: {
                              ...quote.clientDetails,
                              timeZone: value,
                            },
                          });
                        }
                      }}
                    />
                  </div>
                </div>
              ) : (
                <div className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
                  <p className="tw:font-medium">
                    {quote.clientDetails.name || "Unknown Client"}
                  </p>
                  {quote.clientDetails.address && (
                    <p>{quote.clientDetails.address}</p>
                  )}
                  <p>
                    {quote.clientDetails.email || "N/A"},{" "}
                    {quote.clientDetails.industry || "N/A"} -{" "}
                    {quote.clientDetails.pinCode || "N/A"}
                  </p>
                  <p className="tw:mt-2">
                    GST: {quote.clientDetails.gstin || "N/A"}
                  </p>
                  <p>City: {quote.clientDetails.city || "N/A"}</p>
                  <p>Phone: {quote.clientDetails.timeZone || "N/A"}</p>
                  <p>Email: {quote.clientDetails.email || "N/A"}</p>
                </div>
              )}
            </div>

            {/* Description */}
            {isEditing ? (
              <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                Description:
              </h3>
            ) : null}
            {isEditing ? (
              <textarea
                className="tw:w-full tw:p-2 tw:border tw:border-gray-300 tw:rounded tw:dark:border-gray-500"
                rows={3}
                value={quote.descriptions ?? ""}
                onChange={(e) =>
                  setQuote({ ...quote, descriptions: e.target.value || null })
                }
              />
            ) : (
              quote.descriptions && (
                <div>
                  <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Description:
                  </h3>
                  <p className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
                    {quote.descriptions}
                  </p>
                </div>
              )
            )}

            {/* Line Items Table */}
            <div className="tw:w-full tw:overflow-x-auto tw:pb-4">
              <Table className="tw:min-w-full">
                <TableHeader className="tw:bg-gray-200 tw:dark:bg-gray-500">
                  <TableRow>
                    <TableHead className="row-header">
                      Product/Service
                    </TableHead>
                    <TableHead className="row-header">HSN/SAC</TableHead>
                    <TableHead className="row-header">Qty</TableHead>
                    <TableHead className="row-header">Unit Price</TableHead>
                    <TableHead className="row-header">Discount</TableHead>
                    {isEditing && selectedVersion.type === "original" ? (
                      <>
                        <TableHead className="row-header">CGST %</TableHead>
                        <TableHead className="row-header">SGST %</TableHead>
                        <TableHead className="row-header">IGST %</TableHead>
                      </>
                    ) : (
                      <TableHead className="row-header">GST</TableHead>
                    )}

                    <TableHead className="row-header">Total</TableHead>
                    {hasRevisionItems && (
                      <TableHead className="row-header">Actions</TableHead>
                    )}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {displayedLineItems.map((item, idx) => {
                    const isRev = item.isRevision;
                    return (
                      <TableRow
                        key={item.id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:text-black-950"
                      >
                        <TableCell>
                          {isEditing &&
                          (isRev === false || isRev === undefined) ? (
                            <select
                              className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded tw:p-1"
                              value={item.product_id ?? ""}
                              onChange={(e) => {
                                const selectedId = e.target.value || null;
                                const prod = products.find(
                                  (p) => p.product_id === selectedId
                                );
                                console.log("Selected Product:", prod);
                                const newItems = [...quote.lineItems];
                                newItems[idx] = {
                                  ...newItems[idx],
                                  product_id: selectedId,
                                  productName: prod?.product_service_name ?? "",
                                  hsnSacCode: prod?.hsn_sac_code ?? null,
                                  unit: prod?.unit_measurement ?? "",
                                  unitPrice:
                                    prod?.unit_price ??
                                    newItems[idx].unitPrice ??
                                    0,
                                  cgst_rate:
                                    prod?.cgst_rate ??
                                    newItems[idx].cgst_rate ??
                                    0,
                                  sgst_rate:
                                    prod?.sgst_rate ??
                                    newItems[idx].sgst_rate ??
                                    0,
                                  igst_rate:
                                    prod?.igst_rate ??
                                    newItems[idx].igst_rate ??
                                    0,
                                };
                                setQuote({ ...quote, lineItems: newItems });
                              }}
                            >
                              <option value="">-- select --</option>
                              {products.map((p) => (
                                <option
                                  key={p.product_id}
                                  value={String(p.product_id)}
                                >
                                  {p.product_service_name}
                                </option>
                              ))}
                            </select>
                          ) : (
                            item.productName
                          )}
                        </TableCell>
                        <TableCell>
                          {item.hsnSacCode ? String(item.hsnSacCode) : "-"}
                        </TableCell>
                        <TableCell>
                          {isEditing && !isRev ? (
                            <Input
                              className="tw:w-24 tw:border-b tw:border-gray-300 tw:dark:border-gray-500 tw:rounded tw:bg-transparent"
                              type="string"
                              value={
                                item.quantity === null ? "" : item.quantity
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                const newItems = [...quote.lineItems];
                                newItems[idx].quantity =
                                  val === "" ? null : Number(val);
                                setQuote({ ...quote, lineItems: newItems });
                              }}
                            />
                          ) : (
                            `${item.quantity} ${item.unit}`
                          )}
                        </TableCell>
                        <TableCell>₹{formatINR(item.unitPrice)}</TableCell>
                        <TableCell>
                          {isEditing && !isRev ? (
                            <Input
                              className="tw:w-20 tw:border-b tw:border-gray-300 tw:dark:border-gray-500 tw:rounded tw:bg-transparent"
                              type="string"
                              value={
                                item.discount === null ? "0" : item.discount
                              }
                              onChange={(e) => {
                                const val = e.target.value;
                                const newItems = [...quote.lineItems];
                                newItems[idx].discount =
                                  val === "" ? null : Number(val);
                                setQuote({ ...quote, lineItems: newItems });
                              }}
                            />
                          ) : item.discount ? (
                            `₹${formatINR(
                              item.amount * (item.discount / 100)
                            )} (${item.discount}%)`
                          ) : (
                            "0"
                          )}
                        </TableCell>
                        {/* GST Columns */}
                        {isEditing && !isRev ? (
                          (() => {
                            const cgst = item.cgst_rate ?? 0;
                            const sgst = item.sgst_rate ?? 0;
                            const igst = item.igst_rate ?? 0;

                            const bothCGSTSGST = cgst > 0 && sgst > 0; // Rule 1
                            const IGSTApplied = igst > 0; // Rule 2

                            return (
                              <>
                                {/* CGST */}
                                <TableCell>
                                  <Input
                                    className="tw:w-20 tw:border-b tw:border-gray-300 tw:dark:border-gray-500 tw:rounded tw:bg-transparent"
                                    type="string"
                                    disabled={IGSTApplied} // Rule 2: disable when IGST > 0
                                    value={
                                      item.cgst_rate === null
                                        ? "0"
                                        : item.cgst_rate
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const newItems = [...quote.lineItems];

                                      const next =
                                        val === "0" ? null : Number(val);
                                      newItems[idx].cgst_rate = next;

                                      // Apply GST rules + recalc
                                      newItems[idx] = applyGSTRulesToLineItem(
                                        newItems[idx]
                                      );

                                      setQuote({
                                        ...quote,
                                        lineItems: newItems,
                                      });
                                    }}
                                  />
                                </TableCell>

                                {/* SGST */}
                                <TableCell>
                                  <Input
                                    className="tw:w-20 tw:border-b tw:border-gray-300 tw:dark:border-gray-500 tw:rounded tw:bg-transparent"
                                    type="string"
                                    
                                    disabled={IGSTApplied} // Rule 2: disable when IGST > 0
                                    value={
                                      item.sgst_rate === null
                                        ? "0"
                                        : item.sgst_rate
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const newItems = [...quote.lineItems];

                                      const next =
                                        val === "0" ? null : Number(val);
                                      newItems[idx].sgst_rate = next;

                                      // Apply GST rules + recalc
                                      newItems[idx] = applyGSTRulesToLineItem(
                                        newItems[idx]
                                      );

                                      setQuote({
                                        ...quote,
                                        lineItems: newItems,
                                      });
                                    }}
                                  />
                                </TableCell>

                                {/* IGST */}
                                <TableCell>
                                  <Input
                                    className="tw:w-20 tw:border-b tw:border-gray-300 tw:dark:border-gray-500 tw:rounded tw:bg-transparent"
                                    type="string"
                                    
                                    disabled={bothCGSTSGST} // Rule 1: disable when both CGST & SGST > 0
                                    value={
                                      item.igst_rate === null
                                        ? "0"
                                        : item.igst_rate
                                    }
                                    onChange={(e) => {
                                      const val = e.target.value;
                                      const newItems = [...quote.lineItems];

                                      const next =
                                        val === "0" ? null : Number(val);
                                      newItems[idx].igst_rate = next;

                                      // Apply GST rules + recalc
                                      newItems[idx] = applyGSTRulesToLineItem(
                                        newItems[idx]
                                      );

                                      setQuote({
                                        ...quote,
                                        lineItems: newItems,
                                      });
                                    }}
                                  />
                                </TableCell>
                              </>
                            );
                          })()
                        ) : (
                          // VIEW MODE (NOT EDITING) — Show combined GST column
                          <TableCell>
                            ₹{formatINR(item.gstAmount)} ({item.gstRate}%)
                          </TableCell>
                        )}

                        <TableCell>₹{formatINR(item.totalAmount)}</TableCell>
                        {isRev && (
                          <TableCell className="tw:text-left">
                            <button
                              className="tw:h-6 tw:w-6 tw:p-0 tw:text-blue-600 hover:tw:text-blue-800"
                              onClick={() => {
                                if (!canUpdate) {
                                  return toast.warning(
                                    "You don't have Permission , Enable Quotes Edit Permission"
                                  );
                                }
                                openRevisionModalForEdit(
                                  revisions.find(
                                    (r) => r.revision_id === item.revisionId
                                  )!
                                );
                              }}
                              title="Edit Revision Item"
                            >
                              <Pencil size={14} />
                            </button>
                            <button
                              className="tw:h-6 tw:w-6 tw:p-0 tw:text-red-600 hover:tw:text-red-800"
                              onClick={() =>
                                handleDeleteRevision(item.revisionId!)
                              }
                              title="Delete Revision Item"
                            >
                              <Trash2 size={14} />
                            </button>
                          </TableCell>
                        )}
                      </TableRow>
                    );
                  })}
                </TableBody>
              </Table>
            </div>

            {/* Totals */}
            <div className="tw:flex tw:flex-col tw:items-end tw:space-y-1">
              {/* Inline GST info when editing */}
              {isEditing &&
                quote &&
                (() => {
                  const hasBothCGSTSGST = quote.lineItems?.some(
                    (it) => (it.cgst_rate ?? 0) > 0 && (it.sgst_rate ?? 0) > 0
                  );
                  const hasIGSTApplied = quote.lineItems?.some(
                    (it) => (it.igst_rate ?? 0) > 0
                  );

                  if (!hasBothCGSTSGST && !hasIGSTApplied) return null;

                  return (
                    <p className="tw:text-red-600 tw:text-xs tw:font-semibold tw:text-right">
                      {hasBothCGSTSGST &&
                        "* IGST disabled because BOTH CGST & SGST are entered. "}
                      {hasIGSTApplied &&
                        "* CGST & SGST disabled because IGST is entered."}
                    </p>
                  );
                })()}

              <div className="tw:w-64 tw:space-y-2">
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                    Subtotal:
                  </span>
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                    ₹{formatINR(displayedSubtotal)}
                  </span>
                </div>
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    Total GST:
                  </span>
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    ₹{formatINR(displayedTotalGst)}
                  </span>
                </div>
                <div className="tw:flex tw:justify-between tw:border-t tw:pt-2">
                  <span className="tw:font-semibold tw:text-indigo-600 tw:dark:text-indigo-400">
                    Grand Total:
                  </span>
                  <span className="tw:font-bold tw:text-indigo-600 tw:dark:text-indigo-400">
                    ₹{formatINR(displayedGrandTotal)}
                  </span>
                </div>
              </div>
            </div>

            {/* Terms */}
            {isEditing ? (
              <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                Terms & Conditions:
              </h3>
            ) : null}
            {isEditing ? (
              <textarea
                className="tw:w-full tw:p-2 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded"
                rows={4}
                value={quote.terms_conditions ?? ""}
                onChange={(e) =>
                  setQuote({ ...quote, terms_conditions: e.target.value || "" })
                }
              />
            ) : (
              quote.terms_conditions && (
                <div className="tw:border-t tw:pt-4">
                  <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Terms & Conditions:
                  </h3>
                  <p className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
                    {quote.terms_conditions}
                  </p>
                </div>
              )
            )}
          </CardContent>
        </Card>
      </motion.div>

      {/* Revision Modal */}
      {revisionModal && (
        <div className="tw:fixed tw:inset-0 tw:bg-black/50 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm">
          <div className="tw:bg-white tw:dark:bg-gray-900 tw:max-w-2xl tw:w-full tw:max-h-[90vh] tw:rounded-xl tw:shadow-2xl tw:overflow-hidden">
            <div className="tw:flex tw:justify-between tw:items-center tw:p-6 tw:border-b tw:border-gray-200">
              <h2 className="tw:text-xl tw:font-semibold tw:dark:text-white">
                {editingRevisionId ? "Edit Revision Item" : "Add Revision Item"}
              </h2>
              <button
                onClick={() => {
                  setRevisionModal(false);
                  resetRevisionForm();
                }}
                className="tw:text-gray-400 hover:tw:text-gray-600"
                title="Close"
              >
                <X className="tw:h-5 tw:w-5" />
              </button>
            </div>
            <div className="tw:p-6 tw:space-y-4 tw:max-h-[60vh] tw:overflow-y-auto">
              <div className="tw:grid tw:grid-cols-1 tw:gap-0">
                <label>Product</label>
                <select
                  className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800 tw:text-sm tw:mt-1"
                  value={selectedProductId}
                  onChange={(e) => {
                    const v = e.target.value;
                    setSelectedProductId(v);
                    const selected = products.find(
                      (p) => String(p.product_id) === String(v)
                    );
                    if (selected) {
                      setUnitPrice(selected.unit_price || 0);
                      setCgstRate(selected.cgst_rate || 0);
                      setHsnCode(selected.hsn_sac_code || ""); // ✅ Auto-update HSN
                    }
                  }}
                >
                  <option value="">Select product</option>
                  {products.map((p) => (
                    <option key={p.product_id} value={p.product_id}>
                      {p.product_service_name} – ₹{formatINR(p.unit_price)} -{p.unit_measurement}
                    </option>
                  ))}
                </select>
              </div>
              <div className="tw:grid tw:grid-cols-2 tw:gap-4">
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Quantity
                  </label>
                  <Input
                    type="number"
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(parseInt(e.target.value) ?? 0)}
                  />
                </div>
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Unit Price
                  </label>
                  <Input
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500  tw:disabled:bg-gray-100 tw:dark:disabled:bg-gray-700 tw:disabled:cursor-not-allowed"
                    type="text"
                    step="0.01"
                    disabled
                    value={formatINR(unitPrice ?? 0)}
                    onChange={(e) =>
                      setUnitPrice(parseFloat(e.target.value) ?? 0)
                    }
                  />
                </div>
              </div>
              <div className="tw:grid tw:grid-cols-2 tw:gap-4">
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Discount (%)
                  </label>
                  <Input
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                    type="number"
                    value={discount === null ? "" : discount}
                    onChange={(e) =>
                      setDiscount(
                        e.target.value === "" ? null : Number(e.target.value)
                      )
                    }
                  />
                </div>
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    HSN/SAC Code
                  </label>
                  <Input
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                    value={hsnCode}
                    onChange={(e) => {
                      setHsnCode(e.target.value);
                    }}
                  />
                </div>
              </div>
              <div className="tw:grid tw:grid-cols-3 tw:gap-4">
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    CGST (%)
                  </label>
                  <Input
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                    type="number"
                    disabled={modalIGSTApplied}
                    value={cgstRate ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const next = val === "" ? null : parseFloat(val);

                      setCgstRate(next);

                      // Rule 1 — Both CGST & SGST > 0 => IGST → 0
                      if ((next ?? 0) > 0 && (sgstRate ?? 0) > 0) {
                        setIgstRate(0);
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    SGST (%)
                  </label>
                  <Input
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                    type="number"
                    disabled={modalIGSTApplied} // Rule 2
                    value={sgstRate ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const next = val === "" ? null : parseFloat(val);

                      setSgstRate(next);

                      // Rule 1 — Both CGST & SGST > 0 => IGST → 0
                      if ((next ?? 0) > 0 && (cgstRate ?? 0) > 0) {
                        setIgstRate(0);
                      }
                    }}
                  />
                </div>
                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    IGST (%)
                  </label>
                  <Input
                    className="tw:w-full tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                    type="number"
                    disabled={modalBothCGSTSGST} // Rule 1
                    value={igstRate ?? ""}
                    onChange={(e) => {
                      const val = e.target.value;
                      const next = val === "" ? null : parseFloat(val);

                      setIgstRate(next);

                      // Rule 2 — IGST > 0 => CGST & SGST → 0
                      if ((next ?? 0) > 0) {
                        setCgstRate(0);
                        setSgstRate(0);
                      }
                    }}
                  />
                </div>
              </div>
              {(modalBothCGSTSGST || modalIGSTApplied) && (
                <p className="tw:text-red-600 tw:text-xs tw:font-semibold tw:text-right">
                  {modalBothCGSTSGST &&
                    "* IGST disabled because BOTH CGST & SGST are entered. "}
                  {modalIGSTApplied &&
                    "* CGST & SGST disabled because IGST is entered."}
                </p>
              )}

              {/* Total Preview */}
              <div className="tw:pt-2 tw:border-t tw:border-gray-200 tw:mt-2 tw:space-y-1">
                {(() => {
                  const d = discount ?? 0;
                  const c = cgstRate ?? 0;
                  const s = sgstRate ?? 0;
                  const i = igstRate ?? 0;

                  const base = quantity * (unitPrice ?? 0);
                  const discountAmount = (base * d) / 100;
                  const taxable = base - discountAmount;
                  const gstTotal = (taxable * (c + s + i)) / 100;
                  const grandTotal = taxable + gstTotal;

                  return (
                    <>
                      <p className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">
                        <span className="tw:font-semibold">Base Amount:</span> ₹
                        {formatINR(base)}
                      </p>

                      {d > 0 && (
                        <p className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">
                          <span className="tw:font-semibold">
                            Discount ({d}%):
                          </span>{" "}
                          -₹{discountAmount.toFixed(2)}
                        </p>
                      )}

                      <p className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">
                        <span className="tw:font-semibold">Taxable Value:</span>{" "}
                        ₹{formatINR(taxable)}
                      </p>

                      {c > 0 && (
                        <p>
                          <span className="tw:font-semibold">CGST ({c}%):</span>{" "}
                          ₹{formatINR((taxable * c) / 100)}
                        </p>
                      )}
                      {s > 0 && (
                        <p>
                          <span className="tw:font-semibold">SGST ({s}%):</span>{" "}
                          ₹{formatINR((taxable * s) / 100)}
                        </p>
                      )}
                      {i > 0 && (
                        <p>
                          <span className="tw:font-semibold">IGST ({i}%):</span>{" "}
                          ₹{formatINR((taxable * i) / 100)}
                        </p>
                      )}

                      <p className="tw:text-sm tw:font-medium tw:text-gray-800 tw:dark:text-gray-100">
                        <span className="tw:font-semibold">Total GST:</span> ₹
                        {formatINR(gstTotal)}
                      </p>

                      <p className="tw:text-sm tw:font-bold tw:text-indigo-600 tw:dark:text-indigo-400 tw:border-t tw:pt-1">
                        <span className="tw:font-semibold">Grand Total:</span> ₹
                        {formatINR(grandTotal)}
                      </p>
                    </>
                  );
                })()}
              </div>
            </div>
            <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end">
              <Button
                variant="outline"
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                onClick={() => {
                  resetRevisionForm();
                  setRevisionModal(false);
                  setEditingRevisionId(null);
                }}
              >
                Cancel
              </Button>
              <Button
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all tw:mr-5"
                onClick={async () => {
                  if (!selectedProductId)
                    return toast.warning("Please select a product");
                  const basePayload = {
                    product_id: selectedProductId,
                    quantity,
                    // ensure unit_price is a number (API expects number)
                    unit_price: unitPrice ?? 0,
                    hsn_sac_code: hsnCode || null,
                    description: description || null,
                    discount: discount ?? null,
                    cgst_rate: cgstRate ?? null,
                    sgst_rate: sgstRate ?? null,
                    igst_rate: igstRate ?? null,
                  };
                  try {
                    if (editingRevisionId) {
                      await updateRevisionItem(
                        { revision_id: editingRevisionId, ...basePayload },
                        token
                      );
                    } else {
                      const firstItem = quote.quote_item_data[0];
                      if (!firstItem?.id_quote_items) return;
                      await postRevisionItem(
                        {
                          id_quote_items: firstItem.id_quote_items,
                          ...basePayload,
                        },
                        token
                      );
                    }
                    setRevisionModal(false);
                    resetRevisionForm();
                    const updatedRevs = await getAllRevisionItems(token);
                    setRevisions(
                      updatedRevs.filter((r) => r.quote_id === Number(id))
                    );
                    await refreshQuoteData();
                  } catch (error) {
                    console.error("Error saving revision:", error);
                  }
                }}
              >
                {editingRevisionId ? "Update Revision" : "Add Revision"}
              </Button>
            </div>
          </div>
        </div>
      )}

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
                  <h2 className="tw:text-sm tw:font-semibold tw:dark:tw:text-gray-100">
                    Delete Quote
                  </h2>
                  <p className="tw:text-xs tw:text-gray-600 tw:dark:tw:text-gray-300">
                    Are you sure you want to delete this quote? This action
                    cannot be undone.
                  </p>
                  <div className="tw:flex tw:gap-3 tw:mt-4">
                    <button
                      onClick={() => setDeleteModal({ open: false })}
                      className="btn btn-primary tw:text-sm tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700"
                    >
                      Cancel
                    </button>
                    <Button
                      variant="destructive"
                      onClick={handleDelete}
                      className="tw:ms-2 tw:text-sm btn btn-danger"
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
    </div>
  );
}
