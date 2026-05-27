import {
  Search,
  Menu,
  Sun,
  Moon,
  X,
  Bell,
  Settings,
  LogOut,
  User,
  Users,
  Calendar,
  Layers,
} from "lucide-react";
import React, { useEffect, useState, useRef, useCallback } from "react";
import { CommandMenu } from "../dashboard/commends";
import { useTheme } from "../style/useTheme";
import { useNavigate } from "react-router-dom";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "../../components/ui/dropdown-menu";
import { Badge } from "../../components/ui/badge";
import { Card, CardContent } from "../../components/ui/card";
import { Link } from "react-router-dom";
import { cn } from "../../lib/utils";
import { Button } from "../ui/button";
import {
  getPublicChatHistory,
  getSelfChatHistory,
  type PublicChatRecord,
  type SelfChatRecord,
} from "../../api/socket";
import { useAuthToken } from "../../core/data/redux/hooks";
import { logout } from "../../core/data/redux/authSlice";
import { useDispatch } from "react-redux";
import { useCan } from "../../core/data/permission/useCan";
import { toast } from "sonner";

// --- HELPER FUNCTION FOR TIME AGO ---
function getRelativeTime(date: Date) {
  const now = new Date();
  const diffInSeconds = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffInSeconds < 30) return "Just now";

  const intervals = [
    { label: "year", seconds: 31536000 },
    { label: "month", seconds: 2592000 },
    { label: "day", seconds: 86400 },
    { label: "hour", seconds: 3600 },
    { label: "min", seconds: 60 },
  ];

  for (const interval of intervals) {
    const count = Math.floor(diffInSeconds / interval.seconds);
    if (count >= 1) {
      return `${count} ${interval.label}${count !== 1 ? "s" : ""} ago`;
    }
  }
  return "Just now";
}

// --- NEW HELPER FUNCTION FOR TOAST MESSAGE TRUNCATION (25 CHARACTERS) ---
const truncateMessage = (message: string | undefined | null): string => {
  const maxLength = 25;
  if (message && message.length > maxLength) {
    // Truncate the string to maxLength, then add '...'
    return message.substring(0, maxLength) + "...";
  }
  // Safely return empty string if message is null/undefined, otherwise return original message
  return message || "";
};

interface Notification {
  id: string;
  type: "public" | "private";
  content: string;
  timestamp: Date;
  read: boolean;
  sent?: boolean;
  data?: {
    sender: string;
    receiver: string;
    message: string;
  };
  sender?: string;
}

function getNotificationSenderName(notification: Notification): string {
  if (notification.type === "public") {
    // "ui no change public message send show in user name -----> system"
    return "System";
  } else if (notification.type === "private") {
    // "private message send show in user name -----> Admin"
    return "Admin";
  }
  // Fallback, though ideally all are public/private in this context
  return notification.data?.sender || "Unknown";
}

interface TopbarProps {
  onMenuClick: () => void;
}

