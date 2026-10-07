"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { changePassword } from "./actions";

export function ChangePasswordForm({ forced }: { forced: boolean }) {
  const [state, action, pending] = useActionState(changePassword, undefined);
  return (
    <Card className="w-full max-w-sm">
      <form action={action} noValidate>
        <CardHeader>
          <h1 className="text-xl font-semibold leading-snug">{forced ? "Choose a new password" : "Change password"}</h1>
          <CardDescription>
            {forced ? "Your one-time password must be replaced before you continue." : "Use at least 10 characters."}
          </CardDescription>
        </CardHeader>
        <CardContent className="mt-4 flex flex-col gap-4">
          {[
            ["old", "Current password", "current-password"],
            ["new", "New password", "new-password"],
            ["confirm", "Repeat new password", "new-password"],
          ].map(([name, label, auto]) => (
            <div key={name} className="flex flex-col gap-2">
              <Label htmlFor={name}>{label}</Label>
              <Input id={name} name={name} type="password" autoComplete={auto} required className="h-11" />
            </div>
          ))}
          {state?.error && (
            <p role="alert" className="text-sm text-destructive">
              {state.error}
            </p>
          )}
        </CardContent>
        <CardFooter className="mt-4">
          <Button type="submit" className="h-11 w-full" disabled={pending}>
            {pending ? "Saving…" : "Save password"}
          </Button>
        </CardFooter>
      </form>
    </Card>
  );
}
