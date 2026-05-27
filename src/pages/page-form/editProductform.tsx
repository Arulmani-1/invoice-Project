import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { ArrowLeft } from "lucide-react";
import { getProductById, updateProduct } from "../../api/products"; // ✅ your TS API file path
import type { ProductRecord, ProductUpdate } from "../../api/products";
import { useAuthToken } from "../../core/data/redux/hooks";
import Spinner from "../../components/ui/spinner";
import { AppFooter } from "../../components/ui/AppFooter";

export default function EditProductPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const token = useAuthToken();
  const VALID_GST_RATES = [0, 0.25, 1, 2.5, 3, 5, 9, 18, 20, 40];

  const UOM_LIST = [
    "Nos",
    "KGS",
    "Gram",
    "Litre",
    "Meter",
    "Box",
    "Packet",
    "Roll",
    "Piece",
    "Hour",
    "Day",
  ];

  const validateGstRate = (value: number | undefined) => {
    if (value === undefined || value === 0) return "";
    return VALID_GST_RATES.includes(value)
      ? ""
      : "Please enter valid GST rate (Allowed: 0, 0.25, 1,2.5, 3, 5, 9, 18, 20,40)";
  };

  const [product, setProduct] = useState<Partial<ProductRecord>>({});
  const [loading, setLoading] = useState<boolean>(true);

  // GST Logic Conditions
  const cgst = product.cgst_rate ?? 0;
  const sgst = product.sgst_rate ?? 0;
  const igst = product.igst_rate ?? 0;

  const bothCGSTSGST = cgst > 0 && sgst > 0; // Rule 1
  const IGSTApplied = igst > 0; // Rule 2

  const [showUomDropdown, setShowUomDropdown] = useState(false);

  // Disable submit if GST has validation errors
  const hasGstError =
    !!validateGstRate(product.cgst_rate ?? 0) ||
    !!validateGstRate(product.sgst_rate ?? 0) ||
    !!validateGstRate(product.igst_rate ?? 0);

  useEffect(() => {
    const fetchProduct = async () => {
      try {
        // adjust if you use another auth system
        if (!id || !token) return;

        const response = await getProductById(id, token);
        setProduct(response);
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    fetchProduct();
  }, [id]);

  const handleInputChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>
  ) => {
    const { name, value } = e.target;

    const numericFields = [
      "unit_price",
      "hsn_sac_code",
      "cgst_rate",
      "sgst_rate",
      "igst_rate",
    ];

    const newValue = numericFields.includes(name)
      ? value === ""
        ? undefined
        : parseFloat(value)
      : value;

    setProduct((prev) => {
      const updated = { ...prev, [name]: newValue };

      // RULE 1 — BOTH CGST AND SGST > 0 → Reset IGST to 0
      if (
        (name === "cgst_rate" || name === "sgst_rate") &&
        (updated.cgst_rate ?? 0) > 0 &&
        (updated.sgst_rate ?? 0) > 0
      ) {
        updated.igst_rate = 0;
      }

      // RULE 2 — IGST > 0 → Reset CGST & SGST to 0
      if (name === "igst_rate" && (updated.igst_rate ?? 0) > 0) {
        updated.cgst_rate = 0;
        updated.sgst_rate = 0;
      }

      return updated;
    });
  };

  const handleHsnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only digits and limit to 10
    if (value === "" || (/^\d+$/.test(value) && value.length <= 10)) {
      handleInputChange(e);
    }
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (
      product.product_service_name &&
      product.hsn_sac_code !== undefined &&
      product.unit_measurement &&
      product.unit_price !== undefined &&
      product.sgst_rate !== undefined &&
      product.cgst_rate !== undefined &&
      product.igst_rate !== undefined &&
      product.Status
    ) {
      try {
        if (!id || !token) return;

        const payload: ProductUpdate = {
          product_id: id,
          product_service_name: product.product_service_name,
          hsn_sac_code: product.hsn_sac_code,
          unit_measurement: product.unit_measurement,
          unit_price: product.unit_price,
          sgst_rate: product.sgst_rate,
          cgst_rate: product.cgst_rate,
          igst_rate: product.igst_rate,
          Status: product.Status || "Active",
        };

        await updateProduct(payload, token);
        navigate("/products");
      } catch (error) {}
    } else {
      console.error("Please fill in all required fields.");
    }
  };

  if (loading) {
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
  }

  return (
    <div className="tw:space-y-6 tw:min-h-screen">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Edit Product
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
            aria-label="Breadcrumb"
          >
            <a
              onClick={() => navigate("/products")}
              className="tw:text-xs tw:text-gray-400 tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Products
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Edit Product
            </span>
          </nav>
        </div>

        <div className="tw:flex tw:items-center tw:justify-between">
          <Button
            variant="outline"
            size="sm"
            onClick={() => navigate("/products")}
            className="tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
            title="Back to Products"
          >
            <ArrowLeft className="tw:h-4 tw:w-4" />
          </Button>
        </div>
      </div>

      {/* Form Card */}
      <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-lg tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
            Edit Product Details
          </CardTitle>
        </CardHeader>

        <CardContent className="tw:mt-4 tw:dark:text-gray-100">
          <form onSubmit={handleSubmit} className="tw:space-y-6">
            <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
              {/* Product Name */}
              <div>
                <Label
                  htmlFor="product_service_name"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Product/Service Name <span className="text-danger">*</span>
                </Label>
                <Input
                  id="product_service_name"
                  name="product_service_name"
                  type="text"
                  maxLength={45}
                  value={product.product_service_name || ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500"
                  placeholder="Enter product name"
                  required
                />
              </div>

              {/* HSN/SAC Code */}
              <div>
                <Label
                  htmlFor="hsn_sac_code"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  HSN/SAC Code
                </Label>
                <Input
                  id="hsn_sac_code"
                  name="hsn_sac_code"
                  type="number"
                  value={product.hsn_sac_code ?? ""}
                  onChange={handleHsnChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500"
                  placeholder="e.g., 12345678"
                />
              </div>

              {/* Unit of Measurement */}
              <div className="tw:relative tw:z-50">
                <Label
                  htmlFor="unit_measurement"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Unit of Measurement <span className="text-danger">*</span>
                </Label>
                <Input
                  id="unit_measurement"
                  name="unit_measurement"
                  type="text"
                  maxLength={100}
                  autoComplete="off"
                  value={product.unit_measurement || ""}
                  onChange={(e) => {
                    setProduct((p) => ({
                      ...p,
                      unit_measurement: e.target.value,
                    }));
                    setShowUomDropdown(true);
                  }}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500"
                  placeholder="e.g., Nos, Kg, Hours"
                  required
                />
                {/* Dropdown Suggestion */}
                {showUomDropdown &&
                  product.unit_measurement &&
                  UOM_LIST.some((u) =>
                    u
                      .toLowerCase()
                      .startsWith(product.unit_measurement!.toLowerCase())
                  ) && (
                    <div
                      className="tw:absolute tw:bg-white tw:dark:bg-gray-900  tw:border tw:border-gray-300 tw:dark:border-gray-700  tw:rounded-md tw:shadow-md tw:w-full tw:mt-1 tw:z-50"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {UOM_LIST.filter((u) =>
                        u
                          .toLowerCase()
                          .startsWith(product.unit_measurement!.toLowerCase())
                      ).map((u) => (
                        <div
                          key={u}
                          className="tw:px-3 tw:py-2 tw:text-sm tw:cursor-pointer tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800"
                          onClick={() => {
                            setProduct((prev) => ({
                              ...prev,
                              unit_measurement: u,
                            }));
                            setShowUomDropdown(false); // 👈 CLOSE DROPDOWN
                          }}
                        >
                          {u}
                        </div>
                      ))}
                    </div>
                  )}
              </div>

              {/* Unit Price */}
              <div>
                <Label
                  htmlFor="unit_price"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Unit Price (₹) <span className="text-danger">*</span>
                </Label>
                <Input
                  id="unit_price"
                  name="unit_price"
                  type="number"
                  step="0.01"
                  min="0"
                  value={
                    product.unit_price !== undefined ? product.unit_price : ""
                  }
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="e.g., 0.28"
                  required
                />
              </div>

              {/* GST Rate */}
              <div>
                <Label
                  htmlFor="gst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  SGST Rate (%)
                </Label>
                <Input
                  id="sgst_rate"
                  name="sgst_rate"
                  type="number"
                  disabled={IGSTApplied}
                  value={product.sgst_rate ?? ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500"
                  placeholder="e.g., 18"
                />
                {validateGstRate(product.sgst_rate ?? 0) && (
                  <p className="tw:text-red-600 tw:text-xs tw:mt-1">
                    {validateGstRate(product.sgst_rate ?? 0)}
                  </p>
                )}
              </div>

              <div>
                <Label
                  htmlFor="gst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  CGST Rate (%)
                </Label>
                <Input
                  id="cgst_rate"
                  name="cgst_rate"
                  type="number"
                  disabled={IGSTApplied}
                  value={product.cgst_rate ?? ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500"
                  placeholder="e.g., 18"
                />
                {validateGstRate(product.cgst_rate ?? 0) && (
                  <p className="tw:text-red-600 tw:text-xs tw:mt-1">
                    {validateGstRate(product.cgst_rate ?? 0)}
                  </p>
                )}
              </div>
              <div>
                <Label
                  htmlFor="gst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  IGST Rate (%)
                </Label>
                <Input
                  id="igst_rate"
                  name="igst_rate"
                  type="number"
                  disabled={bothCGSTSGST}
                  value={product.igst_rate ?? ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500"
                  placeholder="e.g., 18"
                />
                {validateGstRate(product.igst_rate ?? 0) && (
                  <p className="tw:text-red-600 tw:text-xs tw:mt-1">
                    {validateGstRate(product.igst_rate ?? 0)}
                  </p>
                )}
              </div>
              <div>
                <Label
                  htmlFor="gst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Status
                </Label>
                <select
                  id="Status"
                  name="Status"
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  value={product.Status || ""}
                  onChange={handleInputChange}
                >
                  <option value="">-- Select --</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>

            {/* Buttons */}
            <div className="tw:flex tw:items-center tw:justify-between tw:pt-6 tw:pb-5">
              {/* LEFT — INLINE MESSAGE */}
              <div className="text-danger tw:text-sm tw:font-semibold tw:whitespace-nowrap">
                {/* GST Inline Error Message */}
                {(bothCGSTSGST || IGSTApplied) && (
                  <p className="tw:text-red-600 tw:text-xs tw:font-semibold tw:pb-2">
                    {bothCGSTSGST &&
                      "* IGST disabled because BOTH CGST & SGST are entered."}

                    {IGSTApplied &&
                      "* CGST & SGST disabled because IGST is entered."}
                  </p>
                )}
              </div>
              <div className="tw:flex tw:gap-3">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => navigate("/products")}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-600 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  disabled={hasGstError}
                  className={`tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:text-white tw:transition-all
    ${
      hasGstError
        ? "tw:bg-gray-500 tw:cursor-not-allowed tw:opacity-60 tw:hover:bg-gray-500"
        : "tw:bg-blue-600 tw:hover:bg-blue-700"
    }`}
                >
                  Save Changes
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </div>
  );
}
