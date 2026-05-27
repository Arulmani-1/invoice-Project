import React, { useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { ArrowLeft, CircleCheck, CircleX } from "lucide-react";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import {
  postClient,
  updateClient,
  type ClientRecord,
  type ClientRequest,
  type ClientUpdate,
} from "../../api/clients";
import { useAuthToken } from "../../core/data/redux/hooks";
import AppFooter from "../../components/ui/AppFooter";

// Official Indian GSTIN Regex
const GST_REGEX = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;

export function AddClientForm() {
  const { state } = useLocation();
  const navigate = useNavigate();
  const token = useAuthToken();

  const editingClient = state?.client as ClientRecord | null;
  const [gstError, setGstError] = useState<string>("");
  const [gstValid, setGstValid] = useState<boolean>(false);
  const [emailError, setEmailError] = useState<string>("");
  const [newClient, setNewClient] = useState<Partial<ClientRequest>>({
    client_name: editingClient?.client_name || "",
    gst_number: editingClient?.gst_number || "",
    contact_person: editingClient?.contact_person || "",
    email: editingClient?.email || "",
    phone_number: editingClient?.phone_number || 0,
    address_line_1: editingClient?.address_line_1 || "",
    address_line_2: editingClient?.address_line_2 || "",
    city: editingClient?.city || "",
    state: editingClient?.state || "",
    pin_code: editingClient?.pin_code || "",
    is_active: editingClient?.is_active ?? true,
  });

  // Email validation regex (very accurate – accepts almost all valid emails)
  const validateEmail = (email: string): boolean => {
    const re =
      /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)*\.[a-zA-Z]{2,}$/;
    return re.test(email.trim());
  };

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>
  ) => {
    const { name, value, type } = e.target;
    setNewClient((prev) => ({
      ...prev,
      [name]: type === "number" ? Number(value) : value,
    }));
    // Real-time email validation
    if (name === "email") {
      if (!value.trim()) {
        setEmailError("Email is required");
      } else if (!validateEmail(value)) {
        setEmailError("Please enter a valid email address");
      } else {
        setEmailError("");
      }
    }
  };

  // phonenumber max 10
  const handlePhoneChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    // Allow only digits and limit to 10
    if (value === "" || (/^\d+$/.test(value) && value.length <= 10)) {
      handleChange(e);
    }
  };

  // Helper to know if email is valid
  const isEmailValid = newClient.email?.trim() && !emailError;

  const handleGstChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    let value = e.target.value.toUpperCase().replace(/[^A-Z0-9]/gi, "");
    if (value.length > 15) value = value.slice(0, 15);

    setNewClient((prev) => ({ ...prev, gst_number: value }));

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

  const handleToggleActive = (value: boolean) => {
    setNewClient((prev) => ({
      ...prev,
      is_active: value,
    }));
  };

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();

    // const requiredFields = [
    //   "client_name",
    //   "gst_number",
    //   "email",
    //   "phone_number",
    //   "address_line_1",
    // ] as const;

    // for (const field of requiredFields) {
    //   if (!newClient[field]) {
    //     toast({
    //       title: `Please fill ${field.replace("_", " ")}`,
    //       variant: "destructive",
    //     });
    //     return;
    //   }
    // }

    try {
      if (editingClient) {
        const payload: ClientUpdate = {
          client_id: editingClient.client_id,
          ...newClient,
        } as ClientUpdate;
        await updateClient(payload, token);
      } else {
        await postClient(newClient as ClientRequest, token);
      }
      navigate("/clients");
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="tw:space-y-6  tw:min-h-screen">
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            {editingClient ? "Edit Client" : "Add New Client"}
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
            aria-label="Breadcrumb"
          >
            <a
              onClick={() => navigate("/clients")}
              className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Clients
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Add New Client
            </span>
          </nav>
        </div>
        <Button
          variant="outline"
          size="sm"
          onClick={() => navigate("/clients")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
          title="Back to Clients"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </Button>
      </div>

      <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-lg tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
            Client Details
          </CardTitle>
        </CardHeader>
        <CardContent className="tw:mt-4 tw:dark:text-gray-100">
          <form onSubmit={handleSubmit} className="tw:space-y-6">
            <div className="tw:grid tw:md:grid-cols-2 tw:sm:grid-cols-1 tw:gap-4">
              {/* Row 1: Client Name | GST Number */}
              <div>
                <Label
                  htmlFor="client_name"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Client Name <span className="text-danger">*</span>
                </Label>
                <Input
                  id="client_name"
                  name="client_name"
                  type="text"
                  maxLength={45}
                  value={newClient.client_name || ""}
                  onChange={handleChange}
                  placeholder="Enter client name"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>

              <div>
                <Label
                  htmlFor="gst_number"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  GST Number
                </Label>
                <Input
                  id="gst_number"
                  name="gst_number"
                  type="text"
                  maxLength={15}
                  value={newClient.gst_number || ""}
                  onChange={handleGstChange}
                  placeholder="e.g. 27AABCU9603R1ZN"
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
                {gstError && (
                  <p className="tw:mt-1 tw:text-xs tw:text-red-600 font-medium">
                    {gstError}
                  </p>
                )}
                {gstValid && !gstError && newClient.gst_number && (
                  <p className="tw:mt-1 tw:text-xs tw:text-green-600">
                    Valid GST Number
                  </p>
                )}
              </div>

              {/* Row 2: Email | Contact Person */}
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
                    maxLength={45}
                    value={newClient.email || ""}
                    onChange={handleChange}
                    placeholder="Enter email"
                    required
                    className={`
      tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:rounded-lg tw:transition-all tw:pr-10
      ${
        emailError
          ? "tw:border-red-500 tw:focus:ring-2 tw:focus:ring-red-500"
          : isEmailValid
          ? "tw:border-green-500 tw:focus:ring-2 tw:focus:ring-green-500"
          : "tw:border-gray-300 tw:dark:border-gray-500 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
      }
    `}
                  />

                  {/* Error Message */}
                  {emailError && (
                    <p className="tw-mt-1 tw:text-xs tw:text-red-600 tw-font-medium">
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
                  Contact Person <span className="text-danger">*</span>
                </Label>
                <Input
                  id="contact_person"
                  name="contact_person"
                  type="text"
                  maxLength={45}
                  value={newClient.contact_person || ""}
                  onChange={handleChange}
                  placeholder="Enter contact person"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>

              <div>
                <Label
                  htmlFor="address_line_1"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Address Line 1 <span className="text-danger">*</span>
                </Label>
                <textarea
                  id="address_line_1"
                  name="address_line_1"
                  rows={3}
                  maxLength={80}
                  value={newClient.address_line_1 || ""}
                  onChange={handleChange}
                  placeholder="Enter address line 1"
                  required
                  className="tw:mt-2 tw:w-full tw:text-xs tw:font-semibold tw:placeholder-gray-400 tw:border tw:border-gray-300 tw:dark:border-gray-500  tw:px-3 tw:py-2 tw:resize-none tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition-all"
                />
              </div>

              {/* Row 4: Address Line 2 | City */}
              <div>
                <Label
                  htmlFor="address_line_2"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Address Line 2
                </Label>
                <textarea
                  id="address_line_2"
                  name="address_line_2"
                  rows={3}
                  maxLength={80}
                  value={newClient.address_line_2 || ""}
                  onChange={handleChange}
                  placeholder="Enter address line 2"
                  className="tw:mt-2 tw:w-full tw:text-xs tw:font-semibold tw:placeholder-gray-400 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:px-3 tw:py-2 tw:resize-none tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition-all"
                />
              </div>

              {/* Row 3: Phone Number | Address Line 1 */}
              <div>
                <Label
                  htmlFor="phone_number"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Phone Number <span className="text-danger">*</span>
                </Label>
                <Input
                  id="phone_number"
                  name="phone_number"
                  type="number"
                  value={newClient.phone_number || ""}
                  onChange={handlePhoneChange}
                  placeholder="Enter phone number"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>
              <div>
                <Label
                  htmlFor="city"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  City <span className="text-danger">*</span>
                </Label>
                <Input
                  id="city"
                  name="city"
                  type="text"
                  value={newClient.city || ""}
                  onChange={handleChange}
                  placeholder="Enter city"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>

              {/* Row 5: State | Pin Code */}
              <div>
                <Label
                  htmlFor="state"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  State <span className="text-danger">*</span>
                </Label>
                <Input
                  id="state"
                  name="state"
                  type="text"
                  value={newClient.state || ""}
                  onChange={handleChange}
                  placeholder="Enter state"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>
              <div>
                <Label
                  htmlFor="pin_code"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Pin Code <span className="text-danger">*</span>
                </Label>
                <Input
                  id="pin_code"
                  name="pin_code"
                  type="text"
                  value={newClient.pin_code || ""}
                  onChange={handleChange}
                  placeholder="Enter pin code"
                  required
                  className="tw:mt-2 tw:h-11 tw:w-full tw:text-xs tw:font-semibold tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-lg tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                />
              </div>

              {/* Row 6: Active toggle */}
              <div className="tw:flex tw:items-center tw:gap-3">
                <Label
                  htmlFor="is_active"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Active <span className="text-danger">*</span>
                </Label>
                <div>
                  <button
                    type="button"
                    onClick={() => handleToggleActive(!newClient.is_active)}
                    className="tw:flex tw:items-center tw:justify-center tw:w-9 tw:h-9 tw:rounded-full tw:transition tw:duration-200 
               tw:border tw:border-gray-500 tw:hover:scale-105 tw:dark:border-gray-600"
                    title={newClient.is_active ? "Active" : "Inactive"}
                  >
                    {newClient.is_active ? (
                      <CircleCheck className="tw:text-green-600 tw:w-6 tw:h-6" />
                    ) : (
                      <CircleX className="tw:text-gray-400 tw:w-6 tw:h-6" />
                    )}
                  </button>
                </div>
              </div>
            </div>
            <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/clients")}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
              >
                Cancel
              </Button>
              <Button
                type="submit"
                disabled={!newClient.email?.trim() || !!emailError}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all tw:disabled:opacity-50 tw:disabled:cursor-not-allowed"
              >
                {editingClient ? "Update Client" : "Add Client"}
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
}
