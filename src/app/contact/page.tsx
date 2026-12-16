"use client";

import React, { useState } from "react";
import { Mail, PhoneCall, Send } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, Input, Textarea } from "@/components/ui/primitives";
import { Button } from "@/components/ui/button";
import { useApp } from "@/components/providers/app-provider";

export default function ContactPage() {
  const { toast } = useApp();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [submitting, setSubmitting] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, phone, subject, message }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to send message");
      toast({
        title: "Message received",
        description: "Our support team has logged your inquiry in the database.",
        type: "success",
      });
      setName("");
      setEmail("");
      setPhone("");
      setSubject("");
      setMessage("");
    } catch (err) {
      toast({
        title: "Could not send message",
        description: err instanceof Error ? err.message : "Error",
        type: "error",
      });
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-extrabold text-[#172033] dark:text-white">Contact BloodSetu</h1>
      <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
        Reach out for blood centre onboarding, compliance queries, feedback, or technical support.
      </p>

      <div className="mt-8 grid gap-6 md:grid-cols-[1fr_1.4fr]">
        <div className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <PhoneCall className="h-4 w-4 text-[#C62828]" /> Emergency Helplines
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-2 text-sm text-slate-600 dark:text-slate-300">
              <p><strong>National Emergency:</strong> 112</p>
              <p><strong>Medical Ambulance:</strong> 108 / 102</p>
              <p><strong>Health Helpline:</strong> 104</p>
              <p className="text-xs text-slate-500">
                For immediate life-threatening emergencies, always contact hospital emergency services first.
              </p>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-base">
                <Mail className="h-4 w-4 text-[#C62828]" /> Support & Grievance Officer
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-1 text-sm text-slate-600 dark:text-slate-300">
              <p>Email: support@bloodsetu.org</p>
              <p>DPDP Privacy Officer: privacy@bloodsetu.org</p>
            </CardContent>
          </Card>
        </div>

        <Card>
          <CardHeader>
            <CardTitle>Send a Message</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                <Input required value={name} onChange={(e) => setName(e.target.value)} />
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Email</label>
                  <Input type="email" value={email} onChange={(e) => setEmail(e.target.value)} />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Phone</label>
                  <Input value={phone} onChange={(e) => setPhone(e.target.value)} />
                </div>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Subject *</label>
                <Input required value={subject} onChange={(e) => setSubject(e.target.value)} />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Message *</label>
                <Textarea required value={message} onChange={(e) => setMessage(e.target.value)} />
              </div>
              <Button type="submit" disabled={submitting} className="w-full">
                <Send className="h-4 w-4" />
                {submitting ? "Submitting..." : "Submit Inquiry"}
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
