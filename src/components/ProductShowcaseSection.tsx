"use client";

import {
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  Activity,
  ArrowDownLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  FileCheck2,
  MapPin,
  MoreHorizontal,
  Plus,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UserRound,
  UsersRound,
  Wrench,
} from "lucide-react";
import { showcaseStyles } from "./productShowcaseStyles";

function cn(...names: Array<string | false | undefined>) {
  return names
    .filter((name): name is string => Boolean(name))
    .map((name) => `${name} ${showcaseStyles[name] ?? ""}`)
    .join(" ");
}

type Capability = {
  id: string;
  title: string;
  description: string;
  scene: ReactNode;
};

const capabilities: Capability[] = [
  {
    id: "dispatch",
    title: "Plan and dispatch work",
    description:
      "Create work orders, set priorities and assign the right technician from one clear dispatch view.",
    scene: <DispatchScene />,
  },
  {
    id: "field",
    title: "Guide work in the field",
    description:
      "Give technicians the job details, asset context and versioned checklist they need on site.",
    scene: <FieldScene />,
  },
  {
    id: "visibility",
    title: "See progress as it happens",
    description:
      "Follow each work order through its real operational status, and spot blocked work early.",
    scene: <VisibilityScene />,
  },
  {
    id: "closeout",
    title: "Close the loop with proof",
    description:
      "Keep checklist responses, job evidence and customer confirmation with the work order record.",
    scene: <CloseoutScene />,
  },
];

