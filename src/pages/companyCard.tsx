import React, { useState, useRef, useEffect } from "react";
import {
  Upload,
  Building2,
  MapPin,
  Phone,
  Mail,
  Globe,
  DollarSign,
  Clock,
  FileText,
  Save,
  X,
  Landmark,
  ArrowLeft,
  Settings,
  UserCog,
  FileSliders,
  FileCog,
} from "lucide-react";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";
import { Card } from "../components/ui/card";
import { motion } from "framer-motion";
import {
  createSetting,
  deleteSetting,
  getAllSettings,
  getCompanyLogo,
  updateSetting,
  type CreateSettingRequest,
  type SettingRecord,
  type UpdateSettingRequest,
} from "../api/settings";
import {
  getAllAllowedDomains,
  type AllowedDomainRecord,
} from "../api/allowedDomains";
import { toast } from "sonner";
import { useAuthToken } from "../core/data/redux/hooks";
import { useNavigate } from "react-router-dom";
import Spinner from "../components/ui/spinner";
import AppFooter from "../components/ui/AppFooter";
import { useCan } from "../core/data/permission/useCan";

export default function OrganizationProfile() {
  const navigate = useNavigate();
  // Permission Check
  const canCreate = useCan("Settings", "create");
  const canUpdate = useCan("Settings", "write");
  const canDelete = useCan("Settings", "delete");

  const token = useAuthToken();
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string | null>(null);
  const [companyNameError, setCompanyNameError] = useState<string | null>(null);
  const [existingSetting, setExistingSetting] = useState<SettingRecord | null>(
    null
  );
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [formData, setFormData] = useState<Partial<CreateSettingRequest>>({
    company_name: "",
    address: "",
    pincode: 0,
    phone_number: 0,
    gstin: "",
    email: "",
    industry: "",
    website: "",
    currency: "",
    time_zone: "",
    quote_number: "",
    po_number: "",
  });

  const [allowedDomains, setAllowedDomains] = useState<AllowedDomainRecord[]>(
    []
  );



  // ✅ Fetch existing settings on mount
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        setLoading(true);

        const response = await getAllSettings(token);

        if (response.settings && response.settings.length > 0) {
          const setting = response.settings[0];
          setExistingSetting(setting);

          setFormData({
            company_name: setting.company_name,
            address: setting.address || "",
            pincode: setting.pincode,
            phone_number: setting.phone_number,
            gstin: setting.gstin || "",
            email: setting.email,
            industry: setting.industry || "",
            website: setting.website || "",
            currency: setting.currency || "",
            time_zone: setting.time_zone || "",
            quote_number: setting.quote_number || "",
            po_number: setting.po_number || "",
          });

          // Fetch Allowed Domains
          const domains = await getAllAllowedDomains(token);
          setAllowedDomains(domains);

          if (setting.company_logo) {
            const logoUrl = await getCompanyLogo(setting.idsetting, token);
            setLogoPreview(logoUrl);
          }
        }
      } catch (error) {
        console.error("Failed to load settings:", error);
      } finally {
        setLoading(false);
      }
    };

    fetchSettings();
  }, []);

  // ✅ Handle logo selection
  // const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
  //   const file = e.target.files?.[0];
  //   if (file) {
  //     setLogoFile(file);
  //     const reader = new FileReader();
  //     reader.onloadend = () => {
  //       setLogoPreview(reader.result as string);
  //     };
  //     reader.readAsDataURL(file);
  //   }
  // };

  // ✅ Handle text input changes
  const handleInputChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;

    // ✅ CHANGED: Logic for 15-char limit + Camel/Title Format
    if (name === "company_name") {
      // If user tries to exceed limit → show error but do NOT update value
      if (value.length > 15) {
        setCompanyNameError("Maximum 15 characters allowed");
        return; // <-- DO NOT UPDATE STATE
      }

      // Clear error when user goes back within limit
      setCompanyNameError("");

      // Title Case formatting
      const formattedValue = value.replace(
        /\w\S*/g,
        (txt) => txt.charAt(0).toUpperCase() + txt.substr(1).toLowerCase()
      );

      setFormData((prev) => ({
        ...prev,
        [name]: formattedValue,
      }));

      return;
    }

    setFormData((prev) => ({
      ...prev,
      [name]: value,
    }));
  };



  const handleFileChange = (file: File | null) => {
    if (!file) {
      setLogoFile(null);
      setLogoPreview(null);
      return;
    }

    const validTypes = ["image/jpeg", "image/png", "image/gif", "image/bmp"];
    if (!validTypes.includes(file.type)) {
      toast.error("Only JPG, PNG, GIF, BMP files are allowed");
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      toast.error("File size must be ≤ 2 MB");
      return;
    }

    setLogoFile(file);
    const url = URL.createObjectURL(file);
    setLogoPreview(url);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    handleFileChange(file ?? null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = () => setDragActive(false);

  // ✅ Submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // --- PERMISSION CHECK ---
    if (!existingSetting && !canCreate) {
      toast.warning("You do not have permission to create settings");
      return;
    }

    if (existingSetting && !canUpdate) {
      toast.warning("You do not have permission to update settings");
      return;
    }
    // -------------------------
    if (!formData.company_name || !formData.email) {
      toast.error("Company name and email are required");
      return;
    }

    setSaving(true);

    try {
      const payload: CreateSettingRequest = {
        company_logo: logoFile || undefined,
        company_name: formData.company_name!,
        address: formData.address || null,
        pincode: Number(formData.pincode) || 0,
        phone_number: Number(formData.phone_number) || 0,
        gstin: formData.gstin || null,
        email: formData.email!,
        industry: formData.industry || null,
        website: formData.website || null,
        currency: formData.currency || null,
        time_zone: formData.time_zone || null,
        quote_number: formData.quote_number || null,
        po_number: formData.po_number || null,
      };

      if (existingSetting) {
        const updatePayload: UpdateSettingRequest = {
          setting_id: existingSetting.idsetting,
          ...payload,
        };
        const updated = await updateSetting(updatePayload, token);
        setExistingSetting(updated);
      } else {
        const created = await createSetting(payload, token);
        setExistingSetting(created);
      }

      if (logoFile && existingSetting) {
        const newLogoUrl = await getCompanyLogo(
          existingSetting.idsetting,
          token
        );
        setLogoPreview(newLogoUrl);
      }
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (error) {
      console.error("Save failed:", error);
    } finally {
      setSaving(false);
    }
  };

  // ✅ Delete handler
  const handleDelete = async () => {
    if (!existingSetting) return;
    // --- PERMISSION CHECK ---
    if (!Boolean(canDelete)) {
      toast.warning("You do not have permission to delete settings");
      return;
    }
    // -------------------------
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this company profile?"
    );
    if (!confirmDelete) return;

    try {
      await deleteSetting(existingSetting.idsetting, token);

      // Clear local state after delete
      setExistingSetting(null);
      setLogoPreview(null);
      setLogoFile(null);
      setFormData({
        company_name: "",
        address: "",
        pincode: 0,
        phone_number: 0,
        gstin: "",
        email: "",
        industry: "",
        website: "",
        currency: "",
        time_zone: "",
      });
      setCompanyNameError(null);
    } catch (error) {
      console.error("Delete failed:", error);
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
    <div className="tw:space-y-6  tw:min-h-screen ">
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Company profile
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
            aria-label="Breadcrumb"
          >
            <a
              onClick={() => navigate("/dashboard")}
              className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Dashboard
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              settings
            </span>
          </nav>
        </div>
        <button
          onClick={() => navigate("/dashboard")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
          title="Back to Dashboard"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </button>
      </div>
      <div className="tw:w-full ">
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
        >
          <Card className="tw:bg-white tw:rounded-xl tw:shadow-lg tw:w-full tw:p-8 tw:dark:bg-gray-900">
            {/* ✅ Form */}
            <form className="tw:space-y-8" onSubmit={handleSubmit}>
              {/* LOGO SECTION */}
              <div>
                <h5 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-3">
                  Company Logo
                </h5>

                <div className="tw:lg:flex tw:gap-6 tw:items-start">
                  {/* Upload Box */}
                  <div
                    className={`tw:w-58 tw:h-30 tw:border-2 tw:border-dashed tw:rounded-lg tw:flex tw:flex-col tw:items-center tw:justify-center tw:bg-gray-50 tw:dark:bg-gray-800 tw:p-2 tw:gap-2 tw:cursor-pointer tw:transition-colors ${
                      dragActive
                        ? "tw:border-indigo-500 tw:bg-indigo-50"
                        : "tw:border-gray-300"
                    }`}
                    onDrop={handleDrop}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    {/* Preview */}
                    {logoPreview ? (
                      <img
                        src={logoPreview}
                        alt="Company Logo Preview"
                        className="tw:w-25 tw:h-25 tw:rounded-full tw:object-cover"
                      />
                    ) : (
                      <div className="tw:flex tw:flex-col tw:items-center tw:gap-2">
                        <Upload className="tw:w-8 tw:h-8 tw:text-gray-400 tw:dark:text-gray-100" />
                        <p className="tw:text-xs tw:text-gray-700 tw:dark:text-gray-100">
                          Upload Logo
                        </p>
                      </div>
                    )}

                    {/* Upload Button */}
                    {/* <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="tw:w-full tw:text-xs tw:flex tw:items-center tw:justify-center tw:gap-1"
                      onClick={() => fileInputRef.current?.click()}
                    >
                      <Upload className="tw:w-3 tw:h-3" />
                      Upload
                    </Button> */}

                    {/* Hidden Input */}
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/gif,image/bmp"
                      onChange={(e) =>
                        handleFileChange(e.target.files?.[0] ?? null)
                      }
                      className="tw:hidden"
                    />
                  </div>

                  {/* Info Text */}
                  <div className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-400 tw:space-y-1 tw:mt-2 tw:lg:mt-0 tw:lg:flex-1">
                    <p>Used in PDFs and emails.</p>
                    <p>
                      <strong>Size:</strong> 240×240 @ 72 DPI
                    </p>
                    <p>
                      <strong>Formats:</strong> JPG, PNG, GIF, BMP
                    </p>
                    <p>
                      <strong>Max:</strong> 2 MB
                    </p>
                  </div>
                </div>
              </div>

              <div className="tw:border-t tw:border-gray-200 tw:dark:border-gray-700 tw:pt-6" />
              {/* FORM FIELDS */}
              <div className="tw:space-y-10">
                {/* ⭐ Row 1 – Company Name + Email */}
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  {/* Company Name */}
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <Building2 className="tw:w-4 tw:h-4" />
                      Company Name <span className="tw:text-red-500">*</span>
                    </Label>
                    <Input
                      name="company_name"
                      value={formData.company_name || ""}
                      onChange={handleInputChange}
                      placeholder="IAT Technologies"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                    {companyNameError && (
                      <p className="tw:text-red-500 tw:text-xs tw:mt-1">
                        {companyNameError}
                      </p>
                    )}
                  </div>

                  {/* Email */}
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <Mail className="tw:w-4 tw:h-4" />
                      Email <span className="tw:text-red-500">*</span>
                    </Label>
                    <Input
                      name="email"
                      type="email"
                      value={formData.email || ""}
                      onChange={handleInputChange}
                      placeholder="contact@iat.com"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* ⭐ Row 2 – Phone + Pincode */}
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <Phone className="tw:w-4 tw:h-4" />
                      Phone Number <span className="tw:text-red-500">*</span>
                    </Label>
                    <Input
                      name="phone_number"
                      value={formData.phone_number || ""}
                      onChange={handleInputChange}
                      placeholder="9876567898"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>

                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <MapPin className="tw:w-4 tw:h-4" />
                      Pincode <span className="tw:text-red-500">*</span>
                    </Label>
                    <Input
                      name="pincode"
                      maxLength={6}
                      value={formData.pincode || ""}
                      onChange={handleInputChange}
                      placeholder="600076"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* ⭐ Row 3 – GSTIN + Address */}
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <FileText className="tw:w-4 tw:h-4" />
                      GSTIN
                    </Label>
                    <Input
                      name="gstin"
                      value={formData.gstin || ""}
                      onChange={handleInputChange}
                      placeholder="07DDIPA9391G1ZC"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>

                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <MapPin className="tw:w-4 tw:h-4" />
                      Address
                    </Label>
                    <Input
                      name="address"
                      value={formData.address || ""}
                      onChange={handleInputChange}
                      placeholder="Chennai, Tamil Nadu"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* ⭐ Row 4 – Website + Currency */}
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <Globe className="tw:w-4 tw:h-4" />
                      Website
                    </Label>
                    <Input
                      name="website"
                      value={formData.website || ""}
                      onChange={handleInputChange}
                      placeholder="https://iat.com"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>

                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <DollarSign className="tw:w-4 tw:h-4" />
                      Currency
                    </Label>
                    <Input
                      name="currency"
                      value={formData.currency || ""}
                      onChange={handleInputChange}
                      placeholder="INR"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>
                </div>

                {/* ⭐ Row 5 – Time Zone + Industry */}
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <Clock className="tw:w-4 tw:h-4" />
                      Time Zone
                    </Label>
                    <Input
                      name="time_zone"
                      value={formData.time_zone || ""}
                      onChange={handleInputChange}
                      placeholder="Asia/Kolkata"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>

                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <Landmark className="tw:w-4 tw:h-4" />
                      Industry
                    </Label>
                    <Input
                      name="industry"
                      value={formData.industry || ""}
                      onChange={handleInputChange}
                      placeholder="Mining and Logistics"
                      className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                    />
                  </div>
                </div>
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <FileCog className="tw:w-4 tw:h-4" />
                      Quote Number Prefix
                    </Label>
                    <div className="tw:relative tw:mt-2">
                      <Input
                        name="quote_number"
                        value={formData.quote_number || "QT-2025"}
                        readOnly
                        placeholder="eg.., QT-2025"
                        className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        title="Click to edit"
                        className="tw:absolute tw:right-3 tw:top-1/2 tw:-translate-y-1/2 tw:w-4 tw:h-4 tw:text-indigo-600 tw:cursor-pointer tw:hover:text-indigo-800"
                        onClick={() => navigate("/settings/quotes")}
                      >
                        <Settings className="tw:w-4 tw:h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <FileSliders className="tw:w-4 tw:h-4" />
                      P.O Number Prefix
                    </Label>
                    <div className="tw:relative tw:mt-2">
                      <Input
                        name="po_number"
                        value={formData.po_number || "PO-2025"}
                        readOnly
                        placeholder="eg.., PO-2025"
                        className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        title="Click to edit"
                        className="tw:absolute tw:right-3 tw:top-1/2 tw:-translate-y-1/2 tw:w-4 tw:h-4 tw:text-indigo-600 tw:cursor-pointer tw:hover:text-indigo-800"
                        onClick={() => navigate("/settings/purchases")}
                      >
                        <Settings className="tw:w-4 tw:h-4" />
                      </button>
                    </div>
                  </div>
                </div>
                <div className="tw:grid tw:grid-cols-1 tw:md:grid-cols-2 tw:gap-6">
                  <div className="tw:flex tw:flex-col">
                    <Label className="tw:flex tw:items-center tw:gap-1 tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
                      <UserCog className="tw:w-4 tw:h-4" />
                      User Email Setting
                    </Label>
                    <div className="tw:relative">
                      <Input
                        name="domain_name"
                        value={
                          allowedDomains.length > 0
                            ? allowedDomains
                                .map((d) => d.domain_name)
                                .join(", ")
                            : "@example.com"
                        }
                        readOnly
                        placeholder="eg.., @example.com"
                        className="tw:mt-2 tw:h-11 tw:w-full tw:text-gray-700 tw:dark:text-gray-400 tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                      />
                      <button
                        type="button"
                        title="Click to edit"
                        onClick={() => navigate("/settings/user")}
                        className="tw:absolute tw:right-3 tw:top-1/2 tw:-translate-y-1/2 tw:text-indigo-600 tw:cursor-pointer tw:hover:text-indigo-800 tw:bg-transparent tw:border-none tw:p-0 tw:flex tw:items-center tw:justify-center"
                      >
                        <Settings className="tw:w-4 tw:h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* BUTTONS */}
              <div className="tw:flex tw:justify-end tw:gap-3 tw:pt-6 tw:border-t tw:border-gray-200 tw:dark:border-gray-700">
                <Button
                  type="submit"
                  disabled={
                    saving ||
                    (!existingSetting && !Boolean(canCreate)) ||
                    (Boolean(existingSetting) && !Boolean(canUpdate))
                  }
                  className="tw:px-4 tw:py-2 tw:text-sm tw:rounded-md tw:bg-indigo-600 tw:text-white tw:hover:bg-indigo-700 tw:flex tw:items-center tw:gap-2 tw:hover:disabled:opacity-50 tw:disabled:cursor-not-allowed"
                >
                  <Save className="tw:w-4 tw:h-4" />
                  {existingSetting ? "Save" : "Create Profile"}
                </Button>
                {existingSetting && (
                  <Button
                    type="button"
                    variant="outline"
                    onClick={handleDelete}
                    disabled={!canDelete}
                    className="tw:px-4 tw:py-2 tw:text-sm tw:rounded-md tw:border tw:border-red-600 tw:text-red-600 tw:hover:bg-red-50 tw:dark:border-red-500 tw:dark:text-red-400 tw:dark:hover:bg-red-900/20 tw:flex tw:items-center tw:gap-2 tw:hover:disabled:opacity-50 tw:disabled:cursor-not-allowed"
                  >
                    <X className="tw:w-4 tw:h-4" />
                    Delete Profile
                  </Button>
                )}
              </div>
            </form>
          </Card>
          <div className="tw:mt-30 tw:mb-0">
            <AppFooter />
          </div>
        </motion.div>
      </div>
    </div>
  );
}
