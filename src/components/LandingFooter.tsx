import Image from "next/image";
import Link from "next/link";

export default function LandingFooter() {
  return (
    <footer className="landing-footer" id="contact">
      <div className="landing-footer-inner">
        <Link href="/" className="hero-brand" aria-label="FieldOps home">
          <Image
            src="/brand/fieldops-mark.svg"
            width={21}
            height={26}
            alt=""
          />
          <span className="hero-brand-text">FieldOps</span>
        </Link>
        <p>Clear work. Confident teams. Better operations.</p>
        <div className="landing-footer-links">
          <Link href="#main-content">Overview</Link>
          <Link href="#product">Platform</Link>
          <Link href="/sign-in">Sign in</Link>
        </div>
        <span className="landing-copyright">
          © {new Date().getFullYear()} FieldOps
        </span>
      </div>
    </footer>
  );
}
