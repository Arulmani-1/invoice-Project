// QuotesSettings.tsx
import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { toast } from "sonner";
import { AlertCircle, ArrowLeft, FileText } from "lucide-react";
import { motion } from "framer-motion";

import { getAllSettings, updateSetting } from "../../api/settings";
import { generateNextQuoteNumber } from "../../api/quoteManagement";
import { useAuthToken } from "../../core/data/redux/hooks";
import { Link } from "react-router-dom";
import AppFooter from "../ui/AppFooter";
import { useNavigate } from "react-router-dom";
import { useCan } from "../../core/data/permission/useCan";
import BarsLoader from "../ui/barloader";

export function QuotesSettings() {
  const navigate = useNavigate();
  const [quotePrefix, setQuotePrefix] = useState(""); // raw input, e.g. "QT"
  const [selectedYear, setSelectedYear] = useState("");
  const [settingId, setSettingId] = useState<number | null>(null);
  const [nextQuoteNumber, setNextQuoteNumber] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);
  const token = useAuthToken();
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear + i);
  //Permission Check
  const canUpdate = useCan("Settings", "write");

  // UI-only: always show dash after prefix
  const displayPrefix = quotePrefix.trim()
    ? `${quotePrefix
        .trim()
        .toUpperCase()
        .replace(/[^A-Z]/g, "")}-`
    : "QT-";

  // Parse stored value (supports old "QT-2025-" and new "QT-2025")
  const parseCurrentFormat = (quoteNumber: string | null) => {
    if (!quoteNumber) return { prefix: "QT", year: currentYear.toString() };

    const match = quoteNumber.match(/^([A-Z]+)-(\d{4})(?:-)?$/i);
    if (match) return { prefix: match[1], year: match[2] };

    return { prefix: "QT", year: currentYear.toString() };
  };

  // Load existing settings
  useEffect(() => {
    if (!token) return;

    const load = async () => {
      try {
        setIsFetching(true);
        const res = await getAllSettings(token);
        if (res.settings?.[0]) {
          const setting = res.settings[0];
          setSettingId(setting.idsetting);

          const { prefix, year } = parseCurrentFormat(setting.quote_number);
          setQuotePrefix(prefix);
          setSelectedYear(year);

          const next = await generateNextQuoteNumber(`${prefix}-`, year, token);
          setNextQuoteNumber(next);
        }
      } catch {
        console.error("Failed to load quote settings");
      } finally {
        setIsFetching(false);
      }
    };

    load();
  }, [token]);

  // Live preview when prefix/year changes
  useEffect(() => {
    if (isFetching || !token || !quotePrefix.trim() || !selectedYear) return;

    const cleanPrefix = quotePrefix
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, "");

    generateNextQuoteNumber(`${cleanPrefix}-`, selectedYear, token)
      .then(setNextQuoteNumber)
      .catch(() => setNextQuoteNumber(`${cleanPrefix}-${selectedYear}-0001`));
  }, [quotePrefix, selectedYear, token, isFetching]);

  const handleSave = async () => {
    if (!Boolean(canUpdate)) {
      toast.warning("You do not have permission to update settings");
      return;
    }
    if (!token || !settingId || !quotePrefix.trim() || !selectedYear) {
      toast.warning("Please enter a prefix and select a year");
      return;
    }

    const cleanPrefix = quotePrefix
      .trim()
      .toUpperCase()
      .replace(/[^A-Z]/g, "");
    const finalFormat = `${cleanPrefix}-${selectedYear}`; // ← saved format: QT-2025

    setIsLoading(true);
    try {
      await updateSetting(
        { setting_id: settingId, quote_number: finalFormat },
        token
      );

      const next = await generateNextQuoteNumber(
        `${cleanPrefix}-`,
        selectedYear,
        token
      );
      setNextQuoteNumber(next);
    } catch (err) {
      console.error(err);
      console.error("Failed to save settings");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <motion.div
      className="tw:space-y-6 tw:min-h-screen"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}

    >
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h1 className="tw:text-2xl tw:font-semibold font-outfit tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Quote Number Preference
          </h1>
          <p className="tw:flex tw:items-center tw:gap-1 tw:mt-1">
            <Link
              to="/dashboard"
              className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
            >
              Dashboard
            </Link>

            <span className="tw:text-xs tw:text-gray-400"> /</span>
            <span className="tw:text-xs tw:text-gray-400 tw:dark:text-white tw:font-semibold">
              Quote Number Preference
            </span>
          </p>
        </div>
        <button
          onClick={() => navigate("/settings")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
          title="Back to Settings"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </button>
      </div>

      <Card className="tw:bg-white tw:rounded-lg tw:p-6 tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700 tw:flex tw:flex-row tw:items-center tw:justify-between">
          <div className="tw:flex tw:items-center tw:gap-2 tw:mb-6">
            <FileText className="tw:w-5 tw:h-5 tw:text-indigo-500" />
            <CardTitle className="tw:text-md tw:font-bold tw:text-gray-700 tw:dark:text-gray-100">
              Quote Number Format
            </CardTitle>
          </div>
        </CardHeader>

        <CardContent className="tw:pt-6 tw:space-y-8">
          {/* Info */}
          <div className="tw:flex tw:items-start tw:gap-3 tw:text-sm">
            <AlertCircle className="tw:w-5 tw:h-5 tw:text-amber-500 tw:mt-0.5 tw:flex-shrink-0" />
            <p className="tw:text-gray-600 tw:dark:text-gray-300">
              Your quotes number are set on <strong>auto-generate mode</strong>{" "}
              to save you time. Are you sure about changing this setting?
            </p>
          </div>

          {isFetching ? (
            <div className="tw:space-y-4">

           <BarsLoader/>
           
            </div>
          ) : (
            <>
              {/* Prefix + Year inputs */}
              <div className="tw:flex tw:gap-4">
                <div>
                  <Label className="tw:text-gray-700 tw:dark:text-gray-300">
                    Prefix <span className="tw:text-red-500">*</span>
                  </Label>
                  <Input
                    value={quotePrefix}
                    onChange={(e) =>
                      setQuotePrefix(e.target.value.toUpperCase())
                    }
                    placeholder="e.g. QT, QN, QUO"
                    maxLength={3}
                    disabled={isLoading}
                    className="tw:mt-2 tw:font-medium tw:w-24 tw:rounded-md tw:tracking-wider tw:bg-white tw:dark:bg-gray-800 tw:dark:border-gray-500"
                  />
                  {/* <p className="tw:text-xs tw:text-gray-500 tw:mt-1">
                    Dash added automatically → {displayPrefix}
                  </p> */}
                </div>

                <div>
                  <Label className="tw:text-gray-700 tw:dark:text-gray-300">
                    Year <span className="tw:text-red-500">*</span>
                  </Label>
                  <select
                    value={selectedYear}
                    onChange={(e) => setSelectedYear(e.target.value)}
                    disabled={isLoading}
                    className="tw:mt-2 tw:w-24 tw:h-9 tw:ml-3 tw:px-3 tw:py-2 tw:border tw:rounded-md tw:bg-white tw:dark:bg-gray-800 tw:dark:border-gray-500 tw:dark:text-gray-100 tw:text-gray-700 tw:font-medium tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                  >
                    <option value="" disabled>
                      Select year
                    </option>
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Preview */}
              <div>
                <p className="tw:text-md tw:font-semibold tw:text-gray-800 tw:dark:text-gray-200">
                  Next Quote Number
                </p>
                <p className="tw:text-md tw:font-bold tw:font-mono tw:mt-3 tw:tracking-wider tw:text-indigo-600 tw:dark:text-indigo-400">
                  {nextQuoteNumber || `${displayPrefix}${selectedYear}-0001`}
                </p>
              </div>
            </>
          )}

          {/* Buttons */}
          <div className="tw:flex tw:justify-end tw:gap-4">
            <button
              
              onClick={() => window.history.back()}
              disabled={isLoading || isFetching}
              className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={
                isLoading || isFetching || !quotePrefix.trim() || !selectedYear   || !canUpdate
              }
              className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all tw:hover:disabled:opacity-50 tw:disabled:cursor-not-allowed"
            >
              {isLoading ? "Saving…" : "Save"}
            </button>
          </div>
        </CardContent>
      </Card>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}
