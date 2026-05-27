import { useAppSelector } from "../redux/hooks";

export type PermissionAction =
  | "read"
  | "write"
  | "create"
  | "delete"
  | "export"
  | "allow_all";

export function useCan(module: string, action: PermissionAction) {
  const permissions = useAppSelector((s) => s.permission.permissions);

  const mod = permissions?.[module];
  if (!mod) return false;

  if (mod.allow_all) return true;

  return Boolean(mod[action]);
}
