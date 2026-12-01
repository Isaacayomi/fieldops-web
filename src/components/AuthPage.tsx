"use client";

import { FormEvent, useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Eye,
  EyeOff,
} from "lucide-react";
import { useOrganization } from "../context/OrganizationContext";
import { useSession } from "../context/SessionContext";
import { useToast } from "./ToastProvider";

type AuthMode = "sign-in" | "sign-up";

export default function AuthPage({ initialMode }: { initialMode: AuthMode }) {
  const [mode, setMode] = useState<AuthMode>(initialMode);
  const [activeSlide, setActiveSlide] = useState(0);
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const toast = useToast();
  const { backendClient, refreshSession } = useSession();
  const { setActiveOrgId } = useOrganization();
  const router = useRouter();
  const isSignUp = mode === "sign-up";
  const slides = [
    {
      image: "/brand/auth-overview.svg",
      title: "Field work, connected.",
      description:
        "Plan each job, support your team in the field, and keep every closeout backed by proof.",
    },
    {
      image: "/brand/auth-field-team.svg",
      title: "Keep every crew in sync.",
      description:
        "Give technicians clear assignments and keep dispatch up to date from every site.",
    },
    {
      image: "/brand/auth-closeout.svg",
      title: "Close every job with confidence.",
      description:
        "Bring notes, inspections, and evidence together so every closeout is ready to review.",
    },
  ];

  useEffect(() => {
    const timer = window.setInterval(() => {
      setActiveSlide((current) => (current + 1) % slides.length);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [slides.length]);

  const slide = slides[activeSlide];

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const formData = new FormData(event.currentTarget);
    const email = String(formData.get("email") ?? "").trim();
    const password = String(formData.get("password") ?? "");

    setIsSubmitting(true);
    try {
      if (isSignUp) {
        const firstName = String(formData.get("firstName") ?? "").trim();
        const lastName = String(formData.get("lastName") ?? "").trim();
        const organizationName = String(
          formData.get("organizationName") ?? "",
        ).trim();

        const result = await backendClient.register({
          email,
          password,
          firstName,
          lastName,
          organizationName,
        });
        setActiveOrgId(result.organization.id);
      } else {
        const result = await backendClient.login({ email, password });
        if (result.memberships[0]) {
          setActiveOrgId(result.memberships[0].organizationId);
        }
      }

      await refreshSession();
      toast.success(isSignUp ? "Workspace created" : "Signed in");
      router.push("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Unable to open your workspace. Check your connection and try again.",
      );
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

        <div className="auth-visual-frame" aria-hidden="true">
          <Image
            key={slide.image}
            src={slide.image}
            width={640}
            height={440}
            alt=""
            className="auth-visual-image"
            priority={activeSlide === 0}
          />
        </div>

        <div className="auth-showcase-copy">
          <h1 key={`title-${activeSlide}`}>{slide.title}</h1>
          <p key={`description-${activeSlide}`}>{slide.description}</p>
          <div className="auth-pagination" aria-label="Showcase slides">
            {slides.map((item, index) => (
              <button
                key={item.title}
                type="button"
                aria-label={`Show slide ${index + 1}`}
                aria-current={index === activeSlide ? "true" : undefined}
                onClick={() => setActiveSlide(index)}
              />
            ))}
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
              }}
            >
              Sign in
            </button>
          </div>

          <form className="auth-form" onSubmit={handleSubmit}>
            {isSignUp && (
              <>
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
                <label>
                  Organization name
                  <input
                    autoComplete="organization"
                    name="organizationName"
                    placeholder="Apex Field Services"
                    minLength={2}
                    required
                  />
                </label>
              </>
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
