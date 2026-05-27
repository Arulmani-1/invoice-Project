import { Navigate } from "react-router-dom";
import { useAppSelector } from "../redux/hooks";
import type { JSX } from "react";

interface Props {
  module: string;
  children: JSX.Element;
}

export default function PageGuard({ module, children }: Props) {
  const permissions = useAppSelector((s) => s.permission.permissions);

  const mod = permissions?.[module];

  // ❌ No permission object → block
  if (!mod) return <Navigate to="/404" replace />;

  // ✅ Allow ALL access
  if (mod.allow_all) return children;

  // ✅ Allow page load if the user has READ permission
  if (mod.read) return children;

  // ❌ Block access
  return <Navigate to="/404" replace />;
}
