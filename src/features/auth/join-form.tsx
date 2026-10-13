"use client";

import { useActionState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import { joinAction } from "./actions";

export function JoinForm({ token, name, company }: { token: string; name: string; company: string }) {
  const [state, action, pending] = useActionState(joinAction, undefined);
  const first = name.split(" ")[0] || "there";
  return (
    <Card className="w-full max-w-sm">
      <form action={action} noValidate>
        <input type="hidden" name="token" value={token} />
        <CardHeader>
          <h1 className="text-xl font-semibold leading-snug">Welcome, {first}</h1>
          <CardDescription>Choose a password to finish setting up your {company} account. You will use your work email to sign in.</CardDescription>
        </CardHeader>
        <CardContent className="mt-4 flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="password">New password</Label>
            <Input id="password" name="password" type="password" autoComplete="new-password" autoFocus required minLength={10} className="h-11" aria-describedby="password-hint" />
            <p id="password-hint" className="text-xs text-muted-foreground">At least 10 characters.</p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="confirm">Repeat new password</Label>
            <Input id="confirm" name="confirm" type="password" autoComplete="new-password" required className="h-11" />
          </div>
          {state?.error && <p role="alert" className="text-sm text-destructive">{state.error}</p>}
        </CardContent>
        <CardFooter className="mt-4">
          <Button type="submit" className="h-11 w-full" disabled={pending}>{pending ? "Saving…" : "Set password and continue"}</Button>
        </CardFooter>
      </form>
    </Card>
  );
}
