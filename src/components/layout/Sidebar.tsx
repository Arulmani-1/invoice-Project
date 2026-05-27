import {
  Home,
  BarChart3,
  Settings,
  LogOut,
  User,
  ChevronDown,
  ChevronRight,
  FileText,
  Users,
  DollarSign,
  Building,
  Box,
  Settings2,
  ShoppingCart,
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { SidebarDataTest } from "../json/temp";
import { useNavigate, useLocation } from "react-router-dom";
import { getCurrentUser, type UserRecord } from "../../api/addUser";
import { useAppSelector, useAuthToken } from "../../core/data/redux/hooks";
import { getUserProfileImage } from "../../api/profile";
import { getAllSettings, getCompanyLogo } from "../../api/settings";
import { logout } from "../../core/data/redux/authSlice";
import { useDispatch } from "react-redux";
import { useCan } from "../../core/data/permission/useCan";
import { toast } from "sonner";

// ─────────────────────────────────────────────────────────────────────────────
// Types
// ─────────────────────────────────────────────────────────────────────────────
export interface SubItem {
  name: string;
  path: string;
  icon?: string;
}

export interface NavItem {
  name: string;
  icon: string;
  path: string;
  badge?: string;
  children?: SubItem[];
  group?: string; // 👈 ADD THIS
}

// ─────────────────────────────────────────────────────────────────────────────
// Icon Map
// ─────────────────────────────────────────────────────────────────────────────
const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Home,
  BarChart3,
  Settings,
  FileText,
  Users,
  DollarSign,
  ShoppingCart,
  Building,
  Box,
};

