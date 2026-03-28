"use client";

import { useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Coffee, Check, Mail, Loader2 } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { GmailAccessDisclosure } from "@/components/security/gmail-access-disclosure";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { toast } from "sonner";

const profileSchema = z.object({
  full_name: z.string().min(1, "Name is required"),
  school: z.string().optional(),
  graduation_year: z.string().optional(),
  major: z.string().optional(),
  background_summary: z.string().optional(),
});

type ProfileFormValues = z.infer<typeof profileSchema>;

interface UserData {
  full_name: string;
  email: string;
  gmail_connected: boolean;
  gmail_reconnect_required?: boolean;
  preferences: {
    school?: string;
    graduation_year?: string;
    major?: string;
    background_summary?: string;
    email_signature?: string;
    onboarding_completed?: boolean;
  } | null;
}

function getGmailErrorMessage(errorCode: string): string {
  const messages: Record<string, string> = {
    oauth_access_denied:
      "Google blocked access. If the app is in testing mode, your email must be added as an approved test user.",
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

export function OnboardingWizard() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [step, setStep] = useState(0);
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [gmailConnected, setGmailConnected] = useState(false);
  const [signature, setSignature] = useState("");

  const getStartingStep = (userData: UserData): number => {
    if (userData.gmail_connected) {
      return 2;
    }

    const hasSavedProfile = Boolean(
      userData.full_name?.trim() ||
        userData.preferences?.school?.trim() ||
        userData.preferences?.graduation_year?.trim() ||
        userData.preferences?.major?.trim() ||
        userData.preferences?.background_summary?.trim()
    );

    return hasSavedProfile ? 1 : 0;
  };

  const form = useForm<ProfileFormValues>({
    resolver: zodResolver(profileSchema),
    defaultValues: {
      full_name: "",
      school: "",
      graduation_year: "",
      major: "",
      background_summary: "",
    },
  });

  // Fetch user data on mount
  useEffect(() => {
    const fetchUser = async () => {
      try {
        const response = await fetch("/api/users/me");
        if (!response.ok) throw new Error("Failed to fetch user");
        const userData: UserData = await response.json();
        setUser(userData);

        // If already onboarded, redirect to dashboard
        if (userData.preferences?.onboarding_completed) {
          router.replace("/dashboard");
          return;
        }

        // Pre-fill form from existing data
        form.reset({
          full_name: userData.full_name || "",
          school: userData.preferences?.school || "",
          graduation_year: userData.preferences?.graduation_year || "",
          major: userData.preferences?.major || "",
          background_summary: userData.preferences?.background_summary || "",
        });

        setGmailConnected(userData.gmail_connected);
        setSignature(userData.preferences?.email_signature || "");
        setStep(getStartingStep(userData));
      } catch (error) {
        console.error("Error fetching user:", error);
        toast.error("Failed to load user data");
      } finally {
        setIsLoading(false);
      }
    };

    fetchUser();
  }, [form, router]);

  // Detect Gmail connected callback
  useEffect(() => {
    if (searchParams.get("gmail_connected") === "true") {
      setGmailConnected(true);
      setStep(2);
      toast.success("Gmail connected successfully!");
    }
    const error = searchParams.get("error");
    if (error) {
      toast.error(getGmailErrorMessage(error), { duration: 8000 });
    }
  }, [searchParams]);

  const saveProfile = async (data: ProfileFormValues) => {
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
          },
        }),
      });
      if (!response.ok) throw new Error("Failed to save profile");
      setStep(1);
    } catch (error) {
      console.error("Error saving profile:", error);
      toast.error("Failed to save profile");
    } finally {
      setIsSaving(false);
    }
  };

  const handleConnectGmail = () => {
    window.location.href = "/api/auth/google?from=onboarding";
  };

  const handleFinish = async () => {
    setIsSaving(true);
    try {
      const response = await fetch("/api/users/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          preferences: {
            email_signature: signature,
            onboarding_completed: true,
          },
        }),
      });
      if (!response.ok) throw new Error("Failed to save");
      router.replace("/dashboard");
    } catch (error) {
      console.error("Error finishing onboarding:", error);
      toast.error("Failed to save. Please try again.");
    } finally {
      setIsSaving(false);
    }
  };

  if (isLoading) {
    return (
      <div className="app-theme flex min-h-screen items-center justify-center bg-[#0A0A0F]">
        <Loader2 className="h-8 w-8 animate-spin text-blue-400" />
      </div>
    );
  }

  return (
    <div className="app-theme flex min-h-screen flex-col items-center bg-[#0A0A0F] bg-[radial-gradient(circle_at_top,rgba(59,130,246,0.14),transparent_40%)] px-4 py-12 text-white">
      {/* Logo */}
      <div className="mb-8 flex items-center gap-2">
        <Coffee className="h-8 w-8 text-blue-400" />
        <span className="text-2xl font-semibold text-white">CoffeePing</span>
      </div>

      {/* Step indicator */}
      <div className="mb-8 flex w-full max-w-md gap-2">
        {[0, 1, 2].map((i) => (
          <div
            key={i}
            className={`h-1.5 flex-1 rounded-full transition-colors ${
              i <= step ? "bg-blue-500" : "bg-white/20"
            }`}
          />
        ))}
      </div>

      <Card className="w-full max-w-md border-white/10 bg-[#12121A]">
        <CardContent className="pt-6">
          {/* Step 0: Profile */}
          {step === 0 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  Set up your profile
                </h2>
                <p className="mt-1 text-sm text-white/60">
                  This info helps the AI write personalized emails for you.
                </p>
              </div>

              <Form {...form}>
                <form
                  onSubmit={form.handleSubmit(saveProfile)}
                  className="space-y-4"
                >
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

                  <FormField
                    control={form.control}
                    name="school"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>School</FormLabel>
                        <FormControl>
                          <Input
                            placeholder="University of Virginia"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="grid grid-cols-2 gap-4">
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
                            placeholder="Brief summary of your background and interests..."
                            rows={3}
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <Button
                    type="submit"
                    className="w-full bg-blue-500 hover:bg-blue-400"
                    disabled={isSaving}
                  >
                    {isSaving ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Saving...
                      </>
                    ) : (
                      "Continue"
                    )}
                  </Button>
                </form>
              </Form>
            </div>
          )}

          {/* Step 1: Connect Gmail */}
          {step === 1 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  Connect your Gmail
                </h2>
                <p className="mt-1 text-sm text-white/60">
                  CoffeePing sends emails directly from your Gmail account.
                  Signing in with Google is separate from granting Gmail API
                  access.
                </p>
              </div>

              <GmailAccessDisclosure showTestingModeNote />

              {gmailConnected ? (
                <div className="flex items-center gap-3 rounded-lg border border-green-200 bg-green-50 p-4">
                  <Check className="h-5 w-5 text-green-600" />
                  <div>
                    <p className="font-medium text-green-800">
                      Gmail connected
                    </p>
                    <p className="text-sm text-green-600">{user?.email}</p>
                  </div>
                </div>
              ) : (
                <Button
                  variant="outline"
                  className="w-full"
                  onClick={handleConnectGmail}
                >
                  <Mail className="mr-2 h-4 w-4" />
                  Review permissions and connect Gmail
                </Button>
              )}

              <div className="flex gap-3">
                <Button
                  variant="ghost"
                  className="flex-1"
                  onClick={() => setStep(2)}
                >
                  Skip
                </Button>
                <Button
                  className="flex-1 bg-blue-500 hover:bg-blue-400"
                  onClick={() => setStep(2)}
                >
                  Continue
                </Button>
              </div>
            </div>
          )}

          {/* Step 2: Email Signature */}
          {step === 2 && (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-semibold text-white">
                  Add your email signature
                </h2>
                <p className="mt-1 text-sm text-white/60">
                  This will be automatically appended to every email you send.
                </p>
              </div>

              <Textarea
                placeholder={`Best regards,\nJohn Smith\nUniversity of Virginia '25\njohn.smith@email.com\n(555) 123-4567`}
                rows={5}
                className="font-mono text-sm"
                value={signature}
                onChange={(e) => setSignature(e.target.value)}
              />

              <Button
                className="w-full bg-blue-500 hover:bg-blue-400"
                onClick={handleFinish}
                disabled={isSaving}
              >
                {isSaving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Saving...
                  </>
                ) : (
                  "Get Started"
                )}
              </Button>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
