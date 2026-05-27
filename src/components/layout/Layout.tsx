import { useState, useRef, useEffect } from "react";
import Sidebar from "./Sidebar";
import Topbar from "./Topbar";
import MobileMenu from "./MobileMenu";
import { useIsMobile } from "../hooks/use-mobile";

export default function Layout({ children }: { children: React.ReactNode }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement | null>(null);

  const mobileHideView = useIsMobile();

  const handle = () => {
    setMenuOpen(true);
  };

  useEffect(() => {
    if (mobileHideView) {
      return;
    } else {
      setMenuOpen(false);
    }
  }, [mobileHideView]);

  // 🪄 Detect click outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false);
      }
    };

    if (menuOpen) {
      document.addEventListener("mousedown", handleClickOutside);
    } else {
      document.removeEventListener("mousedown", handleClickOutside);
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
    };
  }, [menuOpen]);

  return (
    <>
      <div className="tw:flex tw:h-screen tw:overflow-hidden ">
        <Sidebar />
        <div className="tw:flex tw:flex-col tw:flex-1 tw:overflow-hidden p-0 tw:sm:p-2 tw:sm:ps-0">
          <main className="tw:flex-1 tw:overflow-y-auto tw:md:border tw:md:border-gray-600/20 tw:rounded-0 tw:sm:rounded-2xl  tw:bg-gray-50 tw:dark:bg-gray-700 tw:top-0 hide-scrollbar">
            <Topbar onMenuClick={handle} />
            <div className="tw:p-6 tw:min-h-[calc(100vh-100px)]">
              {children}
            </div>
          </main>
        </div>

        {/* Wrap MobileMenu inside a div with ref */}
        <div ref={menuRef}>
          <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
        </div>
      </div>
    </>
  );
}
