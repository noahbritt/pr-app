"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Mail, Check, X, Loader2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Alert, AlertDescription } from "@/components/ui/alert";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { GmailAccessDisclosure } from "@/components/security/gmail-access-disclosure";
import { toast } from "sonner";

const profileSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  school: z.string().optional(),
  graduation_year: z.string().optional(),
  major: z.string().optional(),
  background_summary: z.string().optional(),
  default_follow_up_delay: z.number().int().min(1).max(30),
  max_follow_ups: z.number().int().min(1).max(5),
  email_signature: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface UserData {
  id: string;
  email: string;
  full_name: string;
  gmail_connected: boolean;
  gmail_reconnect_required?: boolean;
  preferences: {
    school?: string;
    graduation_year?: string;
    major?: string;
    background_summary?: string;
    default_follow_up_delay?: number;
    max_follow_ups?: number;
    email_signature?: string;
  } | null;
}

function getGmailErrorMessage(errorCode: string): string {
  const messages: Record<string, string> = {
    oauth_access_denied:
      "Google blocked access. If the app is in testing mode, your email must be added as an approved test user in Google Cloud OAuth.",
    missing_state: "OAuth session expired. Please try connecting Gmail again.",
    invalid_state: "OAuth validation failed. Please try connecting Gmail again.",
    state_mismatch: "OAuth validation failed. Please try connecting Gmail again.",
    state_expired: "OAuth session expired. Please try connecting Gmail again.",
    no_code: "Google did not return an authorization code. Please try again.",
    no_token: "Google did not return access tokens. Please try again.",
    user_not_found: "Unable to find your user record. Please refresh and try again.",
    save_failed: "Connected to Google, but failed to save tokens. Please try again.",
    callback_failed: "OAuth callback failed. Please try again.",
  };

  return messages[errorCode] || `Gmail connection failed: ${errorCode}`;
}

