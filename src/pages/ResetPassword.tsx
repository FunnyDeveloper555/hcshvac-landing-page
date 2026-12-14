import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { passwordProblem, passwordPageUrl, MIN_PASSWORD_LENGTH } from "@/lib/passwordRules";

/**
 * Opened from an invitation or "reset password" email. The link signs the person in;
 * this page then lets them choose the password they will use from now on.
 */
export default function ResetPassword() {
  const navigate = useNavigate();
  const [checking, setChecking] = useState(true);
  const [signedInAs, setSignedInAs] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [email, setEmail] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        setSignedInAs(session.user.email ?? "");
        setChecking(false);
      }
    });
    supabase.auth.getSession().then(({ data }) => {
      if (data.session?.user) setSignedInAs(data.session.user.email ?? "");
      setChecking(false);
    });
    return () => subscription.unsubscribe();
  }, []);

  const savePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    const problem = passwordProblem(password, confirm);
    if (problem) return setError(problem);
    setBusy(true);
    setError(null);
    const { error: saveError } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (saveError) return setError(saveError.message);
    navigate("/admin", { replace: true });
  };

  const sendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const { error: sendError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: passwordPageUrl(window.location.origin),
    });
    setBusy(false);
    if (sendError) return setError(sendError.message);
    setNotice("If that email has an account, a new link is on its way. Check the junk folder too.");
  };

  if (checking) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-secondary/30 p-4">
      <Card className="w-full max-w-md">
        {signedInAs !== null ? (
          <>
            <CardHeader>
              <CardTitle>Set your password</CardTitle>
              <CardDescription>
                {signedInAs ? `For ${signedInAs}. ` : ""}You will sign in with this password from now on.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={savePassword} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="new-password">New password</Label>
                  <Input id="new-password" type="password" autoComplete="new-password" required
                    minLength={MIN_PASSWORD_LENGTH} value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="confirm-password">Confirm password</Label>
                  <Input id="confirm-password" type="password" autoComplete="new-password" required
                    value={confirm} onChange={(e) => setConfirm(e.target.value)} />
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Saving..." : "Save password"}
                </Button>
              </form>
            </CardContent>
          </>
        ) : (
          <>
            <CardHeader>
              <CardTitle>This link has expired</CardTitle>
              <CardDescription>
                Password links work once and only for a short time. Enter your email to get a new one.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form onSubmit={sendLink} className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="reset-email">Email</Label>
                  <Input id="reset-email" type="email" required value={email}
                    onChange={(e) => setEmail(e.target.value)} />
                </div>
                {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
                {notice && <p role="status" className="text-sm text-muted-foreground">{notice}</p>}
                <Button type="submit" className="w-full" disabled={busy}>
                  {busy ? "Sending..." : "Send me a new link"}
                </Button>
                <p className="text-center text-sm">
                  <Link to="/auth" className="text-primary underline">Back to sign in</Link>
                </p>
              </form>
            </CardContent>
          </>
        )}
      </Card>
    </div>
  );
}
