/// <reference path="./types/xanix.d.ts" />
export * from "./db";
export { default } from "./db";
export { Auth, type AuthUser, type LoginCredentials } from "./auth";
export {
  Confirm,
  ConfirmHost,
  type ConfirmOptions,
  type ConfirmVariant,
} from "./components/layout/ConfirmHost";
export {
  Drawer,
  DrawerHost,
  type DrawerOpenOptions,
} from "./components/layout/DrawerHost";
export {
  Notification,
  type NotificationSendInput,
  type NotificationSendResult,
  type NotificationType,
} from "./notifications";
export {
  Print,
  type PrintMode,
  type PrintPaperWidth,
  type PrintReceiptItem,
  type PrintReceiptPayload,
  type PrintResult,
  type PrintSettings,
  type PrintStatus,
} from "./print";
export {
  Socket,
  type SocketEmitOptions,
  type SocketEventMeta,
  type SocketHandler,
  type SocketScope,
  type SocketStatus,
  type SocketTargetOptions,
} from "./socket/client";
export { SocketHost } from "./socket/SocketHost";
export {
  ADMIN_PERMISSIONS,
  Permission,
  WORKSPACE_PERM_STATE_KEY,
  createPermissionChecker,
  permission,
  setActiveWorkspacePermissions,
  type ActiveWorkspacePermissionState,
  type AppPermissionInput,
  type PermissionChecker,
  type PermissionDefinition,
  type PermissionKey,
  type PermissionOptions,
} from "./permissions";
export * from "./hooks";
export * from "./utils";
export * from "./apps";
export * from "./integrations";
export type * from "./types";
