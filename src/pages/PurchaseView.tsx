import { useState, useRef, useEffect, useCallback } from "react";
import { Link, useParams } from "react-router-dom";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowLeft,
  Download,
  Pencil,
  Building2,
  Mail,
  PhoneCall,
  Warehouse,
  CreditCard,
  User,
  Trash2,
  XCircle,
  CheckCircle,
  Loader2,
  Clock,
  ChevronDown,
  AlertTriangle,
} from "lucide-react";
import { Card, CardContent, CardHeader } from "../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Button } from "../components/ui/button";
import { toast } from "sonner";
import html2pdf, { type Html2PdfOptions } from "html2pdf.js";
import {
  createPurchaseOrderItem,
  deletePurchaseOrderItem,
  getPurchaseOrderItems,
  updatePurchaseOrderItem,
  type PurchaseOrderItemRecord,
} from "../api/purchaseOrderItems";
import {
  getSinglePurchaseOrder,
  updatePurchaseOrder,
  type PurchaseOrderRecord,
} from "../api/purchaseOrder";
import { useAuthToken } from "../core/data/redux/hooks";
import { getVendorItems } from "../api/vendorItems";
import { updateVendor } from "../api/vendorMaster";
import Spinner from "../components/ui/spinner";
import { useCan } from "../core/data/permission/useCan";
import { AppFooter } from "../components/ui/AppFooter";
import {
  getAllSettings,
  getCompanyLogo,
  type SettingRecord,
} from "../api/settings";


/**
 * PurchaseView.tsx
 *
 * - Dynamic S.No implemented (index + 1)
 * - Loads PO header via getSinglePurchaseOrder(poId, token)
 * - Loads PO items via getPurchaseOrderItems(token, 0, 1000, poId)
 * - Editing: inline edits for items and header fields already present in your UI are preserved
 * - Save: calls updatePurchaseOrder(...) and updatePurchaseOrderItem(...) for each item
 *   (vendor fields included in purchase order payload so backend can update vendor through same endpoint if supported)
 * - Calculations: Uses Global PO GST rates (cgst_rate / sgst_rate / igst_rate) per your Option B
 *   taxableAmount = subtotal - discount
 *   If igst > 0 => totalGST = taxableAmount * igst/100
 *   Else => totalGST = taxableAmount * ((cgst + sgst)/100)
 *   grandTotal = taxableAmount + totalGST
 * - insurance, freight, serviceCharge are editable but NOT included in calculations (display only)
 * - PDF generation: dynamic template with multiple item rows
 *
 * Notes:
 * - This file preserves your UI structure and classnames exactly.
 * - It uses the provided API functions (getSinglePurchaseOrder, getPurchaseOrderItems,
 *   updatePurchaseOrder, updatePurchaseOrderItem).
 */

