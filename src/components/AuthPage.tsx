"use client";

import { FormEvent, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Check,
  Eye,
  EyeOff,
  ShieldCheck,
  Wrench,
} from "lucide-react";
import { useSession } from "../context/SessionContext";

type AuthMode = "sign-in" | "sign-up";

export default function AuthPage({ initialMode }: { initialMode: AuthMode }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const { client, refreshSession } = useSession();
  const router = useRouter();
  const isSignUp = mode === "sign-up";

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setMessage("");

    if (isSignUp) {
      setMessage(
        "Account creation is not connected in this preview yet. Switch to sign in to open the demo console.",
      );
      return;
    }

    setIsSubmitting(true);
    try {
      const session = await client.getSession();
      await client.logSignIn({
        userId: session.user.id,
        organizationId:
          session.activeOrganizationId ??
          session.memberships[0]?.organizationId ??
          "org-delta",
      });
      await refreshSession();
      router.push("/dashboard");
    } catch {
      setError("We could not open your workspace. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <main className="auth-page">
      <section className="auth-showcase" aria-label="About FieldOps">
        <Link href="/" className="auth-brand" aria-label="FieldOps home">
          <Image
            src="/brand/fieldops-mark.svg"
            width={24}
            height={28}
            alt=""
            priority
          />
          <span>FieldOps</span>
        </Link>

        <div className="auth-product-visual" aria-hidden="true">
          <div className="auth-product-topline">
            <span>ACTIVE WORK ORDERS</span>
            <span className="auth-live">
              <i /> Live
            </span>
          </div>
          <div className="auth-visual-metric">
            <div>
              <span>Jobs on track</span>
              <strong>
                24 <small>/ 28</small>
              </strong>
            </div>
            <span className="auth-metric-check">
              <Check size={16} />
            </span>
          </div>
          <div className="auth-chart" />
          <div className="auth-work-card auth-work-card-one">
            <span className="auth-work-icon">
              <Wrench size={14} />
            </span>
            <span>
              <strong>Pump inspection</strong>
              <small>North Depot · On site</small>
            </span>
            <i />
          </div>
          <div className="auth-work-card auth-work-card-two">
            <span className="auth-avatar">AB</span>
            <span>
              <strong>Amina Bello</strong>
              <small>Technician · Active</small>
            </span>
            <Check size={14} />
          </div>
          <div className="auth-visual-foot">
            <span>
              <ShieldCheck size={15} /> Every update, in one place
            </span>
            <span>FIELDOPS WORKSPACE</span>
          </div>
        </div>

        <div className="auth-showcase-copy">
          <h1>Field work, connected.</h1>
          <p>
            Plan each job, support your team in the field, and keep every
            closeout backed by proof.
          </p>
          <div className="auth-pagination" aria-hidden="true">
            <i />
            <i />
            <i />
          </div>
        </div>
        <span className="auth-showcase-caption">
          DISPATCH · EXECUTION · CLOSEOUT
        </span>
      </section>

      <section className="auth-form-side" aria-labelledby="auth-title">
        <div className="auth-form-wrap">
          <Link
            href="/"
            className="auth-mobile-brand"
            aria-label="FieldOps home"
          >
            <Image
              src="/brand/fieldops-mark.svg"
              width={23}
              height={27}
              alt=""
            />
            <span>FieldOps</span>
          </Link>
          <p className="auth-eyebrow">FIELDOPS WORKSPACE</p>
          <h2 id="auth-title">
            {isSignUp ? "Create your account" : "Welcome back"}
          </h2>
          <p className="auth-subtitle">
            {isSignUp
              ? "Get your team moving with FieldOps."
              : "Sign in to continue to your workspace."}
          </p>

          <div
            className="auth-mode-switch"
            role="tablist"
            aria-label="Account access"
          >
            <button
              type="button"
              role="tab"
              aria-selected={isSignUp}
              className={isSignUp ? "is-active" : ""}
              onClick={() => {
                setMode("sign-up");
                setMessage("");
                setError("");
              }}
            >
              Sign up
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={!isSignUp}
              className={!isSignUp ? "is-active" : ""}
              onClick={() => {
                setMode("sign-in");
                setMessage("");
                setError("");
              }}
            >
              Sign in
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignUp && (
              <div className="auth-name-fields">
                <label>
                  First name
                  <input
                    autoComplete="given-name"
                    name="firstName"
                    placeholder="Alex"
                    required
                  />
                </label>
                <label>
                  Last name
                  <input
                    autoComplete="family-name"
                    name="lastName"
                    placeholder="Morgan"
                    required
                  />
                </label>
              </div>
            )}
            <label>
              Work email
              <input
                autoComplete="email"
                name="email"
                type="email"
                placeholder="you@company.com"
                required
              />
            </label>
            <label>
              Password
              <span className="auth-password-field">
                <input
                  autoComplete={isSignUp ? "new-password" : "current-password"}
                  name="password"
                  type={passwordVisible ? "text" : "password"}
                  placeholder="At least 8 characters"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  aria-label={
                    passwordVisible ? "Hide password" : "Show password"
                  }
                  onClick={() => setPasswordVisible((visible) => !visible)}
                >
                  {passwordVisible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </span>
            </label>
            <p className="auth-legal">
              {isSignUp
                ? "By creating an account, you agree to our "
                : "By continuing, you agree to our "}
              <strong>Privacy Policy</strong> and <strong>Terms</strong>.
            </p>
            {message && (
              <p className="auth-message" role="status">
                {message}
              </p>
            )}
            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}
            <button
              className="auth-submit"
              type="submit"
              disabled={isSubmitting}
            >
              <span>
                {isSubmitting
                  ? "Opening workspace…"
                  : isSignUp
                    ? "Create account"
                    : "Continue to console"}
              </span>
              {!isSubmitting && <ArrowRight size={16} aria-hidden="true" />}
            </button>
          </form>

          <p className="auth-demo-note">
            This preview uses a seeded demo workspace. Account creation and
            social sign-in are not connected yet.
          </p>
          <Link className="auth-back-link" href="/">
            Back to FieldOps
          </Link>
        </div>
        <footer className="auth-footer">
          <span>Privacy Policy</span>
          <span>© {new Date().getFullYear()} FieldOps</span>
        </footer>
      </section>
    </main>
  );
}
