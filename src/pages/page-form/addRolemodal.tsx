import { useState, useEffect } from "react";
import { X, Pencil, Trash2 } from "lucide-react";
import { Button } from "../../components/ui/button";
import { AnimatePresence, motion } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { Card } from "../../components/ui/card";
import {
  createRole,
  getAllRoles,
  updateRole,
  deleteRole,
  type RoleRecord,
} from "../../api/roles"; // ✅ Import your role.ts file
import { toast } from "sonner";
import { useAuthToken } from "../../core/data/redux/hooks";
import AppFooter from "../../components/ui/AppFooter";

interface AddRoleModalProps {
  showRoleModal: boolean;
  setShowRoleModal: (show: boolean) => void;
}

export default function AddRoleModal({
  showRoleModal,
  setShowRoleModal,
}: AddRoleModalProps) {
  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [newRole, setNewRole] = useState({ role_name: "", Status: "Active" });
  const [editingRole, setEditingRole] = useState<RoleRecord | null>(null);
  const [deleteModal, setDeleteModal] = useState({ open: false, id: 0 });
  const token = useAuthToken();

  // ✅ Fetch all roles from backend
  const fetchRoles = async () => {
    try {
      const response = await getAllRoles(token);
      setRoles(response.roles);
    } catch (error: any) {}
  };

  useEffect(() => {
    if (showRoleModal) fetchRoles();
  }, [showRoleModal]);

  // ✅ Add / Update role
  const handleAddRole = async () => {
    if (!newRole.role_name) {
      toast.error("Please enter a role name");
      return;
    }

    try {
      if (editingRole) {
        await updateRole(
          {
            role_id: editingRole.role_id,
            role_name: newRole.role_name,
            Status: newRole.Status as "Active" | "Inactive" | "string",
          },
          token
        );
      } else {
        await createRole(
          {
            role_name: newRole.role_name,
            Status: newRole.Status as "Active" | "Inactive" | "string",
          },
          token
        );
      }

      handleResetRoleForm();
      fetchRoles();
    } catch (error: any) {}
  };

  // ✅ Edit Role
  const handleEditRole = (role: RoleRecord) => {
    setEditingRole(role);
    setNewRole({ role_name: role.role_name, Status: role.Status });
  };

  const openDeleteModal = (id: number) => {
    setDeleteModal({ open: true, id });
  };

  const cancelDelete = () => {
    setDeleteModal({ open: false, id: 0 });
  };

  const confirmDelete = async () => {
    if (!deleteModal.id) return;
    try {
      await deleteRole(deleteModal.id, token);
      fetchRoles();
     
    } catch {
      console.error("Failed to delete role");
    } finally {
      cancelDelete();
    }
  };

  const handleResetRoleForm = () => {
    setNewRole({ role_name: "", Status: "Active" });
    setEditingRole(null);
  };

  const handleStatusChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setNewRole({ ...newRole, Status: e.target.value });
  };

  if (!showRoleModal) return null;

  return (
    <div className="tw:fixed tw:inset-0 tw:bg-black/50 tw:flex tw:items-center tw:justify-center tw:z-50 tw:p-4">
      <div className="tw:bg-white tw:dark:bg-gray-900 tw:lg:w-[800px] tw:w-full tw:m-5 tw:lg:h-[350px] tw:h-3/4 tw:rounded-xl tw:shadow-2xl tw:flex tw:lg:flex-col">
        <div className="tw:lg:flex tw:flex-1 tw:overflow-hidden">
          {/* Left Section */}
          <div className="tw:lg:w-1/2 tw:w-full tw:p-6 tw:flex tw:flex-col tw:space-y-4 tw:border-r tw:border-gray-200">
            <div className="tw:flex tw:gap-4">
              <h3 className="tw:text-lg tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
                {editingRole ? "Edit Role" : "Create Role"}
              </h3>
              <div className="tw:ml-auto ">
                <button
                  onClick={() => {
                    setShowRoleModal(false);
                    handleResetRoleForm();
                  }}
                  title="Close"
                  className="tw:text-gray-400 tw:hover:text-gray-600 tw:transition-colors tw:md:hidden tw:flex "
                >
                  <X className="tw:w-5 tw:h-5" />
                </button>
              </div>
            </div>
            <div>
              <label className="tw:block tw:text-sm tw:font-medium tw:text-gray-700 tw:mb-2 tw:dark:text-gray-100">
                Role Name <span className="text-danger">*</span>
              </label>
              <input
                type="text"
                className="tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:border-transparent"
                placeholder="Enter role name"
                value={newRole.role_name}
                onChange={(e) =>
                  setNewRole({ ...newRole, role_name: e.target.value })
                }
              />
            </div>

            {/* Status Dropdown */}
            <div>
              <label className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100 tw:block">
                Status <span className="text-danger">*</span>
              </label>
              <select
                id="Status"
                name="Status"
                className="tw:mt-2 tw:h-9 tw:w-full tw:text-xs tw:border tw:border-gray-300 tw:rounded-lg tw:px-2 tw:focus:ring-2 tw:focus:ring-blue-500 tw:focus:border-blue-500 tw:bg-white tw:dark:bg-gray-800"
                value={newRole.Status}
                onChange={handleStatusChange}
                required
              >
                <option value="">-- Select --</option>
                <option value="Active">Active</option>
                <option value="Inactive">Inactive</option>
              </select>
            </div>

            <div className="tw:flex tw:justify-end tw:gap-3 tw:mt-auto">
              <Button
                type="button"
                variant="outline"
                onClick={handleResetRoleForm}
                className="tw:lg:h-9 tw:h-8  tw:px-6 tw:lg:text-sm tw:text-xs tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
              >
                Reset
              </Button>
              <Button
                type="button"
                disabled={!newRole.role_name}
                onClick={handleAddRole}
                className="tw:lg:h-9 tw:h-8   tw:px-6 tw:lg:text-sm tw:text-xs tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all tw:disabled:bg-gray-400 tw:disabled:cursor-not-allowed"
              >
                <span className="tw:block tw:md:hidden">
                  {editingRole ? "Update" : "Save"}
                </span>

                {/* Full text (MD and above) */}
                <span className="tw:hidden tw:md:block">
                  {editingRole ? "Update Role" : "Save Role"}
                </span>
              </Button>
            </div>
          </div>

          {/* Right Section */}
          <div className="tw:lg:w-1/2 tw:w-full tw:p-6 tw:flex tw:flex-col tw:space-y-4">
            <div className="tw:flex tw:gap-4">
              <h3 className="tw:text-lg tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
                Existing Roles
              </h3>
              <div className="tw:ml-auto  ">
                <button
                  title="Close"
                  onClick={() => {
                    setShowRoleModal(false);
                    handleResetRoleForm();
                  }}
                  className="tw:text-gray-400 tw:hover:text-gray-600 tw:transition-colors tw:hidden tw:md:flex "
                >
                  <X className="tw:w-5 tw:h-5" />
                </button>
              </div>
            </div>

            {roles.length === 0 ? (
              <p className="tw:text-gray-500">No roles available.</p>
            ) : (
              <div className="tw:flex-1 tw:overflow-y-auto tw:space-y-2  tw:max-h-[calc(4*4rem)]  hide-scrollbar">
                {roles.map((role) => (
                  <div
                    key={role.role_id}
                    className="tw:group tw:flex tw:items-center tw:justify-between tw:p-2 tw:bg-gray-100 tw:dark:bg-gray-800 tw:rounded-lg tw:hover:bg-gray-300 tw:dark:hover:bg-white tw:hover:text-gray-900"
                  >
                    <div>
                      <p className="tw:text-sm tw:font-medium tw:text-gray-800 tw:dark:text-gray-100 tw:group-hover:text-gray-900 tw:dark:group-hover:text-black-950">
                        {role.role_name}
                      </p>
                      <p
                        className={`tw:text-xs ${
                          role.Status === "Active"
                            ? "tw:text-green-600"
                            : "tw:text-red-600"
                        }`}
                      >
                        {role.Status}
                      </p>
                    </div>
                    <div className="tw:flex tw:gap-2">
                      <button
                        className="tw:text-gray-600 tw:dark:text-gray-100 tw:group-hover:text-gray-900 tw:dark:group-hover:text-black-950"
                        onClick={() => handleEditRole(role)}
                      >
                        <Pencil className="tw:h-3 tw:w-4" />
                      </button>
                      <button
                        className="tw:text-red-600 tw:dark:text-red-400 tw:group-hover:text-red-800"
                        onClick={() => openDeleteModal(role.role_id)}
                      >
                        <Trash2 className="tw:h-3 tw:w-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
      {/* Delete Confirmation Modal */}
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
                    Delete Role
                  </h2>
                  <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                    Are you sure you want to delete this role? Because this
                  </p>
                  <div className="tw:flex tw:gap-3 tw:mt-4">
                    <button
                      onClick={cancelDelete}
                      className="tw:border tw:border-gray-300 hover:tw:bg-gray-200 tw:dark:tw:bg-gray-800 tw:dark:tw:text-gray-100 tw:dark:hover:tw:bg-gray-700 tw:px-4 tw:py-2 tw:rounded-md"
                    >
                      Cancel
                    </button>
                    <Button
                      variant="destructive"
                      onClick={confirmDelete}
                      className="tw:ms-2 btn btn-danger tw:px-4 tw:py-2 tw:rounded-md"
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
  );
}
