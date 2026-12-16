"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { Card, CardContent, CardDescription, CardHeader, CardTitle, Input } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function VerifyOtpPage() {
  const router = useRouter();
  const { toast, refreshUser } = useApp();
  const [mobileNumber, setMobileNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [devOtp, setDevOtp] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function requestOtp() {
    setLoading(true);
    const res = await fetch("/api/auth/otp/send", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobileNumber, purpose: "login" }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      toast({ title: "Error", description: data.error, type: "error" });
      return;
    }
    setDevOtp(data.localVerificationOtp || null);
    toast({ title: "OTP Sent", type: "success" });
  }

  async function verifyOtp(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    const res = await fetch("/api/auth/otp/verify", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mobileNumber, otp, purpose: "login" }),
    });
    const data = await res.json();
    setLoading(false);
    if (!res.ok) {
      toast({ title: "Verification failed", description: data.error, type: "error" });
      return;
    }
    await refreshUser();
    toast({ title: "OTP Verified", type: "success" });
    router.push("/patient");
  }

  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <Card>
        <CardHeader>
          <CardTitle>OTP Verification</CardTitle>
          <CardDescription>Verify your Indian mobile number via 6-digit OTP.</CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={verifyOtp} className="space-y-4">
            <div className="flex gap-2">
              <Input
                required
                placeholder="10-digit mobile"
                value={mobileNumber}
                onChange={(e) => setMobileNumber(e.target.value)}
              />
              <Button type="button" variant="outline" onClick={requestOtp} disabled={loading || !mobileNumber}>
                Send OTP
              </Button>
            </div>
            {devOtp && (
              <div className="rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-xs">
                Local Dev OTP: <strong className="font-mono">{devOtp}</strong>
              </div>
            )}
            <Input
              required
              maxLength={6}
              placeholder="Enter 6-digit OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
            />
            <Button type="submit" disabled={loading} className="w-full">
              Verify & Continue
            </Button>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
