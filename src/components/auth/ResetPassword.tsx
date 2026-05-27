import React, { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import {
  motion,
  AnimatePresence,
  useMotionValue,
  useTransform,
} from "framer-motion";
import { Eye, EyeOff } from "lucide-react";
import { resetPassword } from "../../api/resetPassword";
import { Button } from "../../components/ui/button";

import imgone from "../../../public/InvoiceOne.jpg";
import imgtwo from "../../../public/InvoiceTwo.jpg";
import imgthree from "../../../public/InvoiceThree.jpg";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  CardDescription,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { toast } from "sonner";

const ResetPassword: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const token = searchParams.get("token") || "";
  const images = [imgone, imgtwo, imgthree];
  const [current, setCurrent] = useState(0);

  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);

  const [formData, setFormData] = useState({
    newPassword: "",
    confirmPassword: "",
  });

  const [loading, setLoading] = useState(false);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const rotateX = useTransform(mouseY, [-300, 300], [10, -10]);
  const rotateY = useTransform(mouseX, [-300, 300], [-10, 10]);

  // Mouse move handler for tilt
  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    mouseX.set(e.clientX - rect.left - rect.width / 2);
    mouseY.set(e.clientY - rect.top - rect.height / 2);
  };

  // Reset tilt on mouse leave
  const handleMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
  };

  // 🧩 Handle Input Change
  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { id, value } = e.target;
    setFormData((prev) => ({ ...prev, [id]: value }));
  };

  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % images.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  // ❌ Cancel handler
  const handleCancel = () => {
    navigate("/login");
  };

  // ✅ Submit handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (formData.newPassword !== formData.confirmPassword) {
      toast.error("Passwords do not match!");
      return;
    }

    if (!token) {
      toast.error("Time Expired!");
      return;
    }

    try {
      setLoading(true);
      const response = await resetPassword(token, formData.newPassword);
      toast.success(response.message || "Password reset successful!");
      navigate("/login");
    } catch (error: any) {
      const detail = error?.response?.data?.detail;

      let details = error?.response?.data?.details;

      const message = error?.response?.data?.message;

      if (typeof details === "string") {
        details = details.replace(/^\d+\s*:\s*/, "");
      }

      toast.error(detail || details || message || "An unknown error occurred.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        className="tw:relative tw:flex tw:items-center tw:justify-center tw:min-h-screen tw:p-4"
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
      >
        {/* Background */}
        <div
          className="tw:absolute tw:inset-0 tw:-z-10 tw:h-full tw:w-full tw:bg-white
        tw:bg-[linear-gradient(to_right,#f0f0f0_1px,transparent_1px),linear-gradient(to_bottom,#f0f0f0_1px,transparent_1px)]
        tw:bg-[size:6rem_4rem]"
        >
          <motion.div
            className="tw:absolute tw:inset-0"
            style={{
              background:
                "radial-gradient(circle 800px at 100% 200px, #d5c5ff, transparent)",
              backgroundRepeat: "no-repeat",
              backgroundSize: "cover",
            }}
            animate={{
              backgroundPosition: ["100% 200px", "80% 250px", "100% 200px"],
            }}
            transition={{ duration: 10, ease: "easeInOut", repeat: Infinity }}
          />
        </div>

        <div className="tw:flex tw:flex-col tw:md:flex-row tw:rounded-3xl tw:shadow-2xl tw:overflow-hidden tw:bg-white/80 tw:backdrop-blur-md tw:w-full tw:max-w-3xl tw:mx-auto">
          <div className="tw:hidden tw:md:block tw:md:w-1/2 tw:relative tw:h-56 tw:md:h-auto">
            {images.map((img, index) => (
              <motion.div
                key={index}
                className="tw:absolute tw:inset-0 tw:bg-cover tw:bg-center"
                style={{ backgroundImage: `url(${img})` }}
                initial={{ opacity: 0 }}
                animate={{ opacity: current === index ? 1 : 0 }}
                transition={{ duration: 1 }}
              />
            ))}
          </div>

          {/* Card */}
          <div className="tw:w-full tw:md:w-1/2 tw:flex tw:items-center tw:justify-center tw:p-6">
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.8 }}
              className="tw:w-full tw:max-w-sm tw-relative tw:z-10"
              style={{ perspective: 1500 }}
            >
              <motion.div
                className="tw-relative"
                style={{ rotateX, rotateY }}
                onMouseMove={handleMouseMove}
                onMouseLeave={handleMouseLeave}
                whileHover={{ z: 10 }}
              >
                <Card className="tw:w-full tw:max-w-sm tw:shadow-2xl tw:bg-white/95 tw:backdrop-blur-md tw:border tw:border-gray-200 tw:rounded-2xl tw:p-8">
                  <CardHeader className="tw:text-center tw:mb-6">
                    <CardTitle className="tw:text-2xl tw:font-bold tw:text-gray-800">
                      Reset Password
                    </CardTitle>
                    <CardDescription className="tw:text-gray-600">
                      Enter your new password below
                    </CardDescription>
                  </CardHeader>

                  <CardContent className="tw:pt-2">
                    <form
                      onSubmit={handleSubmit}
                      className="tw:flex tw:flex-col tw:gap-6 tw:text-gray-900 "
                    >
                      {/* New Password */}
                      {/* New Password */}
                      <div className="tw:grid tw:gap-2 tw:relative">
                        <Label htmlFor="newPassword">New Password</Label>

                        <Input
                          id="newPassword"
                          type={showNewPassword ? "text" : "password"}
                          value={formData.newPassword}
                          onChange={handleChange}
                          className="tw:border tw:border-gray-300 tw:p-2 tw:rounded tw:text-gray-700 tw:pr-12 tw:pl-3 tw:w-full tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-transparent tw:transition-all tw:[&::-ms-reveal]:hidden"
                          autoComplete="new-password"
                          required
                        />

                        {/* Eye Icon */}
                        <span
                          onClick={() => setShowNewPassword(!showNewPassword)}
                          className="tw:absolute tw:right-3 tw:top-10 tw:cursor-pointer tw:text-gray-500"
                        >
                          {showNewPassword ? (
                            <Eye size={18} />
                          ) : (
                            <EyeOff size={18} />
                          )}
                        </span>
                      </div>

                      {/* Confirm Password */}
                      <div className="tw:grid tw:gap-2 tw:relative">
                        <Label htmlFor="confirmPassword ">
                          Confirm New Password
                        </Label>

                        <Input
                          id="confirmPassword"
                          type={showConfirmPassword ? "text" : "password"}
                          value={formData.confirmPassword}
                          onChange={handleChange}
                          autoComplete="new-password"
                          className="tw:border tw:border-gray-300 tw:p-2 tw:rounded tw:text-gray-700 tw:pr-12 tw:pl-3 tw:w-full tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-transparent tw:transition-all tw:[&::-ms-reveal]:hidden"
                          required
                        />

                        {/* Eye Icon */}
                        <span
                          onClick={() =>
                            setShowConfirmPassword(!showConfirmPassword)
                          }
                          className="tw:absolute tw:right-3 tw:top-10 tw:cursor-pointer tw:text-gray-500"
                        >
                          {showConfirmPassword ? (
                            <Eye size={18} />
                          ) : (
                            <EyeOff size={18} />
                          )}
                        </span>
                      </div>

                      {/* Buttons */}
                      <div className="tw:flex tw:justify-end tw:gap-3 tw:mt-2">
                        <Button
                          type="button"
                          variant="outline"
                          onClick={handleCancel}
                          className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:text-black tw:transition-all"
                        >
                          Cancel
                        </Button>
                        <Button
                          type="submit"
                          disabled={loading}
                          className="tw:h-9 tw:px-6 tw:text-sm tw:rounded-md tw:text-white tw:transition-all"
                        >
                          Update
                        </Button>
                      </div>
                    </form>
                  </CardContent>
                </Card>
              </motion.div>
            </motion.div>
          </div>
        </div>
      </motion.div>
    </AnimatePresence>
  );
};

export default ResetPassword;
