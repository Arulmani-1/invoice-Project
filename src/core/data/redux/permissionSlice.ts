import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface PermissionMap {
  [moduleName: string]: {
    allow_all: boolean;
    read: boolean;
    create: boolean;
    write: boolean;
    delete: boolean;
    export: boolean;
  };
}

interface PermissionState {
  roleId: number | null;          // Current logged user's role_id
  permissions: PermissionMap;     // Sidebar-filterable permission map
}

const initialState: PermissionState = {
  roleId: null,
  permissions: {},
};

const permissionSlice = createSlice({
  name: "permission",
  initialState,
  reducers: {
    setRoleId(state, action: PayloadAction<number>) {
      state.roleId = action.payload;
    },

    setPermissions(state, action: PayloadAction<PermissionMap>) {
      state.permissions = action.payload;
    },

    resetPermissions() {
      return initialState;
    },
  },
});

export const { setRoleId, setPermissions, resetPermissions } =
  permissionSlice.actions;

export default permissionSlice.reducer;
