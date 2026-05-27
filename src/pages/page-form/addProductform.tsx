import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ArrowLeft } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { useToast } from "../../components/hooks/use-toast";

import { postProduct, type ProductRequest } from "../../api/products";
import { useAuthToken } from "../../core/data/redux/hooks";
import { AppFooter } from "../../components/ui/AppFooter";

const AddProductPage = () => {
  const navigate = useNavigate();
  const [newProduct, setNewProduct] = useState<Partial<ProductRequest>>({
    Status: "Active",
  });
  const { toast } = useToast();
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

  // GST Logic Conditions
  const cgst = newProduct.cgst_rate ?? 0;
  const sgst = newProduct.sgst_rate ?? 0;
  const igst = newProduct.igst_rate ?? 0;

  const bothCGSTSGST = cgst > 0 && sgst > 0; // Rule 1
  const IGSTApplied = igst > 0; // Rule 2

  const [showUomDropdown, setShowUomDropdown] = useState(false);

  // Disable submit if GST has validation errors
  const hasGstError =
    !!validateGstRate(newProduct.cgst_rate ?? 0) ||
    !!validateGstRate(newProduct.sgst_rate ?? 0) ||
    !!validateGstRate(newProduct.igst_rate ?? 0);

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

    setNewProduct((prev) => {
      const updated = { ...prev, [name]: newValue };

      // RULE 1 — BOTH CGST & SGST > 0 → Reset IGST to 0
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

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const value = e.target.value as "Active" | "Inactive";
    setNewProduct((prev) => ({
      ...prev,
      Status: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (
      newProduct.product_service_name &&
      newProduct.unit_measurement &&
      newProduct.unit_price !== undefined &&
      newProduct.Status
    ) {
      try {
        await postProduct(newProduct as ProductRequest, token);
        navigate("/products");
      } catch (error) {
        // Error handled by postProduct toast
      }
    } else {
      toast({
        title: "Please fill all required fields",
        variant: "destructive",
      });
    }
  };

  return (
    <div className="tw:space-y-6 tw:min-h-screen">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Add New Product
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
            aria-label="Breadcrumb"
          >
            <a
              onClick={() => navigate("/products")}
              className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Products
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Add New Product
            </span>
          </nav>
        </div>
        <div className="tw:flex tw:items-center tw:justify-between">
          <button
            onClick={() => navigate("/products")}
            className="tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
            title="Back to Products"
          >
            <ArrowLeft className="tw:h-4 tw:w-4" />
          </button>
        </div>
      </div>

      {/* Form Card */}
      <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-lg tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
            Product Details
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
                  value={newProduct.product_service_name || ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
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
                  value={newProduct.hsn_sac_code ?? ""}
                  onChange={handleHsnChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="e.g., 12345678"
                />
              </div>

              {/* Unit of Measurement */}
              <div className="tw:relative tw:z-50">
                {" "}
                {/* <-- IMPORTANT FIX */}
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
                  value={newProduct.unit_measurement || ""}
                  onChange={(e) => {
                    const text = e.target.value;
                    setNewProduct((prev) => ({
                      ...prev,
                      unit_measurement: text,
                    }));
                    setShowUomDropdown(true);
                  }}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="e.g., Nos, Kg, Hours"
                  required
                />
                {/* Dropdown Suggestion */}
                {showUomDropdown &&
                  newProduct.unit_measurement &&
                  UOM_LIST.some((u) =>
                    u
                      .toLowerCase()
                      .startsWith(newProduct.unit_measurement!.toLowerCase())
                  ) && (
                    <div
                      className="tw:absolute tw:bg-white tw:border tw:border-gray-300 tw:rounded-md tw:shadow-md tw:w-full tw:mt-1 tw:z-50"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {UOM_LIST.filter((u) =>
                        u
                          .toLowerCase()
                          .startsWith(
                            newProduct.unit_measurement!.toLowerCase()
                          )
                      ).map((u) => (
                        <div
                          key={u}
                          className="tw:px-3 tw:py-2 tw:text-sm tw:cursor-pointer tw:hover:bg-gray-100"
                          onClick={() => {
                            setNewProduct((prev) => ({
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
                    newProduct.unit_price !== undefined
                      ? newProduct.unit_price
                      : ""
                  }
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  required
                  placeholder="e.g., 0.28"
                />
              </div>
              {/* CGST Rate */}
              <div>
                <Label
                  htmlFor="cgst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  CGST Rate (%)
                </Label>
                <Input
                  id="cgst_rate"
                  name="cgst_rate"
                  type="number"
                  disabled={IGSTApplied}
                  value={newProduct.cgst_rate ?? ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="e.g., 9"
                />
                {validateGstRate(newProduct.cgst_rate ?? 0) && (
                  <p className="tw:text-red-600 tw:text-xs tw:mt-1">
                    {validateGstRate(newProduct.cgst_rate ?? 0)}
                  </p>
                )}
              </div>
              {/* SGST Rate */}
              <div>
                <Label
                  htmlFor="sgst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  SGST Rate (%)
                </Label>
                <Input
                  id="sgst_rate"
                  name="sgst_rate"
                  type="number"
                  disabled={IGSTApplied}
                  value={newProduct.sgst_rate ?? ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="e.g., 9"
                />
                {validateGstRate(newProduct.sgst_rate ?? 0) && (
                  <p className="tw:text-red-600 tw:text-xs tw:mt-1">
                    {validateGstRate(newProduct.sgst_rate ?? 0)}
                  </p>
                )}
              </div>
              {/* IGST Rate */}
              <div>
                <Label
                  htmlFor="igst_rate"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  IGST Rate (%)
                </Label>
                <Input
                  id="igst_rate"
                  name="igst_rate"
                  type="number"
                  disabled={bothCGSTSGST}
                  value={newProduct.igst_rate ?? ""}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  placeholder="e.g., 18"
                />
                {validateGstRate(newProduct.igst_rate ?? 0) && (
                  <p className="tw:text-red-600 tw:text-xs tw:mt-1">
                    {validateGstRate(newProduct.igst_rate ?? 0)}
                  </p>
                )}
              </div>

              {/* Status */}
              <div>
                <Label
                  htmlFor="Status"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Status <span className="text-danger">*</span>
                </Label>
                <select
                  id="Status"
                  name="Status"
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  value={newProduct.Status || ""}
                  onChange={handleStatusChange}
                  required
                >
                  <option value="">-- Select --</option>
                  <option value="Active">Active</option>
                  <option value="Inactive">Inactive</option>
                </select>
              </div>
            </div>
            {/* Bottom Buttons */}
            <div className="tw:flex tw:items-center tw:justify-between tw:pt-6 tw:pb-5">
              {/* LEFT — INLINE MESSAGE */}
              <div className="text-danger tw:text-sm tw:italic tw:font-semibold tw:whitespace-nowrap">
                {(bothCGSTSGST || IGSTApplied) && (
                  <p className="tw:text-red-600  tw:text-xs tw:font-semibold tw:pb-2">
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
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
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
                  Submit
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
};
export default AddProductPage;