// ─────────────────────────────────────────────────────────────────────────────
// Main Sidebar Component
// ─────────────────────────────────────────────────────────────────────────────
export default function Sidebar() {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const location = useLocation();
  const token = useAuthToken();
  const [activeLink, setActiveLink] = useState(location.pathname);
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [currentUser, setCurrentUser] = useState<UserRecord | null>(null);

  //Permission Matrix check
  const canRead = useCan("Settings", "read");

  // ── State for profile image URL (string | null) ─────────────────────────
  const [profileImgUrl, setProfileImgUrl] = useState<string | null>(null);
  const [companyData, setCompanyData] = useState<any>(null);
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null);

  const dynamicCompanyName = companyData?.company_name?.trim() || "";
  const staticName = "IAT Solutions";

  const [displayedText, setDisplayedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showStatic, setShowStatic] = useState(false); // true = show Ganesh Corten

  // 👉 Read permissions from redux
  const permissionMap = useAppSelector((state) => state.permission.permissions);

  // 👉 Check if module is allowed
  const hasPermission = (moduleName?: string): boolean => {
    if (!moduleName) return true; // items without module always show
    if (moduleName === "Dashboard") return true; // dashboard always visible

    const mod = permissionMap?.[moduleName];
    if (!mod) return false;

    return mod.allow_all || mod.read; // show if Allow All OR Read
  };

  const links: NavItem[] = SidebarDataTest.map((item) => {
    const allowedChildren =
      item.children?.filter((c) => hasPermission(c.name)) ?? [];

    const showParent = hasPermission(item.name) || allowedChildren.length > 0;

    return showParent ? { ...item, children: allowedChildren } : null;
  }).filter(Boolean) as NavItem[];

  

  useEffect(() => {
    if (!dynamicCompanyName) {
      setDisplayedText(staticName);
      return;
    }

    const target = showStatic ? staticName : dynamicCompanyName;

    const timer = setTimeout(
      () => {
        if (!isDeleting && displayedText === target) {
          // Finished typing → wait 3 seconds then switch
          setTimeout(() => {
            setIsDeleting(true);
          }, 3000);
        } else if (isDeleting && displayedText === "") {
          // Finished deleting → switch to the other name
          setShowStatic((prev) => !prev);
          setIsDeleting(false);
        } else {
          setDisplayedText((prev) =>
            isDeleting
              ? target.slice(0, prev.length - 1)
              : target.slice(0, prev.length + 1)
          );
        }
      },
      isDeleting ? 70 : 130
    ); // delete fast, type normal

    return () => clearTimeout(timer);
  }, [displayedText, isDeleting, showStatic, dynamicCompanyName]);

  // Start with dynamic name first
  useEffect(() => {
    if (dynamicCompanyName) {
      setShowStatic(false);
      setDisplayedText("");
      setIsDeleting(false);
    }
  }, [dynamicCompanyName]);

  // ── Fetch current user ───────────────────────────────────────────────────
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

  useEffect(() => {
    if (!token) return;

    const loadSettings = async () => {
      try {
        const result = await getAllSettings(token);

        if (result.settings.length > 0) {
          const setting = result.settings[0];
          setCompanyData(setting);

          if (setting.idsetting) {
            const logoUrl = await getCompanyLogo(setting.idsetting, token);
            setCompanyLogoUrl(logoUrl);
          }
        }
      } catch (err) {
        console.error("Company settings load error:", err);
      }
    };

    loadSettings();
  }, [token]);

  useEffect(() => {
    const handleLogoUpdate = async () => {
      if (companyData?.idsetting) {
        const freshLogo = await getCompanyLogo(companyData.idsetting, token);
        setCompanyLogoUrl(freshLogo);
      }
    };

    

    window.addEventListener("company-logo-updated", handleLogoUpdate);
    return () =>
      window.removeEventListener("company-logo-updated", handleLogoUpdate);
  }, [companyData, token]);

  // ─────────────────────────────────────────────────────────────────────
  // ✅ FIXED – Profile Image infinite request issue
  // ─────────────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!currentUser?.user_id) return;
    if (!token) return;

    // ✔ If already loaded, DO NOT fetch again
    if (profileImgUrl !== null) return;

    let cancelled = false;

    (async () => {
      try {
        const blob = await getUserProfileImage(currentUser.user_id, token);
        const newUrl = URL.createObjectURL(blob);

        if (!cancelled) {
          setProfileImgUrl(newUrl);
        }
      } catch (error) {
        if (!cancelled) {
          setProfileImgUrl("/default-avatar.png");
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [currentUser?.user_id, token, profileImgUrl]);
  // ─────────────────────────────────────────────────────────────────────

  // ── Update active link ───────────────────────────────────────────────
  useEffect(() => {
    setActiveLink(location.pathname);
  }, [location.pathname]);

  // ── Close dropdown on outside click ──────────────────────────────────
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        setIsDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // ── Toggle sub-menu ──────────────────────────────────────────────────
  const toggleDropdown = (path: string) => {
    setOpenDropdown((prev) => (prev === path ? null : path));
  };

  // ── Logout ───────────────────────────────────────────────────────────
  const handleLogout = () => {
    // 1. Dispatch the logout action from your slice
    // This executes the logic you wrote: removes 'authToken' and resets state
    dispatch(logout());

    // 2. Navigate back to login/home page
    navigate("/");
  };

  

  if (token === undefined) return null;

  return (
    // Ensure the aside element is a flex container filling the screen height
    <aside className="tw:hidden tw:md:flex tw:flex-col tw:w-64 tw:h-screen tw:p-2 tw:overflow-x-visible hide-scrollbar">
      {/* 1. STICKY TOP SECTION - Company Logo and Name */}
      {/* tw:sticky tw:top-0 tw:z-10 ensures it stays visible */}
      <div className="tw:sticky tw:top-0 tw:z-10  tw:pr-2 tw:mb-3.5">
        <div className="tw:flex tw:items-center tw:space-x-2 tw:mb-4 tw:px-2 tw:border-b tw:py-4 tw:border-gray-500/20 tw:dark:border-gray-700">
          {/* Company Logo Box */}
          <div className="tw:w-13 tw:h-13 tw:rounded-4xl tw:bg-gray-200 tw:flex tw:items-center tw:justify-center tw:overflow-hidden">
            {companyLogoUrl ? (
              <img
                src={companyLogoUrl}
                alt="company logo"
                className="tw:w-full tw:h-full tw:object-cover"
                onError={() => setCompanyLogoUrl(null)}
              />
            ) : null}
          </div>

          {/* Company Name + Subtitle */}
          <div>
            <h5 className="tw:font-semibold tw:text-orange-500 tw:leading-none tw:m-0 tw:dark:text-gray-100">
              <span className="tw:inline-block tw:overflow-hidden tw:whitespace-nowrap">
                <span className="tw:inline-block tw:min-w:[20px]">
                  {displayedText || "\u00A0"}
                </span>
              </span>
            </h5>

            <p className="tw:text-xs tw:text-gray-500 tw:m-0 tw:dark:text-blue-200 ">
              Quote Management
            </p>
          </div>
        </div>
      </div>

      {/* 2. SCROLLABLE MIDDLE SECTION - Navigation */}
      {/* CRITICAL FIX: tw:overflow-y-auto is on this flex-1 element to handle navigation scrolling */}
      <div className="tw:flex-1 tw:overflow-y-auto tw:overflow-x-visible tw:pr-2 tw:-mt-4 tw:pb-4 hide-scrollbar">
        {/* Navigation */}
        <nav className="tw:space-y-1 tw:pr-4 tw:overflow-visible">
          {links.map((link, index) => {
            const Icon = iconMap[link.icon] || Settings;
            const hasChildren = link.children && link.children.length > 0;
            const isDropdown = openDropdown === link.path;
            const isActive =
              activeLink === link.path ||
              (!hasChildren &&
                activeLink
                  .toLowerCase()
                  .includes(link.path.slice(1).toLowerCase()));

            return (
              <div key={link.name}>
                {(() => {
                  const prevGroup = links[index - 1]?.group;
                  const currGroup = link.group;
                  if (currGroup && currGroup !== prevGroup) {
                    return (
                      <p className="tw:font-semibold tw:text-[10px] tw:text-gray-500 tw:my-4 tw:dark:text-gray-100 tw:px-2">
                        {currGroup.toUpperCase()}
                      </p>
                    );
                  }
                  return null;
                })()}
                <a
                  href={link.path}
                  onClick={(e) => {
                    e.preventDefault();
                    if (hasChildren) {
                      toggleDropdown(link.path);
                    } else {
                      setActiveLink(link.path);
                      navigate(link.path);
                    }
                  }}
                  className={`tw:flex tw:items-center tw:justify-between tw:p-2 tw:pl-3 tw:rounded-lg tw:transition-all tw:duration-200 tw:relative tw:no-underline ${
                    isActive
                      ? "tw:bg-indigo-50 tw:text-indigo-600"
                      : "tw:text-gray-700 tw:hover:bg-gray-100 tw:dark:text-gray-200 tw:dark:hover:bg-gray-700"
                  }`}
                >
                  <div className="tw:flex tw:items-center tw:space-x-3">
                    <div
                      className={`tw:absolute tw:left-0 tw:top-0 tw:h-full tw:w-1 tw:rounded-r-md tw:transition-all tw:duration-200 ${
                        isActive ? "tw:bg-indigo-600" : "tw:bg-transparent"
                      }`}
                    />
                    <Icon
                      className={`tw:w-4 tw:h-4 tw:transition-colors tw:duration-200 ${
                        isActive ? "tw:text-indigo-600" : "tw:text-gray-500"
                      }`}
                    />
                    <span
                      className={`tw:text-sm tw:transition-all tw:duration-200 ${
                        isActive
                          ? "tw:font-semibold tw:text-indigo-600"
                          : "tw:font-medium tw:text-gray-700 tw:dark:text-gray-300"
                      }`}
                    >
                      {link.name}
                    </span>
                  </div>

                  <div className="tw:flex tw:items-center tw:space-x-2">
                    {link.badge && (
                      <span className="tw:px-2 tw:py-0.5 tw:text-xs tw:font-medium tw:bg-indigo-600 tw:text-white tw:rounded-full">
                        {link.badge}
                      </span>
                    )}
                    {hasChildren && (
                      <ChevronRight
                        className={`tw:w-4 tw:h-4 tw:text-gray-400 tw:transition-transform tw:duration-200 ${
                          isDropdown ? "tw:rotate-90" : ""
                        }`}
                      />
                    )}
                  </div>
                </a>

                {hasChildren && isDropdown && (
                  <div className="tw:ml-7 tw:mt-1 tw:space-y-1">
                    {link.children?.map((child) => {
                      const isChildActive = activeLink === child.path;
                      const ChildIcon =
                        child.icon && iconMap[child.icon]
                          ? iconMap[child.icon]
                          : FileText;

                      return (
                        <a
                          key={child.path}
                          href={child.path}
                          onClick={(e) => {
                            e.preventDefault();
                            setActiveLink(child.path);
                            navigate(child.path);
                          }}
                          className={`tw:flex tw:items-center tw:justify-between tw:p-2 tw:pl-3 tw:rounded-lg tw:transition-all tw:duration-200 tw:relative tw:no-underline ${
                            isChildActive
                              ? "tw:bg-indigo-50 tw:text-indigo-600"
                              : "tw:text-gray-600 tw:hover:bg-gray-50 tw:hover:text-gray-900 tw:dark:text-gray-400 tw:dark:hover:bg-gray-700"
                          }`}
                        >
                          <div className="tw:flex tw:items-center tw:space-x-3">
                            <div
                              className={`tw:absolute tw:-left-4 tw:top-0 tw:h-full tw:w-0.5 tw:rounded-r-sm tw:transition-all tw:duration-200 ${
                                isChildActive
                                  ? "tw:bg-indigo-600"
                                  : "tw:bg-transparent"
                              }`}
                            />
                            <ChildIcon
                              className={`tw:w-3.5 tw:h-3.5 tw:transition-colors tw:duration-200 ${
                                isChildActive
                                  ? "tw:text-indigo-600"
                                  : "tw:text-gray-400"
                              }`}
                            />
                            <span
                              className={`tw:text-xs tw:transition-all tw:duration-200 ${
                                isChildActive
                                  ? "tw:font-semibold tw:text-indigo-600"
                                  : "tw:font-medium"
                              }`}
                            >
                              {child.name}
                            </span>
                          </div>

                          {isChildActive && (
                            <div className="tw:w-1.5 tw:h-1.5 tw:bg-indigo-600 tw:rounded-full" />
                          )}
                        </a>
                      );
                    })}
                  </div>
                )}
              </div>
            );
          })}
        </nav>
      </div>

      {/* 3. Bottom User Info (Fixed at the bottom by the flex column layout) */}
      <div
        className="tw:border-t tw:border-gray-200 tw:pt-4 tw:pr-4 tw:relative tw:dark:border-gray-700"
        ref={dropdownRef}
      >
        <button
          type="button"
          onClick={() => setIsDropdownOpen((prev) => !prev)}
          className="tw:w-full tw:flex tw:items-center tw:justify-between tw:p-2 tw:rounded-lg
                         tw:transition-colors tw:duration-200"
        >
          <div className="tw:flex tw:items-center tw:space-x-3">
            <img
              src={profileImgUrl || "/defaultavatar.png"}
              alt="user"
              className="tw:w-9 tw:h-9 tw:rounded-full tw:object-cover"
              onError={(e) => {
                const img = e.currentTarget;
                if (!img.src.includes("/defaultavatar.png")) {
                  img.src = "/defaultavatar.png";
                }
              }}
            />
            <div className="tw:flex tw:flex-col tw:gap-1 tw:overflow-hidden">
              <div className="tw:flex tw:items-center tw:gap-2">
                {/* Username */}
                <p className="tw:text-sm tw:font-medium tw:text-gray-800 m-0 tw:dark:text-white tw:truncate">
                  {currentUser?.username ?? "Loading..."}
                </p>

                {/* Role Badge */}
                {currentUser?.role?.role_name && (
                  <span
                    className={`
          tw:inline-flex tw:items-center tw:px-2 tw:py-0.5 tw:rounded-full
tw:text-[10px] tw:font-semibold tw:tracking-wide tw:whitespace-nowrap

          ${
            currentUser.role.role_name.toLowerCase() === "admin"
              ? "tw:bg-red-100 tw:text-red-800 tw:dark:bg-red-900/40 tw:dark:text-red-300"
              : currentUser.role.role_name.toLowerCase() === "manager"
              ? "tw:bg-blue-100 tw:text-blue-800 tw:dark:bg-blue-900/40 tw:dark:text-blue-300"
              : currentUser.role.role_name.toLowerCase() === "employee"
              ? "tw:bg-green-100 tw:text-green-800 tw:dark:bg-green-900/40 tw:dark:text-green-300"
              : "tw:bg-yellow-100 tw:text-yellow-700 tw:dark:bg-yellow-700 tw:dark:text-yellow-300"
          }
        `}
                  >
                    {currentUser.role.role_name}
                  </span>
                )}
              </div>

              {/* Email */}
              <p className="tw:text-xs tw:text-gray-500 m-0 tw:dark:text-gray-400 tw:truncate">
                {currentUser?.email ?? "Loading email..."}
              </p>
            </div>
          </div>
          <ChevronDown
            className={`tw:w-4 tw:h-4 tw:text-gray-500 tw:transition-transform tw:duration-200 ${
              isDropdownOpen ? "tw:rotate-180" : ""
            }`}
          />
        </button>

        {/* Dropdown Menu - positioned above the button, no hover at all */}
        <div
          className={`tw:absolute tw:bottom-full tw:left-0 tw:right-4 tw:mb-2 tw:origin-bottom-left tw:transition-all tw:duration-200 tw:ease-out tw:z-50 ${
            isDropdownOpen
              ? "tw:opacity-100 tw:visible tw:scale-100"
              : "tw:opacity-0 tw:invisible tw:scale-95 tw:pointer-events-none"
          }`}
        >
          <div className="tw:bg-white tw:rounded-lg tw:shadow-lg tw:border tw:border-gray-500/20 tw:py-2 tw:dark:bg-gray-800 tw:dark:border-gray-700">
            <div className="tw:px-4 tw:py-3 tw:border-b tw:border-gray-100 tw:dark:border-gray-700">
              <p className="tw:text-sm tw:font-semibold tw:text-gray-900 tw:dark:text-white m-0">
                My Profile
              </p>
            </div>

            <div className="tw:px-2 tw:py-1">
              <button
                onClick={() => {
                  navigate("/profile");
                  setIsDropdownOpen(false);
                }}
                className="tw:w-full tw:flex tw:items-center tw:space-x-3 tw:px-3 tw:py-2 tw:rounded-md tw:hover:bg-gray-100 tw:dark:hover:bg-gray-700 tw:transition"
              >
                <User className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-400" />
                <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">
                  Account
                </span>
              </button>

              <button
                onClick={() => {
                  if (!canRead){
                    toast.error("You do not have Read permission to access this page");
                    return;
                  }
                  navigate("/settings");
                  setIsDropdownOpen(false);
                }}
                className="tw:w-full tw:flex tw:items-center tw:space-x-3 tw:px-3 tw:py-2 tw:rounded-md tw:hover:bg-gray-100 tw:dark:hover:bg-gray-700 tw:transition"
              >
                <Settings2 className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-400" />
                <span className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-300">
                  Settings
                </span>
              </button>
            </div>

            <div className="tw:border-t tw:border-gray-100 tw:dark:border-gray-700 tw:px-2 tw:py-1">
              <button
                onClick={() => {
                  handleLogout();
                  setIsDropdownOpen(false);
                }}
                className="tw:w-full tw:flex tw:items-center tw:space-x-3 tw:px-3 tw:py-2 tw:rounded-md tw:hover:bg-red-50 tw:dark:hover:bg-red-900/20 tw:transition tw:group"
              >
                <LogOut className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-400" />
                <span className="tw:text-sm tw:text-gray-700 tw:group-hover:text-red-600 tw:dark:group-hover:text-red-400 tw:dark:text-gray-300">
                  Log out
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
}
