"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { KeyRound, Smartphone, ShieldCheck } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input, Badge } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

function getRedirectForRoles(roles: string[]): string {
  if (roles.includes("super_admin")) return "/admin";
  if (roles.includes("blood_bank_admin") || roles.includes("hospital_admin")) return "/institution";
  if (roles.includes("donor")) return "/donor";
  return "/patient";
}

export default function LoginPage() {
  const router = useRouter();
  const { toast, refreshUser } = useApp();

  const [mode, setMode] = useState<"password" | "otp">("password");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");

  const [mobile, setMobile] = useState("");
  const [otp, setOtp] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [devOtpHint, setDevOtpHint] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handlePasswordLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ identifier, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Login failed");
      await refreshUser();
      toast({ title: `Welcome back, ${data.user.full_name}`, type: "success" });
      router.push(getRedirectForRoles(data.user.roles));
      router.refresh();
    } catch (err) {
      toast({ title: "Login failed", description: err instanceof Error ? err.message : "Error", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  async function handleSendOtp() {
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobileNumber: mobile, purpose: "login" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not send OTP");
      setOtpSent(true);
      setDevOtpHint(data.localVerificationOtp || null);
      toast({
        title: "OTP Challenge Generated",
        description:
          data.delivery?.deliveryStatus === "requires_configuration"
            ? "SMS provider unconfigured — use the local development OTP shown below."
            : "OTP dispatched to your mobile number.",
        type: "info",
      });
    } catch (err) {
      toast({ title: "OTP Error", description: err instanceof Error ? err.message : "Error", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  async function handleOtpLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/otp/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mobileNumber: mobile, otp, purpose: "login" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "OTP verification failed");
      await refreshUser();
      toast({ title: `Logged in as ${data.user.full_name}`, type: "success" });
      router.push(getRedirectForRoles(data.user.roles));
      router.refresh();
    } catch (err) {
      toast({ title: "OTP Login Failed", description: err instanceof Error ? err.message : "Error", type: "error" });
    } finally {
      setLoading(false);
    }
  }

  const demoAccounts = [
    { label: "Patient (Demo)", id: "patient@demo.bloodsetu.in", pw: "BloodSetu@User1" },
    { label: "Voluntary Donor (Demo)", id: "donor@demo.bloodsetu.in", pw: "BloodSetu@Donor1" },
    { label: "Verified Blood Bank (Demo)", id: "bank@demo.bloodsetu.in", pw: "BloodSetu@Bank1" },
    { label: "Super Admin (Demo)", id: "admin@bloodsetu.in", pw: "BloodSetu@Admin1" },
  ];

  return (
    <div className="mx-auto grid max-w-4xl gap-6 px-4 py-10 sm:px-6 lg:grid-cols-[1.2fr_0.9fr]">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Sign In to BloodSetu</CardTitle>
          <CardDescription>
            Access Patient, Donor, Blood Bank / Hospital, or Admin portals securely.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="mb-5 grid grid-cols-2 gap-2 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            <button
              type="button"
              onClick={() => setMode("password")}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold ${
                mode === "password" ? "bg-white shadow-sm dark:bg-slate-900" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" /> Email / Mobile + Password
            </button>
            <button
              type="button"
              onClick={() => setMode("otp")}
              className={`flex items-center justify-center gap-1.5 rounded-md py-2 text-xs font-semibold ${
                mode === "otp" ? "bg-white shadow-sm dark:bg-slate-900" : "text-slate-600 dark:text-slate-300"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" /> Mobile OTP Login
            </button>
          </div>

          {mode === "password" ? (
            <form onSubmit={handlePasswordLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Email or 10-digit Mobile Number</label>
                <Input
                  required
                  placeholder="e.g. 9810000001 or user@example.com"
                  value={identifier}
                  onChange={(e) => setIdentifier(e.target.value)}
                />
              </div>
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-semibold">Password</label>
                  <Link href="/forgot-password" className="text-xs font-medium text-[#C62828] hover:underline">
                    Forgot password?
                  </Link>
                </div>
                <Input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
              </div>
              <Button type="submit" disabled={loading} className="w-full">
                {loading ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          ) : (
            <form onSubmit={handleOtpLogin} className="space-y-4">
              <div>
                <label className="mb-1 block text-xs font-semibold">Registered Indian Mobile Number</label>
                <div className="flex gap-2">
                  <Input
                    required
                    placeholder="10-digit mobile (e.g. 9810000001)"
                    value={mobile}
                    onChange={(e) => setMobile(e.target.value)}
                  />
                  <Button type="button" variant="outline" onClick={handleSendOtp} disabled={loading || !mobile}>
                    Send OTP
                  </Button>
                </div>
              </div>

              {devOtpHint && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                  <strong>Local Dev OTP (SMS provider not configured):</strong>{" "}
                  <span className="font-mono text-sm font-bold">{devOtpHint}</span>
                </div>
              )}

              {otpSent && (
                <div>
                  <label className="mb-1 block text-xs font-semibold">6-Digit OTP</label>
                  <Input
                    required
                    maxLength={6}
                    placeholder="Enter 6-digit OTP"
                    value={otp}
                    onChange={(e) => setOtp(e.target.value)}
                  />
                </div>
              )}

              <Button type="submit" disabled={loading || !otpSent} className="w-full">
                {loading ? "Verifying..." : "Verify OTP & Sign In"}
              </Button>
            </form>
          )}

          <div className="mt-6 border-t border-slate-200 pt-4 text-center text-xs text-slate-500 dark:border-slate-800">
            New to BloodSetu?{" "}
            <Link href="/register" className="font-semibold text-[#C62828] hover:underline">
              Create an Account
            </Link>
          </div>
        </CardContent>
      </Card>

      <Card className="self-start">
        <CardHeader>
          <div className="flex items-center justify-between">
            <CardTitle className="text-base">Demo Test Accounts</CardTitle>
            <Badge variant="warning">Demo Data</Badge>
          </div>
          <CardDescription>
            Click any role below to auto-fill credentials for testing the seeded local database.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          {demoAccounts.map((acc) => (
            <button
              key={acc.id}
              type="button"
              onClick={() => {
                setMode("password");
                setIdentifier(acc.id);
                setPassword(acc.pw);
              }}
              className="w-full rounded-lg border border-slate-200 p-3 text-left text-xs transition-colors hover:border-[#C62828] hover:bg-red-50/40 dark:border-slate-800 dark:hover:bg-red-950/20"
            >
              <p className="font-bold text-[#172033] dark:text-white">{acc.label}</p>
              <p className="mt-0.5 text-slate-500">{acc.id}</p>
            </button>
          ))}
          <p className="flex items-start gap-1.5 pt-2 text-[11px] text-slate-500">
            <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-600" />
            Roles are verified server-side from the database on every request.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
