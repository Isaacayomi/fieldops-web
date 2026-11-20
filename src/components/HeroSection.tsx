"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import Image from "next/image";
import {
  ArrowRight,
  Smartphone,
  Download,
  Sparkles,
  Activity,
  CheckCircle2,
  Navigation,
  WifiOff,
  QrCode,
  X,
} from "lucide-react";

export function HeroSection() {
  const [modalOpen, setModalOpen] = useState(false);
  const openModalBtnRef = useRef<HTMLButtonElement>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement>(null);

  // Accessible Modal Keyboard & Focus Handlers (better-accessibility)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modalOpen) {
        setModalOpen(false);
        openModalBtnRef.current?.focus();
      }
    };

    if (modalOpen) {
      window.addEventListener("keydown", handleKeyDown);
      setTimeout(() => closeModalBtnRef.current?.focus(), 50);
    }

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [modalOpen]);

  const handleCloseModal = () => {
    setModalOpen(false);
    openModalBtnRef.current?.focus();
  };

  return (
    <div className="hero-page-root">
      {/* ── 1. Floating Capsule Navigation Bar ── */}
      <header className="hero-nav-wrapper" role="banner">
        <div className="hero-shell-container">
          <div className="hero-nav-capsule">
            {/* Brand Logo */}
            <Link href="/" className="hero-brand" aria-label="FieldOps Home">
              <Image
                src="/brand/fieldops-mark.svg"
                width={24}
                height={30}
                alt=""
                aria-hidden="true"
                priority
              />
              <span className="hero-brand-text">FieldOps</span>
            </Link>

            {/* Nav Links */}
            <nav className="hero-nav-menu" aria-label="Main Navigation">
              <Link href="/dashboard" className="hero-nav-link">
                Platform
              </Link>
              <Link href="/dashboard" className="hero-nav-link">
                Dispatch Matrix
              </Link>
              <button
                type="button"
                className="hero-nav-link"
                onClick={() => setModalOpen(true)}
                style={{ background: "none", border: "none", cursor: "pointer" }}
              >
                Technician Mobile
              </button>
              <Link href="/dashboard" className="hero-nav-link">
                Architecture
              </Link>
            </nav>

            {/* Action Buttons */}
            <div className="hero-nav-actions">
              <button
                ref={openModalBtnRef}
                type="button"
                className="hero-btn-secondary"
                onClick={() => setModalOpen(true)}
                aria-haspopup="dialog"
                aria-expanded={modalOpen}
              >
                <Smartphone size={15} aria-hidden="true" />
                <span>Get Mobile App</span>
              </button>

              <Link href="/dashboard" className="hero-btn-primary">
                <span>Launch Console</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>
        </div>
      </header>

      {/* ── 2. Hero Section ── */}
      <main id="main-content" className="hero-main-section">
        <div className="hero-shell-container">
          {/* Staggered Element 1: Pill Badge */}
          <div className="hero-stagger-1">
            <div className="hero-pill-badge">
              <Sparkles size={14} className="hero-pill-badge-icon" aria-hidden="true" />
              <span>Precision Field Service & Fleet Dispatch</span>
            </div>
          </div>

          {/* Staggered Element 2: Main Headline */}
          <div className="hero-stagger-2">
            <h1 className="hero-headline">
              Turn Field Chaos into{" "}
              <span className="hero-headline-accent">Predictable Operations</span>
            </h1>
          </div>

          {/* Staggered Element 3: Subtitle */}
          <div className="hero-stagger-3">
            <p className="hero-subtitle">
              Unify office dispatchers and mobile technicians with real-time Gantt
              scheduling, turn-by-turn routing, rugged offline checklists, and
              verified customer sign-offs.
            </p>
          </div>

          {/* Staggered Element 4: CTA Action Group */}
          <div className="hero-stagger-4">
            <div className="hero-cta-row">
              <Link href="/dashboard" className="hero-cta-lead">
                <span>Launch Dispatch Console</span>
                <ArrowRight size={16} aria-hidden="true" />
              </Link>
              <button
                type="button"
                className="hero-cta-sub"
                onClick={() => setModalOpen(true)}
              >
                <Download size={16} aria-hidden="true" />
                <span>Get Technician App</span>
              </button>
            </div>
          </div>

          {/* Staggered Element 5: Central Transformation Stage (Reference Showcase) */}
          <div className="hero-stagger-5">
            <div className="transformation-stage">
              <div className="transformation-glow" aria-hidden="true" />

              <div className="transformation-grid">
                {/* Left Column: Raw Incoming Demand / Unassigned Work */}
                <div className="stream-column stream-column-left">
                  <div className="floating-pill">
                    <span className="pill-dot pill-dot-amber" aria-hidden="true" />
                    <span>New Work Orders (+12)</span>
                  </div>

                  <div className="floating-card-glass">
                    <div className="technician-avatar avatar-purple" aria-hidden="true">
                      <Activity size={18} />
                    </div>
                    <div className="floating-card-content">
                      <span className="floating-card-title">HVAC Unit Diagnostics</span>
                      <span className="floating-card-subtitle">
                        Victoria Island · High Priority
                      </span>
                    </div>
                  </div>

                  <div className="floating-pill">
                    <span className="pill-dot pill-dot-blue" aria-hidden="true" />
                    <span>Preventive Generator Service</span>
                  </div>

                  <div className="avatar-cluster">
                    <div className="cluster-circle">WO</div>
                    <div className="cluster-circle">#1048</div>
                    <div className="cluster-circle">#1049</div>
                    <span
                      style={{
                        fontSize: "12px",
                        color: "#64748b",
                        marginLeft: "4px",
                        fontWeight: 500,
                      }}
                    >
                      Unassigned queue
                    </span>
                  </div>
                </div>

                {/* Center Column: Neon Energy Transformer Beam */}
                <div className="stream-divider-container" aria-hidden="true">
                  <div className="stream-beam" />
                  <span className="stream-divider-tag">DISPATCH</span>
                </div>

                {/* Right Column: Precision Real-Time Execution */}
                <div className="stream-column stream-column-right">
                  <div className="floating-card-glass">
                    <div className="technician-avatar avatar-blue" aria-hidden="true">
                      AB
                    </div>
                    <div className="floating-card-content">
                      <div style={{ display: "flex", alignItems: "center", gap: "6px" }}>
                        <span className="floating-card-title">Amina Bello</span>
                        <span className="pill-dot pill-dot-blue pulse-dot" aria-hidden="true" />
                      </div>
                      <span className="floating-card-subtitle">
                        WO-1048 · On Site · Pumping Station
                      </span>
                    </div>
                  </div>

                  <div className="floating-pill">
                    <Navigation
                      size={14}
                      style={{ color: "#0284c7" }}
                      aria-hidden="true"
                    />
                    <span>Chidi Okonjo · En Route (ETA 14 min)</span>
                  </div>

                  <div className="floating-card-glass">
                    <div className="technician-avatar avatar-green" aria-hidden="true">
                      <CheckCircle2 size={18} />
                    </div>
                    <div className="floating-card-content">
                      <span className="floating-card-title">Customer Confirmed</span>
                      <span className="floating-card-subtitle">
                        On-Glass Signature Verified
                      </span>
                    </div>
                  </div>

                  <div className="floating-pill">
                    <WifiOff
                      size={14}
                      style={{ color: "#047857" }}
                      aria-hidden="true"
                    />
                    <span>Offline Outbox · 100% Synced</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ── 3. Accessible Modal Dialog ("Get Mobile App") ── */}
      {modalOpen && (
        <div
          className="modal-overlay"
          onClick={handleCloseModal}
          role="presentation"
        >
          <div
            className="modal-card"
            onClick={(e) => e.stopPropagation()}
            role="dialog"
            aria-modal="true"
            aria-labelledby="modal-title"
          >
            <header className="modal-card-header">
              <h3 id="modal-title">Get FieldOps Mobile</h3>
              <button
                ref={closeModalBtnRef}
                type="button"
                className="modal-close-btn"
                onClick={handleCloseModal}
                aria-label="Close dialog"
              >
                <X size={20} aria-hidden="true" />
              </button>
            </header>

            <div className="modal-card-body">
              <p style={{ fontSize: "14px", color: "#64748b", margin: 0 }}>
                The FieldOps Technician application is designed for rugged mobile
                use on iOS and Android devices.
              </p>

              <div className="modal-qr-container">
                <div className="modal-qr-box">
                  <QrCode size={130} style={{ margin: "0 auto 8px" }} aria-hidden="true" />
                  <span
                    style={{
                      fontSize: "10.5px",
                      fontWeight: 600,
                      color: "#64748b",
                      display: "block",
                    }}
                  >
                    Scan with camera to launch
                  </span>
                </div>

                <div className="modal-steps">
                  <div className="modal-step-item">
                    <span className="modal-step-badge">1</span>
                    <div className="modal-step-text">
                      <strong>Expo Go / Development</strong>
                      <p>Scan directly with Expo Go on iOS or Android.</p>
                    </div>
                  </div>

                  <div className="modal-step-item">
                    <span className="modal-step-badge">2</span>
                    <div className="modal-step-text">
                      <strong>Enterprise APK / TestFlight</strong>
                      <p>Run standalone builds via the mobile workspace.</p>
                    </div>
                  </div>

                  <div className="modal-step-item">
                    <span className="modal-step-badge">3</span>
                    <div className="modal-step-text">
                      <strong>Demo Credentials</strong>
                      <p>
                        <code>technician@fieldops.example</code> /{" "}
                        <code>fieldops-demo</code>
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <footer className="modal-card-footer">
              <button
                type="button"
                className="hero-btn-primary"
                onClick={handleCloseModal}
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

export default HeroSection;
