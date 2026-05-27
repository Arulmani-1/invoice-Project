import type { JSX } from "react";
import { useCan, type PermissionAction } from "./useCan";

export function ButtonGuard({
  module,
  action,
  children,
}: {
  module: string;
  action: PermissionAction;  // 🔥 FIXED
  children: JSX.Element;
}) {
  const allowed = useCan(module, action);
  return allowed ? children : null;
}
