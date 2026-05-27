import {
  X,
  Home,
  BarChart3,
  Settings,
  ChevronRight,
  FileText,
  Users,
  DollarSign,
  Building,
  Box, // ✅ Added
} from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { SidebarDataTest } from "../json/temp";
import { useNavigate, useLocation } from "react-router-dom";
import { getAllSettings, getCompanyLogo } from "../../api/settings";
import { useAuthToken } from "../../core/data/redux/hooks";

interface SubItem {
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

interface MobileMenuProps {
  open: boolean;
  onClose: () => void;
}

// ✅ icon map with safe fallback
const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Home,
  BarChart3,
  Settings,
  FileText,
  Users,
  DollarSign,
  Building,
  Box, // ✅ added for Clients
};

export default function MobileMenu({ open, onClose }: MobileMenuProps) {
  const navigate = useNavigate();
  const location = useLocation();

  const token = useAuthToken();

  const links: NavItem[] = SidebarDataTest;

  const [activeLink, setActiveLink] = useState(location.pathname);
  const [openDropdown, setOpenDropdown] = useState<string | null>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const [companyLogoUrl, setCompanyLogoUrl] = useState<string | null>(null);
  const [companyData, setCompanyData] = useState<any>(null);

  const dynamicCompanyName = companyData?.company_name?.trim() || "";
  const staticName = "IAT Solutions";

  const [displayedText, setDisplayedText] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [showStatic, setShowStatic] = useState(false); // true = show Ganesh Corten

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

  // Sync activeLink with current route
  useEffect(() => {
    setActiveLink(location.pathname);
  }, [location.pathname]);

  function toggleDropdown(path: string) {
    setOpenDropdown((prev) => (prev === path ? null : path));
  }

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (
        dropdownRef.current &&
        !dropdownRef.current.contains(event.target as Node)
      ) {
        // optional: handle close if needed
      }
    }

    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  return (
    <div
      className={`tw:fixed tw:inset-0 tw:z-40 tw:transition-all ${
        open ? "tw:bg-black/40" : "tw:bg-transparent tw:pointer-events-none"
      }`}
    >
      <div
        className={`tw:absolute tw:top-0 tw:left-0 tw:w-64 tw:h-full tw:bg-white tw:dark:bg-gray-900 tw:p-4 tw:transition-transform ${
          open ? "tw:translate-x-0" : "tw:-translate-x-full"
        }`}
      >
        {/* Top section with logo */}
        <div className="tw:flex tw:justify-between tw:items-center tw:mb-6">
          <div className="tw:flex tw:items-center tw:space-x-2 tw:border-b tw:py-5 tw:border-gray-500/20">
            {companyLogoUrl ? (
              <img
                src={companyLogoUrl}
                alt=" /defaultavatar.png"
                className="tw:w-10 tw:h-10"
                onError={() => setCompanyLogoUrl(null)}
              />
            ) : null}
            <div>
              <h5 className="tw:font-semibold tw:text-orange-500 tw:leading-none tw:m-0 tw:dark:text-gray-100">
                <span className="tw:inline-block tw:overflow-hidden  tw:whitespace-nowrap">
                  <span className="tw:inline-block tw:min-w-[20px]">
                    {displayedText || "\u00A0"}
                  </span>
                </span>
              </h5>

              <p className="tw:text-xs tw:text-gray-500 tw:m-0 tw:dark:text-blue-200">
                Quote Management
              </p>
            </div>
          </div>
          <button onClick={onClose}>
            <X className="tw:w-5 tw:h-5 tw:text-gray-600 tw:dark:text-gray-100" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="tw:flex tw:flex-col tw:space-y-1">
          {links.map((link, index) => {
            const Icon = iconMap[link.icon] || Settings;
            const isActive = activeLink === link.path;
            const isDropdown = openDropdown === link.path;
            const hasChildren = link.children && link.children.length > 0;

            return (
              <div key={link.name}>
                {(() => {
                  const prevGroup = links[index - 1]?.group;
                  const currGroup = link.group;
                  if (currGroup && currGroup !== prevGroup) {
                    return (
                      <p className="tw:font-semibold tw:text-[10px] tw:text-gray-500 tw:my-4 tw:dark:text-gray-100">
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
                      onClose();
                    }
                  }}
                  className={`tw:flex tw:items-center tw:justify-between tw:p-2 tw:pl-3 tw:rounded-lg tw:transition-all tw:duration-200 tw:relative  tw:no-underline ${
                    isActive
                      ? "tw:bg-indigo-50 tw:text-indigo-600"
                      : "tw:text-gray-700 tw:hover:bg-gray-100"
                  }`}
                >
                  <div className="tw:flex tw:items-center tw:space-x-3">
                    <div
                      className={`tw:absolute tw:-left-0 tw:top-0 tw:h-full tw:w-1 tw:rounded-r-md tw:transition-all tw:duration-200 ${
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
                          : "tw:font-medium tw:text-gray-700"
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
                            onClose();
                          }}
                          className={`tw:flex tw:items-center tw:justify-between tw:p-2 tw:pl-3 tw:rounded-lg tw:transition-all tw:duration-200 tw:relative tw:no-underline ${
                            isChildActive
                              ? "tw:bg-indigo-50 tw:text-indigo-600"
                              : "tw:text-gray-600 tw:hover:bg-gray-50 tw:hover:text-gray-900"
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
    </div>
  );
}
