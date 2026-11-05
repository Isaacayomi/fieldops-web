"use client";

import { useState } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  ShieldCheck,
  Smartphone,
  Monitor,
  QrCode,
  WifiOff,
  ClipboardList,
  Clock,
  Calendar,
  X,
  Download,
} from "lucide-react";

export default function LandingPage() {
  const [modalOpen, setModalOpen] = useState(false);

  return (
    <div className="landing-root">
      {/* ── Top Navigation ── */}
      <header className="landing-nav">
        <div className="landing-container nav-container">
          <Link href="/" className="brand">
            <Image
              src="/brand/fieldops-mark.svg"
              width={28}
              height={34}
              alt="FieldOps logo"
              priority
            />
            <span className="brand-text">FieldOps</span>
          </Link>

          <nav className="nav-links" aria-label="Landing navigation">
            <a href="#features">Platform</a>
            <a href="#dispatch">Dispatch Console</a>
            <a href="#technician">Mobile App</a>
            <a href="#offline">Offline Architecture</a>
          </nav>

          <div className="nav-actions">
            <button
              type="button"
              className="button get-app-nav-btn"
              onClick={() => setModalOpen(true)}
            >
              <Smartphone size={16} />
              <span>Get Mobile App</span>
            </button>
            <Link href="/sign-in" className="button primary">
              <span>Sign in to Console</span>
              <ArrowRight size={16} />
            </Link>
          </div>
        </div>
      </header>

      {/* ── Hero Section ── */}
      <section className="hero-section">
        <div className="landing-container hero-container">
          <div className="hero-badge">
            <span className="hero-badge-dot" />
            <span>PRECISION FIELD OPERATIONS PLATFORM</span>
          </div>

          <h1 className="hero-title">
            High-velocity field operations,{" "}
            <span className="hero-title-accent">from dispatch to sign-off.</span>
          </h1>

          <p className="hero-sub">
            Equip dispatchers with real-time Gantt scheduling and give field
            technicians an offline-first mobile app with dynamic checklists and
            verified customer sign-offs.
          </p>

          <div className="hero-ctas">
            <Link href="/sign-in" className="button primary hero-primary-btn">
              <span>Launch Dispatch Console</span>
              <ArrowRight size={18} />
            </Link>
            <button
              type="button"
              className="button hero-secondary-btn"
              onClick={() => setModalOpen(true)}
            >
              <Download size={18} />
              <span>Get Technician App (iOS & Android)</span>
            </button>
          </div>

          <div className="hero-trust">
            <span>Enterprise-grade architecture:</span>
            <div className="trust-pills">
              <span>
                <Check size={14} /> Offline Session Storage
              </span>
              <span>
                <Check size={14} /> Immutable Audit Trail
              </span>
              <span>
                <Check size={14} /> Role-Based Multi-Tenant
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* ── Dual Surface Interactive Showcase ── */}
      <section className="showcase-section">
        <div className="landing-container">
          <div className="showcase-grid">
            {/* Web Dispatch Preview Card */}
            <div className="showcase-card web-showcase">
              <div className="showcase-card-header">
                <div className="card-badge">
                  <Monitor size={15} />
                  <span>DISPATCH CONSOLE</span>
                </div>
                <h3>Real-Time Schedule Matrix</h3>
                <p>
                  Gantt-style technician timeline with drag-and-drop job
                  dispatching and active SLA breach tracking.
                </p>
              </div>

              <div className="mockup-frame web-frame">
                <div className="mockup-chrome">
                  <div className="dots">
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="mockup-url">
                    fieldops.internal/org/org-delta/board
                  </div>
                </div>

                <div className="mockup-content">
                  {/* Timeline mini-representation */}
                  <div className="timeline-mini">
                    <div className="timeline-header-row">
                      <span className="col-tech">Technician</span>
                      <span>08:00</span>
                      <span>10:00</span>
                      <span>12:00</span>
                      <span>14:00</span>
                      <span>16:00</span>
                    </div>

                    <div className="tech-row">
                      <div className="tech-cell">
                        <span className="tech-avatar">TA</span>
                        <div>
                          <strong>T. Adeleke</strong>
                          <small>Zone North · HVAC</small>
                        </div>
                      </div>
                      <div className="slot-track">
                        <div
                          className="job-block active"
                          style={{ left: "15%", width: "32%" }}
                        >
                          <span className="job-ref">WO-1048</span>
                          <span className="job-status">ON SITE</span>
                        </div>
                        <div
                          className="job-block assigned"
                          style={{ left: "55%", width: "28%" }}
                        >
                          <span className="job-ref">WO-1052</span>
                          <span className="job-status">ASSIGNED</span>
                        </div>
                      </div>
                    </div>

                    <div className="tech-row">
                      <div className="tech-cell">
                        <span className="tech-avatar">BO</span>
                        <div>
                          <strong>B. Okafor</strong>
                          <small>Zone South · Electrical</small>
                        </div>
                      </div>
                      <div className="slot-track">
                        <div
                          className="job-block enroute"
                          style={{ left: "28%", width: "30%" }}
                        >
                          <span className="job-ref">WO-1056</span>
                          <span className="job-status">EN ROUTE</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Mobile App Preview Card */}
            <div className="showcase-card mobile-showcase">
              <div className="showcase-card-header">
                <div className="card-badge">
                  <Smartphone size={15} />
                  <span>TECHNICIAN TERMINAL</span>
                </div>
                <h3>Mobile Execution Engine</h3>
                <p>
                  High-contrast, one-handed job execution for field technicians
                  with zero network dependency.
                </p>
              </div>

              <div className="mockup-frame mobile-frame">
                <div className="mobile-notch" />
                <div className="mobile-screen-content">
                  <div className="mobile-screen-top">
                    <div className="mobile-today-header">
                      <span>TODAY</span>
                      <span className="online-pill">
                        <span className="dot" /> Synced
                      </span>
                    </div>
                    <h4>3 Assigned Jobs</h4>
                  </div>

                  {/* Sample Mobile Job Card */}
                  <div className="mobile-job-card">
                    <div className="card-top-line">
                      <span className="wo-tag">#WO-1048</span>
                      <span className="status-pill-mini on-site">ON SITE</span>
                    </div>
                    <h5>Centrifugal Chiller Overheat</h5>
                    <p className="card-site">Lekki Industrial Terminal · Plant B</p>

                    <div className="card-checklist-stat">
                      <ClipboardList size={13} />
                      <span>Checklist: 4 of 6 completed</span>
                    </div>

                    <div className="card-action-bar">
                      <span className="time-tag">
                        <Clock size={12} /> 09:30 - 11:30
                      </span>
                      <button type="button" className="mini-action-btn">
                        Open Job <ArrowUpRight size={13} />
                      </button>
                    </div>
                  </div>

                  {/* Overdue alert strip */}
                  <div className="mobile-alert-strip">
                    <span className="alert-dot" />
                    <span>WO-1042 due at 13:00 has reached SLA threshold</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Key Feature Pillars ── */}
      <section id="features" className="pillars-section">
        <div className="landing-container">
          <div className="section-head">
            <span className="eyebrow">BUILT FOR FIELD REALITY</span>
            <h2>One operational truth across field and desk.</h2>
            <p>
              Eliminate missing paperwork, duplicate data entry, and lost hours
              waiting for cell coverage.
            </p>
          </div>

          <div className="pillars-grid">
            <div className="pillar-card">
              <div className="pillar-icon">
                <Calendar size={22} />
              </div>
              <h3>Gantt Dispatching & Routing</h3>
              <p>
                Visual technician swimlanes calculate travel buffers, prevent
                double-booking, and allow instantaneous drag-and-drop
                reassignments.
              </p>
            </div>

            <div className="pillar-card">
              <div className="pillar-icon">
                <WifiOff size={22} />
              </div>
              <h3>True Offline Execution</h3>
              <p>
                Technicians can execute complex checklists, take timestamped
                photos, and collect customer signatures in basements with zero
                cell signal.
              </p>
            </div>

            <div className="pillar-card">
              <div className="pillar-icon">
                <ClipboardList size={22} />
              </div>
              <h3>Validated Dynamic Checklists</h3>
              <p>
                Strict discriminated union forms support Yes/No failure
                branches, numeric boundary validation with units, and
                unambiguous zero values.
              </p>
            </div>

            <div className="pillar-card">
              <div className="pillar-icon">
                <ShieldCheck size={22} />
              </div>
              <h3>Verified Customer Sign-Off</h3>
              <p>
                Capture high-resolution SVG signatures on-site with customer
                name verification, automatic PDF receipts, and immutable audit
                trail records.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* ── Download & Gateway Strip ── */}
      <section id="download" className="download-section">
        <div className="landing-container">
          <div className="download-banner">
            <div className="download-text">
              <span className="eyebrow">FIELD READINESS</span>
              <h2>Deploy FieldOps across your entire fleet.</h2>
              <p>
                Install the technician application on iOS or Android, or access
                the web console from any desktop browser.
              </p>
              <div className="banner-buttons">
                <button
                  type="button"
                  className="button primary"
                  onClick={() => setModalOpen(true)}
                >
                  <QrCode size={18} />
                  <span>Scan QR to Install Mobile App</span>
                </button>
                <Link href="/sign-in" className="button">
                  <span>Enter Dispatch Console</span>
                  <ArrowRight size={17} />
                </Link>
              </div>
            </div>

            <div className="qr-preview-box">
              <div className="qr-card">
                <QrCode size={120} className="qr-graphic" />
                <p>Scan with iOS or Android camera to open in Expo Go or test flight</p>
                <small className="mono">expo://fieldops</small>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ── Global Footer ── */}
      <footer className="landing-footer">
        <div className="landing-container footer-container">
          <div className="footer-left">
            <div className="brand">
              <Image
                src="/brand/fieldops-mark.svg"
                width={22}
                height={27}
                alt=""
              />
              <span>FieldOps</span>
            </div>
            <p>
              High-performance operations management and field service execution.
            </p>
            <div className="system-status">
              <span className="status-indicator-dot" />
              <span>All systems operational · Demo Fixtures v1.4</span>
            </div>
          </div>

          <div className="footer-links-group">
            <div className="col">
              <h4>Console</h4>
              <Link href="/sign-in">Sign In</Link>
              <Link href="/organizations">Workspaces</Link>
              <a href="#features">Feature Matrix</a>
            </div>

            <div className="col">
              <h4>Technician Mobile</h4>
              <button
                type="button"
                className="link-btn"
                onClick={() => setModalOpen(true)}
              >
                Download App
              </button>
              <button
                type="button"
                className="link-btn"
                onClick={() => setModalOpen(true)}
              >
                Scan QR Code
              </button>
              <a href="#offline">Offline Architecture</a>
            </div>

            <div className="col">
              <h4>Security & Audit</h4>
              <span>Role-Based RBAC</span>
              <span>Local In-Memory Cache</span>
              <span>Africa/Lagos WAT</span>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="landing-container bottom-bar">
            <span>© 2026 FieldOps Technologies. All rights reserved.</span>
            <span>Precision Operations Architecture</span>
          </div>
        </div>
      </footer>

      {/* ── Interactive Modal for "Get Mobile App" ── */}
      {modalOpen && (
        <div className="modal-backdrop" onClick={() => setModalOpen(false)}>
          <div
            className="modal-content"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <header className="modal-header">
              <div className="modal-title-wrap">
                <Smartphone size={20} className="text-accent" />
                <h3 id="modal-title">Get FieldOps Mobile</h3>
              </div>
              <button
                type="button"
                className="icon-button"
                aria-label="Close dialog"
                onClick={() => setModalOpen(false)}
              >
                <X size={20} />
              </button>
            </header>

            <div className="modal-body">
              <p>
                The FieldOps Technician application is designed for rugged mobile
                use on iOS and Android devices.
              </p>

              <div className="qr-modal-wrapper">
                <div className="qr-box-inner">
                  <QrCode size={160} />
                  <span className="qr-hint">Scan with camera to launch</span>
                </div>

                <div className="download-options">
                  <div className="download-step">
                    <span className="step-num">1</span>
                    <div>
                      <strong>Expo Go / Development</strong>
                      <p>Scan the QR code directly using the Expo app on iOS or Android.</p>
                    </div>
                  </div>

                  <div className="download-step">
                    <span className="step-num">2</span>
                    <div>
                      <strong>Enterprise APK / TestFlight</strong>
                      <p>
                        For staging device testing, load the generated bundle from
                        the <code>fieldops</code> repository.
                      </p>
                    </div>
                  </div>

                  <div className="download-step">
                    <span className="step-num">3</span>
                    <div>
                      <strong>Demo Credentials</strong>
                      <p>
                        Technician: <code>technician@fieldops.example</code> /{" "}
                        <code>fieldops-demo</code>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <footer className="modal-footer">
              <button
                type="button"
                className="button primary"
                onClick={() => setModalOpen(false)}
              >
                Close
              </button>
            </footer>
          </div>
        </div>
      )}
    </div>
  );
}
