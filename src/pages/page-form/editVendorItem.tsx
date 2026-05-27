// src/pages/vendoritems/EditVendorItem.tsx
import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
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
import {
  getVendorItemById,
  updateVendorItem,
  type VendorItemRecord,
  type VendorItemUpdate,
} from "../../api/vendorItems";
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

const EditVendorItem = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { toast } = useToast();
  const token = useAuthToken();
  const [showUomDropdown, setShowUomDropdown] = useState(false);

  // Store numeric values as strings so the input allows "0", "0.", ".5"
  const [item, setItem] = useState({
    item_name: "",
    HSN_SAC_code: "",
    unit_cost: "",
    uom: "",
    is_active: true,
  });

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    const fetchItem = async () => {
      try {
        setLoading(true);
        const data: VendorItemRecord = await getVendorItemById(
          Number(id),
          token
        );

        setItem({
          item_name: data.item_name ?? "",
          HSN_SAC_code: data.HSN_SAC_code?.toString() ?? "",
          unit_cost: data.unit_cost?.toString() ?? "",
          uom: data.uom ?? "",
          is_active: data.is_active ?? true,
        });
      } catch {
        toast({
          title: "Item not found",
          description: "Could not load item details.",
          variant: "destructive",
        });
        navigate("/vendoritems");
      } finally {
        setLoading(false);
      }
    };
    fetchItem();
  }, [id, token, toast, navigate]);

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;

    // store as string, do not parse here
    setItem((prev) => ({
      ...prev,
      [name]: value,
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
    setItem((prev) => ({
      ...prev,
      is_active: e.target.value === "true",
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    if (
      !item.item_name.trim() ||
      !item.uom.trim() ||
      Number(item.unit_cost) <= 0
    ) {
      toast({
        title: "Validation Error",
        description:
          "Please fill all required fields: Item Name, UOM, Unit Cost",
        variant: "destructive",
      });
      return;
    }

    setSaving(true);

    try {
      const payload: VendorItemUpdate = {
        vendor_item_id: Number(id),
        item_name: item.item_name,
        HSN_SAC_code: Number(item.HSN_SAC_code) ?? "-",
        unit_cost: Number(item.unit_cost),
        uom: item.uom,
        is_active: item.is_active,
        gst_rate: 0,
      };

      await updateVendorItem(payload, token);

      toast({
        title: "Success",
        description: `${item.item_name} updated successfully.`,
      });

      navigate("/vendoritems");
    } catch (error) {
      toast({
        title: "Update failed",
        description: "Please try again.",
        variant: "destructive",
      });
    } finally {
      setSaving(false);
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
    <div className="tw:space-y-6  tw:min-h-screen">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Edit Vendor Item
          </h5>
          <nav className="tw:flex tw:items-center tw:gap-1 tw:mt-1">
            <a
              onClick={() => navigate("/vendoritems")}
              className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Vendor Items
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Edit Item
            </span>
          </nav>
        </div>

        <button
          onClick={() => navigate("/vendoritems")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </button>
      </div>

      {/* Form */}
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
                <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                  Item Name <span className="text-danger">*</span>
                </Label>
                <Input
                  name="item_name"
                  type="text"
                  maxLength={45}
                  value={item.item_name}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:px-2 tw:h-11 tw:w-full tw:text-xs tw:rounded-md"
                />
              </div>

              {/* HSN/SAC Code */}
              <div>
                <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                  HSN/SAC Code
                </Label>
                <Input
                  name="HSN_SAC_code"
                  type="number"
                  value={item.HSN_SAC_code ?? "-"}
                  onChange={handleHsnChange}
                  className="tw:mt-2 tw:px-2 tw:h-11 tw:w-full tw:text-xs tw:rounded-md"
                />
              </div>

              {/* Unit Cost */}
              <div>
                <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                  Unit Cost (₹) <span className="text-danger">*</span>
                </Label>
                <Input
                  name="unit_cost"
                  type="number"
                  step="0.01"
                  value={item.unit_cost}
                  onChange={handleInputChange}
                  className="tw:mt-2 tw:px-2 tw:h-11 tw:w-full tw:text-xs tw:rounded-md"
                />
              </div>

              {/* UOM with dropdown suggestion */}
              <div className="tw:relative tw:z-50">
                <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                  Unit of Measurement (UOM){" "}
                  <span className="text-danger">*</span>
                </Label>

                <Input
                  name="uom"
                  type="text"
                  autoComplete="off"
                  value={item.uom}
                  onChange={(e) => {
                    const text = e.target.value;
                    setItem((prev) => ({
                      ...prev,
                      uom: text,
                    }));
                    setShowUomDropdown(true);
                  }}
                  onBlur={() => {
                    setTimeout(() => setShowUomDropdown(false), 150);
                  }}
                  className="tw:mt-2 tw:px-2 tw:h-11 tw:w-full tw:text-xs tw:rounded-md tw:border tw:border-gray-300 tw:focus:ring-2 tw:focus:ring-blue-500"
                />

                {showUomDropdown &&
                  item.uom &&
                  UOM_LIST.some((u) =>
                    u.toLowerCase().startsWith(item.uom.toLowerCase())
                  ) && (
                    <div
                      className="tw:absolute tw:bg-white tw:border tw:border-gray-300 tw:rounded-md tw:shadow-md tw:w-full tw:mt-1 tw:z-50"
                      onMouseDown={(e) => e.preventDefault()}
                    >
                      {UOM_LIST.filter((u) =>
                        u.toLowerCase().startsWith(item.uom.toLowerCase())
                      ).map((u) => (
                        <div
                          key={u}
                          className="tw:px-3 tw:py-2 tw:text-sm tw:cursor-pointer tw:hover:bg-gray-100"
                          onClick={() => {
                            setItem((prev) => ({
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
                <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                  Status <span className="text-danger">*</span>
                </Label>
                <select
                  name="is_active"
                  value={item.is_active.toString()}
                  onChange={handleStatusChange}
              className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:px-2 tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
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
                disabled={saving}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={saving}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white"
              >
                {saving ? "Saving..." : "Save Changes"}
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

export default EditVendorItem;
