// src/pages/PermissionMatrixPage.tsx
import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Card,
  CardHeader,
  CardContent,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Label } from "../components/ui/label";
import {
  ChevronDown,
  Search,
  X,
  Shield,
  Eye,
  FolderPlus,
  FileEdit,
  Trash,
  Download,
  User,
  Users,
  Package,
  FileText,
  FileSpreadsheet,
  Receipt,
  BarChart,
  UserCog,
  ShieldCheck,
  Settings,
  CircleFadingPlus,
  ListCheck,
  AlertTriangle,
} from "lucide-react";
import { Input } from "../components/ui/input";
import { getModules } from "../api/module";
import { useAuthToken } from "../core/data/redux/hooks";
import { getAllRoles } from "../api/roles";
import {
  createPermission,
  getPermissions,
  updatePermission,
  deletePermission,
  type PermissionRecord,
} from "../api/permissionMatrix";
import { toast } from "sonner";
import { useNavigate } from "react-router-dom";
import { useCan } from "../core/data/permission/useCan";
import { AppFooter } from "../components/ui/AppFooter";

const groupColors: Record<string, string> = {
  CRM: "tw:bg-pink-100 tw:text-pink-700",
  Sales: "tw:bg-blue-100 tw:text-blue-700",
  Finance: "tw:bg-amber-100 tw:text-amber-700",
  Reports: "tw:bg-purple-100 tw:text-purple-700",
  System: "tw:bg-gray-200 tw:text-gray-700",
};

const iconMap: Record<string, React.ReactElement> = {
  User: <User className="tw:w-4 tw:h-4" />,
  Users: <Users className="tw:w-4 tw:h-4" />,
  Package: <Package className="tw:w-4 tw:h-4" />,
  FileText: <FileText className="tw:w-4 tw:h-4" />,
  FileSpreadsheet: <FileSpreadsheet className="tw:w-4 tw:h-4" />,
  Receipt: <Receipt className="tw:w-4 tw:h-4" />,
  BarChart: <BarChart className="tw:w-4 tw:h-4" />,
  UserCog: <UserCog className="tw:w-4 tw:h-4" />,
  ShieldCheck: <ShieldCheck className="tw:w-4 tw:h-4" />,
  Settings: <Settings className="tw:w-4 tw:h-4" />,
};

// ====================================================================
// MAIN PAGE
// ====================================================================