export default function ProductShowcaseSection() {
  const [activeId, setActiveId] = useState(capabilities[0].id);
  const [motionMode, setMotionMode] = useState<"scroll" | "instant">("instant");
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const activeIdRef = useRef(activeId);
  const sectionRef = useRef<HTMLElement | null>(null);
  const scrollTrackRef = useRef<HTMLDivElement | null>(null);
  const active =
    capabilities.find((item) => item.id === activeId) ?? capabilities[0];

  function activate(id: string, mode: "scroll" | "instant") {
    activeIdRef.current = id;
    setMotionMode(mode);
    setActiveId(id);
  }

  useEffect(() => {
    const section = sectionRef.current;
    const scrollTrack = scrollTrackRef.current;
    if (!section || !scrollTrack) return;

    section.setAttribute("data-ready", "true");
    let revealObserver: IntersectionObserver | null = null;
    const revealFrame = window.requestAnimationFrame(() => {
      revealObserver = new IntersectionObserver(
        ([entry], observer) => {
          section.setAttribute(
            "data-visible",
            entry.isIntersecting ? "true" : "false",
          );
          if (entry.isIntersecting) observer.disconnect();
        },
        { threshold: 0, rootMargin: "0px 0px -8% 0px" },
      );
      revealObserver.observe(section);
    });

    let scrollFrame = 0;
    const updateFromScroll = () => {
      if (scrollFrame) return;
      scrollFrame = window.requestAnimationFrame(() => {
        scrollFrame = 0;
        const bounds = scrollTrack.getBoundingClientRect();
        const activationLine = window.innerHeight * 0.46;
        const progress = Math.max(
          0,
          Math.min(1, (activationLine - bounds.top) / bounds.height),
        );
        const nextIndex = progress < 0.23 ? 0 : progress < 0.46 ? 1 : progress < 0.68 ? 2 : 3;
        const nextId = capabilities[nextIndex].id;

        if (nextId !== activeIdRef.current) {
          activeIdRef.current = nextId;
          setMotionMode("scroll");
          setActiveId(nextId);
        }
      });
    };

    updateFromScroll();
    window.addEventListener("scroll", updateFromScroll, { passive: true });
    window.addEventListener("resize", updateFromScroll);

    return () => {
      window.cancelAnimationFrame(revealFrame);
      window.cancelAnimationFrame(scrollFrame);
      revealObserver?.disconnect();
      window.removeEventListener("scroll", updateFromScroll);
      window.removeEventListener("resize", updateFromScroll);
    };
  }, []);

  function handleKeyDown(
    event: KeyboardEvent<HTMLButtonElement>,
    index: number,
  ) {
    let nextIndex: number | undefined;
    if (event.key === "ArrowDown" || event.key === "ArrowRight")
      nextIndex = (index + 1) % capabilities.length;
    if (event.key === "ArrowUp" || event.key === "ArrowLeft")
      nextIndex = (index - 1 + capabilities.length) % capabilities.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = capabilities.length - 1;
    if (nextIndex !== undefined) {
      event.preventDefault();
      activate(capabilities[nextIndex].id, "instant");
      tabRefs.current[nextIndex]?.focus();
    }
  }

  return (
    <section
      ref={sectionRef}
      className={cn("section")}
      id="product"
      aria-labelledby="product-showcase-title"
    >
      <div className={cn("shell")}>
        <div className={cn("intro")}>
          <p className={cn("eyebrow")}>One connected operation</p>
          <h2 id="product-showcase-title">
            From dispatch to sign-off, work stays in sync.
          </h2>
          <p className={cn("introCopy")}>
            Give every job a clear path from the first assignment to verified
            completion.
          </p>
        </div>

        <div className={cn("scrollTrack")} ref={scrollTrackRef}>
          <div className={cn("experience")}>
            <div
              className={cn("capabilityRail")}
              role="tablist"
              aria-label="FieldOps capabilities"
              aria-orientation="vertical"
            >
              {capabilities.map((item, index) => (
                <button
                  key={item.id}
                  ref={(node) => {
                    tabRefs.current[index] = node;
                  }}
                  id={`showcase-tab-${item.id}`}
                  className={cn("capability", activeId === item.id && "capabilityActive")}
                  type="button"
                  role="tab"
                  aria-selected={activeId === item.id}
                  aria-controls="showcase-panel"
                  tabIndex={activeId === item.id ? 0 : -1}
                  onClick={() => activate(item.id, "instant")}
                  onKeyDown={(event) => handleKeyDown(event, index)}
                >
                  <span className={cn("capabilityTitle")}>{item.title}</span>
                  <span className={cn("capabilityDescription")}>
                    {item.description}
                  </span>
                  <ArrowRight
                    className={cn("capabilityArrow")}
                    size={16}
                    aria-hidden="true"
                  />
                </button>
              ))}
            </div>

            <div
              className={cn("demoColumn")}
              id="showcase-panel"
              role="tabpanel"
              aria-labelledby={`showcase-tab-${active.id}`}
              data-motion={motionMode}
              tabIndex={0}
            >
              <div className={cn("demoHeading")} key={active.id}>
                <div>
                  <p className={cn("demoKicker")}>FIELDOPS WORKSPACE</p>
                  <h3>{active.title}</h3>
                  <p>{active.description}</p>
                </div>
                <span className={cn("workspaceBadge")}>
                  <span /> Delta Plant Services
                </span>
              </div>
              <div
                className={cn("demoFrame")}
                key={`frame-${active.id} animation`}
              >
                {active.scene}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function AppHeader({ title, subtitle }: { title: string; subtitle: string }) {
  return (
    <div className={cn("appHeader")}>
      <div className={cn("appTitleWrap")}>
        <span className={cn("appMark")}>
          <Wrench size={15} />
        </span>
        <div>
          <strong>{title}</strong>
          <span>{subtitle}</span>
        </div>
      </div>
      <div className={cn("appActions")} aria-hidden="true">
        <span>
          <Search size={15} />
        </span>
        <span>
          <SlidersHorizontal size={15} />
        </span>
        <span className={cn("primarySmall")}>
          <Plus size={14} /> Work order
        </span>
      </div>
    </div>
  );
}

function DispatchScene() {
  const rows = [
    {
      ref: "WO-1048",
      title: "Inspect circulation pump leakage",
      site: "North Depot Cold Store",
      status: "On site",
      tone: "blue",
      tech: "AB",
      name: "Amina Bello",
      priority: "High",
    },
    {
      ref: "WO-1049",
      title: "Inspect refrigeration control panel",
      site: "North Depot Cold Store",
      status: "Accepted",
      tone: "cyan",
      tech: "AB",
      name: "Amina Bello",
      priority: "Medium",
    },
    {
      ref: "WO-1050",
      title: "Primary compressor unit service",
      site: "East Wharf Packaging Facility",
      status: "Assigned",
      tone: "slate",
      tech: "CO",
      name: "Chidi Okafor",
      priority: "Urgent",
    },
    {
      ref: "WO-1052",
      title: "Unassigned spare pump overhaul",
      site: "North Depot Cold Store",
      status: "Draft",
      tone: "slate",
      tech: "—",
      name: "Unassigned",
      priority: "Medium",
    },
  ];
  return (
    <div className={cn("appWindow")}>
      <AppHeader title="Work orders" subtitle="Operations / All orders" />
      <div className={cn("toolbar")}>
        <div className={cn("viewTabs")}>
          <span className={cn("viewTabActive")}>All orders</span>
          <span>Unassigned</span>
          <span>Active in field</span>
        </div>
        <span className={cn("filterChip")}>
          <SlidersHorizontal size={13} /> Filters
        </span>
      </div>
      <div className={cn("tableWrap")}>
        <table className={cn("orderTable")}>
          <caption className="sr-only">Recent work orders</caption>
          <thead>
            <tr>
              <th scope="col">Work order</th>
              <th scope="col">Site</th>
              <th scope="col">Status</th>
              <th scope="col">Technician</th>
              <th scope="col">Priority</th>
              <th scope="col">
                <span className="sr-only">Actions</span>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.ref}>
                <td>
                  <span className={cn("ref")}>{row.ref}</span>
                  <strong>{row.title}</strong>
                </td>
                <td>
                  <span className={cn("siteCell")}>
                    <MapPin size={12} />
                    {row.site}
                  </span>
                </td>
                <td>
                  <Status tone={row.tone}>{row.status}</Status>
                </td>
                <td>
                  <span className={cn("person")}>
                    <i>{row.tech}</i>
                    {row.name}
                  </span>
                </td>
                <td>
                  <span
                    className={cn(row.priority === "Urgent" ? "urgent" : "priority")}
                  >
                    {row.priority}
                  </span>
                </td>
                <td>
                  <MoreHorizontal size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className={cn("appFooter")}>
        <span>Work order list</span>
        <span>
          <ArrowDownLeft size={13} /> Dispatcher view
        </span>
      </div>
    </div>
  );
}

function FieldScene() {
  return (
    <div className={cn("appWindow")}>
      <AppHeader
        title="Work order details"
        subtitle="WO-1048 / Field execution"
      />
      <div className={cn("inspectorLayout")}>
        <div className={cn("inspectorMain")}>
          <div className={cn("inspectorMeta")}>
            <Status tone="blue">On site</Status>
            <span>High priority</span>
            <span>Due 11 Oct, 10:30</span>
          </div>
          <h4>Inspect circulation pump leakage</h4>
          <p className={cn("mutedText")}>
            North Depot Cold Store <span>·</span> Secondary Glycol Circulation
            Pump
          </p>
          <div className={cn("checklistCard")}>
            <div className={cn("cardHeading")}>
              <div>
                <ClipboardCheck size={16} />
                <strong>Operational inspection</strong>
              </div>
              <span>Checklist v1</span>
            </div>
            <p className={cn("progressCaption")}>
              Required checks · version locked on dispatch
            </p>
            <ChecklistRow
              label="Inspect mechanical shaft seal for active leakage"
              detail="Yes / no response"
            />
            <ChecklistRow
              label="Discharge pressure reading"
              detail="Numeric response · PSI"
            />
            <ChecklistRow
              label="General vibration or noise observations"
              detail="Optional note"
            />
          </div>
        </div>
        <aside className={cn("contextCard")}>
          <span className={cn("contextIcon")}>
            <MapPin size={15} />
          </span>
          <small>SITE</small>
          <strong>North Depot Cold Store</strong>
          <span>
            Plot 14 Industrial Avenue
            <br />
            Ikeja, Lagos
          </span>
          <hr />
          <small>ASSIGNED TECHNICIAN</small>
          <span className={cn("person")}>
            <i>AB</i>Amina Bello
          </span>
        </aside>
      </div>
    </div>
  );
}

function VisibilityScene() {
  const steps = [
    "Assigned",
    "Accepted",
    "En route",
    "On site",
    "Work completed",
    "Customer confirmed",
  ];
  return (
    <div className={cn("appWindow")}>
      <AppHeader title="Work order activity" subtitle="WO-1048 / Live status" />
      <div className={cn("activityLayout")}>
        <div className={cn("activityMain")}>
          <div className={cn("activityTitle")}>
            <div>
              <Status tone="blue">On site</Status>
              <h4>Inspect circulation pump leakage</h4>
              <p>WO-1048 · Amina Bello · North Depot Cold Store</p>
            </div>
            <span className={cn("liveIndicator")}>
              <span /> Current status
            </span>
          </div>
          <div className={cn("timeline")}>
            {steps.map((step, i) => (
              <div
                className={cn("timelineStep", i < 4 && "timelineDone", i === 3 && "timelineCurrent")}
                key={step}
              >
                <span className={cn("timelineDot")}>
                  {i < 3 ? <Check size={10} /> : null}
                </span>
                <div>
                  <strong>{step}</strong>
                  <span>
                    {i === 3 ? "Current" : i < 3 ? "Complete" : "Upcoming"}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
        <aside className={cn("activityAside")}>
          <div className={cn("sideCardTitle")}>
            <Activity size={15} />
            <strong>Work order details</strong>
          </div>
          <ActivityEntry
            initials="AB"
            title="Assigned technician"
            time="Amina Bello"
          />
          <ActivityEntry initials="MD" title="Priority" time="High" />
          <ActivityEntry
            initials="!"
            title="Blocked · Access"
            time="Awaiting supervisor badge verification"
          />
        </aside>
      </div>
    </div>
  );
}

function CloseoutScene() {
  return (
    <div className={cn("appWindow")}>
      <AppHeader title="Work order closeout" subtitle="WO-1053 / Record" />
      <div className={cn("closeoutLayout")}>
        <div className={cn("closeoutSummary")}>
          <div className={cn("closeoutIcon")}>
            <CheckCircle2 size={22} />
          </div>
          <Status tone="green">Customer confirmed</Status>
          <h4>Emergency chiller condenser descaling</h4>
          <p>
            Meridian Cold Storage <span>·</span> 11 Oct 2026
          </p>
          <div className={cn("closeoutFacts")}>
            <span>
              <UserRound size={14} /> Amina Bello
            </span>
            <span>
              <Clock3 size={14} /> Completed 3:20 PM
            </span>
          </div>
        </div>
        <div className={cn("closeoutRecords")}>
          <div className={cn("sideCardTitle")}>
            <ShieldCheck size={16} />
            <strong>Customer sign-off</strong>
          </div>
          <div className={cn("recordRow")}>
            <span className={cn("recordIcon")}>
              <FileCheck2 size={15} />
            </span>
            <div>
              <strong>Signature record</strong>
              <span>Saved with work order WO-1053</span>
            </div>
            <CheckCircle2 size={16} className={cn("greenIcon")} />
          </div>
          <div className={cn("signatureCard")}>
            <div className={cn("signatureHeader")}>
              <UsersRound size={14} />
              <span>Customer confirmation</span>
              <Status tone="green">Signed</Status>
            </div>
            <div className={cn("signature")}>Babatunde Adeleke</div>
            <span className={cn("signatureCaption")}>
              Plant Facilities Supervisor · 11 Oct 2026, 3:30 PM
            </span>
          </div>
        </div>
      </div>
    </div>
  );
}

function Status({ tone, children }: { tone: string; children: ReactNode }) {
  return (
    <span className={cn("status", `status_${tone}`)}>
      {children}
    </span>
  );
}

function ChecklistRow({
  done = false,
  label,
  detail,
}: {
  done?: boolean;
  label: string;
  detail: string;
}) {
  return (
    <div className={cn("checklistRow")}>
      <span className={cn("checkbox", done && "checkboxDone")}>
        {done && <Check size={11} />}
      </span>
      <span className={cn("checklistText")}>
        <strong>{label}</strong>
        <small>{detail}</small>
      </span>
      <ArrowUpRight size={14} className={cn("rowArrow")} />
    </div>
  );
}

function ActivityEntry({
  initials,
  title,
  time,
}: {
  initials: string;
  title: string;
  time: string;
}) {
  return (
    <div className={cn("activityEntry")}>
      <span>{initials}</span>
      <div>
        <strong>{title}</strong>
        <small>{time}</small>
      </div>
    </div>
  );
}
