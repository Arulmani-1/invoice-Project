// src/pages/vendoritems/AddVendorItem.tsx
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

// API & Type
import { postVendorItem, type VendorItemRequest } from "../../api/vendorItems";
import { useAuthToken } from "../../core/data/redux/hooks";
import Spinner from "../../components/ui/spinner";
import { AppFooter } from "../../components/ui/AppFooter";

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

const AddVendorItem = () => {
  const navigate = useNavigate();
  const { toast } = useToast();
  const token = useAuthToken();
  // ADD THIS
  const [showUomDropdown, setShowUomDropdown] = useState(false);
  // Store numeric fields as strings (fixes 0-input issue)
  const [formData, setFormData] = useState({
    item_name: "",
    HSN_SAC_code: "-",
    unit_cost: "",
    uom: "",
    is_active: true,
  });

  const [loading, setLoading] = useState(false);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: value, // keep as string to prevent React wiping leading zeros
    }));
  };

  // phonenumber max 10
  const handleHsnChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only digits and limit to 10
    if (value === "" || (/^\d+$/.test(value) && value.length <= 10)) {
      handleInputChange(e);
    }
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setFormData((prev) => ({
      ...prev,
      is_active: e.target.value === "true",
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (
      !formData.item_name.trim() ||
      !formData.uom.trim() ||
      !formData.unit_cost ||
      Number(formData.unit_cost) <= 0
    ) {
      return;
    }

    const payload: VendorItemRequest = {
      item_name: formData.item_name,
      HSN_SAC_code: Number(formData.HSN_SAC_code) ?? 0,
      unit_cost: Number(formData.unit_cost),
      uom: formData.uom,
      is_active: formData.is_active,
      gst_rate: 0, // API will override if needed
    };

    try {
      await postVendorItem(payload, token);

      toast({
        title: "Success!",
        description: `${formData.item_name} has been added successfully.`,
      });

      navigate("/vendoritems");
    } catch (error) {
      console.error("Create failed:", error);
    } finally {
      setLoading(false);
    }
  };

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

  return (
    <div className="tw:space-y-6 tw:min-h-screen">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Add New Vendor Item
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
            aria-label="Breadcrumb"
          >
            <a
              onClick={() => navigate("/vendoritems")}
              className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Vendor Items
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Add New Item
            </span>
          </nav>
        </div>
        <button
          onClick={() => navigate("/vendoritems")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
          title="Back to Vendor Items"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </button>
      </div>

      {/* Form Card */}
      <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-lg tw:font-bold tw:text-gray-800 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
            Item Details
          </CardTitle>
        </CardHeader>

        <CardContent className="tw:mt-4 tw:dark:text-gray-100">
          <form onSubmit={handleSubmit} className="tw:space-y-6">
            <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
              {/* Item Name */}
              <div>
                <Label
                  htmlFor="item_name"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Item Name <span className="text-danger">*</span>
                </Label>
                <Input
                  id="item_name"
                  name="item_name"
                  type="text"
                  maxLength={100}
                  value={formData.item_name}
                  onChange={handleInputChange}
                  placeholder="Enter item name"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500"
                />
              </div>

              {/* HSN/SAC Code */}
              <div>
                <Label
                  htmlFor="HSN_SAC_code"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  HSN/SAC Code
                </Label>
                <Input
                  id="HSN_SAC_code"
                  name="HSN_SAC_code"
                  type="number"
                  value={formData.HSN_SAC_code ?? "-"}
                  onChange={handleHsnChange}
                  placeholder="e.g., 4820"
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500"
                />
              </div>

              {/* Unit Cost */}
              <div>
                <Label
                  htmlFor="unit_cost"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Unit Cost (₹) <span className="text-danger">*</span>
                </Label>
                <Input
                  id="unit_cost"
                  name="unit_cost"
                  type="number"
                  step="0.01"
                  value={formData.unit_cost ?? ""}
                  onChange={handleInputChange}
                  placeholder="0.00"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500"
                />
              </div>

              {/* UOM with dropdown suggestion */}
              <div className="tw:relative tw:z-50">
                <Label
                  htmlFor="uom"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Unit of Measurement (UOM){" "}
                  <span className="text-danger">*</span>
                </Label>

                <Input
                  id="uom"
                  name="uom"
                  type="text"
                  maxLength={45}
                  autoComplete="off"
                  placeholder="e.g., Kg, Nos, Meter"
                  value={formData.uom}
                  onChange={(e) => {
                    const text = e.target.value;
                    setFormData((prev) => ({
                      ...prev,
                      uom: text,
                    }));
                    setShowUomDropdown(true);
                  }}
                  onBlur={() => {
                    // Close after short delay so click works
                    setTimeout(() => setShowUomDropdown(false), 150);
                  }}
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:focus:ring-2 tw:focus:ring-blue-500"
                />

                {/* Dropdown Suggestion */}
                {showUomDropdown &&
                  formData.uom &&
                  UOM_LIST.some((u) =>
                    u.toLowerCase().startsWith(formData.uom.toLowerCase())
                  ) && (
                    <div
                      className="tw:absolute tw:bg-white tw:border tw:border-gray-300 tw:rounded-md tw:shadow-md tw:w-full tw:mt-1 tw:z-50"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {UOM_LIST.filter((u) =>
                        u.toLowerCase().startsWith(formData.uom.toLowerCase())
                      ).map((u) => (
                        <div
                          key={u}
                          className="tw:px-3 tw:py-2 tw:text-sm tw:cursor-pointer tw:hover:bg-gray-100"
                          onClick={() => {
                            setFormData((prev) => ({
                              ...prev,
                              uom: u,
                            }));
                            setShowUomDropdown(false);
                          }}
                        >
                          {u}
                        </div>
                      ))}
                    </div>
                  )}
              </div>

              {/* Status */}
              <div>
                <Label
                  htmlFor="is_active"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Status <span className="text-danger">*</span>
                </Label>
                <select
                  id="is_active"
                  name="is_active"
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:px-2 tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                  value={formData.is_active.toString()}
                  onChange={handleStatusChange}
                  required
                >
                  <option value="true">Active</option>
                  <option value="false">Inactive</option>
                </select>
              </div>
            </div>

            {/* Buttons */}
            <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/vendoritems")}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700"
              >
                {"Submit"}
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

export default AddVendorItem;
