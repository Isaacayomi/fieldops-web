"use client";

import { FormEvent, useEffect, useState } from "react";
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
      eyebrow: "ACTIVE WORK ORDERS",
      title: "Field work, connected.",
      description:
        "Plan each job, support your team in the field, and keep every closeout backed by proof.",
      metric: "24",
      metricLabel: "Jobs on track",
      cardTitle: "Pump inspection",
      cardDetail: "North Depot · On site",
      avatar: "AB",
      person: "Amina Bello",
      role: "Technician · Active",
      footer: "Every update, in one place",
    },
    {
      eyebrow: "TEAM IN THE FIELD",
      title: "Keep every crew in sync.",
      description:
        "Give technicians clear assignments and keep dispatch up to date from every site.",
      metric: "18",
      metricLabel: "Technicians active",
      cardTitle: "Generator service",
      cardDetail: "East Plant · En route",
      avatar: "CO",
      person: "Chika Okafor",
      role: "Technician · En route",
      footer: "Your team, at a glance",
    },
    {
      eyebrow: "PROOF OF COMPLETION",
      title: "Close every job with confidence.",
      description:
        "Bring notes, inspections, and evidence together so every closeout is ready to review.",
      metric: "96%",
      metricLabel: "Jobs completed",
      cardTitle: "Pressure test",
      cardDetail: "West Depot · Completed",
      avatar: "TM",
      person: "Tunde Musa",
      role: "Technician · Complete",
      footer: "Every closeout, accounted for",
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
      toast.success(isSignUp ? "Your account is ready." : "Signed in successfully.");
      router.push("/dashboard");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "We could not open your workspace. Please try again.",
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

        <div className="auth-product-visual" aria-hidden="true">
          <div className="auth-product-topline">
            <span>{slide.eyebrow}</span>
            <span className="auth-live">
              <i /> Live
            </span>
          </div>
          <div className="auth-visual-metric">
            <div>
              <span>{slide.metricLabel}</span>
              <strong>
                {slide.metric} <small>/ 28</small>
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
              <strong>{slide.cardTitle}</strong>
              <small>{slide.cardDetail}</small>
            </span>
            <i />
          </div>
          <div className="auth-work-card auth-work-card-two">
            <span className="auth-avatar">{slide.avatar}</span>
            <span>
              <strong>{slide.person}</strong>
              <small>{slide.role}</small>
            </span>
            <Check size={14} />
          </div>
          <div className="auth-visual-foot">
            <span>
              <ShieldCheck size={15} /> {slide.footer}
            </span>
            <span>FIELDOPS WORKSPACE</span>
          </div>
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
