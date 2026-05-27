import { motion } from "framer-motion";
import {
  Globe,
  CheckCircle2,
  Timer,
  ArrowLeft,
  MapPin,
  Calendar,
  User,
} from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { useNavigate, useParams } from "react-router-dom";

import {
  type PurchaseOrderRecord,
  getPurchaseOrderById,
} from "../api/dispatchHistoryApi";
import { type VendorRecord, getVendorById } from "../api/vendorMaster";
import { type SettingRecord, getAllSettings } from "../api/settings";
import { useAuthToken } from "../core/data/redux/hooks";

import { Card, CardContent, CardFooter } from "../components/ui/card";
import Spinner from "../components/ui/spinner";
import { AppFooter } from "../components/ui/AppFooter";

const fade = { hidden: { opacity: 0, y: 20 }, show: { opacity: 1, y: 0 } };
const fadeSlow = { hidden: { opacity: 0 }, show: { opacity: 1 } };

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

export default function DispatchDashboard() {
  const token = useAuthToken();
  const { id } = useParams<{ id: string }>();
  const poId = Number(id);
  const navigate = useNavigate();

  const {
    data: po,
    isLoading: poLoading,
    error: poError,
  } = useQuery<PurchaseOrderRecord | null>({
    queryKey: ["purchaseOrder", poId],
    queryFn: () => getPurchaseOrderById(poId, token),
    enabled: !!poId && !!token,
  });

  const vendorId = po?.vendor_id;

  const {
    data: vendor,
    isLoading: vendorLoading,
    error: vendorError,
  } = useQuery<VendorRecord | null>({
    queryKey: ["vendor", vendorId],
    queryFn: () => getVendorById(vendorId!, token),
    enabled: !!vendorId && !!token,
  });

  const { data: settingsResponse, isLoading: settingsLoading } = useQuery({
    queryKey: ["companySettings"],
    queryFn: () => getAllSettings(token),
    enabled: !!token,
  });

  const companySetting: SettingRecord | undefined =
    settingsResponse?.settings?.[0];

  if (poLoading || vendorLoading || settingsLoading) {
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

  if (poError || !po || vendorError) {
    return (
      <div className="tw:flex tw:justify-center tw:items-center tw:h-64">
        <p className="tw:text-base tw:text-red-600 tw:text-center">
          Failed to load data. Please try again.
        </p>
      </div>
    );
  }

  const {
    po_number,
    po_date,
    created_by_name,
    expected_delivery_date,
    note,
    created_date,
    status,
  } = po;
  const createdDate = created_date?.split("T")[0] ?? po_date;

  const timelineSteps = [
    {
      title: "Created",
      date: formatDate(createdDate),
      icon: <Calendar className="tw:w-4 tw:h-4" />,
      color: "tw:bg-green-500",
    },
    {
      title: "Dispatched",
      date: formatDate(po_date),
      icon: <CheckCircle2 className="tw:w-4 tw:h-4" />,
      color: "tw:bg-blue-500",
    },
    {
      title: "Expected Delivery",
      date: formatDate(expected_delivery_date),
      icon: <Timer className="tw:w-4 tw:h-4" />,
      color: "tw:bg-orange-500",
    },
  ];

  const statusBadge: Record<string, string> = {
    Approved: "tw:bg-green-100 tw:text-green-700 tw:border tw:border-green-200",
    Pending:
      "tw:bg-yellow-100 tw:text-yellow-700 tw:border tw:border-yellow-200",
    Rejected: "tw:bg-red-100 tw:text-red-600 tw:border tw:border-red-200",
  };

  return (
    <motion.div
      initial="hidden"
      animate="show"
      variants={fadeSlow}
      transition={{ duration: 0.6 }}
      className="tw:min-h-screen"
    >
      {/* Header */}
      <motion.div
        initial="hidden"
        animate="show"
        variants={fade}
        transition={{ duration: 0.6, delay: 0.1 }}
        className=" tw:flex tw:items-center tw:justify-between tw:mb-4"
      >
        <div>
          <h1 className="tw:text-xl tw:font-bold tw:text-indigo-700/90 tw:dark:text-white">
            Dispatch Details
          </h1>
          <nav className="tw:flex tw:items-center tw:gap-1 tw:mt-1 tw:text-xs tw:text-gray-500">
            <a
              onClick={() => navigate("/purchases")}
              className="tw:hover:text-indigo-600 tw:cursor-pointer"
            >
              Purchases
            </a>
            <span>/</span>
            <span className="tw:font-medium">PO #{po_number}</span>
          </nav>
        </div>
        <button
          onClick={() => navigate("/purchases")}
          className="tw:p-2 tw:rounded tw:border tw:border-gray-300 tw:hover:bg-gray-100 tw:transition"
        >
          <ArrowLeft className="tw:w-4 tw:h-4" />
        </button>
      </motion.div>

      {/* Main Compact Card */}
      <motion.div
        initial="hidden"
        animate="show"
        variants={fade}
        transition={{ duration: 0.6, delay: 0.2 }}
        className=" tw:w-full "
      >
        <Card
          className="
          tw:relative tw:overflow-hidden tw:rounded-2xl 
          tw:py-8 tw:px-10 tw:shadow-xl tw:hover:shadow-2xl tw:transition-all tw:duration-300
          tw:border tw:border-gray-200 tw:dark:border-slate-700
          tw:bg-white tw:dark:bg-slate-800
          tw:group hover:scale-[1.01] tw:hover:shadow-cyan-500/30
        "
        >
          {/* Holographic Sweep */}
          <div
            className="
            tw:absolute tw:inset-0 tw:pointer-events-none
            tw:bg-gradient-to-r tw:from-transparent tw:via-cyan-400/20 tw:to-transparent
            tw:-tw:skew-y-12 tw:rotate-12 tw:scale-x-150
            tw:translate-y-[-200%] tw:opacity-0
            tw:group-hover:opacity-100 tw:group-hover:translate-y-[200%]
            tw:transition-all tw:duration-1200 tw:ease-linear
          "
          />

          <CardContent className="tw:relative tw:z-10 tw:p-0 tw:space-y-8">
            {/* Order Summary */}
            <motion.section
              initial="hidden"
              animate="show"
              variants={fade}
              transition={{ duration: 0.6, delay: 0.3 }}
            >
              <h2 className="tw:text-lg tw:font-black tw:tracking-tight tw:bg-gradient-to-r tw:from-cyan-600 tw:via-purple-600 tw:to-pink-600 tw:bg-clip-text tw:text-transparent tw:mb-5">
                Order Summary
              </h2>

              <div className="tw:flex tw:justify-between tw:items-start tw:gap-6">
                <div>
                  <p className="tw:text-sm tw:uppercase tw:font-semibold tw:tracking-widest tw:text-cyan-700/70">
                    PO Number
                  </p>
                  <p className="tw:text-sm tw:font-extrabold tw:text-cyan-700">
                    #{po_number}
                  </p>
                </div>
                <span
                  className={`tw:px-4 tw:py-1.5 tw:rounded-full tw:text-xs tw:font-semibold tw:uppercase tw:tracking-widest tw:backdrop-blur-md tw:border tw:shadow-md ${
                    statusBadge[status] ?? "tw:bg-gray-200"
                  }`}
                >
                  {status}
                </span>
              </div>

              <div className="tw:grid tw:grid-cols-2 tw:gap-8 tw:mt-6">
                <div>
                  <p className="tw:text-xs tw:font-semibold tw:uppercase  tw:tracking-widest tw:text-cyan-700/70">
                    PO Date
                  </p>
                  <p className="tw:text-base tw:font-semibold tw:text-gray-900 tw:dark:text-gray-200">
                    {formatDate(po_date)}
                  </p>
                </div>
                <div className="tw:text-right">
                  <p className="tw:text-xs tw:font-semibold tw:uppercase tw:tracking-widest tw:text-cyan-700/70">
                    Created By
                  </p>
                  <p className="tw:text-base tw:font-semibold tw:text-gray-900 tw:dark:text-gray-200 tw:flex tw:items-center tw:gap-2 tw:justify-end">
                    <User className="tw:w-4 tw:h-4 tw:text-cyan-600" />
                    {created_by_name}
                  </p>
                </div>
              </div>
            </motion.section>
            <hr className="tw:my-8 tw:border-gray-500 tw:dark:border-gray-700" />
            {/* Vendor Details */}
            <motion.section
              initial="hidden"
              animate="show"
              variants={fade}
              transition={{ duration: 0.6, delay: 0.5 }}
              className="tw:mt-8"
            >
              <h2 className="tw:text-lg tw:font-black tw:tracking-tight tw:bg-gradient-to-r tw:from-cyan-600 tw:via-purple-600 tw:to-pink-600 tw:bg-clip-text tw:text-transparent tw:mb-5">
                Vendor Details
              </h2>
              {vendor ? (
                <div className="tw:space-y-4">
                  <h3 className="tw:text-lg tw:font-bold tw:text-gray-900 tw:dark:text-gray-100">
                    {vendor.company_name}
                  </h3>
                  <div className="tw:space-y-3">
                    <p className="tw:flex tw:items-center tw:gap-3 tw:text-gray-700 tw:dark:text-gray-300">
                      <MapPin className="tw:w-4 tw:h-4 tw:text-cyan-600" />
                      <span className="tw:text-base tw:font-medium">
                        {vendor.company_address || "—"}
                      </span>
                    </p>
                    {vendor.company_website && (
                      <a
                        href={vendor.company_website}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tw:inline-flex tw:items-center tw:gap-2 tw:text-sm tw:text-cyan-600 tw:font-medium tw:hover:underline"
                      >
                        <Globe className="tw:w-4 tw:h-4" />
                        {vendor.company_website.replace(/^https?:\/\//, "")}
                      </a>
                    )}
                  </div>
                </div>
              ) : (
                <p className="tw:text-gray-500 tw:dark:text-gray-400">
                  Vendor information not available
                </p>
              )}
            </motion.section>
            <hr className="tw:my-8 tw:border-gray-500 tw:dark:border-gray-700" />
            {/* Delivery Timeline */}
            <motion.section
              initial="hidden"
              animate="show"
              variants={fade}
              transition={{ duration: 0.6, delay: 0.7 }}
              className="tw:mt-8"
            >
              <h2 className="tw:text-lg tw:font-black tw:tracking-tight tw:bg-gradient-to-r tw:from-cyan-600 tw:via-purple-600 tw:to-pink-600 tw:bg-clip-text tw:text-transparent tw:mb-6">
                Delivery Timeline
              </h2>
              <div className="tw:relative">
                <div className="tw:absolute tw:left-5 tw:top-8 tw:bottom-8 tw:w-0.5 tw:bg-gradient-to-b tw:from-cyan-500/40 tw:via-purple-500/30 tw:to-transparent" />
                {timelineSteps.map((step, i) => (
                  <motion.div
                    key={i}
                    initial="hidden"
                    animate="show"
                    variants={fade}
                    transition={{ duration: 0.6, delay: 0.8 + i * 0.1 }}
                    className="tw:flex tw:gap-4 tw:mb-5 tw:last:mb-0"
                  >
                    <div className="tw:relative tw:z-10">
                      <div
                        className={`tw:w-10 tw:h-10 tw:rounded-full tw:flex tw:items-center tw:justify-center ${step.color} tw:bg-opacity-20`}
                      >
                        <div
                          className={`tw:w-6 tw:h-6 tw:rounded-full tw:flex tw:items-center tw:justify-center tw:text-white ${step.color}`}
                        >
                          {step.icon}
                        </div>
                      </div>
                    </div>
                    <div className="tw:pt-1">
                      <p className="tw:font-semibold tw:text-gray-800 tw:dark:text-gray-200">
                        {step.title}
                      </p>
                      <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-400">
                        {step.date}
                      </p>
                    </div>
                  </motion.div>
                ))}
              </div>
            </motion.section>

            {/* Remarks */}
            {note && (
              <motion.section
                initial="hidden"
                animate="show"
                variants={fade}
                transition={{ duration: 0.6, delay: 1 }}
                className="tw:mt-8 tw:border-t tw:border-gray-200 tw:pt-6"
              >
                <h3 className="tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-300 tw:mb-2">
                  Remarks
                </h3>
                <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-300 tw:leading-relaxed">
                  {note}
                </p>
              </motion.section>
            )}
          </CardContent>

          {/* Footer */}
          <motion.div
            initial="hidden"
            animate="show"
            variants={fade}
            transition={{ duration: 0.6, delay: 1.2 }}
          >
            <CardFooter className="tw:border-t tw:border-gray-200 tw:bg-gray-50 tw:dark:bg-slate-900 tw:py-3 tw:text-center tw:text-xs tw:text-gray-500">
              <div>
                <p className="tw:font-medium tw:text-gray-800 tw:dark:text-gray-200">
                  {companySetting?.company_name || "Your Company"}
                </p>
                <p className="tw:text-gray-600">
                  {companySetting?.address
                    ? `${companySetting.address} - ${companySetting.pincode}`
                    : "—"}
                </p>
              </div>
            </CardFooter>
          </motion.div>
        </Card>
      </motion.div>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}
