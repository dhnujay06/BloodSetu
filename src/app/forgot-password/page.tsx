"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useApp();
  const [mobileNumber, setMobileNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function sendOtp() {
    setLoading(true);
    const res = await fetch("/api/auth/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobileNumber, purpose: "reset_password" }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      toast({ title: "Error", description: data.error, type: "error" });
      return;
    }
    setDevOtp(data.localVerificationOtp || null);
    toast({ title: "Reset OTP Sent", type: "info" });
  }

  async function handleReset(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth/reset-password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobileNumber, otp, newPassword }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      toast({ title: "Reset failed", description: data.error, type: "error" });
      return;
    }
    toast({ title: "Password updated", description: "Please sign in with your new password.", type: "success" });
    router.push("/login");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>Reset Password via Mobile OTP</CardTitle>
          <CardDescription>Verify your registered mobile number to set a new password.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleReset} className="space-y-3">
            <div className="flex gap-2">
              <Input
                required
                placeholder="10-digit mobile"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={sendOtp} disabled={loading || !mobileNumber}>
                Send OTP
              </Button>
            </div>
            {devOtp && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs">
                Local Dev Reset OTP: <strong className="font-mono">{devOtp}</strong>
              </div>
            )}
            <Input required maxLength={6} placeholder="6-digit OTP" value={otp} onChange={(e) => setOtp(e.target.value)} />
            <Input
              required
              type="password"
              minLength={8}
              placeholder="New password (min 8 characters)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
            />
            <Button type="submit" disabled={loading} className="w-full">
              Reset Password
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
