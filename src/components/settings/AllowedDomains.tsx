import { useState, useEffect } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { toast } from "sonner";
import { Link } from "react-router-dom";
import {
  Trash2,
  Globe,
  Edit2,
  Check,
  X,
  AlertTriangle,
  CirclePlus,
  ArrowLeft,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  createAllowedDomain,
  deleteAllowedDomain,
  getAllAllowedDomains,
  updateAllowedDomain,
  type AllowedDomainRecord,
} from "../../api/allowedDomains";
import { useAuthToken } from "../../core/data/redux/hooks";
import AppFooter from "../ui/AppFooter";
import { CustomCheckbox } from "../ui/checkbox";
import { useNavigate } from "react-router-dom";
import { useCan } from "../../core/data/permission/useCan";

export function AllowedDomains() {
  const navigate = useNavigate();
  const [domains, setDomains] = useState<AllowedDomainRecord[]>([]);
  const [newDomain, setNewDomain] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [isFetching, setIsFetching] = useState(true);

  // Permission Check
  const canCreate = useCan("Settings", "create");
  const canUpdate = useCan("Settings", "write");
  const canDelete = useCan("Settings", "delete");

  // Inline Edit State
  const [editingId, setEditingId] = useState<number | null>(null);
  const [editName, setEditName] = useState("");
  const [editActive, setEditActive] = useState(false);
  const [isUpdateLoading, setIsUpdateLoading] = useState(false);

  // Delete Modal State
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    id: number | null;
  }>({
    open: false,
    id: null,
  });

  const token = useAuthToken();

  const fetchDomains = async () => {
    if (!token) return;
    try {
      setIsFetching(true);
      const data = await getAllAllowedDomains(token);
      setDomains(data);
    } catch (error) {
      console.error("Failed to fetch allowed domains", error);
    } finally {
      setIsFetching(false);
    }
  };

  useEffect(() => {
    fetchDomains();
  }, [token]);

  const handleAddDomain = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canCreate) {
      toast.warning("You do not have permission to create allowed domains");
      return;
    }
    if (!newDomain.trim()) {
      toast.error("Please enter a domain name");
      return;
    }
    // Basic validation
    if (!newDomain.includes(".") || newDomain.length < 3) {
      toast.error("Please enter a valid domain name (e.g., example.com)");
      return;
    }

    setIsLoading(true);
    try {
      await createAllowedDomain({ domain_name: newDomain.trim() }, token);
      setNewDomain("");
      await fetchDomains(); // Refresh list
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
    }
  };

  const handleDeleteClick = (id: number) => {
    setDeleteModal({ open: true, id });
  };

  const confirmDelete = async () => {
    if (!deleteModal.id) return;

    setIsLoading(true);
    setDeleteModal({ ...deleteModal, open: false });
    try {
      await deleteAllowedDomain(deleteModal.id, token);
      await fetchDomains(); // Refresh list
    } catch (error) {
      console.error(error);
    } finally {
      setIsLoading(false);
      setDeleteModal({ open: false, id: null });
    }
  };

  const startEditing = (domain: AllowedDomainRecord) => {
    setEditingId(domain.domain_id);
    setEditName(domain.domain_name);
    setEditActive(domain.is_active);
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName("");
    setEditActive(false);
  };

  const saveEdit = async () => {
    if (!editingId) return;

    if (!editName.trim()) {
      toast.error("Domain name cannot be empty");
      return;
    }

    setIsUpdateLoading(true);
    try {
      const payload = {
        domain_name: editName.trim(),
        is_active: editActive,
      };

      await updateAllowedDomain(editingId, payload, token);

      setEditingId(null);
      await fetchDomains();
    } catch (error) {
      console.error("UI Update Error:", error);
      toast.error("Failed to update domain");
    } finally {
      setIsUpdateLoading(false);
    }
  };

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
        <div className="tw:pb-2 tw:mb-4">
          <div className="tw:flex tw:justify-between tw:items-center">
            <div>
              <h5 className="tw:font-semibold font-outfit tw:text-indigo-700/90 tw:dark:text-indigo-100">
                Allowed Domains
              </h5>
              <p className="tw:flex tw:items-center tw:gap-1 tw:mt-1">
                <Link
                  to="/dashboard"
                  className="tw:text-xs tw:cursor-pointer tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:hover:text-indigo-600"
                >
                  Dashboard
                </Link>
                <span className="tw:text-xs tw:text-gray-400"> /</span>
                <span className="tw:text-xs tw:text-gray-400 tw:dark:text-white tw:font-semibold">
                  Allowed Domains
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
        </div>

        <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:p-6">
          <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700 tw:flex tw:flex-row tw:items-center tw:justify-between">
            <div className="tw:flex tw:items-center tw:gap-2 tw:mb-6">
              <Globe className="tw:w-5 tw:h-5 tw:text-indigo-500" />
              <CardTitle className="tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100">
                Manage Approved Email Domains
              </CardTitle>
            </div>
          </CardHeader>

          <CardContent className="tw:pt-6 tw:space-y-6">
            {/* Add Domain Form - Redesigned */}
            <div className="tw:rounded-lg tw:border tw:border-gray-200 tw:bg-gray-50 tw:p-4 tw:dark:border-gray-800 tw:dark:bg-gray-900">
              <form
                onSubmit={handleAddDomain}
                className="tw:flex tw:flex-col tw:sm:flex-row tw:items-stretch tw:sm:items-center tw:gap-3"
              >
                <div className="tw:flex-1">
                  <Input
                    id="domainName"
                    value={newDomain}
                    onChange={(e) => setNewDomain(e.target.value)}
                    placeholder="Enter domain (e.g. google.com)"
                    className="tw:lg:w-md tw:w-full tw:bg-white tw:dark:bg-gray-800 tw:dark:border-gray-500 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:rounded-md"
                    disabled={isLoading}
                  />
                </div>
                <Button
                  type="submit"
                  className="tw:bg-indigo-600 tw:hover:bg-indigo-700 tw:text-white tw:shrink-0 tw:rounded-md tw:flex tw:justify-center tw:items-center tw:disabled:cursor-not-allowed tw:hover:disabled:opacity-50"
                  disabled={isLoading || !newDomain.trim() || !canCreate}
                >
                  <CirclePlus className="tw:w-4 tw:h-4 tw:mr-2" />
                  Add Domain
                </Button>
              </form>
              <p className="tw:text-xs tw:text-gray-500 tw:dark:text-gray-300/60 tw:mt-2 tw:ml-1">
                <span className="text-danger">*</span> Only emails from these
                domains will be allowed to register/login.
              </p>
            </div>

            {/* Domain List */}
            <div className="tw:space-y-4">
              <h3 className="tw:text-sm tw:font-semibold tw:text-gray-500 tw:uppercase tw:tracking-wider">
                Total Domains ({domains.length})
              </h3>

              {isFetching ? (
                <div className="tw:space-y-2">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="tw:h-12 tw:bg-gray-100 tw:dark:bg-gray-800 tw:animate-pulse tw:rounded-md"
                    />
                  ))}
                </div>
              ) : domains.length === 0 ? (
                <div className="tw:text-center tw:py-8 tw:text-gray-500">
                  No allowed domains found. Add one above.
                </div>
              ) : (
                /* ========== SCROLLABLE LIST - MAX 4 VISIBLE ========== */
                <div className="tw:max-h-96 tw:overflow-y-auto tw:pr-2 tw:scrollbar-thin tw:scrollbar-track-gray-100 tw:scrollbar-thumb-indigo-400 tw:scrollbar-w-2 tw:scrollbar-thumb-rounded hide-scrollbar">
                  <div className="tw:grid tw:gap-2">
                    {domains.map((domain) => (
                      <div
                        key={domain.domain_id}
                        className="tw:flex tw:items-center tw:justify-between tw:p-3 tw:bg-white tw:dark:bg-gray-800 tw:border tw:border-gray-100 tw:dark:border-gray-700 tw:rounded-md tw:hover:border-indigo-200 tw:transition-colors tw:shadow-sm"
                      >
                        {/* === YOUR EXISTING CARD CONTENT (UNCHANGED) === */}
                        <div className="tw:flex tw:items-center tw:gap-3 tw:flex-1">
                          <div className="tw:w-8 tw:h-8 tw:rounded-full tw:bg-indigo-50 tw:dark:bg-indigo-900/20 tw:flex tw:items-center tw:justify-center">
                            <span className="tw:text-indigo-600 tw:text-xs tw:font-bold">
                              {domain.domain_name.charAt(0).toUpperCase()}
                            </span>
                          </div>
                          <div className="tw:flex-1">
                            {editingId === domain.domain_id ? (
                              <div className="tw:flex tw:items-center tw:gap-4">
                                <Input
                                  value={editName}
                                  onChange={(e) => setEditName(e.target.value)}
                                  className="tw:h-8 tw:text-sm tw:max-w-[250px] tw:bg-white tw:dark:bg-gray-800 tw:dark:border-gray-500 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:rounded-md tw:text-gray-700 tw:dark:text-gray-300"
                                />
                                <div className="tw:flex tw:items-center tw:gap-2">
                                  <Label
                                    htmlFor={`active-${domain.domain_id}`}
                                    className="tw:text-xs tw:text-gray-700 tw:dark:text-gray-300"
                                  >
                                    Active
                                  </Label>
                                  <CustomCheckbox
                                    id={`active-${domain.domain_id}`}
                                    checked={editActive}
                                    onCheckedChange={setEditActive}
                                    className="tw:scale-75"
                                  />
                                </div>
                              </div>
                            ) : (
                              <div className="tw:flex tw:items-center tw:gap-2">
                                <p className="tw:font-medium tw:text-gray-700 tw:dark:text-gray-100">
                                  {domain.domain_name}
                                </p>
                                <span
                                  className={`tw:text-[10px] tw:px-1.5 tw:py-0.5 tw:rounded-full ${
                                    domain.is_active
                                      ? "tw:bg-green-100 tw:text-green-700"
                                      : "tw:bg-red-100 tw:text-red-700"
                                  }`}
                                >
                                  {domain.is_active ? "Active" : "Inactive"}
                                </span>
                              </div>
                            )}

                            {!editingId && (
                              <p className="tw:text-xs tw:text-gray-400">
                                Added{" "}
                                {new Date(
                                  domain.created_at
                                ).toLocaleDateString()}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="tw:flex tw:items-center tw:gap-2">
                          {editingId === domain.domain_id ? (
                            <>
                              <button
                                title="Save"
                                onClick={saveEdit}
                                disabled={isUpdateLoading}
                                className="tw:text-green-500 tw:cursor-pointer hover:tw:bg-green-50 tw:p-1 tw:rounded"
                              >
                                <Check className="tw:w-4 tw:h-4" />
                              </button>
                              <button
                                title="Cancel"
                                onClick={cancelEdit}
                                disabled={isUpdateLoading}
                                className="tw:text-red-500 tw:cursor-pointer hover:tw:bg-red-50 tw:p-1 tw:rounded"
                              >
                                <X className="tw:w-4 tw:h-4" />
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                title="Edit"
                                onClick={() => {
                                  if (!canUpdate) {
                                    toast.warning(
                                      "You do not have permission to update allowed domains"
                                    );
                                    return;
                                  }
                                  startEditing(domain);
                                }}
                                disabled={!canUpdate}
                                className="tw:text-gray-600 hover:tw:text-indigo-600 tw:p-1 tw:rounded hover:tw:bg-indigo-50 tw:hover:disabled:opacity-50  tw:disabled:cursor-not-allowed"
                              >
                                <Edit2 className="tw:w-4 tw:h-4" />
                              </button>
                              <button
                                title="Delete"
                                onClick={() => {
                                  if (!canDelete) {
                                    toast.warning(
                                      "You do not have permission to delete allowed domains"
                                    );
                                    return;
                                  }
                                  handleDeleteClick(domain.domain_id);
                                }}
                                disabled={isLoading || !canDelete}
                                className="tw:text-red-600 hover:tw:bg-red-50 tw:p-1 tw:rounded  tw:hover:disabled:opacity-50 tw:disabled:cursor-not-allowed"
                              >
                                <Trash2 className="tw:w-4 tw:h-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
                /* ========== END OF SCROLLABLE LIST */
              )}
            </div>
          </CardContent>
        </Card>

        <div className="tw:mt-10">
          <AppFooter />
        </div>

        {/* Custom Delete Confirmation Modal */}
        <AnimatePresence>
          {deleteModal.open && (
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
                      Delete Domain
                    </h2>
                    <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                      Are you sure you want to delete this domain? This action
                      cannot be undone.
                    </p>
                    <div className="tw:flex tw:gap-3 tw:mt-4">
                      <button
                        onClick={() =>
                          setDeleteModal({ open: false, id: null })
                        }
                        className="btn btn-primary tw:border tw:border-gray-300 hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700 tw:px-4 tw:py-2 tw:rounded-md"
                      >
                        Cancel
                      </button>
                      <Button
                        variant="destructive"
                        onClick={confirmDelete}
                        className="btn btn-danger tw:ms-2 tw:px-4 tw:py-2 tw:rounded-md"
                      >
                        Delete
                      </Button>
                    </div>
                  </div>
                </Card>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
