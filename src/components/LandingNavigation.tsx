import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";

export default function LandingNavigation() {
  return (
    <header className="hero-nav-wrapper">
      <div className="hero-shell-container">
        <div className="hero-nav-capsule">
          <Link href="/" className="hero-brand" aria-label="FieldOps home">
            <Image
              src="/brand/fieldops-mark.svg"
              width={21}
              height={26}
              alt=""
              priority
            />
            <span className="hero-brand-text">FieldOps</span>
          </Link>
          <nav className="hero-nav-menu" aria-label="Main navigation">
            <Link href="#main-content" className="hero-nav-link">
              Overview
            </Link>
            <Link href="#product" className="hero-nav-link">
              Platform
            </Link>
            <Link href="#contact" className="hero-nav-link">
              Contact
            </Link>
          </nav>
          <Link href="/sign-in" className="hero-btn-primary">
            <span>Open console</span>
            <ArrowRight size={14} aria-hidden="true" />
          </Link>
        </div>
      </div>
    </header>
  );
}
