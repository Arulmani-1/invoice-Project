import { useEffect } from "react";
import { useAppDispatch, useAppSelector } from "../core/data/redux/hooks";
import { setRoleId, setPermissions } from "../core/data/redux/permissionSlice";
import { getCurrentUser } from "../api/addUser";
import { getPermissions as fetchPermissions } from "../api/permissionMatrix";

const PermissionLoader = () => {
  const dispatch = useAppDispatch();
  const token = useAppSelector((s) => s.auth.token);

  useEffect(() => {
    if (!token) return;

    const load = async () => {
      try {
        // 1️⃣ Current user
        const me = await getCurrentUser(token);
        if (me.role_id !== null) {
          dispatch(setRoleId(me.role_id));
        }

        // 2️⃣ All permissions
        const res = await fetchPermissions(token);
        const all = res.permissions || [];

        // 3️⃣ Filter by role_id
        const filtered = all.filter((p: any) => p.role_id === me.role_id);

        // 4️⃣ Build permission map
        const map: any = {};
        filtered.forEach((p: any) => {
          map[p.module.module_name] = {
            allow_all: p.allow_all,
            read: p.read,
            create: p.create,
            write: p.write,
            delete: p.delete,
            export: p.export,
          };
        });

        // 5️⃣ Save to Redux
        dispatch(setPermissions(map));
      } catch (e) {
        console.error("Permission load failed:", e);
      }
    };

    load();
  }, [token]);

  return null;
};

export default PermissionLoader;
