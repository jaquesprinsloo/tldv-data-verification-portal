import { useState, useEffect, useCallback } from "react";
import { FunctionsHttpError } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { toast } from "sonner";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ProfileDetailsDialog } from "./ProfileDetailsDialog";
import { Badge } from "@/components/ui/badge";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { CheckCircle2, XCircle, Loader2, Send, Eye, ScrollText } from "lucide-react";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";
import { startImpersonation } from "@/hooks/useImpersonation";
import { ClientAuditTrailDialog } from "./ClientAuditTrailDialog";

interface Profile {
  id: string;
  email: string;
  full_name: string;
  created_at: string;
  roles?: string[];
}

export const ProfileManagement = () => {
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [selectedRole, setSelectedRole] = useState<"admin" | "master_admin" | "examiner" | "client_facing">("admin");
  // Activity trail of a single profile (sign ins, searches, downloads).
  const [trailFor, setTrailFor] = useState<Profile | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [searchFilter, setSearchFilter] = useState("");
  const [selectedProfile, setSelectedProfile] = useState<Profile | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [emailStatus, setEmailStatus] = useState<"idle" | "checking" | "available" | "taken">("idle");
  const [resendingId, setResendingId] = useState<string | null>(null);
  const [impersonatingId, setImpersonatingId] = useState<string | null>(null);
  const queryClient = useQueryClient();

  // Debounced email availability check
  const checkEmailAvailability = useCallback(async (emailToCheck: string) => {
    if (!emailToCheck || !emailToCheck.includes("@")) {
      setEmailStatus("idle");
      return;
    }

    setEmailStatus("checking");

    try {
      const { data, error } = await supabase
        .from("profiles")
        .select("id")
        .eq("email", emailToCheck.toLowerCase().trim())
        .maybeSingle();

      if (error) {
        console.error("Email check error:", error);
        setEmailStatus("idle");
        return;
      }

      if (!data) {
        setEmailStatus("available");
        return;
      }
      // A leftover profile with no role (from a deleted profile) can be reused
      const { data: roles } = await supabase.from("user_roles").select("role").eq("user_id", data.id);
      setEmailStatus(roles && roles.length > 0 ? "taken" : "available");
    } catch (err) {
      console.error("Email check failed:", err);
      setEmailStatus("idle");
    }
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => {
      checkEmailAvailability(email);
    }, 500); // 500ms debounce

    return () => clearTimeout(timer);
  }, [email, checkEmailAvailability]);

  const { data: profiles, isLoading: isLoadingProfiles } = useQuery({
    queryKey: ['admin-profiles'],
    queryFn: async () => {
      const { data: userData } = await supabase.auth.getUser();
      if (!userData?.user) throw new Error("Not authenticated");

      // Check if current user is master admin
      const { data: roleData } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", userData.user.id)
        .eq("role", "master_admin")
        .single();

      if (!roleData) throw new Error("Not authorized");

      // Fetch all profiles with admin or master_admin roles
      const { data: allRoles } = await supabase
        .from("user_roles")
        .select("user_id, role")
        .in("role", ["admin", "master_admin", "examiner", "client_facing"]);

      if (!allRoles || allRoles.length === 0) return [];

      // Get unique user IDs
      const userIds = [...new Set(allRoles.map(r => r.user_id))];
      
      // Create a map of user_id to roles
      const userRolesMap: Record<string, string[]> = {};
      allRoles.forEach(r => {
        if (!userRolesMap[r.user_id]) {
          userRolesMap[r.user_id] = [];
        }
        userRolesMap[r.user_id].push(r.role);
      });

      const { data: profilesData } = await supabase
        .from("profiles")
        .select("*")
        .in("id", userIds);

      // Add roles to each profile
      const profilesWithRoles = (profilesData || []).map(profile => ({
        ...profile,
        roles: userRolesMap[profile.id] || []
      }));

      return profilesWithRoles as Profile[];
    }
  });

  const handleCreateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setPasswordError("");
    
    if (emailStatus === "taken") {
      toast.error("This email is already in use. Please choose a different email.");
      return;
    }

    if (password !== confirmPassword) {
      toast.error("Passwords do not match");
      return;
    }

    if (password.length < 8) {
      toast.error("Password must be at least 8 characters");
      return;
    }

    setIsLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const response = await supabase.functions.invoke('create-admin-user', {
        body: {
          email,
          firstName,
          lastName,
          password,
          role: selectedRole,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      // The SDK keeps non-2xx response bodies on the error, not in data.
      const result: { error?: unknown; code?: unknown } | null = response.error instanceof FunctionsHttpError
        ? await response.error.context.json().catch(() => null)
        : response.data;
      const responseError = typeof result?.error === "string" ? result.error : "";
      if (response.error || responseError || result?.code === "weak_password") {
        if (result?.code === "weak_password" || /password is known to be weak|password is too weak/i.test(responseError)) {
          setPasswordError("This password was rejected as unsafe. Choose a new, unique password, then update Confirm Password and try again.");
          document.getElementById("password")?.focus();
        } else if (responseError.includes("already been registered") || responseError.includes("already exists")) {
          toast.error("A user with this email address already exists. Please use a different email.");
        } else {
          toast.error(responseError || "Could not create the profile. Please try again.");
        }
        return;
      }

      toast.success(`${selectedRole === 'master_admin' ? 'Master Admin' : selectedRole === 'examiner' ? 'Examiner' : selectedRole === 'client_facing' ? 'Client Facing profile' : 'Admin'} created successfully! Login credentials have been sent to their email.`);
      setFirstName("");
      setLastName("");
      setEmail("");
      setPassword("");
      setConfirmPassword("");
      setSelectedRole("admin");
      queryClient.invalidateQueries({ queryKey: ['admin-profiles'] });
    } catch (error: any) {
      const errorMessage = error?.message || "Failed to create profile";
      toast.error(errorMessage);
    } finally {
      setIsLoading(false);
    }
  };

  const handleProfileClick = (profile: Profile) => {
    setSelectedProfile(profile);
    setDialogOpen(true);
  };

  const handleDialogUpdate = () => {
    queryClient.invalidateQueries({ queryKey: ['admin-profiles'] });
  };

  const handleProfileDeleted = (userId: string) => {
    // Remove the row synchronously so it cannot be opened while the refresh is in flight.
    queryClient.setQueryData<Profile[]>(['admin-profiles'], (current) =>
      current?.filter((item) => item.id !== userId) ?? []
    );
    setSelectedProfile((current) => current?.id === userId ? null : current);
    setTrailFor((current) => current?.id === userId ? null : current);
    setDialogOpen(false);
    queryClient.invalidateQueries({ queryKey: ['admin-profiles'] });
  };

  const handleResendCredentials = async (e: React.MouseEvent, profile: Profile) => {
    e.stopPropagation(); // Prevent opening the profile dialog
    
    setResendingId(profile.id);
    
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error("Not authenticated");

      const response = await supabase.functions.invoke('resend-admin-credentials', {
        body: {
          userId: profile.id,
          email: profile.email,
          fullName: profile.full_name,
        },
        headers: {
          Authorization: `Bearer ${session.access_token}`
        }
      });

      const responseError = response.error ? ((response.data as any)?.error || response.error.message) : (response.data as any)?.error;
      if (responseError) {
        toast.error(responseError);
        return;
      }

      toast.success(`Password reset email sent to ${profile.email}`);
    } catch (error: any) {
      toast.error(error?.message || "Failed to resend credentials");
    } finally {
      setResendingId(null);
    }
  };

  const handleImpersonate = async (e: React.MouseEvent, profile: Profile) => {
    e.stopPropagation();

    const roles = profile.roles || [];
    // Prefer the more privileged role if the user has multiple.
    const role: "admin" | "master_admin" | "examiner" | "client_facing" =
      (roles.includes("master_admin") && "master_admin") ||
      (roles.includes("admin") && "admin") ||
      (roles.includes("examiner") && "examiner") ||
      (roles.includes("client_facing") && "client_facing") ||
      "admin";

    // Prevent master from impersonating themselves.
    const { data: userData } = await supabase.auth.getUser();
    if (userData?.user?.id === profile.id) {
      toast.error("You are already signed in as this user.");
      return;
    }

    const confirmed = window.confirm(
      `View the portal as ${profile.full_name || profile.email} (${role})?\n\n` +
        `You will see exactly what this user sees. All actions remain logged under your master account.`
    );
    if (!confirmed) return;

    setImpersonatingId(profile.id);
    try {
      await startImpersonation({
        userId: profile.id,
        role,
        fullName: profile.full_name || "",
        email: profile.email,
        startedAt: new Date().toISOString(),
      });
      // Hard navigate so every query / auth check remounts under the new effective user.
      window.location.href = role === "examiner" ? "/examiner" : "/admin/portal";
    } catch (err: any) {
      toast.error(err?.message || "Failed to start impersonation");
      setImpersonatingId(null);
    }
  };

  const filteredProfiles = profiles?.filter(profile => 
    (profile.full_name?.toLowerCase() || '').includes(searchFilter.toLowerCase()) ||
    profile.email.toLowerCase().includes(searchFilter.toLowerCase())
  ) || [];

  return (
    <div className="min-h-screen bg-black p-8">
      <div className="max-w-6xl mx-auto">
        <h1 className="text-4xl font-bold text-white mb-8">Master Profile - User Management</h1>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          {/* Create Profile Form */}
          <Card className="p-6 bg-black border-2 border-red-600">
            <h2 className="text-2xl font-bold text-white mb-6">Create New Profile</h2>
            <form onSubmit={handleCreateProfile} className="space-y-4">
              <div>
                <Label htmlFor="firstName" className="text-white">First Name</Label>
                <Input
                  id="firstName"
                  value={firstName}
                  onChange={(e) => setFirstName(e.target.value)}
                  required
                  className="bg-black border-red-600 text-white"
                />
              </div>
              <div>
                <Label htmlFor="lastName" className="text-white">Last Name</Label>
                <Input
                  id="lastName"
                  value={lastName}
                  onChange={(e) => setLastName(e.target.value)}
                  required
                  className="bg-black border-red-600 text-white"
                />
              </div>
              <div>
                <Label htmlFor="email" className="text-white">Email Address</Label>
                <div className="relative">
                  <Input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    className={`bg-black border-red-600 text-white pr-10 ${
                      emailStatus === "taken" ? "border-red-500" : 
                      emailStatus === "available" ? "border-green-500" : ""
                    }`}
                  />
                  <div className="absolute right-3 top-1/2 -translate-y-1/2">
                    {emailStatus === "checking" && (
                      <Loader2 className="h-4 w-4 text-gray-400 animate-spin" />
                    )}
                    {emailStatus === "available" && (
                      <CheckCircle2 className="h-4 w-4 text-green-500" />
                    )}
                    {emailStatus === "taken" && (
                      <XCircle className="h-4 w-4 text-red-500" />
                    )}
                  </div>
                </div>
                {emailStatus === "taken" && (
                  <p className="text-red-500 text-xs mt-1">This email is already in use</p>
                )}
                {emailStatus === "available" && (
                  <p className="text-green-500 text-xs mt-1">Email is available</p>
                )}
              </div>
              <div>
                <Label htmlFor="password" className="text-white">Password</Label>
                <Input
                  id="password"
                  type="password"
                  autoComplete="new-password"
                  value={password}
                  onChange={(e) => {
                    setPassword(e.target.value);
                    setPasswordError("");
                  }}
                  aria-invalid={!!passwordError}
                  aria-describedby={passwordError ? "create-profile-password-error" : undefined}
                  required
                  minLength={8}
                  className="bg-black border-red-600 text-white"
                  placeholder="Minimum 8 characters"
                />
                {passwordError && (
                  <p id="create-profile-password-error" role="alert" className="mt-1 text-sm text-destructive">
                    {passwordError}
                  </p>
                )}
              </div>
              <div>
                <Label htmlFor="confirmPassword" className="text-white">Confirm Password</Label>
                <Input
                  id="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  required
                  className="bg-black border-red-600 text-white"
                />
              </div>
              <div>
                <Label htmlFor="role" className="text-white">Role</Label>
                <Select value={selectedRole} onValueChange={(value: "admin" | "master_admin" | "examiner" | "client_facing") => setSelectedRole(value)}>
                  <SelectTrigger className="bg-black border-red-600 text-white">
                    <SelectValue placeholder="Select role" />
                  </SelectTrigger>
                  <SelectContent className="bg-black border-red-600">
                    <SelectItem value="admin" className="text-white hover:bg-red-600/20">Admin</SelectItem>
                    <SelectItem value="master_admin" className="text-white hover:bg-red-600/20">Master Admin</SelectItem>
                    <SelectItem value="examiner" className="text-white hover:bg-red-600/20">Examiner</SelectItem>
                    <SelectItem value="client_facing" className="text-white hover:bg-red-600/20">Client Facing</SelectItem>
                  </SelectContent>
                </Select>
                <p className="text-gray-500 text-xs mt-1">
                  {selectedRole === 'master_admin' 
                    ? 'Master Admins have full access including user management' 
                    : selectedRole === 'examiner'
                    ? 'Examiners can view assigned polygraph appointments and candidate data'
                    : selectedRole === 'client_facing'
                    ? 'Client Facing profiles get a read-only view: screening progress, account search, released reports and indemnities — no costs, invoicing or supplier reports'
                    : 'Admins have access based on assigned permissions'}
                </p>
              </div>
              <p className="text-gray-400 text-sm">
                Login credentials will be emailed to the user securely.
              </p>
              <Button
                type="submit"
                disabled={isLoading || emailStatus === "taken" || emailStatus === "checking"}
                className="w-full bg-red-600 hover:bg-red-700 text-white disabled:opacity-50"
              >
                {isLoading ? "Creating..." : emailStatus === "checking" ? "Checking email..." : "Create Profile"}
              </Button>
            </form>
          </Card>

          {/* Profiles List */}
          <Card className="p-6 bg-black border-2 border-red-600">
            <h2 className="text-2xl font-bold text-white mb-6">Admin Profiles</h2>
            <div className="mb-4">
              <Label htmlFor="search" className="text-white">Search Profiles</Label>
              <Input
                id="search"
                placeholder="Filter by name or email..."
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                className="bg-black border-red-600 text-white"
              />
            </div>
            <p className="text-gray-400 text-sm mb-4">
              Click on a profile to manage details, roles, and password.
            </p>
            <div className="space-y-3 max-h-96 overflow-y-auto">
              {isLoadingProfiles ? (
                <p className="text-gray-400">Loading profiles...</p>
              ) : filteredProfiles.length === 0 ? (
                <p className="text-gray-400">No profiles found</p>
              ) : (
                filteredProfiles.map((profile) => (
                  <div
                    key={profile.id}
                    onClick={() => handleProfileClick(profile)}
                    className="p-4 border border-red-600/50 rounded-lg hover:bg-red-600/10 transition-colors cursor-pointer"
                  >
                    <div className="flex justify-between items-start">
                      <div className="flex-1">
                        <p className="text-white font-semibold">{profile.full_name || 'No name'}</p>
                        <p className="text-gray-400 text-sm">{profile.email}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => handleImpersonate(e, profile)}
                                disabled={impersonatingId === profile.id}
                                className="h-8 w-8 p-0 text-gray-400 hover:text-white hover:bg-red-600/20"
                              >
                                {impersonatingId === profile.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Eye className="h-4 w-4" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>View portal as this user</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => { e.stopPropagation(); setTrailFor(profile); }}
                                className="h-8 w-8 p-0 text-gray-400 hover:text-white hover:bg-red-600/20"
                              >
                                <ScrollText className="h-4 w-4" />
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>View activity trail (sign ins, searches, downloads)</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <TooltipProvider>
                          <Tooltip>
                            <TooltipTrigger asChild>
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={(e) => handleResendCredentials(e, profile)}
                                disabled={resendingId === profile.id}
                                className="h-8 w-8 p-0 text-gray-400 hover:text-white hover:bg-red-600/20"
                              >
                                {resendingId === profile.id ? (
                                  <Loader2 className="h-4 w-4 animate-spin" />
                                ) : (
                                  <Send className="h-4 w-4" />
                                )}
                              </Button>
                            </TooltipTrigger>
                            <TooltipContent>
                              <p>Resend password reset email</p>
                            </TooltipContent>
                          </Tooltip>
                        </TooltipProvider>
                        <div className="flex gap-1 flex-wrap justify-end">
                          {profile.roles?.map(role => (
                            <Badge 
                              key={role} 
                              variant="outline" 
                              className={`text-xs ${
                                role === 'master_admin' 
                                  ? 'border-yellow-500 text-yellow-500' 
                                  : role === 'examiner'
                                  ? 'border-blue-500 text-blue-500'
                                  : role === 'client_facing'
                                  ? 'border-emerald-500 text-emerald-500'
                                  : 'border-red-500 text-red-500'
                              }`}
                            >
                              {role === 'master_admin' ? 'Master' : role === 'examiner' ? 'Examiner' : role === 'client_facing' ? 'Client Facing' : 'Admin'}
                            </Badge>
                          ))}
                        </div>
                      </div>
                    </div>
                    <p className="text-gray-500 text-xs mt-1">
                      Created: {new Date(profile.created_at).toLocaleDateString()}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        </div>
      </div>

      <ClientAuditTrailDialog
        userId={trailFor?.id ?? null}
        userLabel={trailFor ? (trailFor.full_name || trailFor.email) : ""}
        open={!!trailFor}
        onOpenChange={(v) => { if (!v) setTrailFor(null); }}
      />

      <ProfileDetailsDialog
        profile={selectedProfile}
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        onUpdate={handleDialogUpdate}
        onDeleted={handleProfileDeleted}
      />
    </div>
  );
};
