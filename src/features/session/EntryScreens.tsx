"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { ArrowRight, Building2 } from "lucide-react";
import { useSession } from "./SessionProvider";
import { Field } from "@/shared/ui";
export function SignIn() {
  const { signIn } = useSession();
  const router = useRouter();
  const [email, setEmail] = useState("dispatcher@fieldops.example");
  const [password, setPassword] = useState("fieldops-demo");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      await signIn(email, password);
      router.push("/organizations");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className="auth-layout">
      <section className="auth-story">
        <div className="brand">
          <Image src="/brand/fieldops-mark.svg" width={35} height={43} alt="" />
          <span>FieldOps</span>
        </div>
        <div>
          <h1>Operations Desk</h1>
          <p>
            Field service scheduling, dispatch coordination, and real-time execution.
          </p>
        </div>
        <div />
      </section>
      <section className="auth-form">
        <h2>Sign in to your workspace</h2>
        <form onSubmit={submit}>
          <Field label="Email address">
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              autoComplete="username"
            />
          </Field>
          <Field label="Password">
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoComplete="current-password"
            />
          </Field>
          {error && (
            <p className="error-text" role="alert">
              {error}
            </p>
          )}
          <button className="primary wide" disabled={busy}>
            {busy ? "Signing in…" : "Sign in"}
            <ArrowRight size={17} />
          </button>
        </form>
        <div className="demo-accounts">
          <div className="flex gap-2">
            <button
              type="button"
              className={email.startsWith("dispatcher") ? "selected" : ""}
              onClick={() => setEmail("dispatcher@fieldops.example")}
            >
              Dispatcher
            </button>
            <button
              type="button"
              className={email.startsWith("manager") ? "selected" : ""}
              onClick={() => setEmail("manager@fieldops.example")}
            >
              Manager
            </button>
          </div>
        </div>
      </section>
    </main>
  );
}
export function Organizations() {
  const { session } = useSession();
  const router = useRouter();
  if (!session)
    return (
      <main className="entry">
        <h1>Choose your workspace</h1>
        <Link className="button primary" href="/sign-in">
          Sign in
        </Link>
      </main>
    );
  return (
    <main className="entry organizations">
      <div className="brand">
        <Image src="/brand/fieldops-mark.svg" width={30} height={37} alt="" />
        <span>FieldOps</span>
      </div>
      <h1>Choose your workspace</h1>
      {session.organizationIds.map((id) => (
        <button
          className="workspace-choice"
          key={id}
          onClick={() =>
            router.push(
              `/org/${id}/${session.role === "manager" ? "exceptions" : "overview"}`,
            )
          }
        >
          <Building2 size={23} />
          <span>
            <strong>
              {id === "org-delta" ? "Delta Plant Services" : "Coast Facilities"}
            </strong>
            <small>Africa/Lagos</small>
          </span>
          <ArrowRight size={20} />
        </button>
      ))}
      <Link href="/sign-in">Sign in with different account</Link>
    </main>
  );
}