// safe number conversion helper
const safeNum = (v: any, fallback = 0) =>
  Number(v === null || v === undefined || v === "" ? fallback : v);

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export default function PurchaseView() {
  const printableRef = useRef<HTMLDivElement>(null);
  const { id } = useParams<{ id: string }>();
  const poId = Number(id);
  const token = useAuthToken();
  const [deleteId, setDeleteId] = useState<number | null>(null);
    const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [vendorItems, setVendorItems] = useState<any[]>([]);
  const [status, setStatus] = useState<"Pending" | "Approved" | "Rejected">(
    "Pending"
  );
  const [statusDropdownOpen, setStatusDropdownOpen] = useState(false);
  const [saving, setSaving] = useState(false);


  // 🔐 Permission checks for Clients module
  const canUpdate = useCan("Purchases", "write");
  const canExport = useCan("Purchases", "export");

  // Dynamic data for PDF
  const [company, setCompany] = useState<SettingRecord | null>(null);
  const [companyLogoBase64, setCompanyLogoBase64] = useState<string>("");
  console.log("Company settings for PDF:", companyLogoBase64);

  const [po, setPo] = useState<{
    poNumber: string;
    date: string | null;
    deliveryDate: string | null;
    status: string | null;
    created: string;
    createdDate: string;
    updated: string | null;
    updatedDate: string | null;
    vendor: {
      name: string;
      contact: string;
      email: string;
      phone: string | number;
      gstin: string;
      payment: string;
      vendor_id?: number | null;
    };
    items: Array<{
      id: number; // po_items_id
      productName: string;
      hsnSacCode: string | number | null;
      quantity: number;
      unit: string;
      unitPrice: number;
      size: string | null;
      gsm: number | null;
      totalAmount: number;
      __raw?: PurchaseOrderItemRecord;
    }>;
    totals: {
      subtotal: number;
      discount: number;
      insurance: number;
      igst: number;
      sgst: number;
      cgst: number;
      freight: number;
      serviceCharge: number;
      totaltax: number;
      grandTotal: number;
    };
    notes: string | null;
    po_id?: number;
    payment_terms?: string | null;
    note?: string | null;
  }>({
    poNumber: "",
    date: null,
    deliveryDate: null,
    status: null,
    created: "",
    createdDate: "",
    updated: null,
    updatedDate: null,
    vendor: {
      name: "",
      contact: "",
      email: "",
      phone: "",
      gstin: "",
      payment: "",
      vendor_id: null,
    },
    items: [],
    totals: {
      subtotal: 0,
      discount: 0,
      insurance: 0,
      igst: 0,
      sgst: 0,
      cgst: 0,
      freight: 0,
      serviceCharge: 0,
      totaltax: 0,
      grandTotal: 0,
    },
    notes: "",
    po_id: undefined,
    payment_terms: "",
    note: "",
  });

  const PAYMENT_OPTIONS = [
    { value: "Credit Card", label: "Credit Card" },
    { value: "Debit Card", label: "Debit Card" },
    { value: "Net Banking", label: "Net Banking" },
    { value: "UPI", label: "UPI" },
    { value: "Cash", label: "Cash" },
    { value: "Bank Transfer", label: "Bank Transfer" }, // Added a common one
  ];

  // load PO header and items
  const loadPurchaseOrder = useCallback(async () => {
    if (!poId || isNaN(poId)) {
      toast.error("Invalid purchase order id");
      return;
    }
    setLoading(true);
    try {
      const poResp: PurchaseOrderRecord = await getSinglePurchaseOrder(
        poId,
        token
      );
      const itemsResp: PurchaseOrderItemRecord[] = await getPurchaseOrderItems(
        token,
        0,
        1000,
        poId
      );

      // map items
      const mappedItems = (itemsResp || []).map((it) => {
        const totalAmount =
          safeNum(it.total_amount, 0) ||
          safeNum(it.quantity, 0) * safeNum(it.unit_price, 0);
        return {
          id: it.po_items_id,
          productName:
            (it.vendor_item && it.vendor_item.item_name) ||
            it.description ||
            "",
          hsnSacCode: (it.vendor_item && it.vendor_item.HSN_SAC_code) ?? null,
          quantity: safeNum(it.quantity, 0),
          unit: (it.vendor_item && it.vendor_item.uom) || "",
          unitPrice: safeNum(it.unit_price, 0),
          size: it.size ?? null,
          gsm: it.gsm ?? null,
          totalAmount,
          __raw: it,
        };
      });

      const mappedPo = {
        poNumber: poResp.po_number ?? "",
        date: poResp.po_date ?? null,
        deliveryDate: poResp.expected_delivery_date ?? null,
        status: poResp.status ?? null,
        created: poResp.created_by_name ?? "",
        createdDate: poResp.created_date ?? "",
        updated: poResp.modified_by_name ?? null,
        updatedDate: poResp.modified_date ?? null,
        vendor: {
          name: poResp.vendor?.company_name ?? "",
          contact: poResp.vendor?.contact_person ?? "",
          email: poResp.vendor?.email_address ?? "",
          phone: poResp.vendor?.phone_number ?? "",
          gstin: poResp.vendor?.GSTIN ?? "",
          payment: poResp.payment_terms ?? "",
          vendor_id: poResp.vendor_id ?? null,
        },
        items: mappedItems,
        totals: {
          subtotal: safeNum(poResp.total_item_amount, 0),
          discount: safeNum(poResp.overall_discount, 0),
          insurance: safeNum(poResp.overall_insurance, 0),
          igst: safeNum(poResp.igst_rate, 0),
          sgst: safeNum(poResp.sgst_rate, 0),
          cgst: safeNum(poResp.cgst_rate, 0),
          freight: safeNum(poResp.overall_freight, 0),
          serviceCharge: safeNum(poResp.overall_service_charge, 0),
          totaltax: safeNum(poResp.total_tax_amount, 0),
          grandTotal: safeNum(poResp.grand_total_amount, 0),
        },
        notes: poResp.note ?? "",
        po_id: poResp.po_id,
        payment_terms: poResp.payment_terms ?? "",
        note: poResp.note ?? null,
      };
      setPo(mappedPo);
      setStatus(
        (mappedPo.status as "Pending" | "Approved" | "Rejected") ?? "Pending"
      );
    } catch (err) {
      console.error("Failed to load PO", err);
    } finally {
      setLoading(false);
    }
  }, [poId, token]);

  useEffect(() => {
    loadPurchaseOrder();
  }, [loadPurchaseOrder]);

    const closeDeleteModal = useCallback(() => {
    setIsDeleteModalOpen(false);
    setDeleteId(null);
  }, []);

    const handleDeleteItem = async (po_items_id: number) => {
    if (!po_items_id) return; // CHANGE: Guard clause for safety (null ID won't delete).
    try {
      await deletePurchaseOrderItem(po_items_id, token);
      await loadPurchaseOrder(); // refresh
   
      closeDeleteModal(); // CHANGE: Close modal after success—ties back to state management.
    } catch (err) {
      toast.error("Failed to delete item"); // CHANGE: Added error toast for better UX.
    }
  };

  const onSelectProduct = async (vendor_item_id: string) => {
    if (!po.po_id) {
      toast.error("Cannot add item: Purchase Order not loaded");
      return;
    }

    const item = vendorItems.find(
      (p) => String(p.vendor_item_id) === vendor_item_id
    );
    if (!item) return;

    try {
      const payload = {
        vendor_item_id: item.vendor_item_id,
        quantity: 1,
        unit_price: Number(item.unit_cost) || 0,
        description: item.item_name,
        size: null,
        gsm: null,
        cgst_rate: po.totals.cgst,
        sgst_rate: po.totals.sgst,
        igst_rate: po.totals.igst,
      };

      const newItems = await createPurchaseOrderItem(po.po_id!, payload, token);
      await loadPurchaseOrder(); // refresh full PO including new item
      toast.success("Item added successfully");
      newItems;
    } catch (err) {}
  };
  useEffect(() => {
    if (!token) return;
    (async () => {
      try {
        const vi: any = await getVendorItems(token, 0, 200);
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

  // recalc totals whenever items, discount, or rates change
  const recalcTotals = useCallback(() => {
    setPo((prev) => {
      const subtotal = prev.items.reduce(
        (s, it) => s + safeNum(it.totalAmount, 0),
        0
      );

      const discountRate = safeNum(prev.totals.discount, 0);
      const cgst = safeNum(prev.totals.cgst, 0);
      const sgst = safeNum(prev.totals.sgst, 0);
      const igst = safeNum(prev.totals.igst, 0);
      const discountValue = subtotal * (discountRate / 100);
      const taxableAmount = subtotal - discountValue;
      let totaltax = 0;
      if (taxableAmount > 0) {
        if (igst > 0) {
          totaltax = (taxableAmount * igst) / 100;
        } else {
          totaltax = (taxableAmount * (cgst + sgst)) / 100;
        }
      } else {
        totaltax = 0;
      }

      const grandTotal = taxableAmount + totaltax;

      return {
        ...prev,
        totals: {
          ...prev.totals,
          subtotal,
          totaltax,
          grandTotal,
        },
      };
    });
  }, []);

  useEffect(() => {
    recalcTotals();
  }, [
    po.items,
    po.totals.discount,
    po.totals.cgst,
    po.totals.sgst,
    po.totals.igst,
    recalcTotals,
  ]);

  // whenever items or rates/discount change, recalc
  useEffect(() => {
    setPo((prev) => {
      const cgst = safeNum(prev.totals.cgst);
      const sgst = safeNum(prev.totals.sgst);
      const igst = safeNum(prev.totals.igst);

      // Rule 1 — If BOTH CGST & SGST > 0 → IGST reset to 0
      if (cgst > 0 && sgst > 0 && igst !== 0) {
        return {
          ...prev,
          totals: { ...prev.totals, igst: 0 },
        };
      }

      // Rule 2 — If IGST > 0 → CGST & SGST reset to 0
      if (igst > 0 && (cgst !== 0 || sgst !== 0)) {
        return {
          ...prev,
          totals: { ...prev.totals, cgst: 0, sgst: 0 },
        };
      }

      return prev;
    });
  }, [po.totals.cgst, po.totals.sgst, po.totals.igst]);

  // GST logic states
  const cgst = safeNum(po.totals.cgst);
  const sgst = safeNum(po.totals.sgst);
  const igst = safeNum(po.totals.igst);

  const bothCGSTSGST = cgst > 0 && sgst > 0; // Rule 1
  const IGSTApplied = igst > 0; // Rule 2

  const saveStatus = async (newStatus: "Approved" | "Rejected") => {
    if (saving) return;
    setSaving(true);
    setStatus(newStatus); // Optimistic UI update

    try {
      await updatePurchaseOrder(
        {
          po_id: po.po_id ?? 0,
          vendor_id: po.vendor?.vendor_id ?? null,
          status: newStatus,
        },
        token
      );
      await loadPurchaseOrder(); // Sync with server
      toast.success("Status updated Successfully!");
    } catch (err) {
      await loadPurchaseOrder(); // Revert on error
    } finally {
      setSaving(false);
      setStatusDropdownOpen(false);
    }
  };

  // handle inline item updates (quantity, unitPrice, etc.)
  const handleItemChange = (
    po_items_id: number,
    field:
      | "quantity"
      | "unitPrice"
      | "size"
      | "gsm"
      | "productName"
      | "hsnSacCode",
    value: string | number | null
  ) => {
    setPo((prev) => {
      const nextItems = prev.items.map((it) => {
        if (it.id !== po_items_id) return it;
        const updated = { ...it };
        if (field === "quantity") updated.quantity = Number(value ?? 0);
        if (field === "unitPrice") updated.unitPrice = Number(value ?? 0);
        if (field === "size") updated.size = value ? String(value) : null;
        if (field === "gsm")
          updated.gsm = value === null || value === "" ? null : Number(value);
        if (field === "productName") updated.productName = String(value ?? "");
        if (field === "hsnSacCode") updated.hsnSacCode = value ?? null;

        updated.totalAmount =
          safeNum(updated.quantity, 0) * safeNum(updated.unitPrice, 0);
        return updated;
      });

      return {
        ...prev,
        items: nextItems,
      };
    });
    // totals will recalc by effect
  };

  const handleHeaderChange = (field: string, value: any) => {
    setPo((p) => {
      if (field === "date") return { ...p, date: value };
      if (field === "deliveryDate") return { ...p, deliveryDate: value };
      if (field === "notes") return { ...p, notes: value };
      return p;
    });
  };

  // Save handler:
  // 1) update purchase order (header + vendor fields included)
  // 2) update each item via updatePurchaseOrderItem
  // 3) reload PO
  const handleSave = async () => {
    if (!po.po_id) {
      toast.error("Missing purchase order id");
      return;
    }

    if (!po.vendor.name) {
      toast.error("Fill Vendor Name");
      return;
    }
    if (!po.vendor.email) {
      toast.error("Fill Vendor Email");
      return;
    }
    if (!po.vendor.phone) {
      toast.error("Fill Vendor Phone Number");
      return;
    }
    if (!po.date) {
      toast.error("Fill Date");
      return;
    }
    if (!po.deliveryDate) {
      toast.error("Fill Delivery Date");
      return;
    }
    if (!po.payment_terms) {
      toast.error("Fill Payment Terms");
      return;
    }

    setLoading(true);
    try {
      // ───── 1. Update Vendor Details (Separate API Call) ─────
      const vendorPayload = {
        company_name: po.vendor.name.trim(),
        contact_person: po.vendor.contact.trim(),
        email_address: po.vendor.email.trim(),
        phone_number:
          Number(String(po.vendor.phone || "").replace(/\D+/g, "")) || 0,
        GSTIN: po.vendor.gstin.trim(),
        // optional fields if you ever add them later
        company_website: "",
        company_address: "",
        status: true,
      };
      // only call updateVendor when vendor_id is a valid number
      if (typeof po.vendor.vendor_id === "number") {
        await updateVendor(po.vendor.vendor_id, vendorPayload, token);
      } else {
        // vendor_id missing — skip vendor update
      }
      // prepare PO payload (we include vendor fields as extra form entries to support backend that accepts them)
      const poUpdatePayload: any = {
        po_id: po.po_id,
        vendor_id: po.vendor.vendor_id ?? null,
        po_date: po.date ?? null,
        expected_delivery_date: po.deliveryDate ?? null,
        note: po.notes ?? null,
        payment_terms: po.payment_terms ?? null,
        overall_discount: safeNum(po.totals.discount), // ← was po.totals.discount ?? 0 → wrong!
        overall_insurance: safeNum(po.totals.insurance),
        overall_freight: safeNum(po.totals.freight),
        overall_service_charge: safeNum(po.totals.serviceCharge),
        cgst_rate: safeNum(po.totals.cgst),
        sgst_rate: safeNum(po.totals.sgst),
        igst_rate: safeNum(po.totals.igst),
        // vendor fields included for backend handling (if supported)
        company_name: po.vendor.name,
        contact_person: po.vendor.contact,
        email_address: po.vendor.email,
        phone_number: Number(String(po.vendor.phone ?? "").replace(/\D+/g, "")),
        GSTIN: po.vendor.gstin,
      };

      // update header (and vendor fields if backend supports)
      await updatePurchaseOrder(poUpdatePayload, token);

      // update items
      for (const it of po.items) {
        const raw = it.__raw;
        const updatePayload: any = {
          po_id: po.po_id,
          vendor_item_id: raw?.vendor_item_id ?? undefined,
          quantity: it.quantity,
          unit_price: it.unitPrice,
          size: it.size ?? null,
          gsm: it.gsm ?? null,
          overall_discount: safeNum(po.totals.discount), // ← was po.totals.discount ?? 0 → wrong!
          overall_insurance: safeNum(po.totals.insurance),
          overall_freight: safeNum(po.totals.freight),
          overall_service_charge: safeNum(po.totals.serviceCharge),
          cgst_rate: raw?.cgst_rate ?? po.totals.cgst ?? null,
          sgst_rate: raw?.sgst_rate ?? po.totals.sgst ?? null,
          igst_rate: raw?.igst_rate ?? po.totals.igst ?? null,
          description: raw?.description ?? it.productName ?? null,
        };

        try {
          await updatePurchaseOrderItem(it.id, updatePayload, token);
        } catch (err) {
          console.error("Failed to update item", it.id, err);
          toast.error(`Failed to update item ${it.productName}`);
          // continue updating remaining items
        }
      }

      // refresh
      await loadPurchaseOrder();
      setIsEditing(false);
      toast.success("Purchase order saved");
    } catch (err) {
      console.error("Save failed", err);
      toast.error("Failed to save purchase order");
    } finally {
      setLoading(false);
    }
  };

  // PDF generation - dynamic template with multiple item rows
  const handleDownloadPDF = async () => {
    if (!printableRef.current) return;
    if (!canExport) {
      return toast.warning("You don't have permission to Download Order");
    }
    try {
      const rowsHtml = po.items
        .map((it, idx) => {
          const qtyText = `${it.quantity} ${it.unit || ""}`.trim();
          return `<tr>
            <td style="padding:8px;border:1px solid #e5e7eb;text-align:center;">${
              idx + 1
            }</td>
            <td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(
              it.productName
            )}</td>
            <td style="padding:8px;border:1px solid #e5e7eb;;text-align:center;">${escapeHtml(
              String(it.size ?? "-")
            )}</td>
            <td style="padding:8px;border:1px solid #e5e7eb;">${escapeHtml(
              String(it.hsnSacCode ?? "-")
            )}</td>
            <td style="padding:8px;border:1px solid #e5e7eb;text-align:center;">${escapeHtml(
              qtyText
            )}</td>
            <td style="padding:8px;border:1px solid #e5e7eb;text-align:right;">₹${formatINR(
              safeNum(it.unitPrice)
            )}
           </td> 
            
            <td style="padding:8px;border:1px solid #e5e7eb;;text-align:center;">${escapeHtml(
              String(it.gsm ?? "-")
            )}</td>
            <td style="padding:8px;border:1px solid #e5e7eb;text-align:right;">₹${formatINR(
              safeNum(it.totalAmount)
            )}
           </td>
          </tr>`;
        })
        .join("");

      // compute totals (consistent with UI logic)
      const subtotal = safeNum(po.totals.subtotal);
      const discountRate = safeNum(po.totals.discount);
      const discountValue = subtotal * (discountRate / 100);
      const taxableAmount = subtotal - discountValue;
      let totalGST = 0;
      const igst = safeNum(po.totals.igst);
      const cgst = safeNum(po.totals.cgst);
      const sgst = safeNum(po.totals.sgst);

      if (taxableAmount > 0) {
        if (igst > 0) {
          totalGST = (taxableAmount * igst) / 100;
        } else {
          totalGST = (taxableAmount * (cgst + sgst)) / 100;
        }
      }

      const grandTotal = taxableAmount + totalGST;

      const companyPhone = company?.phone_number || "";
      const companyEmail = company?.email || "";
      const companyWebsite = company?.website || "";
     
      // build HTML (keeps same layout as your previous template but with dynamic values)
      const html = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<title>Purchase Order ${escapeHtml(
        po.poNumber || String(po.po_id || "")
      )}</title>
<style>
  @page { margin: 0; }
  body { font-family: 'Outfit', Arial, sans-serif; margin:0; padding:0; background:#fff; color:#1f2937; }
  .container { width:210mm; min-height:297mm; padding:20mm 15mm; box-sizing:border-box; }
  .header { border-bottom:2px solid #e5e7eb; padding-bottom:12px; margin-bottom:20px; }
  .header-inner { display:flex; align-items:center; gap:12px; }
  .logo { height:70px; }
  .company { font-size:12px; color:#374151; }
  .company h1 { margin:0 0 2px; font-size:18px; font-weight:600; color:#f97316; }
  .info { display:flex; justify-content:space-between; margin-bottom:16px; }
  .info div { width:48%; }
  .info h3 { margin:0 0 6px; color:#2563eb; font-size:14px; }
  .info p { margin:0; font-size:13px; }
  table { width:100%; border-collapse:collapse; font-size:12px; margin-bottom:12px; }
  th { background:#2563eb; color:#fff; padding:8px; text-align:left; font-size:12px; }
  th.qty, th.rate, th.amt { text-align:center; }
  td { padding:8px; border:1px solid #e5e7eb; font-size:12px; }
  tr:nth-child(even) td { background:#f9fafb; }
  .totals { text-align:right; margin-top:8px; font-size:13px; }
  .totals p { margin:4px 0; }
  .totals h2 { margin:8px 0 0; color:#2563eb; font-size:16px; }
  .notes { margin-top:12px; font-size:12px; }
  .footer { margin-top:24px; text-align:center; font-size:11px; color:#6b7280; }
  .footer hr { border:none; border-top:1px solid #e5e7eb; margin-bottom:6px; }
</style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div class="header-inner">
        <img src="${companyLogoBase64}"
     class="logo"
     alt="Company Logo"
     crossorigin="anonymous"
     referrerpolicy="no-referrer"/>
        <div class="company">
          <h1>GANESH CARTONS INDIA PRIVATE LIMITED</h1>
          <p>Phone: ${escapeHtml(String(companyPhone))}</p>
          <p>Email: ${escapeHtml(companyEmail)}</p>
          <p>Website: ${escapeHtml(companyWebsite || "-")}</p>
        </div>
      </div>
    </div>
    <div class="info">
      <div>
        <h3>Order To</h3>
        <p><strong>${escapeHtml(po.vendor.name)}</strong></p>
        <p>Email : ${escapeHtml(po.vendor.email || "-")}</p>
        <p>Contact: ${escapeHtml(String(po.vendor.contact || "-"))}</p>
        <p>Phone : ${escapeHtml(String(po.vendor.phone || "-"))}</p>
        <p>GSTIN : ${escapeHtml(po.vendor.gstin || "-")}</p>
      </div>
      <div style="text-align:right;">
        <h3>Order Details</h3>
        <p><strong>P.Order No :</strong> ${escapeHtml(
          po.poNumber || String(po.po_id || "")
        )}</p>
        <p><strong>Date :</strong> ${escapeHtml(formatDateForPdf(po.date))}</p>
        <p><strong>Delivery Expected :</strong> ${escapeHtml(
          formatDateForPdf(po.deliveryDate)
        )}</p>
      </div>
    </div>

    <div style="margin-bottom:12px;"><strong>Payment Terms:</strong> ${escapeHtml(
      po.payment_terms ?? "-"
    )}</div>
    <table>
      <thead>
        <tr>
          <th style="width:6%;">S.No</th>
          <th style="width:36%;">Description</th>
          <th class="rate" style="width:12%;">Size</th>
          <th style="width:12%;">HSN/SAC</th>
          <th class="qty" style="width:10%;">Qty</th>
          <th class="rate" style="width:12%;">Unit Price</th>        
          <th class="rate" style="width:12%;">GSM</th>
          <th class="amt" style="width:12%;">Amount</th>
        </tr>
      </thead>
      <tbody>
        ${rowsHtml}
      </tbody>
    </table>
    <div class="totals">
      <p><strong>Sub Total :</strong> ₹${formatINR(
        safeNum(po.totals.subtotal)
      )}</p>
      <p><strong>Discount :</strong> ${safeNum(po.totals.discount)}%</p>
      <p><strong>Insurance :</strong> ${safeNum(po.totals.insurance)}%</p>
      <p><strong>IGST :</strong> ${safeNum(po.totals.igst)}%</p>
      <p><strong>SGST: ${safeNum(po.totals.sgst)}%</p>
      <p><strong>CGST :</strong> ${safeNum(po.totals.cgst)}%</p>
      <p><strong>Freight :</strong> ₹${formatINR(
        safeNum(po.totals.freight)
      )}</p>
      <p><strong>Service :</strong> ₹${formatINR(
        safeNum(po.totals.serviceCharge)
      )}</p>
      <p><strong>Total GST :</strong> ₹${formatINR(safeNum(totalGST))}</p>
      <h2>Grand Total : ₹${formatINR(safeNum(grandTotal))}</h2>
    </div>
    <div class="notes">
      <h5>Notes</h5>
      <p>${escapeHtml(po.notes || "-")}</p>
    </div>
   <div class="signature-section" style="margin-top: 50px; width: 100%; font-size: 13px;">
  <table style="width: 100%; border-collapse: separate; border-spacing: 0;">
    <tr>
      <td style="width: 33.33%; padding: 0; border: 1px solid #333; vertical-align: middle;">
        <div style="padding: 8px 12px; text-align: center; background: #f3f4f6; font-weight: 600; border-bottom: 1px solid #333;">
          Prepared By
        </div>
        <div style="padding: 40px 12px 12px; text-align: center; height: 90px; line-height: 1.4;">
          <strong>${escapeHtml(po.created || "-")}</strong><br/>
          <span style="font-size: 11px; color: #555;"> ${escapeHtml(
            po.createdDate || "-"
          )}</span>
        </div>
      </td>
      <td style="width: 33.33%; padding: 0; border: 1px solid #333; border-left: none; vertical-align: middle;">
        <div style="padding: 8px 12px; text-align: center; background: #f3f4f6; font-weight: 600; border-bottom: 1px solid #333;">
          Updated By
        </div>
        <div style="padding: 40px 12px 12px; text-align: center; height: 90px; line-height: 1.4;">
          <strong>${escapeHtml(po.updated || "")}</strong><br/>
          <span style="font-size: 11px; color: #555;">${escapeHtml(
            po.updatedDate || ""
          )}</span>
        </div>
      </td>
      <td style="width: 33.33%; padding: 0; border: 1px solid #333; border-left: none; vertical-align: middle;">
        <div style="padding: 8px 12px; text-align: center; background: #f3f4f6; font-weight: 600; border-bottom: 1px solid #333;">
          For Signature
        </div>
        <div style="
    height: 90px;
    display: flex;
    align-items: flex-end;
    justify-content: center;
    padding-bottom: 12px;
    text-align: center;
  ">
          Authorised Signatory
        </div>
      </td>
    </tr>
  </table>
  <div style="margin-top: 8px; text-align: right; font-size: 11px; color: #555;">
    For GANESH CARTONS INDIA PRIVATE LTD
  </div>
</div>

    <div class="footer">
      <hr/>
      <p>Thank you for your business.</p>
      <p>GANESH CARTONS INDIA PRIVATE LTD</p>
      <p>Generated on ${new Date().toLocaleDateString("en-IN")}</p>
    </div>
  </div>
</body>
</html>`;

      const opt: Html2PdfOptions = {
        margin: [0, 0, 0, 0] as [number, number, number, number],
        filename: `Order_${escapeFilename(
          po.poNumber || String(po.po_id || "")
        )}.pdf`,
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
  function escapeFilename(s: string) {
    return s.replace(/[^a-z0-9_\-\.]/gi, "_");
  }
  function formatDateForPdf(d?: string | null) {
    if (!d) return "N/A";
    try {
      return new Date(d).toLocaleDateString("en-IN");
    } catch {
      return String(d);
    }
  }

  if (loading)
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

  // render
  return (
    <div className="tw:space-y-6">
      {/* Header Buttons / Breadcrumbs */}
      <div className="tw:flex tw:items-center tw:justify-between tw:mb-5 tw:sm:mb-8 tw:gap-2 tw:sm:gap-4">
        <div className="tw:flex tw:items-center tw:gap-2">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.3, delay: 0.2 }}
          >
            <Link to="/purchases">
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
              Purchase Order
            </motion.h5>

            <nav
              className="tw:flex tw:items-center tw:gap-1 tw:text-xs tw:text-gray-400 tw:dark:text-gray-200 tw:font-semibold tw:whitespace-nowrap"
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
                to="/purchases"
                className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
              >
                Purchases
              </Link>
            </nav>
          </div>
        </div>
        <div className="tw:flex tw:items-center tw:gap-1.5 tw:sm:gap-2 tw:shrink-0">
          {/* Status Dropdown */}
          {!isEditing && (
            <div className="tw:relative">
              <button
                disabled={saving}
                onClick={() => {
                  if (!canUpdate) {
                    return toast.warning(
                      "You don't have permission to Edit Order"
                    );
                  }
                  setStatusDropdownOpen(!statusDropdownOpen);
                }}
                className={`tw:flex tw:items-center tw:gap-1.5 tw:h-8 tw:px-3 tw:rounded-md tw:text-white tw:text-xs tw:font-medium tw:transition-all tw:min-w-0 tw:justify-center ${
                  status === "Approved"
                    ? "tw:bg-green-600 hover:tw:bg-green-700"
                    : status === "Rejected"
                    ? "tw:bg-red-600 hover:tw:bg-red-700"
                    : "tw:bg-gray-600 hover:tw:bg-gray-700"
                } ${saving ? "tw:opacity-70 tw:cursor-not-allowed" : ""}`}
              >
                {saving ? (
                  <Loader2 className="tw:animate-spin tw:h-4 tw:w-4" />
                ) : status === "Approved" ? (
                  <CheckCircle className="tw:h-4 tw:w-4" />
                ) : status === "Rejected" ? (
                  <XCircle className="tw:h-4 tw:w-4" />
                ) : (
                  <Clock className="tw:h-4 tw:w-4" />
                )}
                {/* Status text: hidden on sm and below */}
                <span className="tw:hidden tw:sm:inline tw:ml-1.5 tw:truncate tw:max-w-20">
                  {po.status}
                </span>
                {!saving && (
                  <ChevronDown
                    className={`tw:h-3.5 tw:w-3.5 tw:transition-transform tw:hidden tw:sm:block ${
                      statusDropdownOpen ? "tw:rotate-180" : ""
                    }`}
                  />
                )}
              </button>

              {statusDropdownOpen && (
                <div className="tw:absolute tw:right-0 tw:top-full tw:mt-2 tw:w-48 tw:p-2 tw:rounded-md tw:shadow-lg tw:bg-white tw:dark:bg-gray-800 tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:z-50">
                  <button
                    onClick={() => saveStatus("Approved")}
                    className="tw:w-full tw:flex tw:items-center tw:gap-3 tw:px-3 tw:py-2.5 tw:text-sm hover:tw:bg-green-50 tw:dark:hover:bg-green-900/20"
                  >
                    <CheckCircle className="tw:h-5 tw:w-5 tw:text-green-600" />{" "}
                    <span className="tw:font-medium">Approve</span>
                  </button>
                  <button
                    onClick={() => saveStatus("Rejected")}
                    className="tw:w-full tw:flex tw:items-center tw:gap-3 tw:px-3 tw:py-2.5 tw:text-sm hover:tw:bg-red-50 tw:dark:hover:bg-red-900/20"
                  >
                    <XCircle className="tw:h-5 tw:w-5 tw:text-red-600" />{" "}
                    <span className="tw:font-medium">Reject</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Download PDF – icon always, text only on lg+ */}
          {!isEditing ? (
            <button
              onClick={handleDownloadPDF}
              disabled={loading}
              className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
              title="Download PDF"
            >
              <Download className="tw:h-4 tw:w-4" />
            </button>
          ) : null}

          {/* Edit OR Save/Cancel */}
          {!isEditing ? (
            <button
              onClick={() => {
                if (!canUpdate) {
                  return toast.warning(
                    "You don't have permission to Edit Order"
                  );
                }
                setIsEditing(true);
              }}
              className="tw:bg-blue-600 tw:sm:h-8 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
              title="Edit Purchase Order"
            >
              <Pencil className="tw:mr-2  tw:h-3 tw:w-3" />
              <span className="tw:hidden tw:lg:inline tw:font-medium">
                Edit{" "}
              </span>
            </button>
          ) : (
            <>
              <div className="tw:flex tw:gap-3  tw:justify-end">
                {/* Cancel Button */}
                <Button
                  variant="outline"
                  onClick={() => {
                    loadPurchaseOrder();
                    setIsEditing(false);
                  }}
                  disabled={loading}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                  title="Cancel"
                >
                  Cancel
                </Button>

                {/* Save Button */}
                <Button
                  onClick={handleSave}
                  disabled={loading}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                  title="Save"
                >
                  Save
                </Button>
              </div>
            </>
          )}
        </div>
      </div>
      {/* Card */}
      <motion.div
        ref={printableRef}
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
                    PURCHASE ORDER
                  </motion.h3>
                  <motion.p
                    className="tw:text-sm tw:text-muted-foreground"
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.5, delay: 0.4 }}
                  >
                    {po.poNumber}
                  </motion.p>
                </div>
              </div>
              <div className="tw:mt-4 tw:lg:mt-0">
                {isEditing ? (
                  <>
                    <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
                      <Label className="tw:w-28 tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                        Date:<span className="text-danger">*</span>
                      </Label>
                      <Input
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                        type="date"
                        value={po.date ?? ""}
                        onChange={(e) =>
                          handleHeaderChange("date", e.target.value)
                        }
                      />
                    </div>
                    <div className="tw:flex tw:items-center tw:gap-2 tw:mb-2">
                      <Label className="tw:w-28 tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                        Delivery: <span className="text-danger">*</span>
                      </Label>
                      <Input
                        className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                        type="date"
                        value={po.deliveryDate ?? ""}
                        onChange={(e) =>
                          handleHeaderChange("deliveryDate", e.target.value)
                        }
                      />
                    </div>
                  </>
                ) : (
                  <>
                    <p className="tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                      <span>Date: </span>{" "}
                      {po.date
                        ? new Date(po.date)
                            .toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })
                            .replace(/\//g, "-")
                        : "N/A"}
                    </p>
                    <p className="tw:text-gray-700 tw:dark:text-gray-50 tw:text-sm tw:font-semibold">
                      <span>Delivery Date: </span>{" "}
                      {po.deliveryDate
                        ? new Date(po.deliveryDate)
                            .toLocaleDateString("en-GB", {
                              day: "2-digit",
                              month: "2-digit",
                              year: "numeric",
                            })
                            .replace(/\//g, "-")
                        : "N/A"}
                    </p>
                  </>
                )}
              </div>
            </div>
          </CardHeader>
          <CardContent className="tw:p-8 tw:space-y-8">
            {/* Vendor Details */}
            <div>
              <h5 className="tw:text-xl tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                Vendor Details:
              </h5>
              {isEditing ? (
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-3 tw:text-sm">
                  {/* company */}
                  <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Building2 className="tw:w-4 tw:h-4" />
                      Vendor Name <span className="text-danger">*</span>
                    </Label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                      value={po.vendor.name}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          vendor: { ...p.vendor, name: e.target.value },
                        }))
                      }
                    />
                  </div>
                  {/* email */}
                  <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Mail className="tw:w-4 tw:h-4" />
                      Email <span className="text-danger">*</span>
                    </Label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                      value={po.vendor.email}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          vendor: { ...p.vendor, email: e.target.value },
                        }))
                      }
                    />
                  </div>
                  {/* contact */}
                  <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <User className="tw:w-4 tw:h-4" /> Contact
                    </Label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                      value={po.vendor.contact}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          vendor: { ...p.vendor, contact: e.target.value },
                        }))
                      }
                    />
                  </div>
                  {/* gst */}
                  <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <Warehouse className="tw:w-4 tw:h-4" /> GST Num
                    </Label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                      value={po.vendor.gstin}
                      maxLength={15}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          vendor: { ...p.vendor, gstin: e.target.value },
                        }))
                      }
                    />
                  </div>
                  {/* phone */}
                  <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <PhoneCall className="tw:h-4 tw:w-4" /> Phone{" "}
                      <span className="text-danger">*</span>
                    </Label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                      value={String(po.vendor.phone || "")}
                      onChange={(e) => {
                        const value = e.target.value;

                        // Prevent invalid characters and enforce 10-digit limit
                        if (
                          value === "" ||
                          (/^\d+$/.test(value) && value.length <= 10)
                        )
                          setPo((p) => ({
                            ...p,
                            vendor: { ...p.vendor, phone: e.target.value },
                          }));
                      }}
                    />
                  </div>
                  {/* payment */}
                  <div className="tw:lg:flex tw:gap-2 tw:mb-2">
                    <Label className="tw:flex tw:w-44 tw:items-center tw:gap-1 tw:mb-3 tw:lg:mb-0 tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      <CreditCard className="tw:w-4 tw:h-4" /> Payment{" "}
                      <span className="text-danger">*</span>
                    </Label>

                    <select
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:bg-white tw:dark:bg-gray-800"
                      value={po.vendor.payment}
                      onChange={(e) => {
                        const newValue = e.target.value;
                        setPo((p) => ({
                          ...p,
                          // FIX: Update the payment_terms field, which is used in handleSave
                          payment_terms: newValue,
                          vendor: { ...p.vendor, payment: newValue },
                        }));
                      }}
                    >
                      <option value="">Select Payment Method</option>
                      {PAYMENT_OPTIONS.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              ) : (
                <div className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
                  <p>Company: {po.vendor.name}</p>
                  <p>Email: {po.vendor.email}</p>
                  <p>Contact: {po.vendor.contact}</p>
                  <p>Phone: {po.vendor.phone}</p>
                  <p>GSTIN: {po.vendor.gstin}</p>
                  <p>Payment: {po.vendor.payment}</p>
                </div>
              )}
            </div>

            {/* Items Table */}

            <div className="tw:space-y-6">
              <div className="tw:flex tw:items-center tw:justify-between tw:gap-3 tw:mb-2">
                <h3 className="tw:text-lg tw:font-bold tw:text-gray-700 tw:dark:text-gray-100">
                  Item Details:
                </h3>
                {isEditing ? (
                  <select
                    value=""
                    onChange={(e) => {
                      if (e.target.value) {
                        onSelectProduct(e.target.value);
                        e.target.value = "";
                      }
                    }}
                    className="tw:h-11 tw:lg:w-80 tw:w-full tw:text-sm tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                  >
                    <option value="">-- Select / Add Item --</option>
                    {vendorItems.map((p) => (
                      <option key={p.vendor_item_id} value={p.vendor_item_id}>
                        {p.item_name} - ₹{Number(p.unit_cost).toFixed(2)}
                      </option>
                    ))}
                  </select>
                ) : null}
              </div>
              <div className="tw:w-full tw:overflow-x-auto tw:pb-4">
                <Table className="tw:min-w-full">
                  <TableHeader className="tw:bg-gray-200 tw:dark:bg-gray-700">
                    <TableRow>
                      <TableHead className="row-header">S.No</TableHead>
                      <TableHead className="row-header">Description</TableHead>
                      <TableHead className="row-header">Size</TableHead>
                      <TableHead className="row-header">HSN/SAC</TableHead>
                      <TableHead className="row-header">Qty</TableHead>
                      <TableHead className="row-header">Unit Price</TableHead>
                      <TableHead className="row-header">GSM</TableHead>
                      <TableHead className="row-header">Total</TableHead>
                      {isEditing ? (
                        <TableHead className="row-header">Actions</TableHead>
                      ) : null}
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {po.items.map((item, idx) => (
                      <TableRow
                        key={item.id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:text-black-950"
                      >
                        {/* dynamic S.No */}
                        <TableCell>{idx + 1}.</TableCell>
                        <TableCell>
                          {isEditing ? (
                            <Input
                              className="tw:sm:w-full tw:lg:w-50 tw:border-b tw:rounded tw:bg-transparent"
                              value={item.productName}
                              onChange={(e) =>
                                handleItemChange(
                                  item.id,
                                  "productName",
                                  e.target.value
                                )
                              }
                            />
                          ) : (
                            item.productName
                          )}
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Input
                              className="tw:w-20 tw:border-b tw:rounded tw:bg-transparent"
                              type="text"
                              value={item.size || "-"}
                              onChange={(e) =>
                                handleItemChange(
                                  item.id,
                                  "size",
                                  e.target.value
                                )
                              }
                            />
                          ) : (
                            `${item.size || "-"}`
                          )}
                        </TableCell>

                        <TableCell>
                          {/* {isEditing ? (
                            <Input
                              className="tw:w-20 tw:border-b tw:rounded tw:bg-transparent"
                              value={String(item.hsnSacCode ?? "")}
                              onChange={(e) =>
                                handleItemChange(
                                  item.id,
                                  "hsnSacCode",
                                  e.target.value
                                )
                              }
                            />
                          ) : ( */}
                          {item.hsnSacCode || "-"}
                          {/* )} */}
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Input
                              className="tw:w-24  tw:border-b tw:rounded tw:bg-transparent"
                              type="string"
                              value={
                                item.quantity === null ||
                                item.quantity === undefined
                                  ? ""
                                  : item.quantity
                              }
                              onChange={(e) =>
                                handleItemChange(
                                  item.id,
                                  "quantity",
                                  e.target.value === ""
                                    ? null
                                    : Number(e.target.value)
                                )
                              }
                            />
                          ) : (
                            `${item.quantity} ${item.unit}`
                          )}
                        </TableCell>

                        <TableCell>
                          ₹{formatINR(safeNum(item.unitPrice))}
                        </TableCell>

                        <TableCell>
                          {isEditing ? (
                            <Input
                              className="tw:w-20 tw:border-b tw:rounded tw:bg-transparent"
                              type="string"
                              value={item.gsm ?? ""}
                              onChange={(e) =>
                                handleItemChange(item.id, "gsm", Number(e.target.value))
                              }
                            />
                          ) : (
                            `${item.gsm ?? "-"}`
                          )}
                        </TableCell>
                        <TableCell>
                          ₹{formatINR(safeNum(item.totalAmount))}
                        </TableCell>
                        {isEditing ? (
                          <TableCell className="tw:text-center">
                            <button
                              className="tw:h-6 tw:w-6 tw:p-0 tw:text-red-600 hover:tw:text-red-800"
                              onClick={() => {
                                setDeleteId(item.id); // CHANGE: Store the ID for later use in modal.
                                setIsDeleteModalOpen(true); // CHANGE: Trigger modal open.
                              }}
                              title="Delete Revision Item"
                            >
                              <Trash2 size={14} />
                            </button>
                          </TableCell>
                        ) : null}
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            </div>
            {/* Totals */}
            <div className="tw:flex tw:justify-end">
              <div className="tw:w-64 tw:space-y-2">
                {/* Sub Total */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                    Sub Total:
                  </span>
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                    ₹{formatINR(safeNum(po.totals.subtotal))}
                  </span>
                </div>

                {/* Discount */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    Discount:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.discount}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            discount: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      {safeNum(po.totals.discount)}%
                    </span>
                  )}
                </div>

                {/* Insurance (display only, editable but not included in calc) */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    Insurance:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.insurance}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            insurance: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      {safeNum(po.totals.insurance)}%
                    </span>
                  )}
                </div>
                {/* SGST */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    SGST:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      disabled={IGSTApplied}
                      className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.sgst}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            sgst: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      {safeNum(po.totals.sgst)} %
                    </span>
                  )}
                </div>
                {/* CGST */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    CGST:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      disabled={IGSTApplied}
                      className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.cgst}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            cgst: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      {safeNum(po.totals.cgst)} %
                    </span>
                  )}
                </div>
                {/* IGST */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    IGST:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      disabled={bothCGSTSGST}
                      className="tw:w-20 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.igst}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            igst: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      {safeNum(po.totals.igst)} %
                    </span>
                  )}
                </div>
                {/* Freight (editable, display-only for calc) */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    Freight:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      className="tw:w-24 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.freight}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            freight: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      ₹{formatINR(safeNum(po.totals.freight))}
                    </span>
                  )}
                </div>
                {/* Service Charge */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                    Service Charge:
                  </span>
                  {isEditing ? (
                    <Input
                      type="string"
                      className="tw:w-24 tw:h-7 tw:text-right tw:rounded tw:border-b tw:bg-transparent"
                      value={po.totals.serviceCharge}
                      onChange={(e) =>
                        setPo((p) => ({
                          ...p,
                          totals: {
                            ...p.totals,
                            serviceCharge: Number(e.target.value || 0),
                          },
                        }))
                      }
                    />
                  ) : (
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      ₹{formatINR(safeNum(po.totals.serviceCharge))}
                    </span>
                  )}
                </div>
                {/* Total GST (readonly) */}
                <div className="tw:flex tw:justify-between tw:text-sm">
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                    Total GST:
                  </span>
                  <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                    ₹{formatINR(safeNum(po.totals.totaltax))}
                  </span>
                </div>

                {/* Grand Total (readonly) */}
                <div className="tw:flex tw:justify-between tw:border-t tw:pt-2">
                  <span className="tw:font-semibold tw:text-indigo-600 tw:dark:text-indigo-400">
                    Grand Total:
                  </span>
                  <span className="tw:font-bold tw:text-indigo-600 tw:dark:text-indigo-400">
                    ₹{formatINR(safeNum(po.totals.grandTotal))}
                  </span>
                </div>
              </div>
            </div>
            {isEditing && (
              <p className="tw:text-red-600 tw:text-xs tw:font-semibold tw:text-right">
                {bothCGSTSGST &&
                  "* IGST disabled because CGST & SGST are entered."}
                {IGSTApplied &&
                  "* CGST & SGST disabled because IGST is entered."}
              </p>
            )}

            {/* Notes */}
            {isEditing ? (
              <>
                <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                  Notes:
                </h3>
                <textarea
                  className="tw:w-full tw:min-h-[90px] tw:border tw:rounded tw:p-2 tw:text-sm tw:dark:bg-gray-800"
                  value={po.notes ?? ""}
                  onChange={(e) =>
                    setPo((p) => ({ ...p, notes: e.target.value }))
                  }
                />
              </>
            ) : (
              <div className="tw:border-t tw:pt-4">
                <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                  Notes:
                </h3>
                <p className="tw:text-xs tw:text-gray-700 tw:dark:text-gray-300">
                  {po.notes || "-"}
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        <AnimatePresence>
          {isDeleteModalOpen && (
            <motion.div
              className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm tw:bg-black/20"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={(e) => {
                // CHANGE: Close on backdrop click (not on modal content).
                if (e.target === e.currentTarget) closeDeleteModal();
              }}
            >
              <motion.div
                className="tw:max-w-sm tw:w-full tw:mx-4"
                initial={{ scale: 0.8, y: 20 }}
                animate={{ scale: 1, y: 0 }}
                exit={{ scale: 0.8, y: 20 }}
                transition={{ type: "spring", damping: 25, stiffness: 500 }}
              >
                <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
                  <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
                    <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
                    <h2 className="tw:text-lg tw:font-semibold tw:dark:tw:text-gray-100">
                      Confirm Delete
                    </h2>
                    {/* CHANGE: Dynamic message—uses deleteId to find and display item name for context. */}
                    <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                      Are you sure you want to delete{" "}
                      <strong>
                        "
                        {po.items.find((i) => i.id === deleteId)?.productName ||
                          "this item"}
                        "
                      </strong>
                      ? This action cannot be undone.
                    </p>
                    <div className="tw:flex tw:gap-3 tw:mt-4">
                      <button
                        onClick={closeDeleteModal}
                        className="btn btn-primary"
                      >
                        Cancel
                      </button>
                      <Button
                        variant="destructive"
                        onClick={() => {
                          if (deleteId) {
                            handleDeleteItem(deleteId); // CHANGE: Uses stored deleteId, not undefined 'item.id'.
                          }
                        }}
                        className=" btn btn-danger "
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
    </div>
  );
}
