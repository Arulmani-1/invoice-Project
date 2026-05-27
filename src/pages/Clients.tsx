import { useEffect, useState, useMemo } from "react";
import {
  Trash2,
  AlertTriangle,
  CircleFadingPlus,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  ArrowRight,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { Button } from "../components/ui/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "../components/ui/table";
import { useNavigate } from "react-router-dom";
import { Input } from "../components/ui/input";
import { deleteClient, getClients, type ClientRecord } from "../api/clients";
import { useAuthToken } from "../core/data/redux/hooks";
import BarsLoader from "../components/ui/barloader";
// Assuming CustomCheckbox is available
import { CustomCheckbox } from "../components/ui/checkbox";
import { useCan } from "../core/data/permission/useCan";
import { toast } from "sonner";
import { AppFooter } from "../components/ui/AppFooter";

// ----------------------------------------------------
export default function Clients() {
  const [clients, setClients] = useState<ClientRecord[]>([]);
  const [totalClients, setTotalClients] = useState(0);
  const navigate = useNavigate();
  // Combined state for single/bulk delete modal
  const [deleteModal, setDeleteModal] = useState<{
    open: boolean;
    id: number | null;
    bulk: boolean;
  }>({
    open: false,
    id: null,
    bulk: false,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const token = useAuthToken();

  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);
  const [loading, setLoading] = useState(false);
  const [colSpan, setColSpan] = useState(0);

  // NEW: State for selected client IDs
  const [selectedClientIds, setSelectedClientIds] = useState<number[]>([]);

  // Filters & dropdowns
  const [showClientNames, setShowClientNames] = useState(false);
  const [showContacts, setShowContacts] = useState(false);
  const [showStatus, setShowStatus] = useState(false);

  const [clientNameFilter, setClientNameFilter] = useState<string | null>(null);
  const [contactFilter, setContactFilter] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string | null>(null);

  const [sortField, setSortField] = useState<
    "client_name" | "contact_person" | "email" | null
  >(null);
  const [sortOrder, setSortOrder] = useState<"asc" | "desc" | "none">("none");

  const pageSizeOptions = [10, 25, 50, 75, 100];

  // 🔐 Permission checks for Clients module
  const canCreate = useCan("Clients", "create");
  const canUpdate = useCan("Clients", "write");
  const canDelete = useCan("Clients", "delete");

  // Load clients with pagination
  const loadClients = async (page: number, limit: number) => {
    setLoading(true);
    try {
      const skip = (page - 1) * limit;
      // NOTE: Clients API currently fetches the page based on skip/limit
      const data = await getClients(token, skip, limit);
      setClients(data);

      // Estimate total if not returned (or update if API sends total)
      if (data.length < limit) {
        setTotalClients(skip + data.length);
      } else {
        setTotalClients((prev) => Math.max(prev, skip + data.length + 1));
      }
    } catch (error) {
      console.error("Failed to load clients:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadClients(currentPage, itemsPerPage);
  }, [currentPage, itemsPerPage, token]);

  // Tailwind breakpoints for table colSpan
  useEffect(() => {
    const updateColSpan = () => {
      // Total 12 columns: 11 existing + 1 checkbox column (W-[50px])
      if (window.innerWidth >= 1024) {
        setColSpan(12); // lg
      } else if (window.innerWidth >= 768) {
        setColSpan(5); // md (Profile, Name, Contact, Email, Actions + Checkbox)
      } else {
        setColSpan(4); // sm
      }
    };

    updateColSpan();
    window.addEventListener("resize", updateColSpan);
    return () => window.removeEventListener("resize", updateColSpan);
  }, []);

  // --- DELETE LOGIC (Consolidated for Single/Bulk) ---
  const handleBulkDeleteClick = () => {
    if (!canDelete) {
      return toast.warning("You don't have permission to Delete Clients.");
    }
    if (selectedClientIds.length > 0) {
      setDeleteModal({ open: true, id: null, bulk: true });
    }
  };

  const closeDeleteModal = () => {
    setDeleteModal({ open: false, id: null, bulk: false });
  };

  const confirmDelete = async () => {
    const idsToDelete = deleteModal.bulk
      ? selectedClientIds
      : deleteModal.id !== null
      ? [deleteModal.id]
      : [];

    if (idsToDelete.length === 0) {
      closeDeleteModal();
      return;
    }

    setLoading(true);
    closeDeleteModal();

    try {
      // Use Promise.allSettled for parallel deletion and error handling
      const results = await Promise.allSettled(
        idsToDelete.map((id) => deleteClient(id, token, false))
      );

      const successfulDeletions = results.filter(
        (result) => result.status === "fulfilled"
      ).length;

      const failedDeletions = results.filter(
        (result) => result.status === "rejected"
      ).length;

      if (successfulDeletions > 0) {
        // Clear selection for the successfully deleted IDs
        setSelectedClientIds((prevIds) =>
          prevIds.filter((id) => !idsToDelete.includes(id))
        );

        // Reload current page data after deletion
        loadClients(currentPage, itemsPerPage);
        // 🔔 Single toast for success
        toast.success(`${successfulDeletions} client(s) deleted successfully.`);
      }

      if (failedDeletions > 0) {
      }
    } catch (error) {
      console.error("Failed during delete process:", error);
    } finally {
      setLoading(false);
    }
  };
  // --- END DELETE LOGIC ---

  const handleSort = (field: "client_name" | "contact_person" | "email") => {
    if (sortField !== field) {
      setSortField(field);
      setSortOrder("asc"); // first click → ASC
      return;
    }

    // Same field clicked again → rotate ASC → DESC → NONE
    if (sortOrder === "asc") setSortOrder("desc");
    else if (sortOrder === "desc") setSortOrder("none");
    else setSortOrder("asc");
  };

  const handleEdit = (client: ClientRecord) => {
    navigate("/clients/form", { state: { client } });
  };

  const handleAddClient = () => {
    navigate("/clients/form");
  };

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const t = e.target as HTMLElement;
      if (!t.closest(".clientname-dropdown") && showClientNames)
        setShowClientNames(false);
      if (!t.closest(".contact-dropdown") && showContacts)
        setShowContacts(false);
      if (!t.closest(".status-dropdown") && showStatus) setShowStatus(false);
    };
    document.addEventListener("click", handleClickOutside);
    return () => document.removeEventListener("click", handleClickOutside);
  }, [showClientNames, showContacts, showStatus]);

  // Client-side search and filter
  const filteredClients = useMemo(() => {
    return clients.filter((client) => {
      const matchSearch =
        client.client_name?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.gst_number?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.email?.toLowerCase().includes(searchTerm.toLowerCase()) ||
        client.city?.toLowerCase().includes(searchTerm.toLowerCase());

      const matchClientName =
        !clientNameFilter || client.client_name === clientNameFilter;

      const matchContact =
        !contactFilter || client.contact_person === contactFilter;

      const matchStatus =
        !statusFilter ||
        (statusFilter === "Active" && client.is_active) ||
        (statusFilter === "Inactive" && !client.is_active);

      return matchSearch && matchClientName && matchContact && matchStatus;
    });
  }, [clients, searchTerm, clientNameFilter, contactFilter, statusFilter]);

  const sortedClients = useMemo(() => {
    const list = [...filteredClients];
    if (sortField && sortOrder !== "none") {
      list.sort((a, b) => {
        const aVal = String(a[sortField] || "").toLowerCase();
        const bVal = String(b[sortField] || "").toLowerCase();

        if (sortOrder === "asc") return aVal.localeCompare(bVal);
        if (sortOrder === "desc") return bVal.localeCompare(aVal);
        return 0;
      });
    }
    return list;
  }, [filteredClients, sortField, sortOrder]);

  const clientNames = Array.from(
    new Set(clients.map((c) => c.client_name).filter(Boolean))
  );
  const contactPersons = Array.from(
    new Set(clients.map((c) => c.contact_person).filter(Boolean))
  );

  const totalPages = Math.ceil(totalClients / itemsPerPage);

  // Generate visible page numbers (1 2 3 4 ... 12)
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

    for (let i = start; i <= end; i++) {
      pages.push(i);
    }

    if (end < totalPages) {
      if (end < totalPages - 1) pages.push("...");
      pages.push(totalPages);
    }

    return pages;
  };

  // --- Checkbox Handlers ---

  // IDs of clients currently visible in the table
  const visibleClientIds = sortedClients
    .map((c) => c.client_id)
    .filter(Boolean) as number[];

  // Select/Deselect all clients on the current visible page
  const handleSelectAll = (checked: boolean) => {
    if (checked) {
      // Add all visible IDs to the selection set
      setSelectedClientIds((prevIds) =>
        Array.from(new Set([...prevIds, ...visibleClientIds]))
      );
    } else {
      // Remove all visible IDs from the selection set
      setSelectedClientIds((prevIds) =>
        prevIds.filter((id) => !visibleClientIds.includes(id))
      );
    }
  };

  // Select/Deselect a single client
  const handleSelectRow = (id: number, checked: boolean) => {
    setSelectedClientIds((prevIds) =>
      checked ? [...prevIds, id] : prevIds.filter((clientId) => clientId !== id)
    );
  };

  // Derived state for the header checkbox indicator
  const allVisibleSelected =
    visibleClientIds.length > 0 &&
    visibleClientIds.every((id) => selectedClientIds.includes(id));
  const someVisibleSelected =
    visibleClientIds.some((id) => selectedClientIds.includes(id)) &&
    !allVisibleSelected;

  return (
    <motion.div
      className="tw:space-y-6"
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5 }}
    >
      <div className="tw:divide-gray-600/20 tw:dark:divide-gray-400">
        {/* Header */}
        <div className="tw:flex tw:items-center tw:justify-between tw:mb-15">
          <div>
            <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
              Clients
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
              <span className="tw:text-xs tw:text-gray-400 tw:dark:text-white tw:font-semibold">
                Clients
              </span>
            </nav>
          </div>
          <button
            onClick={() => {
              if (!canCreate) {
                return toast.warning(
                  "You don't have permission to Create Clients."
                );
              }
              handleAddClient();
            }}
            className="tw:bg-blue-600 tw:flex tw:items-center tw:text-sm tw:text-white tw:rounded-md tw:px-4 tw:py-2 tw:hover:bg-blue-700 tw:transition"
          >
            <CircleFadingPlus className="tw:mr-2 tw:h-4 tw:w-4" />
            Add Client
          </button>
        </div>

        {/* Clients Table */}
        <motion.div
          initial={{ opacity: 0, y: 40 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.1, duration: 0.5 }}
        >
          {/* Filters Row (Unchanged) */}
          <div className="tw:flex tw:flex-wrap tw:items-center tw:justify-between tw:gap-3 tw:w-full tw:mb-5 tw:mt-3">
            {/* Search */}
            <Input
              placeholder="Search..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="tw:flex-1 tw:min-w-[240px] tw:h-10 tw:text-sm tw:border tw:border-gray-300 tw:dark:border-none tw:bg-white tw:text-gray-800 tw:dark:bg-gray-900 tw:dark:text-gray-100 tw:rounded-md tw:px-3 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500"
            />

            {/* Client Name Dropdown */}
            <div className="clientname-dropdown tw:relative tw:w-full tw:md:w-[200px] tw:mt-0 tw:md:mt-0 ">
              <div
                onClick={() => {
                  setShowClientNames((v) => !v);
                  setShowContacts(false);
                  setShowStatus(false);
                }}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">
                  {clientNameFilter || "All Clients"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showClientNames ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>
              {showClientNames && (
                <div
                  className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10"
                  style={{
                    maxHeight: clientNames.length >= 5 ? "150px" : "auto",
                    overflowY: clientNames.length >= 5 ? "auto" : "visible",
                  }}
                >
                  <div
                    onClick={() => {
                      setClientNameFilter("");
                      setShowClientNames(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      clientNameFilter === ""
                        ? "tw:bg-gray-100 tw:font-medium"
                        : ""
                    }`}
                  >
                    All Clients
                  </div>

                  {clientNames.map((name) => (
                    <div
                      key={name}
                      onClick={() => {
                        setClientNameFilter(name);
                        setShowClientNames(false);
                      }}
                      className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                        clientNameFilter === name
                          ? "tw:bg-gray-100 tw:font-medium"
                          : ""
                      }`}
                    >
                      {name}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Contact Person Dropdown */}
            <div className="contact-dropdown tw:relative tw:w-full tw:md:w-[200px] tw:mt-0 tw:md:mt-0">
              <div
                onClick={() => {
                  setShowContacts((v) => !v);
                  setShowClientNames(false);
                  setShowStatus(false);
                }}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100"
              >
                <span className="tw:truncate">
                  {contactFilter || "All Contacts"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showContacts ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>

              {showContacts && (
                <div
                  className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10"
                  style={{
                    maxHeight: contactPersons.length >= 5 ? "150px" : "auto",
                    overflowY: contactPersons.length >= 5 ? "auto" : "visible",
                  }}
                >
                  <div
                    onClick={() => {
                      setContactFilter("");
                      setShowContacts(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      contactFilter === ""
                        ? "tw:bg-gray-100 tw:font-medium"
                        : ""
                    }`}
                  >
                    All Contacts
                  </div>

                  {contactPersons.map((person) => (
                    <div
                      key={person}
                      onClick={() => {
                        setContactFilter(person);
                        setShowContacts(false);
                      }}
                      className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                        contactFilter === person
                          ? "tw:bg-gray-100 tw:font-medium"
                          : ""
                      }`}
                    >
                      {person}
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Status Dropdown */}
            <div className="status-dropdown tw:relative tw:w-full tw:md:w-[200px] tw:mt-0 tw:md:mt-0">
              <div
                onClick={() => {
                  setShowStatus((v) => !v);
                  setShowClientNames(false);
                  setShowContacts(false);
                }}
                className="tw:w-full tw:h-10 tw:border tw:border-gray-300 tw:dark:border-none tw:rounded-md tw:text-sm tw:px-3 tw:flex tw:items-center tw:justify-between tw:cursor-pointer tw:bg-white tw:dark:bg-gray-900 tw:text-gray-700 tw:dark:text-gray-100 "
              >
                <span className="tw:truncate">
                  {statusFilter || "All Status"}
                </span>
                <span
                  className={`tw:transition-transform tw:duration-300 ${
                    showStatus ? "tw:rotate-180" : ""
                  }`}
                >
                  <ChevronDown size={18} />
                </span>
              </div>

              {showStatus && (
                <div className="tw:absolute tw:mt-1 tw:w-full tw:bg-white tw:dark:bg-gray-900 tw:border tw:border-gray-300 tw:dark:border-gray-500 tw:rounded-md tw:shadow-lg tw:z-10">
                  <div
                    onClick={() => {
                      setStatusFilter("");
                      setShowStatus(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      statusFilter === "" ? "tw:bg-gray-100 tw:font-medium" : ""
                    }`}
                  >
                    All Status
                  </div>
                  <div
                    onClick={() => {
                      setStatusFilter("Active");
                      setShowStatus(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      statusFilter === "Active"
                        ? "tw:bg-gray-100 tw:font-medium"
                        : ""
                    }`}
                  >
                    Active
                  </div>
                  <div
                    onClick={() => {
                      setStatusFilter("Inactive");
                      setShowStatus(false);
                    }}
                    className={`tw:px-3 tw:py-2 tw:cursor-pointer tw:text-sm tw:hover:bg-gray-100 tw:dark:hover:bg-gray-800 ${
                      statusFilter === "Inactive"
                        ? "tw:bg-gray-100 tw:font-medium"
                        : ""
                    }`}
                  >
                    Inactive
                  </div>
                </div>
              )}
            </div>
          </div>

          <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900">
            <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
              <div className="tw:flex tw:items-center tw:justify-between">
                <div className="tw:flex tw:items-center tw:gap-2">
                  <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:p-3.5">
                    All Clients ({totalClients})
                  </CardTitle>
                </div>
                {/* NEW: Bulk Delete Button */}
                <div className="tw:pr-4 tw:py-3.5">
                  <Button
                    variant="destructive"
                    size="sm"
                    onClick={handleBulkDeleteClick}
                    disabled={selectedClientIds.length === 0}
                    className={
                      "tw:text-xs tw:h-7 tw:px-3 tw:flex tw:items-center tw:gap-1 tw:rounded-md " +
                      "tw:bg-red-500 hover:tw:bg-red-600 tw:text-white " +
                      "tw:disabled:bg-red-300 disabled:tw:cursor-not-allowed disabled:tw:opacity-70"
                    }
                  >
                    <Trash2 className="tw:h-3.5 tw:w-3.5" />
                    Delete Selected ({selectedClientIds.length})
                  </Button>
                </div>
              </div>
            </CardHeader>

            <CardContent className="tw:mt-0 tw:overflow-x-auto hide-scrollbar">
              <Table className="tw:sm:w-full tw:min-w-[1550px] tw:table-fixed">
                <TableHeader className="tw:bg-gray-100 tw:dark:bg-gray-500">
                  <TableRow>
                    {/* NEW: Checkbox Header */}
                    <TableHead className="row-header tw:w-[50px] tw:px-4">
                      <CustomCheckbox
                        checked={allVisibleSelected}
                        onCheckedChange={handleSelectAll}
                        indeterminate={someVisibleSelected}
                        className="tw:border-gray-400 tw:w-4 tw:h-4"
                      />
                    </TableHead>

                    <TableHead className="row-header tw:w-[8%] tw:px-4">
                      Profile
                    </TableHead>

                    {/* Client Name Sort */}
                    <TableHead
                      className="row-header tw:w-[12%] tw:px-4 tw:cursor-pointer"
                      onClick={() => handleSort("client_name")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Client Name
                        <span>
                          {sortField !== "client_name"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : sortOrder === "desc"
                            ? "↓"
                            : "↕"}
                        </span>
                      </div>
                    </TableHead>

                    <TableHead className="row-header tw:w-[12%]">
                      GST Number
                    </TableHead>

                    {/* Contact Person Sort */}
                    <TableHead
                      className="row-header tw:w-[10%] tw:cursor-pointer"
                      onClick={() => handleSort("contact_person")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Contact Person
                        <span>
                          {sortField !== "contact_person"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : sortOrder === "desc"
                            ? "↓"
                            : "↕"}
                        </span>
                      </div>
                    </TableHead>

                    {/* Email Sort */}
                    <TableHead
                      className="row-header tw:w-[18%] tw:cursor-pointer"
                      onClick={() => handleSort("email")}
                    >
                      <div className="tw:flex tw:items-center tw:gap-1">
                        Email
                        <span>
                          {sortField !== "email"
                            ? "↕"
                            : sortOrder === "asc"
                            ? "↑"
                            : sortOrder === "desc"
                            ? "↓"
                            : "↕"}
                        </span>
                      </div>
                    </TableHead>

                    <TableHead className="row-header tw:w-[10%]">
                      Phone Number
                    </TableHead>
                    <TableHead className="row-header tw:w-[8%]">City</TableHead>
                    <TableHead className="row-header tw:w-[8%]">
                      State
                    </TableHead>
                    <TableHead className="row-header tw:w-[6%]">
                      Pin Code
                    </TableHead>
                    <TableHead className="row-header tw:w-[6%]">
                      Status
                    </TableHead>
                    <TableHead className="row-header tw:w-[6%]">
                      Actions
                    </TableHead>
                  </TableRow>
                </TableHeader>

                <TableBody>
                  {loading ? (
                    <TableRow>
                      <TableCell
                        colSpan={colSpan}
                        className="tw:text-center tw:py-8"
                      >
                        <BarsLoader />
                      </TableCell>
                    </TableRow>
                  ) : sortedClients.length === 0 ? (
                    <TableRow>
                      <TableCell
                        colSpan={12}
                        className="tw:text-center tw:text-gray-500 tw:dark:text-gray-100 tw:py-4"
                      >
                        No clients found.
                      </TableCell>
                    </TableRow>
                  ) : (
                    sortedClients.map((client) => (
                      <TableRow
                        key={client.client_id}
                        className="tw:hover:bg-gray-50 tw:text-sm tw:dark:hover:text-black-950"
                      >
                        {/* NEW: Individual Row Checkbox */}
                        <TableCell className="tw:py-4 tw:px-4">
                          <CustomCheckbox
                            checked={selectedClientIds.includes(
                              client.client_id
                            )}
                            onCheckedChange={(checked: any) =>
                              handleSelectRow(client.client_id, !!checked)
                            }
                            className="tw:border-gray-400 tw:w-4 tw:h-4"
                          />
                        </TableCell>

                        {/* Existing cells... */}
                        <TableCell className="tw:py-4 tw:px-4">
                          <div className="tw:w-10 tw:h-10 tw:rounded-full tw:bg-indigo-100 tw:flex tw:items-center tw:justify-center tw:font-semibold tw:text-indigo-700 tw:text-lg">
                            {client.client_name?.charAt(0).toUpperCase()}
                          </div>
                        </TableCell>

                        <TableCell className="tw:py-4 tw:px-4">
                          {client.client_name}
                        </TableCell>

                        <TableCell className="tw:truncate">
                          {client.gst_number || "-"}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {client.contact_person}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {client.email}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {client.phone_number}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {client.city}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {client.state}
                        </TableCell>
                        <TableCell className="tw:truncate">
                          {client.pin_code}
                        </TableCell>

                        <TableCell>
                          {client.is_active ? (
                            <span className="tw:text-green-600">Active</span>
                          ) : (
                            <span className="tw:text-red-600">Inactive</span>
                          )}
                        </TableCell>

                        <TableCell className="tw:text-right">
                          <div className="tw:flex tw:gap-2 tw:justify tw:text-center tw:items-center">
                            <button
                              className="
  tw:flex tw:items-center tw:gap-2
  tw:px-3 tw:py-1
  tw:rounded-full
  tw:text-xs tw:font-semibold
  tw:tracking-wide

  tw:bg-white/10
  tw:backdrop-blur-md
  tw:border tw:border-white/20
  tw:text-blue-700 tw:dark:text-orange-400

  tw:shadow-lg tw:shadow-black/10
  tw:transition-all tw:duration-300

  hover:tw:bg-white/20
"
                              onClick={() => {
                                if (!canUpdate) {
                                  return toast.warning(
                                    "You don't have permission to Edit Clients."
                                  );
                                }
                                handleEdit(client);
                              }}
                            >
                              Edit
                              <ArrowRight className="tw:h-3 tw:w-3 tw:transition-transform tw:duration-300 group-hover:translate-x-1" />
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

          {/* Pagination & Page Size - Below Card (Unchanged) */}
          {totalClients > 0 && (
            <div className="tw:flex tw:items-center tw:justify-between tw:mt-4 tw:px-1">
              {/* Left: Show max. X from Y */}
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

              {/* Right: Pagination */}
              <div className="tw:flex tw:items-center tw:gap-2">
                {/* Previous */}
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="tw:text-gray-600 tw:hover:text-blue-600 tw:disabled:opacity-40 tw:disabled:cursor-not-allowed tw:transition"
                >
                  <ChevronLeft className="tw:w-4 tw:h-5 tw:dark:text-gray-100" />
                </button>

                {/* Page Numbers */}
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

                {/* Next */}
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

        {/* Delete Confirmation Modal (Updated for Bulk Delete) */}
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
                      {deleteModal.bulk
                        ? "Bulk Delete Clients"
                        : "Delete Client"}
                    </h2>
                    <p className="tw:text-sm tw:text-gray-600 tw:dark:text-gray-100">
                      Are you sure you want to delete{" "}
                      {deleteModal.bulk
                        ? `${selectedClientIds.length} selected clients`
                        : "this client"}
                      ? This action cannot be undone.
                    </p>
                    <div className="tw:flex tw:gap-3 tw:mt-4">
                      <button
                        onClick={closeDeleteModal}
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
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </motion.div>
  );
}