export default function PermissionMatrixPage() {
  const token = useAuthToken();
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<"add" | "list">("list");
  // State
  const [modules, setModules] = useState<any[]>([]);
  const [, setLoadingModules] = useState(true);
  const [roles, setRoles] = useState<any[]>([]);
  const [, setLoadingRoles] = useState(true);

  const [permissions, setPermissions] = useState<PermissionRecord[]>([]);
  const [, setLoadingPermissions] = useState(true);

  const [selectedModules, setSelectedModules] = useState<any[]>([]);
  const [selectedRoleId, setSelectedRoleId] = useState("");

  const [modulePanelOpen, setModulePanelOpen] = useState(false);
  const [rolePopover, setRolePopover] = useState(false);
  const [moduleSearch, setModuleSearch] = useState("");

  // Permission toggles
  const [allowAll, setAllowAll] = useState(false);
  const [read, setRead] = useState(false);
  const [create, setCreate] = useState(false);
  const [write, setWrite] = useState(false);
  const [del, setDel] = useState(false);
  const [exp, setExp] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<PermissionRecord | null>(
    null
  );
  const [bulkDeleteTargets, setBulkDeleteTargets] = useState<
    PermissionRecord[]
  >([]);

  // Filter modules in dropdown
  const filteredModules = modules.filter((m) =>
    m.module_name.toLowerCase().includes(moduleSearch.toLowerCase())
  );

  // Helper: load permissions from API
  const loadPermissions = async () => {
    setLoadingPermissions(true);
    try {
      const res = await getPermissions(token);
      setPermissions(res.permissions || []);
    } finally {
      setLoadingPermissions(false);
    }
  };

  // Load modules, roles, permissions from API
  useEffect(() => {
    setLoadingModules(true);
    setLoadingRoles(true);

    getModules(token)
      .then((res) => {
        setModules(res.modules || []);
      })
      .finally(() => setLoadingModules(false));

    getAllRoles(token)
      .then((res) => {
        setRoles(res.roles || []);
      })
      .finally(() => setLoadingRoles(false));

    loadPermissions();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleModule = (mod: any) => {
    const exists = selectedModules.some((m) => m.module_id === mod.module_id);
    if (exists) {
      setSelectedModules((prev) =>
        prev.filter((m) => m.module_id !== mod.module_id)
      );
    } else {
      setSelectedModules((prev) => [...prev, mod]);
    }
  };

  const resetForm = () => {
    setSelectedModules([]);
    setSelectedRoleId("");
    setAllowAll(false);
    setRead(false);
    setCreate(false);
    setWrite(false);
    setDel(false);
    setExp(false);
  };

  // CREATE: Save permissions for selected role + modules
  const handleSavePermissions = async () => {
    // 🔥 VALIDATION ADDED — READ REQUIRED
    if ((create || write || del || exp) && !read) {
      toast.error(
        "Read is required when enabling Create / Write / Delete / Export."
      );
      return;
    }
    if (!selectedRoleId || selectedModules.length === 0) {
      return;
    }

    const roleIdNumber = Number(selectedRoleId);
    let createdCount = 0; // 👉 track actual creations

    try {
      const existing = [...permissions];

      for (const mod of selectedModules) {
        const alreadyExists = existing.some(
          (p) => p.role_id === roleIdNumber && p.module_id === mod.module_id
        );

        if (alreadyExists) {
          toast.warning(
            `${mod.module_name} module already has permissions assigned for this role.`
          );
          continue;
        }

        // 👉 CREATE only when valid
        await createPermission(
          {
            module_id: mod.module_id,
            role_id: roleIdNumber,
            allow_all: allowAll,
            read,
            create,
            write,
            delete: del,
            export: exp,
          },
          token,
          false
        );

        createdCount++; // 👉 count successful creations
      }

      await loadPermissions();
      resetForm();
      setActiveTab("list");

      // 👉 Show success ONLY if at least one permission was created
      if (createdCount > 0) {
        toast.success("Permissions created successfully");
      }
    } catch (error) {
      console.error(error);
    }
  };

  // DELETE: Confirm delete from modal
  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deletePermission(deleteTarget.permission_id, token, false);
      await loadPermissions();
      setDeleteTarget(null);
      toast.success("Permissions deleted successfully");
    } catch (e) {
      console.error(e);
    }
  };

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
    >
      {/* HEADER */}
      <Header
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        navigate={navigate}
      />

      {/* ADD UI */}
      {activeTab === "add" && (
        <AddUI
          selectedModules={selectedModules}
          setSelectedModules={setSelectedModules}
          toggleModule={toggleModule}
          selectedRoleId={selectedRoleId}
          setSelectedRoleId={setSelectedRoleId}
          allowAll={allowAll}
          read={read}
          create={create}
          write={write}
          del={del}
          exp={exp}
          setAllowAll={setAllowAll}
          setRead={setRead}
          setCreate={setCreate}
          setWrite={setWrite}
          setDel={setDel}
          setExp={setExp}
          resetForm={resetForm}
          modulePanelOpen={modulePanelOpen}
          setModulePanelOpen={setModulePanelOpen}
          rolePopover={rolePopover}
          setRolePopover={setRolePopover}
          filteredModules={filteredModules}
          moduleSearch={moduleSearch}
          setModuleSearch={setModuleSearch}
          roles={roles}
          onSave={handleSavePermissions} // ✅ CREATE hook
        />
      )}

      {/* LIST UI – expandable rows per role */}
      {activeTab === "list" && (
        <PermissionListExpanded
          roles={roles}
          modules={modules}
          permissions={permissions}
          token={token}
          onDelete={(p: PermissionRecord) => setDeleteTarget(p)}
          onPermissionsUpdated={loadPermissions} // ✅ REFRESH after update
          setBulkDeleteTargets={setBulkDeleteTargets}
        />
      )}

      {/* DELETE MODAL */}
      <DeleteModal
        target={deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />
      <BulkDeleteModal
        targets={bulkDeleteTargets}
        onClose={() => setBulkDeleteTargets([])}
        onConfirm={async () => {
          for (const row of bulkDeleteTargets) {
            await deletePermission(row.permission_id, token, false);
          }
          await loadPermissions();
          setBulkDeleteTargets([]);
          toast.success("Permissions deleted successfully");
        }}
      />
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}

// ====================================================================
// HEADER
// ====================================================================

function Header({ setActiveTab, navigate }: any) {
  const canCreate = useCan("User", "create");
  return (
    <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
      <div className="tw:flex tw:flex-col tw:lg:flex-row tw:lg:items-center tw:lg:justify-between tw:gap-4 tw:mb-5">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Permission Matrix
          </h5>
          <nav
            className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
            aria-label="Breadcrumb"
          >
            <a
              onClick={() => navigate("/dashboard")}
              className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
            >
              Dashboard
            </a>
            <span className="tw:text-xs tw:text-gray-400">/</span>
            <a
              onClick={() => navigate("/user")}
              className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
            >
              Users
            </a>
          </nav>
        </div>

        <div className="tw:flex  tw:items-center tw:gap-2 tw:sm:gap-3 tw:shrink-0">
          <button
            onClick={() => {
              if (!canCreate) {
                return toast.warning(
                  "You don't have Permission Enable User Permission"
                );
              }
              setActiveTab("add");
            }}
            className="tw:bg-blue-600 tw:flex tw:items-center tw:text-sm tw:text-white tw:rounded-md tw:px-4 tw:py-2 tw:hover:bg-blue-700 tw:transition"
          >
            <CircleFadingPlus className="tw:mr-2 tw:h-4 tw:w-4" /> Add
            Permission
          </button>

          <button
            onClick={() => setActiveTab("list")}
            className="tw:bg-gray-200 tw:flex tw:items-center tw:text-sm tw:font-semibold tw:text-gray-700 tw:rounded-md tw:px-4 tw:py-2 tw:hover:bg-gray-300 tw:transition"
          >
            <ListCheck className="tw:mr-2 tw:w-4 tw:h-4" /> List
          </button>
        </div>
      </div>
      
    </div>
  );
}

// ====================================================================
// ADD UI
// ====================================================================

function AddUI(props: any) {
  const {
    selectedModules,
    setSelectedModules,
    toggleModule,
    selectedRoleId,
    setSelectedRoleId,
    allowAll,
    read,
    create,
    write,
    del,
    exp,
    setAllowAll,
    setRead,
    setCreate,
    setWrite,
    setDel,
    setExp,
    resetForm,
    modulePanelOpen,
    setModulePanelOpen,
    rolePopover,
    setRolePopover,
    filteredModules,
    moduleSearch,
    setModuleSearch,
    roles,
    onSave, // ✅ passed from parent
  } = props;

  // modules that are NOT selected yet → shown in dropdown card
  const availableModules = filteredModules.filter(
    (m: any) => !selectedModules.some((s: any) => s.module_id === m.module_id)
  );

  return (
    <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
      <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700 tw:mb-5">
        <CardTitle className="tw:text-lg tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
          Create Permission
        </CardTitle>
      </CardHeader>
      <CardContent className="tw:md:p-6 tw:space-y-8 tw:dark:text-gray-100">
        {/* MODULE SELECTOR – screenshot style */}
        <div>
          <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
            Modules
          </Label>

          {/* Selected modules - soft badges, no icons, horizontal scroll */}
          <div className="tw:mt-3">
            {selectedModules.length === 0 ? (
              <div className="tw:border tw:border-dashed tw:border-slate-300 tw:bg-slate-50 tw:dark:bg-gray-700 tw:rounded-xl tw:px-4 tw:py-3 tw:text-xs tw:text-slate-400">
                No modules selected. Use "Add Modules" to assign modules for
                this role.
              </div>
            ) : (
              <div className="tw:flex tw:gap-2 tw:overflow-x-auto tw:py-2 tw:px-1 tw:scrollbar-thin tw:scrollbar-thumb-slate-300 tw:scrollbar-track-transparent">
                {selectedModules.map((mod: any) => (
                  <div
                    key={mod.module_id}
                    className="
            tw:flex tw:items-center tw:gap-2 tw:shrink-0
            tw:bg-slate-100 tw:px-3 tw:py-2 
            tw:border tw:border-slate-200 
            tw:rounded-full tw:min-w-max tw:transition
            hover:tw:bg-slate-200
          "
                  >
                    {/* Module name */}
                    <span className="tw:text-xs tw:font-medium tw:text-slate-700">
                      {mod.module_name}
                    </span>

                    {/* Remove X */}
                    <button
                      type="button"
                      onClick={() => toggleModule(mod)}
                      className="
              tw-w-4 tw-h-4 tw:flex tw:items-center tw:justify-center
              tw:rounded-full tw:bg-white tw:border tw:border-slate-300
              tw:text-slate-400 hover:tw:text-rose-500 hover:tw:border-rose-400
              tw-transition
            "
                    >
                      <X className="tw:w-2.5 tw:h-2.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Toggle panel */}
          <div className="tw:flex tw:items-center tw:justify-between tw:mt-3">
            <button
              type="button"
              onClick={() => setModulePanelOpen(!modulePanelOpen)}
              className="tw:text-xs tw:px-3 tw:py-1.5 tw:bg-blue-50 tw:text-blue-700 tw:rounded-full hover:tw:bg-blue-100 tw-font-medium"
            >
              {modulePanelOpen ? "- Hide module list" : " + Add Modules"}
            </button>
            <span className="tw-text-[11px] tw:text-slate-400">
              {selectedModules.length} selected
            </span>
          </div>

          {/* DROPDOWN CARD – task list style */}
          <AnimatePresence>
            {modulePanelOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                transition={{ duration: 0.2 }}
                className="tw:mt-4 tw:bg-white tw:border tw:border-slate-200 tw:rounded-2xl tw:shadow-md tw:p-4"
              >
                {/* Search pill + Done button */}
                <div className="tw:flex tw:items-center tw:gap-3">
                  <div className="tw:flex-1 tw:flex tw:items-center tw:gap-2 tw:bg-slate-50 tw:border tw:border-slate-200 tw:rounded-full tw:px-4 tw:py-2">
                    <Search className="tw:w-4 tw:h-4 tw:text-slate-400" />
                    <input
                      className="tw:w-full tw:bg-transparent tw:text-xs tw:outline-none"
                      value={moduleSearch}
                      onChange={(e) => setModuleSearch(e.target.value)}
                      placeholder="Search module..."
                    />
                    {moduleSearch && (
                      <button
                        type="button"
                        onClick={() => setModuleSearch("")}
                        className="tw:text-slate-400 hover:tw:text-slate-600"
                      >
                        <X className="tw:w-3.5 tw:h-3.5" />
                      </button>
                    )}
                  </div>

                  <Button
                    type="button"
                    className="tw:px-4 tw:py-2 tw:text-xs tw:rounded-full tw:bg-blue-600 tw:text-white hover:tw:bg-blue-700"
                    onClick={() => setModulePanelOpen(false)}
                  >
                    Done
                  </Button>
                </div>

                {/* Header like "Your Tasks" */}
                <div className="tw:flex tw:items-center tw:justify-between tw:mt-4">
                  <div className="tw:flex tw:items-center tw:gap-2">
                    <div className="tw:w-7 tw:h-7 tw:flex tw:items-center tw:justify-center tw:bg-slate-100 tw:rounded-lg">
                      <ShieldCheck className="tw:w-3.5 tw:h-3.5 tw:text-slate-600" />
                    </div>
                    <span className="tw:text-sm tw:font-semibold tw:text-slate-800">
                      Available Modules
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedModules([])}
                    className="tw:text-[11px] tw:text-rose-500 hover:tw:underline"
                  >
                    Clear All
                  </button>
                </div>

                {/* Task-style list */}
                <div className="tw:mt-3 tw:space-y-2 tw:max-h-56 tw:overflow-y-auto tw:pr-1">
                  {availableModules.length === 0 && (
                    <div className="tw:text-[11px] tw:text-slate-400 tw:px-2 tw:py-3">
                      All modules are already selected.
                    </div>
                  )}

                  {availableModules.map((mod: any) => (
                    <button
                      type="button"
                      key={mod.module_id}
                      onClick={() => toggleModule(mod)}
                      className="tw:w-full tw:flex tw:items-center tw:justify-between tw:px-4 tw:py-3 tw:bg-white tw:border tw:border-slate-200 tw:rounded-xl hover:tw:border-dashed hover:tw:border-blue-400 hover:tw:bg-blue-50/60 tw:text-left tw:transition"
                    >
                      <div className="tw:flex tw:items-center tw:gap-3">
                        {/* Empty checkbox like screenshot */}
                        <div className="tw:w-5 tw:h-5 tw:rounded-[6px] tw:border tw:border-slate-300 tw:bg-white" />

                        <div className="tw:flex tw:flex-col">
                          <div className="tw:flex tw:items-center tw:gap-2">
                            {iconMap[mod.icon]}
                            <span className="tw:text-sm tw:font-medium tw:text-slate-800">
                              {mod.module_name}
                            </span>
                          </div>
                          <span
                            className={`tw-inline-flex tw:text-[10px] tw:px-2 tw:py-0.5 tw:rounded-full tw:mt-1 ${
                              groupColors[mod.group]
                            }`}
                          >
                            {mod.group}
                          </span>
                        </div>
                      </div>

                      {/* subtle add icon */}
                      <span className="tw:text-[11px] tw:text-blue-500 tw-font-medium">
                        Add
                      </span>
                    </button>
                  ))}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* ROLE SELECTOR */}
        <div className="tw:relative">
          <Label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100">
            Role
          </Label>

          <button
            type="button"
            onClick={() => setRolePopover((prev: boolean) => !prev)}
            className="tw:w-full tw:text-xs tw:text-gray-700 tw:dark:text-gray-50 tw:mt-2 tw:border tw:border-gray-300 tw:bg-gray-50 tw:dark:bg-gray-700 tw:rounded-lg tw:px-4 tw:py-3 tw:flex tw:items-center tw:justify-between"
          >
            {selectedRoleId
              ? roles.find((r: any) => String(r.role_id) === selectedRoleId)
                  ?.role_name
              : "Select role"}

            <ChevronDown className="tw:w-4 tw:h-4 tw:text-gray-600 tw:dark:text-gray-50" />
          </button>

          {/* ROLE POPOVER */}
          <AnimatePresence>
            {rolePopover && (
              <motion.div
                initial={{ opacity: 0, y: -5 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -5 }}
                className="tw:absolute tw:mt-2 tw:w-full tw:bg-white tw:dark:bg-gray-500 tw:rounded-lg  tw:shadow-xl tw:z-50"
              >
                {roles.map((r: any) => (
                  <div
                    key={r.role_id}
                    onClick={() => {
                      setSelectedRoleId(String(r.role_id));
                      setRolePopover(false);
                    }}
                    className="tw:px-4 tw:py-2 tw:hover:bg-gray-100 tw:cursor-pointer tw:text-sm"
                  >
                    {r.role_name}
                  </div>
                ))}
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* PERMISSIONS SWITCHES */}
        <div>
          <Label className="tw:text-sm tw:text-gray-700 tw:dark:text-gray-50 tw:font-semibold">
            Permissions
          </Label>

          <div className="tw:grid tw:grid-cols-2 tw:md:grid-cols-3 tw:gap-y-6 tw:gap-x-12 tw:mt-3">
            <SwitchItem
              label="Allow All"
              icon={<Shield className="tw:w-4 tw:h-4" />}
              active={allowAll}
              onClick={() => {
                const v = !allowAll;
                setAllowAll(v);
                if (v) {
                  setRead(true);
                  setCreate(true);
                  setWrite(true);
                  setDel(true);
                  setExp(true);
                }
              }}
            />

            <SwitchItem
              label="Read"
              icon={<Eye className="tw:w-4 tw:h-4" />}
              active={read}
              onClick={() => setRead(!read)}
            />

            <SwitchItem
              label="Create"
              icon={<FolderPlus className="tw:w-4 tw:h-4" />}
              active={create}
              onClick={() => setCreate(!create)}
            />

            <SwitchItem
              label="Write"
              icon={<FileEdit className="tw:w-4 tw:h-4" />}
              active={write}
              onClick={() => setWrite(!write)}
            />

            <SwitchItem
              label="Delete"
              icon={<Trash className="tw:w-4 tw:h-4" />}
              active={del}
              onClick={() => setDel(!del)}
            />

            <SwitchItem
              label="Export"
              icon={<Download className="tw:w-4 tw:h-4" />}
              active={exp}
              onClick={() => setExp(!exp)}
            />
          </div>
        </div>

        {/* ACTION BUTTONS */}
        <div className="tw:flex tw:flex-col tw:md:flex-row  tw:md:items-center tw:justify-between tw:pt-6">
          {/* Validation message */}
          <div className="tw:text-danger tw:text-sm  tw:font-semibold tw:mb-3 tw:md:mb-0">
            {!read && (create || write || del || exp) && (
              <p className="tw:text-red-500 tw:text-xs">
                ⚠️ Read permission is required when enabling Create / Write /
                Delete / Export.
              </p>
            )}
          </div>

          {/* Buttons */}
          <div className="tw:flex tw:gap-3 tw:pb-10 tw:justify-end">
            <Button
              variant="outline"
              onClick={resetForm}
              className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md"
            >
              Reset
            </Button>

            <Button
              className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white"
              onClick={onSave}
            >
              Save
            </Button>
          </div>
        </div>
      </CardContent>
      <div className=" tw:mt-30 tw:mb-0">
           <AppFooter/>
           </div>
           
    </Card>
    
  );
}

// ====================================================================
// Switch item (macOS style toggle)
// ====================================================================

function SwitchItem({
  label,
  icon,
  active,
  onClick,
}: {
  label: string;
  icon: React.ReactElement;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <div
      onClick={onClick}
      className="
        tw:grid tw:grid-cols-[20px_auto_175px]
        tw:items-center tw:gap-2
        tw:p-2 tw:cursor-pointer tw:transition
      "
    >
      {/* Column 1 — ICON */}
      <div className="tw:flex tw:items-center tw:justify-start">{icon}</div>

      {/* Column 2 — LABEL */}
      <span className="tw:text-sm tw:font-medium tw:text-slate-700">
        {label}
      </span>

      {/* Column 3 — TOGGLE */}
      <div
        className={`
          tw:w-8 tw:h-4 tw:rounded-full tw:relative tw:transition-all
          ${active ? "tw:bg-blue-600" : "tw:bg-gray-300"}
        `}
      >
        <div
          className={`
            tw:w-3 tw:h-3 tw:bg-white tw:rounded-full tw:absolute tw:top-[2px] tw:transition-all
            ${active ? "tw:right-[2px]" : "tw:left-[2px]"}
          `}
        />
      </div>
      
    </div>
  );
}

// ====================================================================
// LIST VIEW – Multi Row Edit/Delete INSIDE EXPANDED TABLE (Perfect Match)
// ====================================================================

function PermissionListExpanded({
  roles,
  modules,
  permissions,
  token,
  onPermissionsUpdated,
  setBulkDeleteTargets,
}: {
  roles: any[];
  modules: any[];
  permissions: PermissionRecord[];
  token: string | null;
  onDelete: (p: PermissionRecord) => void;
  onPermissionsUpdated: () => void;
  setBulkDeleteTargets: (rows: PermissionRecord[]) => void;
}) {
  const canUpdate = useCan("User", "write");
  const canDelete = useCan("User", "delete");
  // Build grouped structure by role, each with its permission rows + module_name & role_name
  const groupedByRole = roles.map((role) => {
    const rolePermissions = permissions.filter(
      (p) => p.role_id === role.role_id
    );

    const modulesForRole = rolePermissions.map((perm) => {
      const modObj = modules.find((m: any) => m.module_id === perm.module_id);
      return {
        ...perm,
        module_name: modObj?.module_name ?? "Unknown Module",
        role_name: role.role_name,
      };
    });

    return { ...role, modules: modulesForRole };
  });

  /* 🔥 SEARCH STATE ADDED */
  const [searchText, setSearchText] = useState("");
  const [openRoleId, setOpenRoleId] = useState<number | null>(null);

  const [selectedRows, setSelectedRows] = useState<number[]>([]);
  const [editMode, setEditMode] = useState(false);
  const [editedValues, setEditedValues] = useState<Record<number, any>>({});

  // Row select toggle
  const toggleSelection = (id: number) => {
    setSelectedRows((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    );
  };

  /* FILTER TABLE ROWS */
  const filterRows = (rows: any[]) =>
    rows.filter((r) =>
      r.module_name.toLowerCase().includes(searchText.toLowerCase())
    );

  // Enter edit mode
  const startEditing = () => {
    const initial: Record<number, any> = {};
    selectedRows.forEach((id) => {
      const row = permissions.find((x) => x.permission_id === id);
      if (row) {
        // enrich with module_name / role_name for UI (if needed)
        initial[id] = { ...row };
      }
    });
    setEditedValues(initial);
    setEditMode(true);
  };

  // Cancel editing
  const cancelEdit = () => {
    setEditMode(false);
    setEditedValues({});
  };

  // Save editing → Update API for each edited row
  const saveEdit = async () => {
    try {
      const toUpdate = Object.values(editedValues);
      for (const row of toUpdate) {
        await updatePermission(
          {
            permission_id: row.permission_id,
            module_id: row.module_id,
            role_id: row.role_id,
            allow_all: row.allow_all,
            read: row.read,
            create: row.create,
            write: row.write,
            delete: row.delete,
            export: row.export,
          },
          token,
          false
        );
      }
      await onPermissionsUpdated();
      setEditMode(false);
      setEditedValues({});
      setSelectedRows([]);
      toast.success("Permissions updated successfully");
    } catch (e) {
      console.error(e);
    }
  };

  const toggleField = (rowId: number, field: string) => {
    setEditedValues((prev) => ({
      ...prev,
      [rowId]: { ...prev[rowId], [field]: !prev[rowId][field] },
    }));
  };

  return (
    <div className="tw:space-y-4">
      {groupedByRole.map((role) => (
        <div
          key={role.role_id}
          className="tw:bg-white tw:rounded-2xl tw:border tw:border-slate-200 tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-4 tw:py-3"
        >
          {/* ROLE HEADER */}
          <div
            className="tw:flex tw:items-center tw:justify-between tw:cursor-pointer"
            onClick={() =>
              setOpenRoleId((prev) =>
                prev === role.role_id ? null : role.role_id
              )
            }
          >
            <div>
              <div className="tw:font-medium tw:text-gray-900 tw:dark:text-gray-100 tw:truncate">
                {role.role_name}
              </div>
              <div className="tw:text-gray-700 tw:text-[11px] tw:dark:text-gray-400">
                {role.modules.length} modules assigned
              </div>
            </div>

            <div className="tw:flex tw:items-center tw:gap-3">
              <span className="tw:text-xs tw:px-3 tw:py-1 tw:rounded-full tw:bg-emerald-50 tw:text-emerald-700">
                Active
              </span>

              {openRoleId === role.role_id ? (
                <ChevronUpIcon />
              ) : (
                <ChevronDownIcon />
              )}
            </div>
          </div>

          {/* EXPANDED PANEL */}
          <AnimatePresence initial={false}>
            {openRoleId === role.role_id && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.25 }}
                className="tw:overflow-hidden tw:mt-3"
              >
                <div className="tw:bg-white tw:border tw:border-gray-200 tw:dark:border-gray-700 tw:dark:bg-gray-800 tw:rounded-xl tw:p-4 tw:overflow-x-auto tw:scrollbar-thin">
                  {/* INLINE ACTION BAR (INSIDE CARD) */}
                  <div className="tw:flex tw:items-center tw:justify-between tw:mb-8 tw:space-x-2">
                    {/* Search - (not wired yet, UI only) */}
                    <div>
                      <Input
                        placeholder="Search..."
                        value={searchText}
                        onChange={(e) => setSearchText(e.target.value)}
                        className="tw:flex-1 tw:lg:min-w-[540px] tw:sm:min-w-[300px] tw:h-8 tw:text-sm tw:border tw:border-gray-300 tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-50 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
                      />
                    </div>
                    <div className="tw:flex tw:items-center tw:gap-2">
                      {!editMode && (
                        <>
                          <button
                            disabled={selectedRows.length === 0}
                            onClick={() => {
                              if (!canUpdate) {
                                return toast.warning(
                                  "You don't have permission to Update , enable User permissions."
                                );
                              }
                              startEditing();
                            }}
                            className="tw:bg-blue-600 btn tw:h-8 tw:w-15 tw:flex tw:items-center tw:text-xs tw:text-white tw:dark:text-gray-50 tw:rounded-md tw:px-4 tw:py-2 tw:hover:bg-blue-700 tw:transition"
                          >
                            Edit
                          </button>

                          <button
                            disabled={selectedRows.length === 0}
                            onClick={() => {
                              if (!canDelete) {
                                return toast.warning(
                                  "You don't have permission to Delete, enable user permission."
                                );
                              }
                              const rows = selectedRows
                                .map((id) =>
                                  permissions.find(
                                    (x) => x.permission_id === id
                                  )
                                )
                                .filter(Boolean) as PermissionRecord[];

                              setBulkDeleteTargets(rows);
                            }}
                            className="tw:bg-red-600 btn tw:h-8 tw:w-15 tw:flex tw:items-center tw:text-xs tw:text-white tw:dark:text-gray-50 tw:rounded-md tw:px-3 tw:py-2 tw:hover:bg-red-700 tw:transition"
                          >
                            Delete
                          </button>
                        </>
                      )}

                      {editMode && (
                        <>
                          <Button
                            variant="outline"
                            onClick={cancelEdit}
                            className="tw:h-8 tw:px-4 tw:text-xs btn tw:dark:text-gray-50"
                          >
                            Cancel
                          </Button>

                          <button
                            onClick={saveEdit}
                            className="tw:h-8 tw:px-6 tw:text-xs tw:text-white tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-blue-700 tw:transition tw:bg-blue-600 tw:dark:hover:bg-gray-800"
                          >
                            Update
                          </button>
                        </>
                      )}
                    </div>
                  </div>

                  {/* TABLE HEADER */}
                  <div
                    className="tw:min-w-[720px] tw:grid tw:grid-cols-[40px_1.2fr_repeat(6,0.6fr)]
                    tw:text-[12px] tw:font-semibold tw:border-b tw:pb-2 tw:mb-1"
                  >
                    <div>
                      <input
                        type="checkbox"
                        className="tw:w-4 tw:h-4 tw:accent-blue-600"
                        // Select all in this role group (optional feature)
                        onChange={(e) => {
                          const checked = e.target.checked;
                          if (checked) {
                            const ids = role.modules.map(
                              (m: any) => m.permission_id
                            );
                            setSelectedRows((prev) => [
                              ...new Set([...prev, ...ids]),
                            ]);
                          } else {
                            const ids = new Set(
                              role.modules.map((m: any) => m.permission_id)
                            );
                            setSelectedRows((prev) =>
                              prev.filter((id) => !ids.has(id))
                            );
                          }
                        }}
                      />
                    </div>
                    <div className="tw:text-left tw:dark:text-gray-300">
                      Module
                    </div>
                    <div className="tw:text-center tw:dark:text-gray-300">
                      Allow All
                    </div>
                    <div className="tw:text-center tw:dark:text-gray-300">
                      Read
                    </div>
                    <div className="tw:text-center tw:dark:text-gray-300">
                      Create
                    </div>
                    <div className="tw:text-center tw:dark:text-gray-300">
                      Write
                    </div>
                    <div className="tw:text-center tw:dark:text-gray-300">
                      Delete
                    </div>
                    <div className="tw:text-center tw:dark:text-gray-300">
                      Export
                    </div>
                  </div>

                  {/* TABLE ROWS */}
                  {filterRows(role.modules).map((mod: any) => {
                    const isSelected = selectedRows.includes(mod.permission_id);
                    const isEditing = editMode && isSelected;
                    const row = isEditing
                      ? editedValues[mod.permission_id]
                      : mod;

                    return (
                      <div
                        key={mod.permission_id}
                        className="tw:min-w-[720px] tw:grid tw:grid-cols-[40px_1.2fr_repeat(6,0.6fr)]
                   tw:items-center tw:py-2"
                      >
                        {/* checkbox */}
                        <div className="tw:pl-0">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelection(mod.permission_id)}
                            className="tw:w-4 tw:h-4 tw:accent-blue-600"
                          />
                        </div>

                        {/* module name */}
                        <div className="tw:text-[13px] tw:text-gray-700 tw:dark:text-gray-300 tw:font-medium tw:-ml-0">
                          {mod.module_name}
                        </div>

                        {/* permissions */}
                        {[
                          "allow_all",
                          "read",
                          "create",
                          "write",
                          "delete",
                          "export",
                        ].map((field) => (
                          <div
                            key={field}
                            className="tw:flex tw:justify-center tw:text-center"
                          >
                            {isEditing ? (
                              <input
                                type="checkbox"
                                checked={!!row[field]}
                                onChange={() =>
                                  toggleField(mod.permission_id, field)
                                }
                                className="tw:w-4 tw:h-4 tw:accent-blue-600"
                              />
                            ) : (
                              <PermissionTickCell value={!!row[field]} />
                            )}
                          </div>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      ))}
    </div>
  );
}

function PermissionTickCell({ value }: { value: boolean }) {
  return (
    <div className="tw:flex tw:justify-center">
      {value ? (
        <span className="tw:inline-flex tw:items-center tw:justify-center tw:w-5 tw:h-5 tw:rounded-full tw:bg-emerald-500/90 tw:text-[11px] tw:text-white">
          ✓
        </span>
      ) : (
        <span className="tw:inline-flex tw:items-center tw:justify-center tw:w-5 tw:h-5 tw:rounded-full tw:bg-slate-200 tw:text-[11px] tw:text-slate-400">
          –
        </span>
      )}
    </div>
  );
}

function ChevronDownIcon() {
  return (
    <ChevronDown className="tw:w-4 tw:h-4 tw:text-slate-500 tw:shrink-0" />
  );
}

function ChevronUpIcon() {
  return (
    <ChevronDown className="tw:w-4 tw:h-4 tw:text-blue-500 tw:rotate-180 tw:shrink-0" />
  );
}

// ====================================================================
// DELETE MODAL
// ====================================================================

function BulkDeleteModal({
  targets,
  onClose,
  onConfirm,
}: {
  targets: PermissionRecord[];
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!targets || targets.length === 0) return null;

  return (
    <motion.div
      className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="tw:max-w-sm tw:w-full"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
          <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
            <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
            <h2 className="tw:text-lg tw:font-semibold tw:dark:tw:text-gray-100">
              Confirm Delete{" "}
            </h2>

            <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
              Are you sure you want to delete ?
            </p>

            <div className="tw:flex tw:gap-3 tw:mt-4">
              <button
                className="btn btn-primary tw:border tw:border-gray-300 hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700 tw:px-4 tw:py-2 tw:rounded-md"
                onClick={onClose}
              >
                Cancel
              </button>

              <Button
                variant="destructive"
                className="btn btn-danger tw:ms-2 tw:px-4 tw:py-2 tw:rounded-md"
                onClick={onConfirm}
              >
                Delete
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}

function DeleteModal({
  target,
  onClose,
  onConfirm,
}: {
  target: PermissionRecord | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  if (!target) return null;

  return (
    <motion.div
      className="tw:fixed tw:inset-0 tw:flex tw:items-center tw:justify-center tw:z-50 tw:backdrop-blur-sm"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        className="tw:max-w-sm tw:w-full"
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        exit={{ scale: 0.8, opacity: 0 }}
        transition={{ duration: 0.2 }}
      >
        <Card className="tw:rounded-xl tw:shadow-2xl tw:border tw:border-gray-300 tw:overflow-hidden tw:bg-white tw:dark:bg-gray-900 tw:p-6 tw:text-center">
          <div className="tw:flex tw:flex-col tw:items-center tw:gap-4">
            <AlertTriangle className="tw:h-12 tw:w-12 tw:text-red-500" />
            <h2 className="tw:text-lg tw:font-semibold tw:dark:tw:text-gray-100">
              Confirm Delete{" "}
            </h2>

            <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
              Are you sure you want to delete ?
            </p>

            <div className="tw:flex tw:gap-3 tw:mt-4">
              <button
                className="btn btn-primary tw:border tw:border-gray-300 hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700 tw:px-4 tw:py-2 tw:rounded-md"
                onClick={onClose}
              >
                Cancel
              </button>

              <Button
                variant="destructive"
                className="btn btn-danger tw:ms-2 tw:px-4 tw:py-2 tw:rounded-md"
                onClick={onConfirm}
              >
                Delete
              </Button>
            </div>
          </div>
        </Card>
      </motion.div>
    </motion.div>
  );
}
