import { useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useAppDispatch, useAppSelector } from "../../core/data/redux/hooks";
import { logout } from "../../core/data/redux/authSlice";
import { toast } from "sonner";

export function useAutoLogout() {
  const dispatch = useAppDispatch();
  const navigate = useNavigate();
  const token = useAppSelector((state) => state.auth.token);

  useEffect(() => {
    if (!token) return;

    let inactivityTimer: ReturnType<typeof setTimeout>;
    let warningTimer: ReturnType<typeof setTimeout>;

    const INACTIVITY_LIMIT = 15 * 60 * 1000;   // 15 minutes total
    const WARNING_TIME = 30 * 1000;            // 30 seconds before logout
    const WARNING_TRIGGER = INACTIVITY_LIMIT - WARNING_TIME; // 14m 30s

    const logoutUser = () => {
      dispatch(logout());
      toast.warning("Logged out due to inactivity.");
      localStorage.removeItem("authToken");
      localStorage.removeItem("token_expiry");
      navigate("/login", { replace: true });
    };

    const startTimers = () => {
      // Clear previous timers
      clearTimeout(inactivityTimer);
      clearTimeout(warningTimer);

      // 14 minutes 30 seconds → show warning
      warningTimer = setTimeout(() => {
        toast.info("You will be logged out in 30 seconds due to inactivity.");
      }, WARNING_TRIGGER);

      // 15 minutes → logout
      inactivityTimer = setTimeout(() => {
        logoutUser();
      }, INACTIVITY_LIMIT);
    };

    const resetTimers = () => {
      startTimers();
    };

    // User activity resets the timers
    const events = ["mousemove", "keydown", "click", "scroll", "touchstart"];
    events.forEach((event) => window.addEventListener(event, resetTimers));

    startTimers(); // Start initial timers

    return () => {
      events.forEach((event) =>
        window.removeEventListener(event, resetTimers)
      );
      clearTimeout(inactivityTimer);
      clearTimeout(warningTimer);
    };
  }, [token, dispatch, navigate]);
}