function SettingsCard({ onClose }: { onClose: () => void }) {
  const settings = [
    {
      title: "Register Domain",
      icon: User,
      link: "/settings/user",
      color: "tw:text-blue-600",
      bgColor: "tw:bg-blue-100",
    },
    {
      title: "PO Settings",
      icon: Users,
      link: "/settings/purchases",
      color: "tw:text-indigo-600",
      bgColor: "tw:bg-indigo-100",
    },
    {
      title: "Quote Settings",
      icon: Users,
      link: "/settings/quotes",
      color: "tw:text-purple-600",
      bgColor: "tw:bg-purple-100",
    },
  ];
  return (
    <div className="tw:mx-auto tw:max-w-4xl tw:h-full">
      <Card className="tw:bg-white tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:p-6 tw:h-full">
        <CardContent className="tw:space-y-4 tw:pt-6 tw:text-sm tw:h-full tw:flex tw:flex-col">
          <div className="tw:flex tw:flex-col tw:gap-4 tw:flex-grow tw:overflow-y-auto">
            {settings.map((setting) => {
              const Icon = setting.icon;
              return (
                <Link
                  key={setting.title}
                  to={setting.link}
                  className="tw:no-underline"
                  onClick={onClose}
                >
                  <Button
                    variant="outline"
                    className={cn(
                      "tw:w-full tw:h-20 tw:flex tw:items-center tw:justify-start tw:gap-3 tw:rounded-lg tw:border tw:border-gray-200 tw:hover:bg-gray-100 tw:dark:bg-gray-800 tw:dark:hover:bg-gray-700 tw:dark:border-gray-700 tw:transition-all",
                      setting.bgColor
                    )}
                  >
                    <div
                      className={cn(
                        "tw:p-2 tw:rounded-full tw:min-w-[50px] tw:min-h-[50px] tw:flex tw:items-center tw:justify-center tw:text-lg tw:font-medium tw:tracking-wide tw:transition-all tw:drop-shadow-[0_1px_2px_rgba(0,0,0,0.3)]",
                        setting.color
                      )}
                    >
                      <Icon className="tw:w-6 tw:h-6" />
                    </div>
                    <span className="tw:text-sm tw:font-semibold tw:text-gray-800 tw:dark:text-gray-100">
                      {setting.title}
                    </span>
                  </Button>
                </Link>
              );
            })}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

export default function Topbar({ onMenuClick }: TopbarProps) {
  const [open, setOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const { theme, toggleTheme } = useTheme();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const token = useAuthToken();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [filter, setFilter] = useState<"all" | "public" | "private">("all");
  const [showToast, setShowToast] = useState(false);
  const [latestNotif, setLatestNotif] = useState<Notification | null>(null);

  //Permission Matrix check
  const canRead = useCan("Settings", "read");

  // State to track if the user has selected a date filter
  const [isDateSelected, setIsDateSelected] = useState(false);

  // States initialized to CURRENT date/month/year for initial API fetching
  const [selectedMonth, setSelectedMonth] = useState<number>(
    new Date().getMonth() + 1
  );
  const [selectedYear, setSelectedYear] = useState<number>(
    new Date().getFullYear()
  );
  const [selectedDay, setSelectedDay] = useState<number>(new Date().getDate());

  const [initialized, setInitialized] = useState(false);
  const dateInputRef = useRef<HTMLInputElement>(null);

  const existingIdsRef = useRef<Set<string>>(new Set());

  const fetchHistory = useCallback(async () => {
    if (!token) {
      console.warn("No token available – skipping fetch.");
      return;
    }

    try {
      const monthForApi = selectedMonth;
      const [publicRes, selfRes] = await Promise.all([
        getPublicChatHistory(token, monthForApi, selectedYear),
        getSelfChatHistory(token, monthForApi, selectedYear),
      ]);

      const newPublicNotifs: Notification[] =
        publicRes?.map(
          (record: PublicChatRecord) =>
            ({
              id: record.id.toString(),
              type: "public",
              content: record.message,
              timestamp: new Date(record.created_at),
              sender: record.sender_id,
              read: false,
            } as unknown as Notification)
        ) || [];

      const newSelfNotifs: Notification[] =
        selfRes?.map(
          (record: SelfChatRecord) =>
            ({
              id: record.id.toString(),
              type: "private",
              content: record.message,
              timestamp: new Date(record.created_at),
              sender: record.sender_id,
              read: false,
            } as unknown as Notification)
        ) || [];

      const newNotifs = [...newPublicNotifs, ...newSelfNotifs].sort(
        (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
      );

      const trulyNewNotifs = newNotifs.filter(
        (newNotif) => !existingIdsRef.current.has(newNotif.id)
      );
      const hasNew = trulyNewNotifs.length > 0;

      if (hasNew) {
        // Only toast if initialized to avoid blasting toasts on page load
        if (initialized) {
          // Check if the new notification is actually recent (last 24 hours)
          const recentNew = trulyNewNotifs.some(
            (n) => n.timestamp.getTime() > Date.now() - 86400000
          );
          if (recentNew) {
            if (!showToast) {
              setLatestNotif(trulyNewNotifs[0]);
              setShowToast(true);
              setTimeout(() => setShowToast(false), 3000);
            }
          }
        } else if (!latestNotif && trulyNewNotifs.length > 0) {
          // Set initial latest notif for UI purposes but don't toast
          setLatestNotif(trulyNewNotifs[0]);
        }
      }


     

      setNotifications((prevNotifs) => {
        const updatedNotifs = prevNotifs.map((notif) => {
          const matchingNew = newNotifs.find((n) => n.id === notif.id);
          if (matchingNew) {
            // Merge with existing read status
            return { ...matchingNew, read: notif.read };
          }
          return notif;
        });

        newNotifs.forEach((newNotif) => {
          if (!updatedNotifs.some((n) => n.id === newNotif.id)) {
            updatedNotifs.push(newNotif);
          }
        });

        // Ensure we update existingIdsRef with all current IDs after merge/sort
        updatedNotifs.forEach((n) => existingIdsRef.current.add(n.id));

        return updatedNotifs.sort(
          (a, b) => b.timestamp.getTime() - a.timestamp.getTime()
        );
      });
    } catch (error: any) {
      console.error("Error fetching chat history:", error);
    }
  }, [selectedMonth, selectedYear, token, initialized, showToast, latestNotif]);

  // Initial Fetch Effect
  useEffect(() => {
    const doFetch = async () => {
      await fetchHistory();
      if (!initialized) {
        setInitialized(true);
      }
    };
    doFetch();
  }, [fetchHistory, initialized]);

  // Polling Interval Effect
  useEffect(() => {
    if (!token || !initialized) return;
    const interval = setInterval(fetchHistory, 10000);
    return () => clearInterval(interval);
  }, [fetchHistory, token, initialized]);

  const filteredNotifications = notifications.filter((notif) => {
    const matchesType = filter === "all" || notif.type === filter;

    if (filter === "all") {
      return matchesType;
    }

    // If filter is 'public' or 'private', apply date filtering ONLY if a date is selected
    if (isDateSelected) {
      const notifDate = notif.timestamp;
      const matchesMonth = notifDate.getMonth() + 1 === selectedMonth;
      const matchesYear = notifDate.getFullYear() === selectedYear;
      const matchesDay = notifDate.getDate() === selectedDay;

      return matchesType && matchesMonth && matchesYear && matchesDay;
    }

    // If filter is 'public' or 'private' but NO date is selected, show ALL dates for that type.
    return matchesType;
  });

  const getFilteredCount = (
    type: "all" | "public" | "private",
    readStatus: boolean
  ) => {
    return notifications.filter((n) => {
      const matchesType = type === "all" || n.type === type;
      const matchesRead = readStatus ? !n.read : true; // true means include all read statuses if readStatus is false

      // If calculating count for 'all', skip date filtering
      if (type === "all") {
        return matchesType && matchesRead;
      }

      // If calculating count for 'public' or 'private' AND date is selected, apply date filter
      if (isDateSelected) {
        const nDate = n.timestamp;
        const matchesMonth = nDate.getMonth() + 1 === selectedMonth;
        const matchesYear = nDate.getFullYear() === selectedYear;
        const matchesDay = nDate.getDate() === selectedDay;

        return (
          matchesType &&
          matchesRead &&
          matchesMonth &&
          matchesYear &&
          matchesDay
        );
      }

      // If calculating count for 'public' or 'private' AND NO date is selected, show ALL dates.
      return matchesType && matchesRead;
    }).length;
  };

  const unreadCount = getFilteredCount("all", true);
  const publicCount = getFilteredCount("public", true);
  const privateCount = getFilteredCount("private", true);

   

  const handleDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;

    // Check if the input value is empty (meaning the user cleared the date)
    if (!value) {
      setSelectedYear(new Date().getFullYear());
      setSelectedMonth(new Date().getMonth() + 1);
      setSelectedDay(new Date().getDate());
      setIsDateSelected(false); // Date filter removed
      return;
    }

    const [yearStr, monthStr, dayStr] = value.split("-");
    const newYear = parseInt(yearStr, 10);
    const newMonth = parseInt(monthStr, 10);
    const newDay = parseInt(dayStr, 10);

    if (
      !isNaN(newYear) &&
      !isNaN(newMonth) &&
      !isNaN(newDay) &&
      newMonth >= 1 &&
      newMonth <= 12 &&
      newDay >= 1 &&
      newDay <= 31
    ) {
      setSelectedYear(newYear);
      setSelectedMonth(newMonth);
      setSelectedDay(newDay);
      setIsDateSelected(true); // Date has been actively selected
    }
  };

  const handleIconClick = () => {
    dateInputRef.current?.focus();
    // Use showPicker if available for better UX, fallback to focus
    try {
      if ("showPicker" in (dateInputRef.current as any)) {
        (dateInputRef.current as any).showPicker();
      }
    } catch (e) {
      // ignore
    }
  };

     // ── Logout ───────────────────────────────────────────────────────────
      const handleLogout = () => {
        
          dispatch(logout()); 
          navigate("/");
        };

  const dateValue = `${selectedYear}-${selectedMonth
    .toString()
    .padStart(2, "0")}-${selectedDay.toString().padStart(2, "0")}`;



  return (
    <>
      <header className="tw:flex tw:items-center tw:justify-between tw:px-5 tw:py-3 tw:pb-4 tw:sticky tw:top-0 tw:z-30 tw:bg-gray-50 tw:backdrop-blur-md tw:border-b tw:border-gray-200 tw:dark:border-gray-800 tw:dark:bg-gray-700 main-bg tw:lg:border-b-0 tw:w-full">
        {" "}
        {/* Left - Search & Mobile Menu */}
        <div className="tw:flex tw:items-center tw:gap-4">
          <button
            className="tw:md:hidden tw:p-2 tw:rounded-md tw:hover:bg-gray-200 tw:dark:hover:bg-gray-800"
            onClick={onMenuClick}
          >
            <Menu className="tw:w-5 tw:h-5 tw:text-gray-700 tw:dark:text-gray-300" />
          </button>
          <div className="tw:relative tw:w-64 tw:hidden tw:sm:block">
            <Search className="tw:absolute tw:left-3 tw:top-2.5 tw:w-4 tw:h-4 tw:text-gray-40" />
            <input
              type="text"
              placeholder="Search"
              onFocus={(e) => {
                e.target.blur();
                setOpen(true);
              }}
              className="tw:pl-9 tw:pr-10 tw:py-2 tw:text-sm tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-lg tw:w-full tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:outline-none tw:bg-white tw:dark:bg-gray-800"
            />
            <CommandMenu open={open} setOpen={setOpen} />
          </div>
        </div>
        {/* Right - Icons */}
        <ul className="tw:flex tw:items-center tw:gap-6">
          {/* 1. Theme Toggle */}
          <li
            onClick={toggleTheme}
            className="tw:group tw:relative tw:w-4 tw:h-4  tw:shadow-lg tw:rounded-full tw:cursor-pointer tw:flex tw:items-center tw:justify-center tw:transition-all tw:duration-500 tw:hover:w-24 tw:hover:h-6"
          >
            <div
              className={`tw:absolute tw:inset-0 tw:rounded-full tw:opacity-0 tw:transition-opacity tw:duration-500 tw:group-hover:opacity-100 ${
                theme === "light"
                  ? "tw:bg-gradient-to-r tw:from-yellow-400 tw:to-orange-500"
                  : "tw:bg-gradient-to-r tw:from-blue-900 tw:to-blue-400"
              }`}
            />
            <div
              className={`tw:absolute tw:inset-0 tw:rounded-full tw:opacity-0 tw:transition-opacity tw:duration-500 tw:blur-xl tw:group-hover:opacity-60 tw:-z-10 ${
                theme === "light"
                  ? "tw:bg-gradient-to-r tw:from-yellow-400 tw:to-orange-500"
                  : "tw:bg-gradient-to-r tw:from-blue-400 tw:to-blue-900"
              }`}
            />
            {theme === "light" ? (
              <Sun className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
            ) : (
              <Moon className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
            )}
            <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-white tw:font-bold tw:text-xs tw:uppercase tw:tracking-widest tw:scale-0 tw:opacity-0 tw:transition-all tw:duration-500 tw:group-hover:scale-100 tw:group-hover:opacity-100 tw:delay-200 tw:pointer-events-none">
              {theme === "light" ? "Light" : "Dark"}
            </span>
          </li>
          {/* 2. Notifications */}
          <li className="tw:group tw:relative tw:w-4 tw:h-4  tw:shadow-lg tw:rounded-full tw:cursor-pointer tw:flex tw:justify-center tw:transition-all tw:duration-500 tw:hover:w-24 tw:hover:h-6 ">
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <div className="tw:relative tw:w-full tw:h-full tw:flex tw:items-center tw:justify-center  ">
                  <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-blue-500 tw:to-rose-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:group-hover:opacity-100" />
                  <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-blue-500 tw:to-rose-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:blur-xl tw:group-hover:opacity-60 tw:-z-10" />
                  <Bell className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
                  <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-white tw:font-bold tw:text-xs tw:uppercase tw:tracking-widest tw:scale-0 tw:opacity-0 tw:transition-all tw:duration-500 tw:group-hover:scale-100 tw:group-hover:opacity-100 tw:delay-200 tw:pointer-events-none">
                    Alert
                  </span>
                  {unreadCount > 0 && (
                    <Badge className="tw:absolute tw:-top-1 tw:-right-1 tw:h-3 tw:w-3 tw:flex tw:items-center tw:justify-center tw:text-[10px] tw:bg-red-500 tw:text-white tw:rounded-full">
                      {unreadCount > 9 ? "9+" : unreadCount}
                    </Badge>
                  )}
                </div>
              </DropdownMenuTrigger>
              {/* ------------------- UPDATED NOTIFICATION DROPDOWN MENU CONTENT ------------------- */}
              <DropdownMenuContent className="notification-ui tw:w-80 tw:mr-4 tw:mt-7 tw:rounded-2xl tw:shadow-2xl tw:border tw:border-gray-200/50 tw:dark:border-gray-700/50 tw:bg-white/90 tw:dark:bg-gray-950/90 tw:backdrop-blur-lg">
                <DropdownMenuLabel className="notification-ui tw:text-lg tw:font-extrabold tw:text-gray-800 tw:dark:text-gray-100 tw:px-4 tw:py-4 tw:border-b tw:border-gray-200/50 tw:dark:border-gray-700/50">
                  <span>Notifications</span>
                </DropdownMenuLabel>
                {/* Single Row: Tabs + Date Picker */}
                <div className="notification-ui tw:flex tw:gap-1 tw:px-4 tw:pt-3 tw:pb-2 tw:dark:border-gray-700">
                  {/* Tabs: TIGHTER PILL BUTTONS */}
                  <div className="notification-ui tw:flex tw:gap-1 tw:flex-1">
                    {(["all", "public", "private"] as const).map((tab) => {
                      const count =
                        tab === "all"
                          ? unreadCount
                          : tab === "public"
                          ? publicCount
                          : privateCount;
                      const isActive = filter === tab;

                      // Determine label based on tab type
                      const labelText =
                        tab === "all"
                          ? "All"
                          : tab === "public"
                          ? "Public"
                          : "Private";

                      // Determine text and border color for pill style
                      const activeClasses = isActive
                        ? "tw:bg-blue-600 tw:border-blue-600 tw:text-white tw:font-bold"
                        : "tw:bg-transparent tw:border-gray-300 tw:text-gray-700 tw:dark:text-gray-300 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-700";

                      // Determine badge visibility (only for counts > 0)
                      const showBadge = count > 0;

                      return (
                        <button
                          key={tab}
                          onClick={() => setFilter(tab)}
                          // Pill Button Styling (py-0.5, px-2 for reduced height/width)
                          className={cn(
                            "notification-ui tw:flex tw:items-center tw:justify-center tw:py-0.5 tw:px-2 tw:text-xs tw:font-medium tw:transition-all tw:rounded-full tw:border tw:whitespace-nowrap tw:cursor-pointer",
                            activeClasses
                          )}
                        >
                          {/* Label Text */}
                          {labelText}

                          {/* Badge/Count (rendered as a span next to the text) */}
                          {showBadge && (
                            <span
                              className={cn(
                                "tw:ml-1 tw:text-[10px] tw:font-extrabold",
                                isActive
                                  ? "tw:text-white"
                                  : "tw:text-blue-600 tw:dark:text-blue-400"
                              )}
                            >
                              {count > 9 ? "9+" : count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                  {/* Date Picker */}
                  <div className="notification-ui tw:relative tw:ml-auto tw:self-center">
                    <button
                      onClick={handleIconClick}
                      className={cn(
                        // Date picker icon button style updated
                        "notification-ui tw:p-2 tw:rounded-full tw:border tw:cursor-pointer tw:transition-all tw:hover:shadow-md tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:outline-none",
                        isDateSelected
                          ? "tw:bg-blue-100 tw:border-blue-400 tw:text-blue-700"
                          : "tw:bg-gray-100 tw:border-gray-300 tw:text-gray-600 tw:dark:bg-gray-700 tw:dark:border-gray-600 tw:dark:text-gray-300"
                      )}
                      aria-hidden="true"
                    >
                      <Calendar className="tw:w-4 tw:h-4" />
                    </button>
                    {/* Hidden date input for native picker */}
                    <input
                      ref={dateInputRef}
                      type="date"
                      value={isDateSelected ? dateValue : ""} // Display date only if selected
                      onChange={handleDateChange}
                      className="notification-ui tw:absolute tw:inset-0 tw:opacity-0 tw:w-full tw:h-full tw:cursor-pointer"
                    />
                  </div>
                </div>
                {/* Separator updated */}
                <DropdownMenuSeparator className="notification-ui tw:mt-1 tw:mb-0 tw:bg-gray-200 tw:dark:bg-gray-700" />
                {/* Notifications List */}
                <div className="notification-ui tw:max-h-[300px] tw:overflow-y-auto tw:rounded-b-xl">
                  {filteredNotifications.length === 0 ? (
                    <div className="notification-ui tw:px-4 tw:py-6 tw:text-center tw:text-gray-500 tw:dark:text-gray-400">
                      <Bell className="tw:w-10 tw:h-10 tw:mx-auto tw:mb-2 tw:opacity-30" />
                      <p className="tw:text-xs">
                        {/* Adjusted message based on the filter type and date selection */}
                        {filter === "all"
                          ? "No notifications found in the fetched history."
                          : isDateSelected
                          ? `No ${filter} notifications found for ${selectedDay}/${selectedMonth}/${selectedYear}.`
                          : `No ${filter} notifications found in the fetched history.`}
                      </p>
                    </div>
                  ) : (
                    filteredNotifications.map((notif) => (
                      <DropdownMenuItem
                        key={notif.id}
                        // UPDATED: Added classes to remove focus/hover border/outline
                        className={cn(
                          "notification-ui tw:cursor-pointer tw:py-3 tw:px-4 tw:transition-colors tw:duration-200 tw:gap-2",
                          // Unread State
                          !notif.read
                            ? "tw:bg-blue-50/50 tw:dark:bg-gray-800/50"
                            : "tw:bg-transparent",
                          // Hover State
                          "hover:tw:bg-blue-100/50 hover:tw:dark:bg-gray-700/50",
                          // *** FIX: Remove border/outline on focus/hover ***
                          "tw:focus:outline-none tw:focus:ring-0 tw:focus:border-0 tw:focus:bg-blue-100/50 tw:dark:focus:bg-gray-700/50"
                        )}
                      >
                        <div className="notification-ui tw:flex tw:flex-col tw:w-full">
                          {/* HEADER: NAME (Left) & TIME AGO (Right) */}
                          <div className="notification-ui tw:flex tw:items-center tw:justify-between tw:w-full tw:mb-1">
                            {/* LEFT SIDE: ICON + NAME (CORRECTED) */}
                            <div className="notification-ui tw:flex tw:items-center tw:gap-2">
                              {/* Use color to indicate type now that the border is gone */}
                              {notif.type === "public" ? (
                                <Users className="tw:w-3 tw:h-3 tw:text-blue-600 tw:dark:text-blue-400" />
                              ) : (
                                <User className="tw:w-3 tw:h-3 tw:text-purple-600 tw:dark:text-purple-400" />
                              )}
                              <span className="notification-ui tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-200">
                                {getNotificationSenderName(notif)}
                              </span>
                              {!notif.read && (
                                <div className="notification-ui tw:w-2 tw:h-2 tw:bg-red-500 tw:rounded-full tw:animate-pulse" />
                              )}
                            </div>

                            {/* RIGHT SIDE: RELATIVE TIME */}
                            <span className="notification-ui tw:text-[10px] tw:font-medium tw:text-gray-400 tw:whitespace-nowrap">
                              {getRelativeTime(notif.timestamp)}
                            </span>
                          </div>

                          {/* MESSAGE CONTENT */}
                          <p className="notification-ui tw:text-xs tw:text-gray-600 tw:dark:text-gray-400 tw:font-medium tw:line-clamp-2">
                            {notif.content}
                          </p>
                        </div>
                      </DropdownMenuItem>
                    ))
                  )}
                </div>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
          {/* 3. Settings */}
          <li
            onClick={() => {
              if (!canRead) {
                toast.error(
                  "You do not have Read permission to access this page"
                );
                return;
              }
              navigate("/settings");
            }}
            className="tw:group tw:relative tw:w-4 tw:h-4  tw:shadow-lg tw:rounded-full tw:cursor-pointer tw:flex tw:items-center tw:justify-center tw:transition-all tw:duration-500 tw:hover:w-24 tw:hover:h-6"
          >
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-cyan-500 tw:to-blue-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:group-hover:opacity-100" />
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-cyan-500 tw:to-blue-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:blur-xl tw:group-hover:opacity-60 tw:-z-10" />
            <Settings className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
            <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-white tw:font-bold tw:text-xs tw:uppercase tw:tracking-widest tw:scale-0 tw:opacity-0 tw:transition-all tw:duration-500 tw:group-hover:scale-100 tw:group-hover:opacity-100 tw:delay-200 tw:pointer-events-none">
              Settings
            </span>
          </li>
          {/* Profile Mobile View Only */}
          <li
            onClick={() => navigate("/profile")}
            className="tw:group tw:relative tw:w-4 tw:h-4  tw:shadow-lg tw:rounded-full tw:cursor-pointer tw:flex tw:items-center tw:justify-center tw:transition-all tw:duration-500 tw:hover:w-24 tw:hover:h-6 tw:md:hidden"
          >
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-cyan-500 tw:to-blue-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:group-hover:opacity-100" />
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-cyan-500 tw:to-blue-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:blur-xl tw:group-hover:opacity-60 tw:-z-10" />
            <User className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
            <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-white tw:font-bold tw:text-xs tw:uppercase tw:tracking-widest tw:scale-0 tw:opacity-0 tw:transition-all tw:duration-500 tw:group-hover:scale-100 tw:group-hover:opacity-100 tw:delay-200 tw:pointer-events-none">
              Profile
            </span>
          </li>
          {/* 4. Layers (Sidebar Menu) */}
          <li
            onClick={() => {
              if (!canRead) {
                toast.error(
                  "You do not have Read permission to access this page"
                );
                return;
              }
              setSidebarOpen(true);
            }}
            className="tw:group tw:relative tw:w-4 tw:h-4  tw:shadow-lg tw:rounded-full tw:cursor-pointer tw:flex tw:items-center tw:justify-center tw:transition-all tw:duration-500 tw:hover:w-24 tw:hover:h-6"
          >
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-emerald-500 tw:to-teal-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:group-hover:opacity-100" />
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-emerald-500 tw:to-teal-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:blur-xl tw:group-hover:opacity-60 tw:-z-10" />
            <Layers className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
            <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-white tw:font-bold tw:text-xs tw:uppercase tw:tracking-widest tw:scale-0 tw:opacity-0 tw:transition-all tw:duration-500 tw:group-hover:scale-100 tw:group-hover:opacity-100 tw:delay-200 tw:pointer-events-none">
              Menu
            </span>
          </li>
          {/* 5. Logout */}
          <li
            onClick={handleLogout}
            className="tw:group tw:relative tw:w-4 tw:h-4  tw:shadow-lg tw:rounded-full tw:cursor-pointer tw:flex tw:items-center tw:justify-center tw:transition-all tw:duration-500 tw:hover:w-24 tw:hover:h-6"
          >
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-cyan-500 tw:to-blue-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:group-hover:opacity-100" />
            <div className="tw:absolute tw:inset-0 tw:rounded-full tw:bg-gradient-to-r tw:from-cyan-500 tw:to-blue-500 tw:opacity-0 tw:transition-opacity tw:duration-500 tw:blur-xl tw:group-hover:opacity-60 tw:-z-10" />
            <LogOut className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-300 tw:transition-all tw:duration-500 tw:delay-200 tw:group-hover:scale-0 tw:group-hover:text-white" />
            <span className="tw:absolute tw:inset-0 tw:flex tw:items-center tw:justify-center tw:text-white tw:font-bold tw:text-xs tw:uppercase tw:tracking-widest tw:scale-0 tw:opacity-0 tw:transition-all tw:duration-500 tw:group-hover:scale-100 tw:group-hover:opacity-100 tw:delay-200 tw:pointer-events-none">
              Log Out
            </span>
          </li>
        </ul>
      </header>

      {/* ------------------- TOAST NOTIFICATION ------------------- */}

      {showToast && latestNotif && (
        <div className="notification-ui tw:fixed tw:bottom-4 tw:right-4 tw:z-50 tw:animate-in tw:slide-in-from-right tw:duration-500 tw:ease-out">
          <div
            className={cn(
              "notification-ui tw:rounded-xl tw:shadow-xl tw:p-3 tw:max-w-xs tw:border-l-4 tw:bg-white tw:dark:bg-gray-800 tw:ring-1 tw:ring-gray-200/50",
              latestNotif.type === "public"
                ? "tw:border-blue-500"
                : "tw:border-purple-500"
            )}
          >
            <div className="notification-ui tw:flex tw:items-start tw:gap-3">
              <div
                className={cn(
                  `notification-ui tw:p-2 tw:rounded-full tw:animate-pulse`,
                  latestNotif.type === "public"
                    ? "tw:bg-blue-100 tw:dark:bg-blue-900"
                    : "tw:bg-purple-100 tw:dark:bg-purple-900"
                )}
              >
                {latestNotif.type === "public" ? (
                  <Users className="tw:w-4 tw:h-4 tw:text-blue-600 tw:dark:text-blue-400" />
                ) : (
                  <User className="tw:w-4 tw:h-4 tw:text-purple-600 tw:dark:text-purple-400" />
                )}
              </div>
              <div className="notification-ui tw:flex-1">
                <p className="notification-ui tw:text-xs tw:font-medium tw:text-gray-500 tw:dark:text-gray-400">
                  {getNotificationSenderName(latestNotif)}
                </p>

                {/* Message is now bolder and slightly larger */}
                <p className="notification-ui tw:text-sm tw:text-gray-900 tw:dark:text-gray-100 tw:mt-0.5 tw:font-semibold">
                  {truncateMessage(latestNotif.content)}
                </p>
              </div>
              <button
                onClick={() => setShowToast(false)}
                className="notification-ui tw:text-gray-400 tw:hover:text-gray-600 tw:dark:hover:text-gray-200 tw:transition-colors"
              >
                <X className="tw:w-4 tw:h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ------------------- TOAST NOTIFICATION ------------------- */}

      {showToast && latestNotif && (
        <div className="notification-ui tw:fixed tw:bottom-4 tw:right-4 tw:z-50 tw:animate-in tw:slide-in-from-right tw:duration-500 tw:ease-out">
          <div
            className={cn(
              "notification-ui tw:rounded-xl tw:shadow-xl tw:p-3 tw:max-w-xs tw:border-l-4 tw:bg-white tw:dark:bg-gray-800 tw:ring-1 tw:ring-gray-200/50",
              latestNotif.type === "public"
                ? "tw:border-blue-500"
                : "tw:border-purple-500"
            )}
          >
            <div className="notification-ui tw:flex tw:items-start tw:gap-3">
              <div
                className={cn(
                  `notification-ui tw:p-2 tw:rounded-full tw:animate-pulse`,
                  latestNotif.type === "public"
                    ? "tw:bg-blue-100 tw:dark:bg-blue-900"
                    : "tw:bg-purple-100 tw:dark:bg-purple-900"
                )}
              >
                {latestNotif.type === "public" ? (
                  <Users className="tw:w-4 tw:h-4 tw:text-blue-600 tw:dark:text-blue-400" />
                ) : (
                  <User className="tw:w-4 tw:h-4 tw:text-purple-600 tw:dark:text-purple-400" />
                )}
              </div>
              <div className="notification-ui tw:flex-1">
                <p className="notification-ui tw:text-xs tw:font-medium tw:text-gray-500 tw:dark:text-gray-400">
                  {getNotificationSenderName(latestNotif)}
                </p>

                {/* Message is now bolder and slightly larger */}
                <p className="notification-ui tw:text-sm tw:text-gray-900 tw:dark:text-gray-100 tw:mt-0.5 tw:font-semibold">
                  {truncateMessage(latestNotif.content)}
                </p>
              </div>
              <button
                onClick={() => setShowToast(false)}
                className="notification-ui tw:text-gray-400 tw:hover:text-gray-600 tw:dark:hover:text-gray-200 tw:transition-colors"
              >
                <X className="tw:w-4 tw:h-4" />
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Sidebar */}
      <div
        className={cn(
          "tw:fixed tw:inset-y-0 tw:right-0 tw:w-80 tw:bg-white tw:dark:bg-gray-900 tw:shadow-2xl tw:z-50 tw:transform tw:transition-transform tw:duration-300 tw:ease-out",
          sidebarOpen ? "tw:translate-x-0" : "tw:translate-x-full"
        )}
      >
        <div className="tw:flex tw:justify-between tw:items-center tw:p-5 tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <h2 className="tw:text-lg tw:font-semibold tw:text-gray-800 tw:dark:text-gray-100">
            Settings Menu
          </h2>
          <button onClick={() => setSidebarOpen(false)}>
            <X className="tw:w-6 tw:h-6 tw:text-gray-600 tw:hover:text-red-500" />
          </button>
        </div>
        <div className="tw:p-4 tw:h-[calc(100%-73px)] tw:overflow-y-auto">
          <SettingsCard onClose={() => setSidebarOpen(false)} />
        </div>
      </div>
      {/* Overlay */}
      {sidebarOpen && (
        <div
          className="tw:fixed tw:inset-0 tw:bg-black/30 tw:backdrop-blur-sm tw:z-40"
          onClick={() => setSidebarOpen(false)}
        />
      )}
    </>
  );
}
