import Link from "next/link";
import { ArrowRight, Check, Wrench } from "lucide-react";

const workOrders = [
  {
    className: "work-order work-order-one",
    title: "Spare pump overhaul",
    meta: "North Depot · Draft",
    state: "draft",
  },
  {
    className: "work-order work-order-two",
    title: "Compressor service",
    meta: "East Wharf · Assigned",
    state: "assigned",
  },
  {
    className: "work-order work-order-three",
    title: "Inspect circulation pump",
    meta: "On site · WO-1048",
    state: "active",
  },
];

const fieldTeam = [
  {
    className: "field-avatar avatar-one",
    initials: "AB",
    name: "Amina Bello",
    status: "On site · WO-1048",
  },
  {
    className: "field-avatar avatar-two",
    initials: "CO",
    name: "Chidi Okafor",
    status: "Assigned · WO-1050",
  },
  {
    className: "field-avatar avatar-three",
    initials: "MD",
    name: "Marcus Dispatcher",
    status: "Dispatcher",
  },
];

export default function HeroSection() {
  return (
    <div className="hero-page-root">
      <main id="main-content" className="hero-main-section">
        <div className="hero-shell-container">
          <div className="hero-intro">
            <h1 className="hero-headline">
              Turn field work into
              <span className="hero-headline-accent">smooth operations</span>
            </h1>
            <div className="hero-followthrough">
              <p className="hero-subtitle">
                Create work orders, dispatch the right technician, and follow
                each job from the first update through checklists, photos, and
                customer sign-off.
              </p>
              <Link href="/sign-in" className="hero-cta-lead">
                <span>Open dispatch console</span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            </div>
          </div>

          <section
            className="transformation-stage"
            aria-label="How FieldOps connects dispatch with field teams"
          >
            <svg
              className="stage-ribbons"
              viewBox="0 0 1200 340"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M0 8 C280 28 350 164 600 170 C850 164 920 28 1200 8" />
              <path d="M0 82 C280 102 370 181 600 190 C830 181 920 102 1200 82" />
              <path d="M0 258 C280 238 370 207 600 205 C830 207 920 238 1200 258" />
            </svg>
            <div className="stage-half stage-incoming">
              <p className="stage-kicker">Dispatch</p>
              <h2 className="stage-heading">Every job, in view</h2>
              <div className="work-order-list">
                {workOrders.map((order, index) => (
                  <article className={order.className} key={order.title}>
                    <span className="order-index">0{index + 1}</span>
                    <span className="order-copy">
                      <strong>{order.title}</strong>
                      <small>{order.meta}</small>
                    </span>
                    <span
                      className={`order-status order-status-${order.state}`}
                      aria-hidden="true"
                    />
                  </article>
                ))}
              </div>
            </div>
            <div className="stage-divider" aria-hidden="true">
              <span />
            </div>
            <div className="stage-half stage-outgoing">
              <p className="stage-kicker">Field team</p>
              <h2 className="stage-heading">The right person, on it</h2>
              <div className="team-list">
                {fieldTeam.map((person) => (
                  <article className="team-member" key={person.name}>
                    <span className={person.className}>{person.initials}</span>
                    <span className="team-copy">
                      <strong>{person.name}</strong>
                      <small>{person.status}</small>
                    </span>
                    <span className="team-check" aria-hidden="true">
                      <Check size={10} />
                    </span>
                  </article>
                ))}
              </div>
            </div>
            <div className="stage-center-label" aria-hidden="true">
              <Wrench size={13} />
            </div>
          </section>
          <p className="hero-caption">
            From the first call to the final sign-off
          </p>
        </div>
      </main>
    </div>
  );
}
