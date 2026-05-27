import { Command } from "cmdk";
import { useEffect } from "react";
import { BaggageClaim, Building2Icon, Eye, LogOut, Plus, Settings, Users } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";

export const CommandMenu = ({
  open,
  setOpen,
}: {
  open: boolean;
  setOpen: React.Dispatch<React.SetStateAction<boolean>>;
}) => {
  const navigate = useNavigate();

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((open) => !open);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, [setOpen]);

  return (
    <Command.Dialog
      open={open}
      onOpenChange={setOpen}
      label="Global Command Menu"
      // ← THIS IS THE MAGIC LINE YOU WERE MISSING
      filter={(value, search) => {
        if (value.toLowerCase().includes(search.toLowerCase())) return 1;
        return 0;
      }}
    >
      <div
        className="tw:fixed tw:inset-0 tw:bg-black/40  tw:backdrop-blur-sm tw:flex tw:items-start tw:justify-center tw:p-4 tw:z-50"
        onClick={() => setOpen(false)}
      >
        <div
          onClick={(e) => e.stopPropagation()}
          className="tw:bg-white tw:dark:bg-gray-800 tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-200  tw:overflow-hidden tw:w-full tw:max-w-lg"
        >
          <Command.Input
            placeholder="What do you need?"
            className="tw:border-b tw:border-gray-200 tw:px-4 tw:py-3 tw:text-base tw:w-full tw:placeholder:text-gray-400 tw:focus:outline-none"
          />

          {/* Only 4 items visible + scrollbar */}
          <Command.List className="tw:p-3 tw:max-h-52 tw:overflow-y-auto">
            <Command.Empty className="tw:py-8 tw:text-center tw:text-gray-500">
              No results found.
            </Command.Empty>

            {/* Team */}
            <Command.Group  className="tw:text-sm tw:mb-3 tw:text-black-400">
              <Command.Item onSelect={() => { setOpen(false); navigate("/user"); }}
                className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <Plus className="tw:w-4 tw:h-4" /> Create User
              </Command.Item>
              <Command.Item  onSelect={() => { setOpen(false); navigate("/quotes"); }}
              className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <Eye className="tw:w-4 tw:h-4" /> Quote View
              </Command.Item>
              <Command.Item  onSelect={() => { setOpen(false); navigate("/vendor"); }}
                  className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <Plus className="tw:w-4 tw:h-4" /> Create Vendor
              </Command.Item>
            </Command.Group>

            {/* Integrations */}
            <Command.Group  className="tw:text-sm tw:mb-3 tw:text-black-400">
              <Command.Item  onSelect={() => { setOpen(false); navigate("/companycard"); }}
              className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <Building2Icon className="tw:w-4 tw:h-4" /> Company Profile
              </Command.Item>
              <Command.Item  onSelect={() => { setOpen(false); navigate("/profile"); }}
                 className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <Settings className="tw:w-4 tw:h-4" /> Profile Settings
              </Command.Item>
              <Command.Item  onSelect={() => { setOpen(false); navigate("/addvendoritem"); }}
               className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <Users className="tw:w-4 tw:h-4" /> Add Vendor Item
              </Command.Item>
              <Command.Item  onSelect={() => { setOpen(false); navigate("/purchases"); }}
                 className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
                <BaggageClaim className="tw:w-4 tw:h-4" /> Add Purchase
              </Command.Item>
            </Command.Group>

            <Command.Item
          
              onSelect={() => {
                toast.success("Logged out successfully!");
                setOpen(false);
                navigate("/");
              }}
               className="tw:flex tw:cursor-pointer tw:transition-colors tw:p-2 tw:text-sm tw:text-white-500 tw:dark:bg-gray-800 tw:hover:bg-gray-100 tw:dark:hover:bg-gray-500 tw:rounded tw:items-center tw:gap-2 aria-selected:tw:bg-indigo-100 aria-selected:tw:text-indigo-900">
              <LogOut className="tw:w-4 tw:h-4" /> Log out
            </Command.Item>
          </Command.List>
        </div>
      </div>
    </Command.Dialog>
  );
};