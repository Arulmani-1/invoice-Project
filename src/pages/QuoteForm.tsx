import React, { useState, useEffect, useRef } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import {
  Table,
  TableHeader,
  TableRow,
  TableHead,
  TableBody,
  TableCell,
} from "../components/ui/table";
import { Textarea } from "../components/ui/textarea";
import { ArrowLeft, ChevronDown, Trash2 } from "lucide-react";
import { toast } from "sonner";
import {
  postQuote,
  updateQuote,
  getQuoteById,
  type QuoteRecord,
  type QuoteUpdate,
  type QuoteRequest,
} from "../api/quoteManagement";
import { getClients, type ClientRecord } from "../api/clients";
import { getProducts, type ProductRecord } from "../api/products";
import { useAuthToken } from "../core/data/redux/hooks";
import { AppFooter } from "../components/ui/AppFooter";

// Interface for form data
interface FormData {
  quoteNumber: string;
  clientId: string;
  quoteDate: string;
  discount: number;
  validUntil: string;
  referenceNumber: string;
  description: string;
  termsConditions: string;
}

// Interface for line item in UI
interface LineItem {
  id: string;
  productId: string;
  productName: string;
  hsnSacCode: string | number | null;
  quantity: number;
  unit: string;
  unitPrice: number;
  amount: number;
  sgstRate: number | null;
  cgstRate: number | null;
  igstRate: number | null;
  sgstAmount: number;
  cgstAmount: number;
  igstAmount: number;
  totalAmount: number;
}

