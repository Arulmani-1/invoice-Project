/* EditUserProfile.tsx */
import React, {
  useEffect,
  useRef,
  useState,
  useMemo,
  useCallback,
} from "react";
import { User, Camera, ArrowLeft, Eye, EyeOff } from "lucide-react";
import {
  getCurrentUser,
  registerSelf,
  type RegisterSelfParams,
  type UserResponse,
} from "../api/profile";
import { useAuthToken } from "../core/data/redux/hooks";
import { Button } from "../components/ui/button";
import {
  Card,
  CardHeader,
  CardTitle,
  CardContent,
} from "../components/ui/card";
import { Input } from "../components/ui/input";
import { Label } from "../components/ui/label";

import { useNavigate } from "react-router-dom";
import { getUserProfileImage, blobToImageUrl } from "../api/profile";
import { toast } from "sonner";
import { AppFooter } from "../components/ui/AppFooter";

/* ------------------------------------------------------------------ */
/*  Types                                                             */
/* ------------------------------------------------------------------ */
interface FormErrors {
  [key: string]: string;
}

/* ------------------------------------------------------------------ */
/*  Main component                                                    */
/* ------------------------------------------------------------------ */
const EditUserProfile: React.FC = () => {
  const token = useAuthToken();
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const navigate = useNavigate();

  /* -------------------------- FORM STATE -------------------------- */
  const [formData, setFormData] = useState<RegisterSelfParams>({
    username: "",
    email: "",
    phone_no: "",
    profile: "", // File | string (empty = no change)
    current_password: "",
    new_password1: "",
    new_password2: "",
  });

  const [profilePreview, setProfilePreview] = useState<string | null>(null);
  const [loadingImage, setLoadingImage] = useState(false);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [showNewPass, setShowNewPass] = useState(false);
  const [showConfirmPass, setShowConfirmPass] = useState(false);
  const [loading, setLoading] = useState(false);

  /* ------------------------------------------------------------------ */
  /*  1. Load current user (username, email, phone, user_id)           */
  /* ------------------------------------------------------------------ */
  const [currentUserId, setCurrentUserId] = useState<number | null>(null);

  useEffect(() => {
    if (!token) return;

    const loadUser = async () => {
      try {
        const user: UserResponse = await getCurrentUser(token);
        setCurrentUserId(user.user_id ?? null);

        setFormData((p) => ({
          ...p,
          username: user.username ?? "",
          email: user.email ?? "",
          phone_no: user.phone_no ?? "",
          profile: "", // keep empty – will hold a File later
          current_password: "",
          new_password1: "",
          new_password2: "",
        }));

        // If backend already returns a CDN URL use it immediately
        if (user.profile) setProfilePreview(user.profile);
      } catch (e: any) {
        console.error(e);
        toast("Please log in again.");
      }
    };
    loadUser();
  }, [token, toast]);

  /* ------------------------------------------------------------------ */
  /*  2. MEMOIZED fetch function (useMemo) – automatic trigger         */
  /* ------------------------------------------------------------------ */
  const fetchProfileImage = useMemo(() => {
    // Return a **function** that will be called inside useEffect
    return async (userId: number, authToken: string) => {
      let cancelled = false;
      let objectUrl: string | null = null;

      setLoadingImage(true);
      try {
        const blob = await getUserProfileImage(userId, authToken);
        const url = blobToImageUrl(blob);
        if (!cancelled) {
          objectUrl = url;
          setProfilePreview(url);
        }
      } catch (err) {
        console.warn("Failed to load profile image:", err);
        if (!cancelled) setProfilePreview("/default-avatar.png");
      } finally {
        if (!cancelled) setLoadingImage(false);
      }

      // Return cleanup so the caller can revoke the URL
      return () => {
        cancelled = true;
        if (objectUrl) URL.revokeObjectURL(objectUrl);
      };
    };
  }, []); // memoised once – never recreated

  /* ------------------------------------------------------------------ */
  /*  3. AUTOMATIC trigger when userId / token change                  */
  /* ------------------------------------------------------------------ */
  useEffect(() => {
    // Skip if we already have a local blob preview
    if (!currentUserId || !token || profilePreview?.startsWith("blob:")) return;

    let cleanup: (() => void) | null = null;

    fetchProfileImage(currentUserId, token).then((fn) => {
      cleanup = fn;
    });

    return () => {
      if (cleanup) cleanup();
    };
  }, [currentUserId, token, fetchProfileImage, profilePreview]);

  /* -------------------------- LOCAL FILE PREVIEW ------------------- */
  const handlePhotoUpload = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0];
      if (!file) return;

      // Store File for later submit
      setFormData((p) => ({ ...p, profile: file as any }));

      // Revoke any previous blob URL
      if (profilePreview?.startsWith("blob:")) {
        URL.revokeObjectURL(profilePreview);
      }

      const localUrl = URL.createObjectURL(file);
      setProfilePreview(localUrl);
    },
    [profilePreview]
  );

  /* -------------------------- INPUT HANDLERS ----------------------- */
  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setFormData((p) => ({ ...p, [name]: value }));
    setTouched((p) => ({ ...p, [name]: true }));
    setErrors((p) => ({ ...p, [name]: "" }));
  }, []);

  /* -------------------------- VALIDATION -------------------------- */
  const validateForm = useCallback((): boolean => {
    const errs: FormErrors = {};

    if (!formData.username.trim()) errs.username = "Username is required.";
    if (!formData.email.trim()) errs.email = "Email is required.";
    if (!/^\S+@\S+\.\S+$/.test(formData.email))
      errs.email = "Invalid email format.";

    const changingPw = formData.new_password1 || formData.new_password2;
    if (changingPw) {
      if (!formData.current_password)
        errs.current_password = "Current password required.";
      if (!formData.new_password1)
        errs.new_password1 = "New password required.";
      else if (formData.new_password1.length < 6)
        errs.new_password1 = "Password must be ≥6 characters.";
      if (formData.new_password1 !== formData.new_password2)
        errs.new_password2 = "Passwords do not match.";
    }

    setErrors(errs);
    return Object.keys(errs).length === 0;
  }, [formData]);

  /* -------------------------- SUBMIT ------------------------------ */
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validateForm()) {
      return;
    }

    setLoading(true);

    try {
      const updated: UserResponse = await registerSelf(formData, token);

      if (updated.profile) setProfilePreview(updated.profile);

      setFormData((p) => ({
        ...p,
        current_password: "",
        new_password1: "",
        new_password2: "",
      }));

      setTouched({});

      // ✅ Success toast added here
      toast(" Your profile has been updated successfully");
      setTimeout(() => {
        window.location.reload();
      }, 500);
    } catch (err: any) {
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setFormData((p) => ({
      ...p,
      current_password: "",
      new_password1: "",
      new_password2: "",
    }));
    setErrors({});
    setTouched({});
    setShowNewPass(false);
    setShowConfirmPass(false);
  };

  /* -------------------------- RENDER HELPERS ---------------------- */
  const inputClasses =
    "tw:w-full tw:border tw:text-sm tw:text-gray-700 tw:dark:text-gray-100 tw:border-gray-300 tw:rounded-lg tw:px-3 tw:py-2 tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-blue-500 tw:bg-white tw:dark:bg-gray-800";

  const PasswordToggle = ({
    show,
    setShow,
  }: {
    show: boolean;
    setShow: (v: boolean) => void;
  }) => (
    <button
      type="button"
      onClick={() => setShow(!show)}
      className="tw:absolute tw:inset-y-0 tw:right-0 tw:flex tw:items-center tw:pr-3 tw:text-gray-500"
      aria-label={show ? "Hide password" : "Show password"}
    >
      {show ? (
        <Eye className="tw:h-4 tw:w-4" />
      ) : (
        <EyeOff className="tw:h-4 tw:w-4" />
      )}
    </button>
  );

  /* ------------------------------------------------------------------ */
  /*  JSX                                                               */
  /* ------------------------------------------------------------------ */
  return (
    <div className="tw:space-y-6 tw:min-h-screen">
      {/* Header */}
      <div className="tw:flex tw:items-center tw:justify-between">
        <div>
          <h5 className="tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
            Edit Profile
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
              Edit
            </span>
          </nav>
        </div>
        <button
          onClick={() => navigate("/dashboard")}
          className="tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800 tw:rounded-lg tw:p-2 tw:h-9 tw:w-9"
          title="Back to Dashboard"
        >
          <ArrowLeft className="tw:h-4 tw:w-4" />
        </button>
      </div>

      {/* Profile Card */}
      <Card className="tw:bg-white tw:rounded-xl tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:px-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-lg tw:font-bold tw:text-gray-700 tw:dark:text-gray-100 tw:py-5 tw:mb-0">
            Profile Information
          </CardTitle>
        </CardHeader>

        <CardContent className="tw:mt-4 tw:dark:text-gray-100">
          <form onSubmit={handleSubmit} className="tw:space-y-6">
            {/* Photo Upload */}
            <div className="tw:flex tw:justify-center tw:mb-6">
              <div className="tw:relative tw:group">
                <div className="tw:w-32 tw:h-32 tw:rounded-full tw:overflow-hidden tw:bg-gray-100 tw:dark:bg-gray-800 tw:shadow-md tw:border-4 tw:border-white tw:dark:border-gray-900">
                  {loadingImage ? (
                    <div className="tw:w-full tw:h-full tw:flex tw:items-center tw:justify-center">
                      <div className="tw:animate-spin tw:rounded-full tw:h-8 tw:w-8 tw:border-2 tw:border-indigo-600 tw:border-t-transparent" />
                    </div>
                  ) : profilePreview ? (
                    <img
                      src={profilePreview}
                      alt="Profile"
                      className="tw:w-full tw:h-full tw:object-cover"
                      onError={(e) => {
                        e.currentTarget.src = "/defaultavatar.png";
                      }}
                    />
                  ) : (
                    <div className="tw:w-full tw:h-full tw:flex tw:items-center tw:justify-center">
                      <User className="tw:w-16 tw:h-16 tw:text-gray-400" />
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="tw:absolute tw:bottom-0 tw:right-0 tw:p-2 tw:rounded-full tw:bg-indigo-600 tw:text-white tw:shadow-lg tw:hover:bg-indigo-700 tw:transition-colors"
                >
                  <Camera className="tw:w-4 tw:h-4" />
                </button>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoUpload}
                  className="tw:hidden"
                />
              </div>
            </div>

            {/* Basic Info */}
            <div className="tw:grid tw:grid-cols-1 md:tw:grid-cols-2 tw:gap-6">
              {/* Username */}
              <div>
                <Label
                  htmlFor="username"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Username <span className="text-danger">*</span>
                </Label>
                <Input
                  id="username"
                  name="username"
                  type="text"
                  value={formData.username}
                  onChange={handleChange}
                  className={inputClasses}
                  placeholder="john_doe"
                  required
                />
                {touched.username && errors.username && (
                  <p className="tw:text-xs tw:text-red-600 tw:mt-1">
                    {errors.username}
                  </p>
                )}
              </div>

              {/* Email */}
              <div>
                <Label
                  htmlFor="email"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Email <span className="text-danger">*</span>
                </Label>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  value={formData.email}
                  onChange={handleChange}
                  className={inputClasses}
                  placeholder="user@example.com"
                  required
                />
                {touched.email && errors.email && (
                  <p className="tw:text-xs tw:text-red-600 tw:mt-1">
                    {errors.email}
                  </p>
                )}
              </div>

              {/* Phone */}
              <div>
                <Label
                  htmlFor="phone_no"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Phone Number
                </Label>
                <Input
                  id="phone_no"
                  name="phone_no"
                  type="tel"
                  value={formData.phone_no}
                  onChange={handleChange}
                  className={inputClasses}
                  placeholder="+1234567890"
                />
              </div>
            </div>

            {/* Password Section */}
            <div className="tw:border-t tw:border-gray-200 tw:dark:border-gray-700 tw:pt-6 tw:space-y-6">
              <h3 className="tw:text-lg tw:font-bold tw:text-gray-700 tw:dark:text-gray-100">
                Change Password (Optional)
              </h3>

              {/* Current Password */}
              {/* <div className="tw:relative">
                <Label
                  htmlFor="current_password"
                  className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                >
                  Current Password
                </Label>
                <div className="tw:relative">
                  <Input
                    id="current_password"
                    name="current_password"
                    type={showNewPass ? "text" : "password"}
                    value={formData.current_password}
                    onChange={handleChange}
                    className={`${inputClasses} tw:pr-10`}
                    placeholder="Required to change password"
                  />
                </div>
                {touched.current_password && errors.current_password && (
                  <p className="tw:text-xs tw:text-red-600 tw:mt-1">
                    {errors.current_password}
                  </p>
                )}
              </div> */}

              {/* New & Confirm */}
              <div className="tw:grid tw:grid-cols-1 md:tw:grid-cols-2 tw:gap-6">
                {/* New Password */}
                <div className="tw:relative">
                  <Label
                    htmlFor="new_password1"
                    className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                  >
                    New Password
                  </Label>
                  <div className="tw:relative">
                    <Input
                      id="new_password1"
                      name="new_password1"
                      type={showNewPass ? "text" : "password"}
                      value={formData.new_password1}
                      onChange={handleChange}
                      className="tw:border tw:border-gray-300 tw:p-2 tw:rounded tw:text-gray-700 tw:pr-12 tw:pl-3 tw:w-full tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-transparent tw:transition-all tw:[&::-ms-reveal]:hidden"
                      placeholder="Min 6 characters"
                    />
                    <PasswordToggle
                      show={showNewPass}
                      setShow={setShowNewPass}
                    />{" "}
                    {/* 👈 add this */}
                  </div>
                  {touched.new_password1 && errors.new_password1 && (
                    <p className="tw:text-xs tw:text-red-600 tw:mt-1">
                      {errors.new_password1}
                    </p>
                  )}
                </div>

                {/* Confirm Password */}
                <div className="tw:relative">
                  <Label
                    htmlFor="new_password2"
                    className="tw:text-gray-700 tw:font-semibold tw:text-sm tw:dark:text-gray-100"
                  >
                    Confirm Password
                  </Label>
                  <div className="tw:relative">
                    <Input
                      id="new_password2"
                      name="new_password2"
                      type={showConfirmPass ? "text" : "password"}
                      value={formData.new_password2}
                      onChange={handleChange}
                      className="tw:border tw:border-gray-300 tw:p-2 tw:rounded tw:text-gray-700 tw:pr-12 tw:pl-3 tw:w-full tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-transparent tw:transition-all tw:[&::-ms-reveal]:hidden"
                      placeholder="Repeat new password"
                    />
                    <PasswordToggle
                      show={showConfirmPass}
                      setShow={setShowConfirmPass}
                    />
                  </div>
                  {touched.new_password2 && errors.new_password2 && (
                    <p className="tw:text-xs tw:text-red-600 tw:mt-1">
                      {errors.new_password2}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="tw:flex tw:gap-3 tw:pt-6 tw:pb-5 tw:justify-end">
              <Button
                type="button"
                variant="outline"
                onClick={handleReset}
                title="Clear Password"
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
              >
                Clear
              </Button>
              {/* <Button
                type="button"
                variant="outline"
                onClick={() => navigate("/dashboard")}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:border tw:border-gray-300 tw:hover:bg-gray-50 tw:dark:hover:bg-gray-800"
              >
                Cancel
              </Button> */}
              <Button
                type="submit"
                disabled={loading}
                className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:bg-blue-600 tw:text-white tw:hover:bg-blue-700 tw:focus:ring-2 tw:focus:ring-blue-900 tw:transition-all"
              >
                {loading ? (
                  <>
                    <div className="tw:animate-spin tw:rounded-full tw:h-2 tw:w-2 tw:border-2 tw:border-white tw:border-t-transparent tw:mr-2" />
                    Saving…
                  </>
                ) : (
                  <>Save</>
                )}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>
      <div className="tw:mt-30 tw:mb-0">
        <AppFooter />
      </div>
    </div>
  );
};

export default EditUserProfile;