export function SettingsContent() {
  const searchParams = useSearchParams();
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  const gmailConnected = searchParams.get("gmail_connected");
  const error = searchParams.get("error");

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      school: "",
      graduation_year: "",
      major: "",
      background_summary: "",
      default_follow_up_delay: 5,
      max_follow_ups: 2,
      email_signature: "",
    },
  });

  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await fetch("/api/users/me");
        if (!response.ok) throw new Error("Failed to fetch user");
        const userData = await response.json();
        setUser(userData);

        // Update form with user data
        form.reset({
          full_name: userData.full_name || "",
          school: userData.preferences?.school || "",
          graduation_year: userData.preferences?.graduation_year || "",
          major: userData.preferences?.major || "",
          background_summary: userData.preferences?.background_summary || "",
          default_follow_up_delay:
            userData.preferences?.default_follow_up_delay || 5,
          max_follow_ups: userData.preferences?.max_follow_ups || 2,
          email_signature: userData.preferences?.email_signature || "",
        });
      } catch (error) {
        console.error("Error fetching user:", error);
        toast.error("Failed to load settings");
      } finally {
        setIsLoading(false);
      }
    };

    fetchUser();
  }, [form]);

  useEffect(() => {
    if (gmailConnected === "true") {
      toast.success("Gmail connected successfully!");
    }
    if (error) {
      toast.error(getGmailErrorMessage(error), { duration: 8000 });
    }
  }, [gmailConnected, error]);

  const onSubmit = async (data: ProfileFormValues) => {
    setIsSaving(true);
    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          full_name: data.full_name,
          preferences: {
            school: data.school,
            graduation_year: data.graduation_year,
            major: data.major,
            background_summary: data.background_summary,
            default_follow_up_delay: data.default_follow_up_delay,
            max_follow_ups: data.max_follow_ups,
            email_signature: data.email_signature,
          },
        }),
      });

      if (!response.ok) throw new Error("Failed to save settings");

      const updatedUser = await response.json();
      setUser(updatedUser);
      toast.success("Settings saved successfully");
    } catch (error) {
      console.error("Error saving settings:", error);
      toast.error("Failed to save settings");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConnectGmail = () => {
    // Redirect to Google OAuth
    window.location.href = "/api/auth/google";
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-white/50">Loading settings...</p>
      </div>
    );
  }

  return (
    <div className="max-w-3xl space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-white">Settings</h1>
        <p className="text-sm text-white/60">
          Manage your profile and preferences
        </p>
      </div>

      {/* Gmail Connection */}
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Mail className="h-5 w-5" />
            Gmail Connection
          </CardTitle>
          <CardDescription>
            Connect your Gmail account to send emails directly from CoffeePing.
            Signing in with Google is separate from granting Gmail API access.
          </CardDescription>
        </CardHeader>
        <CardContent>
          {user?.gmail_connected ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-green-600">
                <Check className="h-5 w-5" />
                <span>Gmail connected to {user.email}</span>
              </div>
              <Button variant="outline" size="sm" onClick={handleConnectGmail}>
                Reconnect
              </Button>
            </div>
          ) : (
            <div className="space-y-4">
              <GmailAccessDisclosure showTestingModeNote />
              <Alert>
                <X className="h-4 w-4 text-red-500" />
                <AlertDescription>
                  {user?.gmail_reconnect_required
                    ? "Your stored Gmail connection is no longer usable and needs to be reconnected. This can happen after encryption/key upgrades or a stale token state."
                    : "Gmail is not connected. You won&apos;t be able to send emails until you connect your account. If you see Google \"Access blocked\" (403), ask us to add your email as an approved test user in Google Cloud OAuth."}
                </AlertDescription>
              </Alert>
              <Button onClick={handleConnectGmail}>
                <Mail className="mr-2 h-4 w-4" />
                {user?.gmail_reconnect_required
                  ? "Reconnect Gmail"
                  : "Review permissions and connect Gmail"}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Profile Form */}
      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle>Profile</CardTitle>
              <CardDescription>
                This information is used to personalize your AI-generated
                emails
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <FormField
                control={form.control}
                name="full_name"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Full Name</FormLabel>
                    <FormControl>
                      <Input placeholder="John Smith" {...field} />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />

              <div className="grid gap-4 md:grid-cols-3">
                <FormField
                  control={form.control}
                  name="school"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>School</FormLabel>
                      <FormControl>
                        <Input placeholder="University of Virginia" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="graduation_year"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Graduation Year</FormLabel>
                      <FormControl>
                        <Input placeholder="2025" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="major"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Major</FormLabel>
                      <FormControl>
                        <Input placeholder="Finance" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>

              <FormField
                control={form.control}
                name="background_summary"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Background Summary</FormLabel>
                    <FormControl>
                      <Textarea
                        placeholder="Brief summary of your background and interests (e.g., 'Junior at UVA studying finance with a focus on M&A. Previously interned at a boutique advisory firm.')"
                        rows={3}
                        {...field}
                      />
                    </FormControl>
                    <FormDescription>
                      This helps the AI write more personalized emails
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Sequence Settings</CardTitle>
              <CardDescription>
                Default settings for email sequences
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <FormField
                  control={form.control}
                  name="default_follow_up_delay"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Follow-up Delay (business days)</FormLabel>
                      <Select
                        value={field.value.toString()}
                        onValueChange={(v) => field.onChange(parseInt(v))}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {[3, 4, 5, 6, 7, 10, 14].map((days) => (
                            <SelectItem key={days} value={days.toString()}>
                              {days} business days
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Business days (Mon–Fri) to wait between follow-up emails
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
                <FormField
                  control={form.control}
                  name="max_follow_ups"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel>Max Follow-ups</FormLabel>
                      <Select
                        value={field.value.toString()}
                        onValueChange={(v) => field.onChange(parseInt(v))}
                      >
                        <FormControl>
                          <SelectTrigger className="w-full">
                            <SelectValue />
                          </SelectTrigger>
                        </FormControl>
                        <SelectContent>
                          {[1, 2, 3].map((num) => (
                            <SelectItem key={num} value={num.toString()}>
                              {num} follow-up{num > 1 ? "s" : ""}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                      <FormDescription>
                        Maximum follow-ups per contact
                      </FormDescription>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle>Email Signature</CardTitle>
              <CardDescription>
                Automatically appended to your emails
              </CardDescription>
            </CardHeader>
            <CardContent>
              <FormField
                control={form.control}
                name="email_signature"
                render={({ field }) => (
                  <FormItem>
                    <FormControl>
                      <Textarea
                        placeholder="Best regards,
John Smith
University of Virginia '25
john.smith@email.com
(555) 123-4567"
                        rows={5}
                        className="font-mono text-sm"
                        {...field}
                      />
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </CardContent>
          </Card>

          <div className="flex justify-end">
            <Button
              type="submit"
              disabled={isSaving}
              className="bg-blue-500 hover:bg-blue-400"
            >
              {isSaving ? (
                <>
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                  Saving...
                </>
              ) : (
                "Save Settings"
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
