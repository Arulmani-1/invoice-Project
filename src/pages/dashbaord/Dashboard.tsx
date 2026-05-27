// src/pages/DashboardPage.tsx
import { useEffect, useState, useRef } from "react";
import { Link } from "react-router-dom";
import { FileText, Users, Package } from "lucide-react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { cn } from "../../lib/utils";
import { motion } from "framer-motion";
import { getWidgets, type WidgetResponse } from "../../api/widgets";
import { useAuthToken } from "../../core/data/redux/hooks";
import AppFooter from "../../components/ui/AppFooter";
import type { UserRecord } from "../../api/addUser";
import { getCurrentUser } from "../../api/profile";
import { useCan } from "../../core/data/permission/useCan";
import { toast } from "sonner";

export default function DashboardPage() {
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);
  const [stats, setStats] = useState({
    clients: 0,
    products: 0,
    quotes: 0,
  });

  const [loading, setLoading] = useState(true);

  // Filter state
  const today = new Date();
  const token = useAuthToken();

  // 🔐 Permission checks for Quotes module
  const canCreateQuote = useCan("Quotes", "create");

  // 🔐 Permission checks for Clients module
  const canManageClients = useCan("Clients", "create");

  // 🔐 Permission checks for Products module
  const canManageProducts = useCan("Products", "create");

  // ❗ Default = NO FILTER
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  const [isFilterOpen, setIsFilterOpen] = useState(false);
  const popoverRef = useRef<HTMLDivElement>(null);

  const monthNames = [
    "Jan",
    "Feb",
    "Mar",
    "Apr",
    "May",
    "Jun",
    "Jul",
    "Aug",
    "Sep",
    "Oct",
    "Nov",
    "Dec",
  ];

  // Years: current + last 5
  const currentYear = new Date().getFullYear();
  const years = Array.from({ length: 6 }, (_, i) => currentYear - i);

  useEffect(() => {
    const fetchCurrentUser = async () => {
      if (!token) {
        setCurrentUser(null);
        return;
      }
      try {
        const userData = await getCurrentUser(token);
        setCurrentUser(userData);
      } catch (error) {
        console.error("Failed to fetch current user:", error);
        setCurrentUser(null);
      }
    };
    fetchCurrentUser();
  }, [token]);

  // Close popover on outside click
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (
        popoverRef.current &&
        !popoverRef.current.contains(e.target as Node)
      ) {
        setIsFilterOpen(false);
      }
    };

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Fetch data
  useEffect(() => {
    const fetchWidgets = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        setLoading(true);

        // ❗ Send undefined for no filter
        const response: WidgetResponse = await getWidgets(
          selectedMonth ?? null,
          selectedYear ?? null,
          token
        );

        const { quotes, clients, products } = response.data.totals;

        setStats({
          clients,
          products,
          quotes,
        });
      } catch (error) {
      } finally {
        setLoading(false);
      }
    };

    fetchWidgets();
  }, [selectedMonth, selectedYear, token]);

  const statCards = [
    {
      title: "Total Clients",
      value: stats.clients,
      icon: Users,
      link: "/clients",
      color: "tw:text-blue-600",
      bgColor: "tw:bg-blue-100",
      iconColor: "tw:text-blue-600",
    },
    {
      title: "Total Products",
      value: stats.products,
      icon: Package,
      link: "/products",
      color: "tw:text-green-600",
      bgColor: "tw:bg-green-100",
      iconColor: "tw:text-green-600",
    },
    {
      title: "Total Quotes",
      value: stats.quotes,
      icon: FileText,
      link: "/quotes",
      color: "tw:text-purple-600",
      bgColor: "tw:bg-purple-100",
      iconColor: "tw:text-purple-600",
    },
  ];

  return (
    <div className="tw:divide-y-1 tw:divide-gray-600/20 tw:dark:divide-gray-400">
      <div className="tw:pb-2 tw:mb-2">
        <div className="tw:flex tw:items-center tw:justify-between">
          <span className="tw:text-sm tw:text-gray-500 tw:dark:text-gray-100">
            Welcome {currentUser?.role?.role_name}{" "}
          </span>
          <p className="tw:text-sm tw:text-gray-500 tw:dark:text-gray-50 tw:font-semibold">
            {today.toLocaleDateString("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>

        <div className="tw:flex tw:items-start tw:justify-between">
          <div>
            <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100 tw:mb-1">
              Quotes Management
            </h5>
            <p className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Dashboard / {currentUser?.role?.role_name} Dashboard
            </p>
          </div>

          {/* Filter Picker */}
          <div className="tw:relative" ref={popoverRef}>
            <button
              onClick={() => setIsFilterOpen(!isFilterOpen)}
              className={cn(
                "tw:flex tw:items-center tw:gap-2 tw:px-4 tw:py-2 tw:rounded-lg tw:text-sm tw:font-medium",
                "tw:bg-blue-600 tw:text-white",
                "hover:tw:bg-blue-700",
                "tw:transition-colors tw:duration-200"
              )}
            >
              <span>
                {selectedMonth
                  ? selectedYear
                    ? `${monthNames[selectedMonth - 1]} - ${selectedYear}`
                    : `${monthNames[selectedMonth - 1]} - ${selectedYear}`
                  : "Select Month"}
              </span>
              <svg
                xmlns="http://www.w3.org/2000/svg"
                className="tw:h-4 tw:w-4"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M19 9l-7 7-7-7"
                />
              </svg>
            </button>

            {isFilterOpen && (
              <div
                className={cn(
                  "tw:absolute tw:right-0 tw:top-full tw:mt-2 tw:w-72 tw:p-4 tw:rounded-lg tw:shadow-xl tw:z-50",
                  "tw:bg-white tw:dark:bg-gray-900",
                  "tw:border tw:border-gray-200 tw:dark:border-gray-700"
                )}
              >
                <div className="tw:grid tw:grid-cols-3 tw:gap-2 tw:mb-4">
                  {monthNames.map((month, index) => (
                    <button
                      key={index + 1}
                      onClick={() => {
                        setSelectedMonth(index + 1);
                        if (!selectedYear) setSelectedYear(today.getFullYear());
                        setIsFilterOpen(false);
                      }}
                      className={cn(
                        "tw:px-3 tw:py-2 tw:rounded-md tw:text-sm tw:font-medium tw:transition-colors",
                        selectedMonth === index + 1
                          ? "tw:bg-blue-600 tw:text-white"
                          : "tw:bg-gray-100 tw:text-gray-700 hover:tw:bg-gray-200 tw:dark:bg-gray-800 tw:dark:text-gray-300 tw:dark:hover:bg-gray-700"
                      )}
                    >
                      {month}
                    </button>
                  ))}
                </div>

                <div className="tw:relative">
                  <select
                    value={selectedYear ?? ""}
                    onChange={(e) => {
                      setSelectedYear(
                        e.target.value ? Number(e.target.value) : null
                      );
                      setIsFilterOpen(false);
                    }}
                    className={cn(
                      "tw:w-full tw:h-10 tw:rounded-md tw:px-3 tw:text-sm tw:pr-10",
                      "tw:bg-gray-50 tw:dark:bg-gray-800",
                      "tw:border tw:border-gray-300 tw:dark:border-gray-600",
                      "tw:appearance-none tw:cursor-pointer",
                      "tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500",
                      "tw:text-gray-900 tw:dark:text-gray-100"
                    )}
                  >
                    <option value="">Year</option>
                    {years.map((year) => (
                      <option key={year} value={year}>
                        {year}
                      </option>
                    ))}
                  </select>

                  <span className="tw:absolute tw:right-3 tw:top-1/2 tw:-translate-y-1/2 tw:pointer-events-none tw:text-gray-500">
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      className="tw:h-4 tw:w-4"
                      fill="none"
                      viewBox="0 0 24 24"
                      stroke="currentColor"
                    >
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M19 9l-7 7-7-7"
                      />
                    </svg>
                  </span>
                </div>

                {/* ❗ CLEAR FILTER BUTTON */}
                <button
                  onClick={() => {
                    setSelectedMonth(null);
                    setSelectedYear(null);
                    setIsFilterOpen(false);
                  }}
                  className="tw:w-full tw:mt-3 tw:h-9 tw:rounded-md tw:text-sm tw:font-medium tw:text-red-600 tw:border tw:border-red-300 hover:tw:bg-red-50 tw:transition-colors tw:dark:border-red-600 tw:dark:hover:bg-red-900/20"
                >
                  Clear Filter
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Section */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.5 }}
        className="tw:py-3 tw:border-b-0"
      >
        <div className="tw:py-3 tw:border-b-0">
          <div className="tw:grid tw:gap-4 tw:md:grid-cols-2 tw:lg:grid-cols-3">
            {loading
              ? [...Array(3)].map((_, i) => (
                  <div
                    key={i}
                    className="tw:bg-white tw:rounded-lg tw:shadow-md tw:p-4 tw:flex tw:items-center tw:justify-between tw:animate-pulse tw:dark:bg-gray-900"
                  >
                    <div>
                      <div className="tw:h-4 tw:bg-gray-200 tw:rounded tw:w-24 tw:mb-2"></div>
                      <div className="tw:h-8 tw:bg-gray-300 tw:rounded tw:w-16"></div>
                    </div>
                    <div className="tw:w-12 tw:h-12 tw:bg-gray-200 tw:rounded-full"></div>
                  </div>
                ))
              : statCards.map((stat, index) => {
                  const Icon = stat.icon;
                  return (
                    <Link
                      key={stat.title}
                      to={stat.link}
                      className="tw:no-underline"
                    >
                      <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: 0.05 * index, duration: 0.3 }}
                      >
                        <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:p-4 tw:flex tw:items-center tw:justify-between tw:hover:shadow-indigo-700/30 tw:dark:bg-gray-900 tw:dark:text-gray-100">
                          <div>
                            <CardHeader className="tw:space-y-0 tw:pb-5 tw:mb-4 tw:p-0">
                              <CardTitle className="tw:text-sm tw:text-gray-500 tw:font-semibold tw:dark:text-gray-100">
                                {stat.title}
                              </CardTitle>
                            </CardHeader>
                            <CardContent className="tw:p-0 tw:text-2xl tw:font-bold tw:text-gray-800 tw:dark:text-gray-100">
                              {stat.value}
                            </CardContent>
                          </div>
                          <div
                            className={cn(
                              "tw:p-3 tw:rounded-full tw:min-w-[50px] tw:min-h-[50px] tw:flex tw:items-center tw:justify-center tw:text-lg tw:font-extrabold tw:tracking-wide tw:transition-all tw:duration-300 tw:text-white tw:drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)] tw:dark:text-yellow-300",
                              stat.bgColor
                            )}
                          >
                            <Icon className={cn(stat.color)} />
                          </div>
                        </Card>
                      </motion.div>
                    </Link>
                  );
                })}
          </div>
        </div>
      </motion.div>

      {/* Quick Actions + Getting Started */}
      <motion.div
        initial={{ opacity: 0, y: 40 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.1, duration: 0.5 }}
        className="tw:py-3 tw:border-b-0"
      >
        <div className="tw:py-3 tw:border-b-0">
          <div className="tw:grid tw:gap-4 tw:md:grid-cols-2">
            {/* Quick Actions */}
            <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:p-4">
              <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
                <CardTitle className="tw:text-lg tw:font-bold tw:text-gray-800 tw:dark:text-gray-100 tw:p-3.5">
                  Quick Actions
                </CardTitle>
              </CardHeader>
              <CardContent className="tw:space-y-3 tw:pt-6">
                <button
                  onClick={() => {
                    if (!canCreateQuote) {
                      return toast.warning(
                        "You don't have permission to create quotes."
                      );
                    }
                    window.location.href = "/quotes/new";
                  }}
                  className="tw:block tw:w-full tw:rounded-lg tw:bg-indigo-600 tw:px-4 tw:py-3 tw:text-center tw:text-white tw:font-semibold tw:transition-all tw:hover:bg-indigo-700 tw:hover:shadow-md tw:no-underline"
                >
                  Create New Quote
                </button>

                <button
                  onClick={() => {
                    if (!canManageClients) {
                      return toast.warning(
                        "You don't have permission to manage clients."
                      );
                    }
                    window.location.href = "/clients";
                  }}
                  className="tw:block tw:w-full tw:rounded-lg tw:bg-gray-100 tw:px-4 tw:py-3 tw:text-center tw:text-gray-700 tw:font-semibold tw:transition-all tw:hover:bg-gray-200 tw:hover:shadow-md tw:no-underline tw:dark:bg-gray-800 tw:dark:text-gray-200 tw:dark:hover:bg-gray-700"
                >
                  Manage Clients
                </button>

                <button
                  onClick={() => {
                    if (!canManageProducts) {
                      return toast.warning(
                        "You don't have permission to manage products."
                      );
                    }
                    window.location.href = "/products";
                  }}
                  className="tw:block tw:w-full tw:rounded-lg tw:bg-gray-100 tw:px-4 tw:py-3 tw:text-center tw:text-gray-700 tw:font-semibold tw:transition-all tw:hover:bg-gray-200 tw:hover:shadow-md tw:no-underline tw:dark:bg-gray-800 tw:dark:text-gray-200 tw:dark:hover:bg-gray-700"
                >
                  Manage Products
                </button>
              </CardContent>
            </Card>

            {/* Getting Started */}
            <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:p-4">
              <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
                <CardTitle className="tw:text-lg tw:font-bold tw:text-gray-800 tw:dark:text-gray-100 tw:p-3.5">
                  Getting Started
                </CardTitle>
              </CardHeader>
              <CardContent className="tw:space-y-3 tw:pt-6 tw:text-sm tw:text-gray-600 tw:dark:text-gray-300">
                {[
                  "Add your clients",
                  "Add your products",
                  "Create quotes",
                  "Generate PDF exports",
                ].map((step, i) => (
                  <div key={i} className="tw:flex tw:items-start tw:gap-3">
                    <span className="tw:flex tw:h-6 tw:w-6 tw:flex-shrink-0 tw:items-center tw:justify-center tw:rounded-full tw:bg-indigo-100 tw:text-xs tw:font-bold tw:text-indigo-600 tw:dark:bg-indigo-900 tw:dark:text-indigo-300">
                      {i + 1}
                    </span>
                    <p className="tw:pt-0.5">{step}</p>
                  </div>
                ))}
              </CardContent>
            </Card>
          </div>
        </div>
      
      </motion.div>
          <div className="tw:mt-30 tw:mb-0">
          <AppFooter />
        </div>
    </div>
  );
}