function formatINR(amount: number) {
  return amount.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

// Generate random quote number
const generateRandomQuoteNumber = () =>
  `QT-${Math.floor(100000 + Math.random() * 900000)}`;

const QuoteForm: React.FC = () => {
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const token = useAuthToken();

  const [formData, setFormData] = useState<FormData>({
    quoteNumber: generateRandomQuoteNumber(),
    clientId: "",
    discount: 0,
    quoteDate: "",
    validUntil: "",
    referenceNumber: "",
    description: "",
    termsConditions: "",
  });

  const [lineItems, setLineItems] = useState<LineItem[]>([]);
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [products, setProducts] = useState<ProductRecord[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Dropdown states
  const [showClientDropdown, setShowClientDropdown] = useState(false);
  const [showProductDropdown, setShowProductDropdown] = useState(false);

  // inline messages
  const [productError, setProductError] = useState<string>(""); // one-product rule
  const [gstMessage, setGstMessage] = useState<string>(""); // GST rule note

  // Refs to detect outside clicks
  const clientDropdownRef = useRef<HTMLDivElement>(null);
  const productDropdownRef = useRef<HTMLDivElement>(null);

  // Reset form to default after submission or when creating new
  const resetForm = () => {
    setFormData({
      quoteNumber: generateRandomQuoteNumber(),
      discount: 0,
      clientId: "",
      quoteDate: "",
      validUntil: "",
      referenceNumber: "",
      description: "",
      termsConditions: "",
    });
    setLineItems([]);
    setProductError("");
    setGstMessage("");
  };

  // custom Dropdown
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        clientDropdownRef.current &&
        !clientDropdownRef.current.contains(event.target as Node)
      ) {
        setShowClientDropdown(false);
      }
      if (
        productDropdownRef.current &&
        !productDropdownRef.current.contains(event.target as Node)
      ) {
        setShowProductDropdown(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // helper: recalc amounts for a line item
  const recalcLineItem = (item: LineItem): LineItem => {
    const amount = item.unitPrice * item.quantity;
    const sgstRate = item.sgstRate ?? 0;
    const cgstRate = item.cgstRate ?? 0;
    const igstRate = item.igstRate ?? 0;

    const sgstAmount = (amount * sgstRate) / 100;
    const cgstAmount = (amount * cgstRate) / 100;
    const igstAmount = (amount * igstRate) / 100;

    return {
      ...item,
      amount,
      sgstAmount,
      cgstAmount,
      igstAmount,
      totalAmount: amount + sgstAmount + cgstAmount + igstAmount,
    };
  };

  // Fetch all data (clients, products, and quote if editing)
  useEffect(() => {
    if (!token) return;

    const fetchAll = async () => {
      setLoading(true);
      try {
        const [clientsRes, productsRes] = await Promise.all([
          getClients(token),
          getProducts(token),
        ]);
        setClients(clientsRes);
        setProducts(productsRes.products);

        if (id) {
          const quoteRes: QuoteRecord = await getQuoteById(parseInt(id), token);
          setFormData({
            quoteNumber: quoteRes.quote_number,
            clientId: quoteRes.client_id?.toString() || "",
            quoteDate: quoteRes.quote_date || "",
            discount: quoteRes.discount || 0,
            validUntil: quoteRes.valid_until || "",
            referenceNumber: quoteRes.reference_number || "",
            description: quoteRes.descriptions || "",
            termsConditions: quoteRes.terms_conditions,
          });

          const loadedItems = quoteRes.quote_item_data.map((item: any) => {
            const prod = productsRes.products.find(
              (p: ProductRecord) => p.product_id === item.product_id
            );
            const base: LineItem = {
              id:
                item.id_quote_items?.toString() ||
                `temp-${Math.random().toString(36)}`,
              productId: item.product_id.toString(),
              productName:
                prod?.product_service_name ||
                item.description ||
                `Product ${item.product_id}`,
              hsnSacCode: prod?.hsn_sac_code || null,
              quantity: item.quantity,
              unit: prod?.unit_measurement || "Nos",
              unitPrice: item.unit_price,
              amount: 0,
              sgstRate: item.sgst_rate,
              cgstRate: item.cgst_rate,
              igstRate: item.igst_rate,
              sgstAmount: 0,
              cgstAmount: 0,
              igstAmount: 0,
              totalAmount: 0,
            };
            return recalcLineItem(base);
          });
          setLineItems(loadedItems);
          // ✅ NEW: Show GST inline message for preloaded GST values
          // ✅ Show GST inline message for *any* preloaded GST values
          for (const item of loadedItems) {
            if ((item.igstRate ?? 0) > 0) {
              setGstMessage("* CGST & SGST disabled because IGST is entered.");
              break;
            }

            if ((item.cgstRate ?? 0) > 0 && (item.sgstRate ?? 0) > 0) {
              setGstMessage(
                "* IGST disabled because both CGST and SGST are entered."
              );
              break;
            }
          }

          // If no rule triggered → clear message
          if (
            loadedItems.every(
              (i) =>
                (i.igstRate ?? 0) === 0 &&
                (i.cgstRate ?? 0) === 0 &&
                (i.sgstRate ?? 0) === 0
            )
          ) {
            setGstMessage("");
          }
        } else {
          setFormData({
            quoteNumber: generateRandomQuoteNumber(),
            discount: 0,
            clientId: "",
            quoteDate: "",
            validUntil: "",
            referenceNumber: "",
            description: "",
            termsConditions: "",
          });
          setLineItems([]);
        }
      } catch (error) {
        console.error(
          id ? "Failed to load quote" : "Failed to load clients or products"
        );
      } finally {
        setLoading(false);
      }
    };

    fetchAll();
  }, [id, token]);

  useEffect(() => {
    if (lineItems.length === 0) {
      setGstMessage("");
      return;
    }

    for (const item of lineItems) {
      if ((item.igstRate ?? 0) > 0) {
        setGstMessage("* CGST & SGST disabled because IGST is entered.");
        return;
      }

      if ((item.cgstRate ?? 0) > 0 && (item.sgstRate ?? 0) > 0) {
        setGstMessage(
          "* IGST disabled because both CGST and SGST are entered."
        );
        return;
      }
    }

    // nothing matched
    setGstMessage("");
  }, [lineItems]);

  // Totals
  const subtotal = lineItems.reduce((sum, item) => sum + item.amount, 0);
  const totalSgst = lineItems.reduce((sum, item) => sum + item.sgstAmount, 0);
  const totalCgst = lineItems.reduce((sum, item) => sum + item.cgstAmount, 0);
  const totalIgst = lineItems.reduce((sum, item) => sum + item.igstAmount, 0);
  const totalGst = totalSgst + totalCgst + totalIgst;

  // ✅ Discount AFTER (Subtotal + GST)
  const beforeDiscount = subtotal + totalGst;
  const discountAmount = beforeDiscount * ((formData.discount || 0) / 100);
  const grandTotal = beforeDiscount - discountAmount;

  // Add product line item (OPTION B: allow only one)
  const addLineItem = (productId: string) => {
    if (lineItems.length >= 1) {
      setProductError("* Only one product can be added to a quote.");
      setShowProductDropdown(false);
      return;
    }

    const product = products.find((p) => p.product_id.toString() === productId);
    if (!product) return;

    const base: LineItem = {
      id: `temp-${Math.random().toString(36)}`,
      productId: product.product_id.toString(),
      productName: product.product_service_name,
      hsnSacCode: product.hsn_sac_code,
      quantity: 0,
      unit: product.unit_measurement ?? "Nos",
      unitPrice: product.unit_price,
      amount: 0,
      sgstRate: product.sgst_rate,
      cgstRate: product.cgst_rate,
      igstRate: product.igst_rate,
      sgstAmount: 0,
      cgstAmount: 0,
      igstAmount: 0,
      totalAmount: 0,
    };

    const newItem = recalcLineItem(base);
    setLineItems((prev) => [...prev, newItem]);
    setShowProductDropdown(false);
    setProductError("");
  };

  const updateLineItemQuantity = (id: string, quantity: number) => {
    setLineItems((prev) =>
      prev.map((item) =>
        item.id === id
          ? recalcLineItem({
              ...item,
              quantity,
            })
          : item
      )
    );
  };

  // GST change handler with rules
  const handleGstChange = (
    id: string,
    type: "sgst" | "cgst" | "igst",
    rawValue: string
  ) => {
    setLineItems((prev) =>
      prev.map((item) => {
        if (item.id !== id) return item;

        // FIX: allow null safely
        let sgst: number | null = item.sgstRate;
        let cgst: number | null = item.cgstRate;
        let igst: number | null = item.igstRate;

        // allow empty string → null
        const parsed =
          rawValue === ""
            ? null
            : isNaN(Number(rawValue))
            ? 0
            : Number(rawValue);

        if (type === "sgst") sgst = parsed;
        if (type === "cgst") cgst = parsed;
        if (type === "igst") igst = parsed;

        // RULES (null should be treated as 0 for comparisons)
        const sg = sgst ?? 0;
        const cg = cgst ?? 0;
        const ig = igst ?? 0;

        if (type === "igst" && ig > 0) {
          cgst = 0;
          sgst = 0;
          setGstMessage("* CGST & SGST disabled because IGST is entered.");
        } else if (cg > 0 && sg > 0) {
          igst = 0;
          setGstMessage(
            "* IGST disabled because both CGST and SGST are entered."
          );
        } else {
          if (sg === 0 && cg === 0 && ig === 0) setGstMessage("");
        }

        const updated: LineItem = {
          ...item,
          sgstRate: sgst,
          cgstRate: cgst,
          igstRate: igst,
        };

        return recalcLineItem(updated);
      })
    );
  };

  const removeLineItem = (id: string) => {
    setLineItems((prev) => {
      const next = prev.filter((item) => item.id !== id);
      if (next.length === 0) {
        setProductError("");
        setGstMessage("");
      }
      return next;
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (lineItems.length === 0) {
      toast.error("Please add at least one line item");
      return;
    }
    try {
      const lastItem = lineItems[lineItems.length - 1];
      const quotePayload: QuoteRequest | QuoteUpdate = {
        quote_number: formData.quoteNumber,
        client_id: parseInt(formData.clientId),
        quote_date: formData.quoteDate,
        valid_until: formData.validUntil,
        reference_number: formData.referenceNumber || null,
        terms_conditions: formData.termsConditions,
        descriptions: formData.description || null,
        discount: formData.discount || 0,
        status: true,
        product_id: lastItem.productId,
        quantity: lastItem.quantity,
        unit_price: lastItem.unitPrice,
        sgst_rate: lastItem.sgstRate,
        cgst_rate: lastItem.cgstRate,
        igst_rate: lastItem.igstRate,
      };

      if (id) {
        (quotePayload as unknown as QuoteUpdate).quote_id = parseInt(id);
        await updateQuote(quotePayload as unknown as QuoteUpdate, token);
        resetForm();
      } else {
        await postQuote(quotePayload as QuoteRequest, token);
        // ✅ Reset form for new quote
        setFormData({
          quoteNumber: generateRandomQuoteNumber(),
          clientId: "",
          discount: 0,
          quoteDate: new Date().toISOString().split("T")[0],
          validUntil: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000)
            .toISOString()
            .split("T")[0],
          referenceNumber: "",
          description: "",
          termsConditions: "",
        });
        setLineItems([]);
        setProductError("");
        setGstMessage("");
      }
      navigate("/quotes");
    } catch (error) {
      console.error("Failed to save quote:", error);
    }
  };

  const selectedClient = clients.find(
    (c) => c.client_id.toString() === formData.clientId
  );

  if (loading) return null;

  return (
    <div className="tw:space-y-6 tw:min-h-screen">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            {id ? "Edit Quote" : "Add New Quote"}
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-2"
            aria-label="Breadcrumb"
          >
            <Link
              to="/quotes"
              className="tw:text-xs tw:text-gray-400 tw:dark:text-gray-300 tw:font-semibold tw:hover:text-indigo-600 tw:dark:hover:text-indigo-400"
            >
              Quotes
            </Link>
            <span className="tw:text-xs tw:text-gray-400 tw:dark:text-gray-300">
              /
            </span>
            <span className="tw:text-xs tw:text-gray-400 tw:dark:text-gray-300 tw:font-semibold">
              {id ? "Edit" : "Create New"} Quote
            </span>
          </nav>
        </div>
        <button
          onClick={() => navigate("/quotes")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:border-gray-500 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
          title="Back to Quotes"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </button>
      </div>

      {/* Form Card */}
      <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-lg tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
            Quote Details
          </CardTitle>
        </CardHeader>
        <CardContent className="tw:mt-4 tw:dark:text-gray-100">
          <form onSubmit={handleSubmit} className="tw:space-y-6">
            <div className="tw:grid tw:grid-cols-1 md:tw:grid-cols-2 tw:gap-6">
              {/* Client */}
              <div>
                <div ref={clientDropdownRef}>
                  <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                    Client <span className="text-danger">*</span>
                  </Label>
                  <div className="tw:relative tw:w-full tw:mt-2">
                    <div
                      onClick={() => setShowClientDropdown((v) => !v)}
                      className="tw:w-full tw:h-11 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
                    >
                      <span className="tw:truncate">
                        {selectedClient?.client_name || "Select Client"}
                      </span>
                      <ChevronDown
                        size={18}
                        className={`tw:transition-transform tw:duration-300 ${
                          showClientDropdown ? "tw:rotate-180" : ""
                        }`}
                      />
                    </div>

                    {showClientDropdown && (
                      <div className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-50 tw:max-h-60 tw:overflow-y-auto">
                        {clients.map((client) => (
                          <div
                            key={client.client_id}
                            onClick={() => {
                              setFormData({
                                ...formData,
                                clientId: client.client_id.toString(),
                              });
                              setShowClientDropdown(false);
                            }}
                            className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                              formData.clientId === client.client_id.toString()
                                ? "tw:bg-indigo-50 tw:dark:bg-indigo-900/30 tw:font-medium"
                                : ""
                            }`}
                          >
                            {client.client_name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Quote Date */}
              <div>
                <Label
                  htmlFor="quoteDate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Quote Date <span className="text-danger">*</span>
                </Label>
                <Input
                  id="quoteDate"
                  name="quoteDate"
                  type="date"
                  placeholder="Quote Date"
                  value={formData.quoteDate}
                  onChange={(e) =>
                    setFormData({ ...formData, quoteDate: e.target.value })
                  }
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500  tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  required
                />
              </div>

              {/* Valid Until */}
              <div>
                <Label
                  htmlFor="validUntil"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Valid Until <span className="text-danger">*</span>
                </Label>
                <Input
                  id="validUntil"
                  name="validUntil"
                  type="date"
                  placeholder="Valid Until"
                  value={formData.validUntil}
                  onChange={(e) =>
                    setFormData({ ...formData, validUntil: e.target.value })
                  }
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  required
                />
              </div>

              {/* Reference Number */}
              <div>
                <Label
                  htmlFor="referenceNumber"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Reference Number
                </Label>
                <Input
                  id="referenceNumber"
                  name="referenceNumber"
                  type="text"
                  maxLength={45}
                  value={formData.referenceNumber}
                  onChange={(e) =>
                    setFormData({
                      ...formData,
                      referenceNumber: e.target.value,
                    })
                  }
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="Enter reference number"
                />
              </div>
            </div>

            {/* Description */}
            <div className="md:tw:col-span-2">
              <Label
                htmlFor="description"
                className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
              >
                Description<span className="text-danger">*</span>
              </Label>
              <Textarea
                id="description"
                name="description"
                maxLength={5000}
                rows={3}
                value={formData.description}
                onChange={(e) =>
                  setFormData({ ...formData, description: e.target.value })
                }
                className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                placeholder="Enter description"
                 required
              />
            </div>

            {/* Terms & Conditions */}
            <div className="md:tw:col-span-2">
              <Label
                htmlFor="termsConditions"
                className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
              >
                Terms & Conditions <span className="text-danger">*</span>
              </Label>
              <Textarea
                id="termsConditions"
                name="termsConditions"
                maxLength={200}
                rows={3}
                required
                value={formData.termsConditions}
                onChange={(e) =>
                  setFormData({
                    ...formData,
                    termsConditions: e.target.value,
                  })
                }
                className="tw:mt-2  tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                placeholder="Enter terms and conditions"
              />
            </div>

            {/* Line Items Header + Product Dropdown */}
            <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:mb-4 tw:relative">
              <h3 className="tw:text-lg tw:font-bold tw:text-gray-700 tw:dark:text-gray-100">
                Line Items
              </h3>

              {/* Product Dropdown - Styled */}
              <div ref={productDropdownRef} className="tw:relative tw:w-80">
                <div
                  onClick={() => setShowProductDropdown((v) => !v)}
                  className="tw:w-full tw:h-11 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
                >
                  <span className="tw:truncate">Select product</span>
                  <ChevronDown
                    size={18}
                    className={`tw:transition-transform tw:duration-300 ${
                      showProductDropdown ? "tw:rotate-180" : ""
                    }`}
                  />
                </div>

                {showProductDropdown && (
                  <div className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-50 tw:max-h-60 tw:overflow-y-auto">
                    {products.map((p) => (
                      <div
                        key={p.product_id}
                        onClick={() => addLineItem(p.product_id.toString())}
                        className="tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800"
                      >
                        <div className="tw:flex tw:justify-between">
                          <span className="tw:truncate tw:pr-2">
                            {p.product_service_name}
                          </span>
                          <span className="tw:text-gray-500 tw:whitespace-nowrap">
                            ₹{formatINR(p.unit_price)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {productError && (
                  <p className="tw:text-red-600 tw:text-xs tw:italic tw:mt-1">
                    {productError}
                  </p>
                )}
              </div>
            </div>

            {/* Table */}
            <Table className="tw:w-full tw:min-w-[1500px] tw:table-fixed">
              <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                <TableRow>
                  <TableHead className="row-header tw:px-4">
                    Product/Service
                  </TableHead>
                  <TableHead className="row-header">HSN/SAC</TableHead>
                  <TableHead className="row-header">Qty</TableHead>
                  <TableHead className="row-header">UOM</TableHead>
                  <TableHead className="row-header">Unit Price</TableHead>
                  <TableHead className="row-header">Discount (%)</TableHead>
                  <TableHead className="row-header">SGST</TableHead>
                  <TableHead className="row-header">CGST</TableHead>
                  <TableHead className="row-header">IGST</TableHead>
                  <TableHead className="row-header">Total</TableHead>
                  <TableHead className="row-header">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {lineItems.length === 0 ? (
                  <TableRow>
                    <TableCell
                      colSpan={9}
                      className="tw:text-center tw:text-muted-foreground tw:py-6"
                    >
                      No items added. Select a product/service to add.
                    </TableCell>
                  </TableRow>
                ) : (
                  lineItems.map((item) => {
                    const cgstSgstDisabled = (item.igstRate ?? 0) > 0;
                    const igstDisabled =
                      (item.cgstRate ?? 0) > 0 && (item.sgstRate ?? 0) > 0;

                    return (
                      <TableRow
                        key={item.id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:bg-white tw:dark:hover:text-gray-900 tw:transition"
                      >
                        <TableCell className="tw:px-4">
                          {item.productName}
                        </TableCell>
                        <TableCell>{item.hsnSacCode ?? "-"}</TableCell>
                        <TableCell>
                          <Input
                            type="string"
                            value={item.quantity}
                            onChange={(e) =>
                              updateLineItemQuantity(
                                item.id,
                                Number(e.target.value) ?? 0
                              )
                            }
                            className="tw:w-24 tw:px-2 tw:py-1 tw:dark:border-gray-500"
                          />
                        </TableCell>
                        <TableCell>{item.unit ?? "Nos"}</TableCell>
                        <TableCell className="tw:text-left">
                          ₹{formatINR(item.unitPrice)}
                        </TableCell>
                        <TableCell className="tw:text-left">
                          <Input
                            type="string"
                            value={formData.discount}
                            onChange={(e) =>
                              setFormData({
                                ...formData,
                                discount: Number(e.target.value) ?? 0,
                              })
                            }
                            className="tw:w-24 tw:px-2 tw:py-1 tw:dark:border-gray-500"
                          />
                        </TableCell>

                        {/* SGST */}
                        <TableCell className="tw:text-left">
                          <div className="tw:flex tw:flex-col tw:gap-0.5">
                            <Input
                              type="string"
                              value={
                                item.sgstRate === null ? 0 : item.sgstRate
                              }
                              disabled={cgstSgstDisabled}
                              onChange={(e) =>
                                handleGstChange(item.id, "sgst", e.target.value)
                              }
                              className="tw:w-24 tw:px-2 tw:py-1 tw:dark:border-gray-500"
                            />
                          </div>
                        </TableCell>

                        {/* CGST */}
                        <TableCell className="tw:text-left">
                          <div className="tw:flex tw:flex-col tw:gap-0.5">
                            <Input
                              type="string"
                              value={
                                item.cgstRate === null ? 0 : item.cgstRate
                              }
                              disabled={cgstSgstDisabled}
                              onChange={(e) =>
                                handleGstChange(item.id, "cgst", e.target.value)
                              }
                              className="tw:w-24 tw:px-2 tw:py-1 tw:dark:border-gray-500"
                            />
                          </div>
                        </TableCell>

                        {/* IGST */}
                        <TableCell className="tw:text-left">
                          <div className="tw:flex tw:flex-col tw:gap-0.5">
                            <Input
                              type="string"
                              value={
                                item.igstRate === null ? 0 : item.igstRate
                              }
                              disabled={igstDisabled}
                              onChange={(e) =>
                                handleGstChange(item.id, "igst", e.target.value)
                              }
                              className="tw:w-24 tw:px-2 tw:py-1 tw:dark:border-gray-500"
                            />
                          </div>
                        </TableCell>

                        <TableCell className="tw:text-left tw:font-medium tw:me-2">
                          ₹{formatINR(item.totalAmount)}
                        </TableCell>
                        <TableCell className="tw:text-left">
                          <button
                            type="button"
                            onClick={() => removeLineItem(item.id)}
                            className="tw:text-red-600 tw:hover:bg-red-50"
                          >
                            <Trash2 className="tw:h-4 tw:w-4 " />
                          </button>
                        </TableCell>
                      </TableRow>
                    );
                  })
                )}
              </TableBody>
            </Table>

            {gstMessage && (
              <p className="tw:text-red-600 tw:text-xs tw:italic tw:mt-2">
                {gstMessage}
              </p>
            )}

            {lineItems.length > 0 && (
              <div className="tw:flex tw:flex-col tw:items-end tw:space-y-1">
                <div className="tw:w-64 tw:space-y-2">
                  <div className="tw:flex tw:justify-between tw:text-sm">
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                      Subtotal:
                    </span>
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-bold">
                      ₹{formatINR(subtotal)}
                    </span>
                  </div>
                  <div className="tw:flex tw:justify-between tw:text-sm">
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      Total GST:
                    </span>
                    <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                      ₹{formatINR(totalGst)}
                    </span>
                  </div>

                  {formData.discount > 0 && (
                    <div className="tw:flex tw:justify-between tw:text-sm">
                      <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        Discount ({formData.discount}%):
                      </span>
                      <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-200 tw:font-medium">
                        -₹
                        {formatINR(discountAmount)}
                      </span>
                    </div>
                  )}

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

            {/* Buttons */}
            <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-8 tw:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={resetForm}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
              >
                <span className="tw:hidden tw:lg:inline">Reset Form</span>

                {/* Short text: visible on sm and below (xs → sm → md) */}
                <span className="tw:inline tw:lg:hidden">Reset</span>
              </Button>
              <Button
                type="submit"
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all"
              >
                {id ? "Update Quote" : "Create Quote"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </div>
  );
};

export default QuoteForm;
