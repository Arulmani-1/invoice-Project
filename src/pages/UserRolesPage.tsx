import { useState, useEffect, useRef } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  X,
  UserRoundPlus,
  UserRoundCog,
  ChevronRight,
  ChevronLeft,
  Upload,
  ShieldCheck,
  EyeOff,
  Eye,
} from "lucide-react";
import { motion } from "framer-motion";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import { Button } from "../components/ui/button";
import { Input } from "../components/ui/input";
import AddRoleModal from "./page-form/addRolemodal";
import { getAllRoles, type RoleRecord } from "../api/roles";
import {
  getUsers,
  updateUser,
  deleteUser,
  type UserRecord,
  addUser,
  getUserProfileImage,
} from "../api/addUser";
import { toast } from "sonner";
import { useAuthToken } from "../core/data/redux/hooks";
import { AnimatePresence } from "framer-motion";
import { AlertTriangle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import BarsLoader from "../components/ui/barloader";
import { useCan } from "../core/data/permission/useCan";
import { AppFooter } from "../components/ui/AppFooter";

export default function UserRolesPage() {
  const navigate = useNavigate();
  // 🔐 Permission checks for Clients module
  const canCreate = useCan("User", "create");
  const canUpdate = useCan("User", "write");
  const canDelete = useCan("User", "delete");

  const [roles, setRoles] = useState<RoleRecord[]>([]);
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [totalUsers, setTotalUsers] = useState(0);
  const [loading, setLoading] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [editingUser, setEditingUser] = useState<UserRecord | null>(null);
  const [newUser, setNewUser] = useState({
    username: "",
    email: "",
    phone_no: "",
    password: "",
    role_id: 0,
    profile: null as File | null,
  });
  const [showPassword, setShowPassword] = useState(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showRoleModal, setShowRoleModal] = useState(false);
  const token = useAuthToken();
  const [deleteModal, setDeleteModal] = useState({ open: false, id: 0 });

  // ---------- Pagination ----------
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const pageSizeOptions = [10, 25, 50, 75, 100];
  // barloader
  const [colSpan, setColSpan] = useState(6);

  // ---------- File upload helpers ----------
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [dragActive, setDragActive] = useState(false);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [userImages, setUserImages] = useState<Record<number, string>>({});

  // Tailwind breakpoints:
  // sm: ≥640px
  // md: ≥768px
  // lg: ≥1024px
  useEffect(() => {
    const updateColSpan = () => {
      if (window.innerWidth >= 1024) {
        setColSpan(6); // lg
      } else if (window.innerWidth >= 768) {
        setColSpan(6); // md
      } else {
        setColSpan(5); // sm
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  const handleFileChange = (file: File | null) => {
    if (!file) {
      setNewUser((u) => ({ ...u, profile: null }));
      setPreviewUrl(null);
      return;
    }

    // validation
    const validTypes = ["image/jpeg", "image/png"];
    if (!validTypes.includes(file.type)) {
      toast.error("Only .jpg, .png,  files are allowed");
      return;
    }
    if (file.size > 1 * 1024 * 1024) {
      toast.error("File size must be ≤ 1 MB");
      return;
    }

    setNewUser((u) => ({ ...u, profile: file }));
    const url = URL.createObjectURL(file);
    setPreviewUrl(url);
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(false);
    const file = e.dataTransfer.files[0];
    handleFileChange(file ?? null);
  };

  const handleDragOver = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setDragActive(true);
  };

  const handleDragLeave = () => setDragActive(false);

  // ---------- Fetch users ----------
  const fetchUsers = async (page: number, limit: number) => {
    try {
      setLoading(true);
      const skip = (page - 1) * limit;

      // ✅ 1. Fetch user list
      const response = await getUsers(token, skip, limit);
      setUsers(response.users || response);
      setTotalUsers(response.total || response.users?.length || 0);

      // ✅ 2. Fetch each user's profile image (securely with token)
      const imagePromises = (response.users || response).map(
        async (user: UserRecord) => {
          try {
            if (user.profile) {
              const imgUrl = await getUserProfileImage(user.user_id, token);
              return { id: user.user_id, url: imgUrl };
            }
            return null;
          } catch {
            return null;
          }
        }
      );

      const imageResults = await Promise.all(imagePromises);
      const imageMap: Record<number, string> = {};
      imageResults.forEach((res) => {
        if (res) imageMap[res.id] = res.url;
      });
      setUserImages(imageMap);
    } catch (err) {
      console.error("Failed to fetch users");
      setUsers([]);
      setTotalUsers(0);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchUsers(currentPage, itemsPerPage);
  }, [currentPage, itemsPerPage, token]);

  // ---------- Fetch roles when modals open ----------
  useEffect(() => {
    if (showModal || showEditModal) {
      const fetchRoles = async () => {
        try {
          const data = await getAllRoles(token);
          setRoles(data.roles);
        } catch {
          console.error("Failed to fetch roles");
        }
      };
      fetchRoles();
    }
  }, [showModal, showEditModal, token]);

  // ---------- Add User ----------
  const handleInvite = async () => {
    if (!newUser.username || !newUser.email || !newUser.password) {
      toast.warning("Please fill all required fields");
      return;
    }
    try {
      await addUser(
        {
          username: newUser.username,
          email: newUser.email,
          phone_no: newUser.phone_no || null,
          password: newUser.password,
          role_id: newUser.role_id || null,
          profile: newUser.profile,
        },
        token
      );
      setShowModal(false);
      resetAddForm();
      fetchUsers(currentPage, itemsPerPage);
    } catch {
      console.error("Failed to add user");
    }
  };

  const resetAddForm = () => {
    setNewUser({
      username: "",
      email: "",
      phone_no: "",
      password: "",
      role_id: 0,
      profile: null,
    });
    setPreviewUrl(null);
  };

  // ---------- Edit ----------
  const handleEdit = (user: UserRecord) => {
    if (!canUpdate) {
      return toast.warning("You don't have permission to Edit User");
    }
    setEditingUser({
      ...user,
      role_id: (user as any).role_id ?? (user.role as any)?.role_id ?? 0,
    });
    setShowEditModal(true);
  };

  const handleUpdateUser = async () => {
    if (!editingUser?.username || !editingUser?.email) {
      toast.warning("Please fill all fields");
      return;
    }
    try {
      await updateUser(
        {
          user_id: editingUser.user_id,
          username: editingUser.username,
          email: editingUser.email,
          phone_no: editingUser.phone_no,
          role_id: editingUser.role_id,
        },
        token
      );
      setShowEditModal(false);
      setEditingUser(null);
      fetchUsers(currentPage, itemsPerPage);
    } catch {
      console.error("Failed to update user");
    }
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
      await deleteUser(deleteModal.id, token);
      fetchUsers(currentPage, itemsPerPage);
      setTotalUsers((prev) => prev - 1);
    } catch {
      console.error("Failed to delete user");
    } finally {
      cancelDelete();
    }
  };

  const handleCloseEditModal = () => {
    setShowEditModal(false);
    setEditingUser(null);
  };

  const handleCloseAddModal = () => {
    setShowModal(false);
    resetAddForm();
  };

  const getRoleBadgeClass = (role: string) => {
    switch (role.toLowerCase()) {
      case "admin":
        return "tw:text-red-800";
      case "manager":
        return "tw:text-primary";
      default:
         return "tw:text-green-600";
    }
  };

  // ---------- Client-side search ----------
  const filteredUsers = users.filter((u) =>
    u.username.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const totalPages = Math.ceil(totalUsers / itemsPerPage);

  const generatePageNumbers = () => {
    const pages: (number | string)[] = [];
    const maxVisible = 5;
    let start = Math.max(1, currentPage - 2);
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start + 1 < maxVisible) {
      start = Math.max(1, end - maxVisible + 1);
    }
    if (start > 1) {
      pages.push(1);
      if (start > 2) pages.push("...");
    }
    for (let i = start; i <= end; i++) pages.push(i);
    if (end < totalPages) {
      if (end < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
        {/* Header */}
        <div className="tw:flex tw:flex-col tw:lg:flex-row tw:lg:items-center tw:lg:justify-between tw:gap-4 tw:mb-15">
          <div>
            <h5 className="tw:font-semibold font-outfit tw:text-indigo-700/90 tw:dark:text-indigo-100">
              User Management
            </h5>
            <nav
              className="tw:flex tw:items-center tw:gap-1 tw:mt-1"
              aria-label="Breadcrumb"
            >
              <a
                onClick={() => navigate("/dashboard")}
                className="tw:text-xs tw:text-gray-400 tw:dark:text-primary tw:font-semibold tw:cursor-pointer tw:hover:text-indigo-600"
              >
                Dashboard
              </a>
              <span className="tw:text-xs tw:text-gray-400">/</span>
              <span className="tw:text-xs tw:text-gray-400 tw:font-semibold">
                Users
              </span>
            </nav>
          </div>
          <div className="tw:flex tw:items-center tw:gap-2">
            <button
              onClick={() => navigate("/permissionMatrix")}
              className="tw:bg-gray-100 tw:flex tw:text-sm tw:items-center tw:text-gray-700 tw:rounded-md tw:hover:bg-gray-300 tw:transition-all tw:px-4 tw:py-2"
            >
              <ShieldCheck className="tw:mr-2 tw:h-4 tw:w-4" />
              Permission
            </button>

            <button
              onClick={() => {
                if (!canCreate) {
                  return toast.warning(
                    "You don't have permission to Create Role"
                  );
                }
                setShowRoleModal(true);
              }}
              className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
            >
              <UserRoundCog className="tw:mr-2 tw:h-4 tw:w-4" />
              <span className="tw:hidden tw:lg:inline">Add Role</span>

              {/* Short text: visible on sm and below (xs → sm → md) */}
              <span className="tw:inline tw:lg:hidden">Role</span>
            </button>
            <button
              onClick={() => {
                if (!canCreate) {
                  return toast.warning(
                    "You don't have permission to Create User"
                  );
                }
                resetAddForm();
                setShowModal(true);
              }}
              className="tw:bg-blue-600 tw:flex tw:text-sm tw:items-center tw:text-white tw:rounded-md tw:hover:bg-blue-700 tw:transition-all tw:px-4 tw:py-2"
            >
              <UserRoundPlus className="tw:mr-2 tw:h-4 tw:w-4" />
              <span className="tw:hidden tw:lg:inline">Add User</span>

              {/* Short text: visible on sm and below (xs → sm → md) */}
              <span className="tw:inline tw:lg:hidden">User</span>
            </button>
          </div>
          <AddRoleModal
            showRoleModal={showRoleModal}
            setShowRoleModal={setShowRoleModal}
          />
        </div>

        {/* Users Table */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
        >
          <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
            <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
              <div className="tw:flex tw:items-center tw:justify-between">
                <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                  All Users ({totalUsers})
                </CardTitle>
                <Input
                  placeholder="Search..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="tw:max-w-sm tw:text-sm tw:h-7 tw:border tw:border-gray-300 tw:dark:border-gray-600 tw:text-gray-800 tw:dark:text-gray-100 tw:rounded-md tw:px-1 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:me-2"
                />
              </div>
            </CardHeader>
            <CardContent className="tw:mt-0 tw:overflow-x-auto hide-scrollbar">
              <Table className="tw:w-full tw:overflow-hidden">
                <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                  <TableRow>
                    <TableHead className="row-header tw:px-4">
                      Profile
                    </TableHead>
                    <TableHead className="row-header">Name</TableHead>
                    <TableHead className="row-header">Email</TableHead>
                    <TableHead className="row-header">Contact No</TableHead>
                    <TableHead className="row-header">Role</TableHead>
                    <TableHead className="row-header">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan}
                        className="tw:text-center tw:text-gray-500 tw:py-4"
                      >
                        <BarsLoader />
                      </TableCell>
                    </TableRow>
                  ) : filteredUsers.length === 0 ? (
                    <TableRow>
                      <TableCell colSpan={6} className="tw:text-center tw:py-4">
                        No users found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    filteredUsers.map((user) => (
                      <TableRow
                        key={user.user_id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:text-black-950"
                      >
                        <TableCell className="tw:py-4 tw:px-4">
                          {user.profile ? (
                            <img
                              src={userImages[user.user_id]}
                              alt={`${user.username}'s profile`}
                              className="tw:w-10 tw:h-10 tw:rounded-full tw:object-cover"
                              onError={(e) => {
                                e.currentTarget.style.display = "none";
                                e.currentTarget.nextElementSibling?.classList.remove(
                                  "tw:hidden"
                                );
                              }}
                            />
                          ) : null}
                          {/* Show letter avatar if no profile */}
                          {!user.profile && (
                            <div className="tw:w-10 tw:h-10 tw:rounded-full tw:bg-indigo-100 tw:flex tw:items-center tw:justify-center tw:font-semibold tw:text-indigo-700 tw:text-lg">
                              {user.username?.charAt(0).toUpperCase() || "?"}
                            </div>
                          )}
                        </TableCell>
                        <TableCell>{user.username}</TableCell>
                        <TableCell>{user.email}</TableCell>
                        <TableCell>{user.phone_no || "-"}</TableCell>
                        <TableCell>
                          <span
                            className={`tw:inline-flex tw:rounded-full tw:text-sm tw:font-medium ${getRoleBadgeClass(
                              user.role?.role_name || ""
                            )}`}
                          >
                            {user.role?.role_name || "N/A"}
                          </span>
                        </TableCell>
                        <TableCell className="tw:text-right">
                          <div className="tw:flex tw:justify tw:gap-2">
                            <button
                              title="Edit"
                              className="tw:hover:bg-gray-100 tw:p-0"
                              onClick={() => handleEdit(user)}
                            >
                              <Pencil className="tw:h-3 tw:w-4" />
                            </button>
                            <button
                              title="Delete"
                              className="tw:text-red-600 tw:hover:bg-red-50 tw:p-0"
                              onClick={() => {
                                if (!canDelete) {
                                  return toast.warning(
                                    "You don't have permission to Delete User"
                                  );
                                }
                                openDeleteModal(user.user_id);
                              }}
                            >
                              <Trash2 className="tw:h-3 tw:w-4" />
                            </button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))
                  )}
                </TableBody>
              </Table>
            </CardContent>
          </Card>

          {/* Pagination */}
          {totalUsers > 0 && (
            <div className="tw:flex tw:items-center tw:justify-between tw:mt-4 tw:px-1">
              <div className="tw:flex tw:items-center tw:gap-2 tw:text-sm tw:text-gray-700 tw:dark:text-gray-100">
                <span>Show max.</span>
                <select
                  value={itemsPerPage}
                  onChange={(e) => {
                    setItemsPerPage(parseInt(e.target.value));
                    setCurrentPage(1);
                  }}
                  className="tw:h-6 tw:border tw:border-gray-300 tw:rounded-md tw:pl-2 tw:pr-4 tw:text-xs tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition tw:appearance-none tw:bg-[right_0.4rem_center] tw:bg-[length:0.65rem] tw:bg-no-repeat"
                  style={{
                    backgroundImage:
                      "url(\"data:image/svg+xml;utf8,<svg fill='none' stroke='%235364EB' stroke-width='2' viewBox='0 0 24 24' xmlns='http://www.w3.org/2000/svg'><path stroke-linecap='round' stroke-linejoin='round' d='M19 9l-7 7-7-7'/></svg>\")",
                  }}
                >
                  {pageSizeOptions.map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </div>

              <div className="tw:flex tw:items-center tw:gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="tw:text-gray-600 tw:hover:text-blue-600 tw:disabled:opacity-40 tw:disabled:cursor-not-allowed tw:transition"
                >
                  <ChevronLeft className="tw:w-4 tw:h-5 tw:dark:text-gray-100" />
                </button>

                {generatePageNumbers().map((page, idx) =>
                  page === "..." ? (
                    <span key={idx} className="tw:px-2 tw:text-gray-500">
                      ...
                    </span>
                  ) : (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page as number)}
                      className={`tw:w-6 tw:h-6 tw:rounded-full tw:flex tw:items-center tw:justify-center tw:text-xs tw:font-medium transition-all ${
                        currentPage === page
                          ? "tw:bg-indigo-600 tw:text-white tw:dark:bg-indigo-500 tw:dark:text-gray-100"
                          : "tw:border tw:border-gray-300 tw:text-gray-700 tw:dark:text-gray-100 tw:hover:bg-indigo-500"
                      }`}
                    >
                      {page}
                    </button>
                  )
                )}

                <button
                  onClick={() =>
                    setCurrentPage((p) => Math.min(totalPages, p + 1))
                  }
                  disabled={currentPage === totalPages}
                  className="tw:text-gray-600 tw:hover:text-blue-600 tw:disabled:opacity-40 tw:disabled:cursor-not-allowed tw:transition"
                >
                  <ChevronRight className="tw:w-4 tw:h-5 tw:dark:text-gray-100" />
                </button>
              </div>
            </div>
          )}
        </motion.div>

        {/* ==================== ADD USER MODAL ==================== */}
        {showModal && (
          <div className="tw:fixed tw:inset-0 tw:bg-black/50 tw:flex tw:items-center tw:justify-center tw:z-50">
            <div className="tw:bg-white tw:dark:bg-gray-900 tw:lg:max-w-2xl tw:w-full tw:m-7 tw:max-h-[90vh] tw:rounded-xl tw:shadow-2xl tw:overflow-hidden">
              <div className="tw:flex tw:justify-between tw:items-center tw:p-6 tw:border-b tw:border-gray-200">
                <div className="tw:flex tw:items-center tw:gap-3">
                  <div className="tw:p-2 tw:bg-blue-100 tw:rounded-full">
                    <Plus className="tw:w-5 tw:h-5 tw:text-blue-600" />
                  </div>
                  <div>
                    <h2 className="tw:text-lg tw:font-semibold tw:text-gray-800 tw:dark:text-gray-100">
                      Add New User
                    </h2>
                  </div>
                </div>
                <button
                  onClick={handleCloseAddModal}
                  title="Close"
                  className="tw:text-gray-400 tw:hover:text-gray-600 tw:transition-colors"
                >
                  <X className="tw:w-5 tw:h-5" />
                </button>
              </div>

              <div className="tw:p-6 tw:space-y-5 tw:max-h-[60vh] tw:overflow-y-auto">
                {/* Profile Upload */}
                <div>
                  <h3 className="tw:text-lg tw:font-medium tw:text-gray-800 tw:dark:text-gray-100 tw:mb-3">
                    Profile
                  </h3>

                  <div className="tw:lg:flex   tw:gap-6 tw:items-start">
                    {/* Upload Box */}
                    <div
                      className={`tw:w-58 tw:h-30 tw:border-2 tw:border-dashed tw:rounded-lg tw:flex tw:flex-col tw:items-center tw:justify-center tw:bg-gray-50 tw:dark:bg-gray-800 tw:p-2 tw:gap-2 tw:cursor-pointer tw:transition-colors ${
                        dragActive
                          ? "tw:border-indigo-500 tw:bg-indigo-50"
                          : "tw:border-gray-300"
                      }`}
                      onDrop={handleDrop}
                      onDragOver={handleDragOver}
                      onDragLeave={handleDragLeave}
                      onClick={() => fileInputRef.current?.click()}
                    >
                      {/* Image Preview */}
                      {previewUrl ? (
                        <img
                          src={previewUrl}
                          alt="Profile Preview"
                          className="tw:w-25 tw:h-25 tw:rounded-full tw:object-cover"
                        />
                      ) : (
                        <div className="tw:flex tw:flex-col tw:items-center tw:gap-2">
                          <Upload className="tw:w-8 tw:h-8 tw:text-gray-400 tw:dark:text-gray-100" />
                          <p className="tw:text-xs tw:text-gray-600 tw:dark:text-gray-100">
                            Upload Profile
                          </p>
                        </div>
                      )}

                      {/* Upload Button - Inside box */}
                      {/* <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        className="tw:w-full tw:text-xs tw:flex tw:items-center tw:justify-center tw:gap-1"
                        onClick={() => fileInputRef.current?.click()}
                      >
                        <Upload className="tw:w-3 tw:h-3" />
                        Upload
                      </Button> */}

                      {/* Hidden Input */}
                      <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/jpeg,image/png,image/gif,image/bmp"
                        onChange={(e) =>
                          handleFileChange(e.target.files?.[0] ?? null)
                        }
                        className="tw:hidden"
                      />
                    </div>

                    {/* Info Text */}
                    <div className="tw:text-sm tw:lg:mt-0 tw:mt-4 tw:text-gray-600 tw:dark:text-gray-400 tw:space-y-1 tw:flex-1">
                      <p>Used for your user profile and dashboard avatar.</p>
                      <p>
                        <strong>Size:</strong> 240×240 @ 72 DPI
                      </p>
                      <p>
                        <strong>Formats:</strong> JPG, PNG
                      </p>
                      <p>
                        <strong>Max:</strong> 2 MB
                      </p>
                    </div>
                  </div>
                </div>

                <div className="tw:grid tw:lg:grid-cols-2 tw:gap-4">
                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Name <span className="text-danger">*</span>
                    </label>
                    <Input
                      autoComplete="off"
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                      value={newUser.username}
                      onChange={(e) =>
                        setNewUser({ ...newUser, username: e.target.value })
                      }
                      placeholder="Enter username"
                    />
                  </div>

                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Email <span className="text-danger">*</span>
                    </label>
                    <Input
                      type="email"
                      autoComplete="new-email"
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                      value={newUser.email}
                      onChange={(e) =>
                        setNewUser({ ...newUser, email: e.target.value })
                      }
                      placeholder="Enter email"
                    />
                  </div>
                </div>

                <div className="tw:grid tw:lg:grid-cols-2 tw:gap-4">
                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Contact No
                    </label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                      value={newUser.phone_no}
                      onChange={(e) =>
                        setNewUser({ ...newUser, phone_no: e.target.value })
                      }
                      placeholder="Enter contact number"
                    />
                  </div>

                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Password <span className="text-danger">*</span>
                    </label>
                    <div className="tw:relative">
                      <Input
                        autoComplete="new-password"
                        type={showPassword ? "text" : "password"}
                        className="
        tw:w-full 
        tw:border tw:border-gray-300 
        tw:rounded-lg 
        tw:px-3 tw:py-2 
        tw:pr-12 
        tw:text-gray-900 
        tw:focus:outline-none 
        tw:focus:ring-2 
        tw:focus:ring-blue-500 
        tw:focus:border-transparent 
        tw:transition-all
      
        tw:[&::-ms-reveal]:hidden
        
      "
                        value={newUser.password}
                        onChange={(e) =>
                          setNewUser({ ...newUser, password: e.target.value })
                        }
                        placeholder="Enter password"
                        required
                      />

                      {/* Custom Eye Toggle Button */}
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="
        tw:absolute tw:inset-y-0 tw:right-0 
        tw:flex tw:items-center tw:justify-center 
        tw:pr-3 tw:pl-4 
        tw:text-gray-500 
        hover:tw:text-gray-700 
        tw:transition-colors 
        tw:focus:outline-none
      "
                        aria-label={
                          showPassword ? "Hide password" : "Show password"
                        }
                      >
                        {showPassword ? (
                          <Eye className="tw:h-5 tw:w-5" />
                        ) : (
                          <EyeOff className="tw:h-5 tw:w-5" />
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                    Role <span className="text-danger">*</span>
                  </label>
                  <select
                    className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                    value={newUser.role_id}
                    onChange={(e) =>
                      setNewUser({
                        ...newUser,
                        role_id: Number(e.target.value),
                      })
                    }
                  >
                    <option value={0} disabled>
                      Select a role
                    </option>
                    {roles.length === 0 ? (
                      <option disabled>Loading roles...</option>
                    ) : (
                      roles.map((role) => (
                        <option key={role.role_id} value={role.role_id}>
                          {role.role_name}
                        </option>
                      ))
                    )}
                  </select>
                </div>
              </div>

              <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end tw:pr-5">
                <Button
                  variant="outline"
                  onClick={resetAddForm}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                >
                  Reset
                </Button>
                <Button
                  disabled={
                    !newUser.username ||
                    !newUser.email ||
                    !newUser.password ||
                    newUser.role_id === 0
                  }
                  onClick={handleInvite}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all"
                >
                  Add User
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* ==================== EDIT USER MODAL (unchanged) ==================== */}
        {showEditModal && editingUser && (
          <div className="tw:fixed tw:inset-0 tw:bg-black/50 tw:flex tw:items-center tw:justify-center tw:z-50">
            <div className="tw:bg-white tw:dark:bg-gray-900 tw:lg:max-w-2xl tw:w-full tw:mx-7 tw:max-h-[90vh] tw:rounded-xl tw:shadow-2xl tw:overflow-hidden">
              <div className="tw:flex tw:justify-between tw:items-center tw:p-6 tw:border-b tw:border-gray-200">
                <div className="tw:flex tw:items-center tw:gap-3">
                  <div className="tw:p-2 tw:bg-green-100 tw:rounded-full">
                    <Pencil className="tw:w-5 tw:h-5 tw:text-green-600" />
                  </div>
                  <div>
                    <h2 className="tw:text-xl tw:font-semibold tw:text-gray-900 tw:dark:text-gray-100">
                      Edit User
                    </h2>
                    <p className="tw:text-sm tw:text-gray-500 tw:dark:text-gray-50">
                      Update user information
                    </p>
                  </div>
                </div>
                <button
                  onClick={handleCloseEditModal}
                  className="tw:text-gray-400 hover:tw:text-gray-600 tw:transition-colors"
                >
                  <X className="tw:w-5 tw:h-5" />
                </button>
              </div>

              <div className="tw:p-6 tw:space-y-4 tw:max-h-[60vh] tw:overflow-y-auto">
                <div className="tw:grid tw:lg:grid-cols-2 tw:gap-4">
                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Name <span className="text-danger">*</span>
                    </label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-green-500"
                      value={editingUser.username ?? ""}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          username: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Email <span className="text-danger">*</span>
                    </label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-green-500"
                      value={editingUser.email ?? ""}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          email: e.target.value,
                        })
                      }
                    />
                  </div>
                </div>

                <div className="tw:grid tw:lg:grid-cols-2 tw:gap-4">
                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Contact No
                    </label>
                    <Input
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500"
                      value={editingUser.phone_no || ""}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          phone_no: e.target.value,
                        })
                      }
                    />
                  </div>

                  <div>
                    <label className="tw:block tw:text-sm tw:font-semibold tw:text-gray-700 tw:dark:text-gray-100 tw:mb-2">
                      Role <span className="text-danger">*</span>
                    </label>
                    <select
                      className="tw:w-full tw:border tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800"
                      value={editingUser.role_id || 0}
                      onChange={(e) =>
                        setEditingUser({
                          ...editingUser,
                          role_id: Number(e.target.value),
                        })
                      }
                    >
                      <option value={0} disabled>
                        Select a role
                      </option>
                      {roles.map((role) => (
                        <option key={role.role_id} value={role.role_id}>
                          {role.role_name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end tw:pr-5">
                <Button
                  variant="outline"
                  onClick={handleCloseEditModal}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
                >
                  Cancel
                </Button>
                <Button
                  onClick={handleUpdateUser}
                  className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all"
                >
                  Update User
                </Button>
              </div>
            </div>
          </div>
        )}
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
                      Delete User
                    </h2>
                    <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                      Are you sure you want to delete this user? This action
                      cannot be undone.
                    </p>
                    <div className="tw:flex tw:gap-3 tw:mt-4">
                      <button
                        onClick={cancelDelete}
                        className="btn btn-primary"
                      >
                        Cancel
                      </button>
                      <Button
                        variant="destructive"
                        onClick={confirmDelete}
                        className=" btn btn-danger "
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
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}
