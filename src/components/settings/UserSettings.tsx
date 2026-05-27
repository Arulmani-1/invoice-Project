import { useState } from "react";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "../../components/ui/card";
import { Button } from "../../components/ui/button";
import { Input } from "../../components/ui/input";
import { Label } from "../../components/ui/label";
import { Switch } from "../../components/ui/switch";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../../components/ui/select";
import { useToast } from "../../components/hooks/use-toast";

interface UserSettings {
  defaultStatus: string;
  defaultRole: string;
  notificationEmail: string;
  maxUsers: number;
  avatarSizeLimitMB: number;
}

export function UserSettings() {
  const { toast } = useToast();
  const [settings, setSettings] = useState<UserSettings>({
    defaultStatus: "active",
    defaultRole: "viewer",
    notificationEmail: "",
    maxUsers: 100,
    avatarSizeLimitMB: 2,
  });

  const handleInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const { name, value } = e.target;
    setSettings((prev) => ({ ...prev, [name]: value === "" ? 0 : parseFloat(value) }));
  };

  const handleSelectChange = (name: string, value: string) => {
    setSettings((prev) => ({ ...prev, [name]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings.notificationEmail.includes("@")) {
      toast({ title: "Invalid email address", variant: "destructive" });
      return;
    }
    if (settings.maxUsers < 0 || settings.avatarSizeLimitMB < 0) {
      toast({ title: "Values cannot be negative", variant: "destructive" });
      return;
    }
    toast({ title: "User settings saved successfully" });
    // Add API call to save settings here
  };

  return (
    <div className="tw:mx-auto tw:max-w-4xl tw:p-6 lg:tw:p-8">
      <div className="tw:pb-2 tw:mb-4">
        <div className="tw:flex tw:justify-between tw:items-center">
          <div>
            <h1 className="tw:text-2xl tw:font-semibold tw:text-indigo-700/90 tw:dark:text-indigo-100">
              User Settings
            </h1>
            <p className="tw:text-xs tw:text-gray-400 tw:font-semibold">
              Dashboard / Settings / User Settings
            </p>
          </div>
          <p className="tw:text-sm tw:text-gray-500 tw:font-semibold">
            {new Date().toLocaleDateString("en-US", {
              weekday: "long",
              month: "short",
              day: "numeric",
              year: "numeric",
            })}
          </p>
        </div>
      </div>
      <Card className="tw:bg-white tw:rounded-lg tw:shadow-md tw:hover:shadow-lg tw:transition-shadow tw:dark:bg-gray-900 tw:p-6">
        <CardHeader className="tw:border-b tw:border-gray-200 tw:dark:border-gray-700">
          <CardTitle className="tw:text-sm tw:font-bold tw:text-gray-800 tw:dark:text-gray-100 tw:mx-2 tw:p-3.5">
            User Configuration
          </CardTitle>
        </CardHeader>
        <CardContent className="tw:space-y-6 tw:pt-6">
          <div className="tw:grid tw:grid-cols-2 tw:gap-4">
            {/* Default Status */}
            <div className="tw:space-y-2">
              <Label htmlFor="defaultStatus" className="tw:block tw:mb-1">Default Status</Label>
              <div className="tw:flex tw:items-center tw:space-x-2">
                <Switch
                  id="defaultStatus"
                  checked={settings.defaultStatus === "active"}
                  onCheckedChange={(checked) => handleSelectChange("defaultStatus", checked ? "active" : "inactive")}
                  className="tw:data-[state=checked]:tw:bg-blue-600 tw:data-[state=unchecked]:tw:bg-red-600 tw:w-12 tw:h-6 tw:border tw:border-gray-300 tw:rounded-full tw:cursor-pointer tw:focus:outline-none tw:focus:ring-2 tw:focus:ring-indigo-500 tw:transition-colors"
                />
                <Label htmlFor="defaultStatus" className="tw:text-sm tw:font-semibold tw:text-gray-800 tw:dark:text-gray-100">
                  {settings.defaultStatus === "active" ? (
                    <span className="tw:text-blue-600">Active</span>
                  ) : (
                    <span className="tw:text-red-600">Inactive</span>
                  )}
                </Label>
              </div>
            </div>
            {/* Default Role */}
            <div className="tw:space-y-2">
              <Label htmlFor="defaultRole" className="tw:block tw:mb-1">Default Role</Label>
              <Select
                value={settings.defaultRole}
                onValueChange={(value) => handleSelectChange("defaultRole", value)}
              >
                <SelectTrigger className="tw:w-full tw:border tw:border-gray-300 tw:p-2 tw:rounded-lg">
                  <SelectValue placeholder="Select default role" />
                </SelectTrigger>
                <SelectContent className="tw:w-full tw:bg-white">
                  <SelectItem value="admin">Admin</SelectItem>
                  <SelectItem value="editor">Editor</SelectItem>
                  <SelectItem value="moderator">Moderator</SelectItem>
                  <SelectItem value="viewer">Viewer</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Notification Email */}
            <div className="tw:space-y-2">
              <Label htmlFor="notificationEmail" className="tw:block tw:mb-1">Notification Email</Label>
              <Input
                id="notificationEmail"
                name="notificationEmail"
                value={settings.notificationEmail}
                onChange={handleInputChange}
                placeholder="Enter notification email"
                className="tw:w-full tw:border tw:border-gray-300 tw:p-2 tw:rounded-lg"
              />
            </div>
            {/* Max Users */}
            <div className="tw:space-y-2">
              <Label htmlFor="maxUsers" className="tw:block tw:mb-1">Max Users</Label>
              <Input
                id="maxUsers"
                name="maxUsers"
                type="number"
                value={settings.maxUsers}
                onChange={handleInputChange}
                placeholder="Enter max users"
                className="tw:w-full tw:border tw:border-gray-300 tw:p-2 tw:rounded-lg"
              />
            </div>

            {/* Avatar Size Limit */}
            <div className="tw:space-y-2">
              <Label htmlFor="avatarSizeLimitMB" className="tw:block tw:mb-1">Avatar Size Limit (MB)</Label>
              <Input
                id="avatarSizeLimitMB"
                name="avatarSizeLimitMB"
                type="number"
                value={settings.avatarSizeLimitMB}
                onChange={handleInputChange}
                placeholder="Enter size limit (MB)"
                className="tw:w-full tw:border tw:border-gray-300 tw:p-2 tw:rounded-lg"
                step="0.5"
              />
            </div>
          </div>
          <div className="tw:flex tw:justify-end">
            <Button onClick={handleSubmit} className="btn btn-primary">Save Changes</Button>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}