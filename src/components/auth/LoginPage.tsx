import { Button } from "../../components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { motion, useMotionValue, useTransform } from "framer-motion";
import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import imgone from "../../../public/InvoiceOne.jpg";
import imgtwo from "../../../public/InvoiceTwo.jpg";
import imgthree from "../../../public/InvoiceThree.jpg";
import { loginUser, sendForgotPassword } from "../../api/auth"; // Added sendForgotPassword here
import { useAppDispatch } from "../../core/data/redux/hooks";
import { login, logout } from "../../core/data/redux/authSlice";
import { toast } from "sonner";
import { Eye, EyeOff } from "lucide-react";

const images = [imgone, imgtwo, imgthree];

export function LoginPage() {
  const dispatch = useAppDispatch();
  const [current, setCurrent] = useState(0);
  const [showForgotPassword, setShowForgotPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [rememberMe, setRememberMe] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();
  const [showPassword, setShowPassword] = useState(false);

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

  // 🖼️ Background carousel
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrent((prev) => (prev + 1) % images.length);
    }, 2500);
    return () => clearInterval(interval);
  }, []);

  // 🧠 Session expiry checker
  useEffect(() => {
    const token = localStorage.getItem("token");
    const expiry = localStorage.getItem("token_expiry");

    if (token && expiry) {
      const now = Math.floor(Date.now() / 1000);
      if (now >= parseInt(expiry)) {
        // Token expired
        localStorage.removeItem("token");
        localStorage.removeItem("token_expiry");
        toast.warning("Session expired, please login again.");
        navigate("/");
      }
    }
  }, [navigate, toast]);

  // 🔐 Login handler (integrates with backend)
  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);

    try {
      const res = await loginUser({
        username: email,
        password: password,
        remember_me: rememberMe,
      });

      if (res.access_token) {
        const token = res.access_token;
        const tokenParts = token.split(".");
        const payload = JSON.parse(atob(tokenParts[1]));
        const expiry = payload?.exp || 0;

        // ✅ Store using consistent key
        localStorage.setItem("authToken", token);
        localStorage.setItem("token_expiry", expiry.toString());

        // ✅ Update Redux state
        dispatch(login(token));

        // ✅ Auto logout timer
        const expiresInMs = expiry * 1000 - Date.now();
        if (expiresInMs > 0) {
          setTimeout(() => {
            dispatch(logout());
            localStorage.removeItem("authToken");
            localStorage.removeItem("token_expiry");
            toast.warning("Session expired, please login again.");
            navigate("/login");
          }, expiresInMs);
        }

        toast.success("Login successful!");
        navigate("/dashboard", { replace: true });
      }
    } catch (err) {
      // toast("Invalid credentials or server error.");
    } finally {
      setLoading(false);
    }
  };

  // 🔑 Dynamic Forgot Password handler (now calls API!)
  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetEmail.trim()) {
      toast.error("Please enter a valid email address.");
      return; // Early exit for validation
    }

    setLoading(true); // Reuse loading state for button disable

    try {
      const res = await sendForgotPassword(resetEmail);
      toast.success(res?.message || "Password reset link sent to your email!"); // Use API response message
      setShowForgotPassword(false);
      setResetEmail(""); // Clear the field
    } catch (err: any) {
      // Align with your API's error handling—show user-friendly message
      const errorMsg =
        err.message || "Failed to send reset link. Please try again.";
      toast.error(errorMsg);
      // Don't close modal on error—let them retry
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="tw:relative tw:flex tw:items-center tw:justify-center tw:min-h-screen tw:p-4">
      {/* Background Grid + Animated Radial Gradient */}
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

      {/* Main Login Box */}
      <div className="tw:flex tw:flex-col tw:md:flex-row tw:rounded-3xl tw:shadow-2xl tw:overflow-hidden tw:bg-white/80 tw:backdrop-blur-md tw:w-full tw:max-w-3xl tw:mx-auto">
        {/* Left Carousel — Hidden on mobile, visible on md+ */}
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

        {/* Right Login Card — Full width on mobile, half on md+ */}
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
                    Login to your account
                  </CardTitle>
                </CardHeader>
                <CardContent className="tw:pt-0 tw:px-0">
                  <form
                    className="tw:flex tw:flex-col tw:gap-6"
                    onSubmit={handleLogin}
                  >
                    <Label htmlFor="email" className="tw:text-gray-700">
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      className="tw:border tw:border-gray-300 tw:p-2 tw:rounded tw:text-gray-700"
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="Enter your email"
                      required
                    />

                    <div className="tw:grid tw:gap-2">
                      <Label htmlFor="password" className="tw:text-gray-700">
                        Password
                      </Label>
                      {/* Password Input with Eye Icon Inside */}
                      <div className="tw:relative">
                        <Input
                          id="password"
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          className="tw:border tw:border-gray-300 tw:p-2 tw:rounded tw:text-gray-700 tw:pr-12 tw:pl-3 tw:w-full tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:focus:border-transparent tw:transition-all tw:[&::-ms-reveal]:hidden"
                          placeholder="Enter your password"
                          required
                        />

                        {/* Eye Toggle Button - Touches the right border perfectly */}
                        <button
                          type="button"
                          onClick={() => setShowPassword((prev) => !prev)}
                          className="tw:absolute tw:inset-y-0 tw:right-0 tw:flex tw:items-center tw:pr-3 tw:pl-4 tw:text-gray-500 hover:tw:text-gray-700 tw:transition-colors tw:focus:outline-none"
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

                      <div className="tw:flex tw:items-center tw:justify-between tw:mt-1">
                        <label className="tw:flex tw:items-center tw:space-x-2 tw:text-sm tw:text-gray-600">
                          <input
                            type="checkbox"
                            checked={rememberMe}
                            onChange={(e) => setRememberMe(e.target.checked)}
                            className="tw:h-4 tw:w-4 tw:rounded tw:border-gray-300 tw:text-indigo-600 tw:focus:ring-indigo-500"
                          />
                          <span>Remember me</span>
                        </label>

                        <button
                          type="button"
                          onClick={() => setShowForgotPassword(true)}
                          className="tw:text-sm tw:text-blue-600 tw:underline-offset-4 tw:hover:underline"
                        >
                          Forgot password?
                        </button>
                      </div>
                    </div>
                    <Button
                      type="submit"
                      disabled={loading}
                      className="tw:w-full tw:px-6 tw:py-3 tw:rounded-lg tw:bg-indigo-400 tw:hover:bg-indigo-500/90"
                    >
                      {loading ? "Logging in..." : "Login"}
                    </Button>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Forgot Password Modal */}
      {showForgotPassword && (
        <div className="tw:fixed tw:inset-0 tw:z-50 tw:flex tw:items-center tw:justify-center tw:bg-black/50">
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
              <Card className="tw:w-full tw:max-w-sm tw:p-8 tw:shadow-2xl tw:rounded-2xl tw:bg-white/95 tw:backdrop-blur-md">
                <CardHeader className="tw:text-center tw:mb-4">
                  <CardTitle className="tw:text-xl tw-font-bold tw:text-gray-900">
                    Forgot Password
                  </CardTitle>
                  <CardDescription className="tw:text-gray-700 tw:mt-1 tw:px-1 tw:py-1">
                    Enter your email to receive a password reset link
                  </CardDescription>
                </CardHeader>
                <CardContent className="tw:pt-0 tw:px-0">
                  <form
                    onSubmit={handleForgotPassword}
                    className="tw:flex tw:flex-col tw:gap-4"
                  >
                    <div className="tw:grid tw:gap-2">
                      <Label htmlFor="resetEmail">Email</Label>
                      <Input
                        id="resetEmail"
                        type="email"
                        value={resetEmail}
                        onChange={(e) => setResetEmail(e.target.value)}
                        placeholder="m@example.com"
                        required
                      />
                    </div>
                    <div className="tw:flex tw:justify-end tw:gap-2 tw:mt-2">
                      <Button
                        type="button"
                        variant="outline"
                        onClick={() => setShowForgotPassword(false)} // Fixed: Now closes the modal
                      >
                        Cancel
                      </Button>
                      <Button
                        type="submit"
                        disabled={loading} // Disable during API call
                        className="tw:bg-indigo-400 tw:hover:bg-indigo-500/90 tw:rounded-md tw:px-4 tw:py-2"
                      >
                        {loading ? "Sending..." : "Send Link"}
                      </Button>
                    </div>
                  </form>
                </CardContent>
              </Card>
            </motion.div>
          </motion.div>
        </div>
      )}
    </div>
  );
}
export default LoginPage;
