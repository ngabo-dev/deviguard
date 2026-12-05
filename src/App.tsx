import { useState, type FormEvent } from "react";
import AccountPanel from "./components/AccountPanel";
import { checkDevice } from "./lib/deviceRegistry";
import {
  ArrowDown,
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  Check,
  ChevronDown,
  CircleHelp,
  Fingerprint,
  Globe2,
  Laptop,
  LockKeyhole,
  Menu,
  Search,
  Shield,
  ShieldCheck,
  Smartphone,
  X,
} from "lucide-react";

const steps = [
  {
    number: "01",
    title: "Check before you buy",
    description:
      "Enter a device's IMEI or serial number before a second-hand purchase. Know what the registry can—and can't—confirm.",
    icon: Search,
  },
  {
    number: "02",
    title: "Keep ownership clear",
    description:
      "A secure ownership record can help people establish a device's history and support legitimate ownership transfers.",
    icon: Fingerprint,
  },
  {
    number: "03",
    title: "Know what to do next",
    description:
      "If a device has a report, use a safer channel to notify the right people. Never confront a seller yourself.",
    icon: ShieldCheck,
  },
];

function App() {
  const [identifier, setIdentifier] = useState("");
  const [message, setMessage] = useState("");
  const [checkBusy, setCheckBusy] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  async function handleCheck(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const cleanIdentifier = identifier.trim();

    if (cleanIdentifier.length < 6 || cleanIdentifier.length > 64 || !/^[A-Za-z0-9._/-]+$/.test(cleanIdentifier)) {
      setMessage("Enter a valid IMEI or serial number (6–64 letters or digits).");
      return;
    }

    setCheckBusy(true);
    setMessage("");
    try {
      const result = await checkDevice(cleanIdentifier);
      if (result.status === "reported_stolen") {
        setMessage("A confirmed theft report is recorded. Do not complete the purchase; contact appropriate authorities.");
      } else if (result.status === "recovered") {
        setMessage("This device has a recovered status in the registry. This check is not proof of ownership.");
      } else {
        setMessage("No confirmed theft report was found. This is not proof of ownership or legitimacy.");
      }
    } catch (error) {
      setMessage(error instanceof Error ? error.message : "The registry could not be reached. Please try again.");
    } finally {
      setCheckBusy(false);
    }
  }

  return (
    <main>
      <header className="site-header">
        <a className="brand" href="#top" aria-label="Deviguard home">
          <span className="brand-mark">
            <Shield size={22} strokeWidth={2.25} />
            <span className="brand-spark" />
          </span>
          <span className="brand-word">devi<span>guard</span></span>
        </a>

        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Close navigation" : "Open navigation"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen((open) => !open)}
        >
          {menuOpen ? <X size={21} /> : <Menu size={21} />}
        </button>

        <nav className={`main-nav${menuOpen ? " main-nav-open" : ""}`}>
          <a href="#how-it-works" onClick={() => setMenuOpen(false)}>How it works</a>
          <a href="#for-business" onClick={() => setMenuOpen(false)}>For business</a>
          <a href="#about" onClick={() => setMenuOpen(false)}>About us</a>
          <a href="#account" onClick={() => setMenuOpen(false)}>My account</a>
          <a className="nav-cta" href="#check-device" onClick={() => setMenuOpen(false)}>
            Check a device <ArrowUpRight size={15} />
          </a>
        </nav>
      </header>

      <section className="hero" id="top">
        <div className="hero-grid">
          <div className="hero-copy">
            <div className="eyebrow"><span className="eyebrow-dot" /> BUILDING IN RWANDA, FOR EVERYWHERE</div>
            <h1>Every device<br />has a <span>story.</span><br />Make it known.</h1>
            <p className="hero-description">
              A more trusted way to verify device identity and ownership.
              Deviguard is building a safer second-hand market—one device at a time.
            </p>
            <div className="hero-actions">
              <a className="button button-lime" href="#check-device">
                Check a device <ArrowRight size={17} />
              </a>
              <a className="text-link" href="#how-it-works">
                Discover Deviguard <ArrowDown size={15} />
              </a>
            </div>
            <div className="hero-note">
              <LockKeyhole size={15} />
              <span>Privacy-first by design. No public owner details.</span>
            </div>
          </div>

          <div className="hero-visual" aria-label="Illustration of a protected device identity">
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="visual-glow" />
            <div className="device device-back"><div className="device-camera" /></div>
            <div className="device device-front">
              <div className="device-island" />
              <div className="screen-content">
                <div className="screen-topline"><span>DEVICE IDENTITY</span><span className="screen-dot" /></div>
                <div className="screen-emblem"><ShieldCheck size={34} strokeWidth={1.6} /></div>
                <div className="screen-label">Protected by</div>
                <div className="screen-brand">deviguard<span>.</span></div>
                <div className="screen-id"><span>IMEI</span><span>•••• •••• 2841</span></div>
                <div className="screen-id"><span>STATUS</span><span className="screen-registered"><Check size={12} /> REGISTERED</span></div>
              </div>
            </div>
            <div className="float-card float-card-top">
              <div className="float-icon"><Fingerprint size={17} /></div>
              <div><strong>One device. One identity.</strong><span>Ownership, made clearer.</span></div>
            </div>
            <div className="float-card float-card-bottom">
              <span className="mini-check"><Check size={13} /></span>
              <span><strong>Private by default</strong><small>Your details stay yours</small></span>
              <LockKeyhole className="float-lock" size={16} />
            </div>
            <div className="visual-caption"><span /> CONCEPT PREVIEW <span className="caption-line" /></div>
          </div>
        </div>
        <div className="hero-bottom">
          <div className="scroll-hint"><span className="scroll-line" /> A NEW STANDARD FOR DEVICE TRUST</div>
          <div className="hero-location"><Globe2 size={14} /> KIGALI, RWANDA <span>·</span> BUILT TO SCALE</div>
        </div>
      </section>

      <section className="trust-strip" aria-label="Deviguard focus">
        <div className="trust-item"><ShieldCheck size={18} /><span>Device identity</span></div>
        <span className="trust-separator" />
        <div className="trust-item"><BadgeCheck size={18} /><span>Ownership clarity</span></div>
        <span className="trust-separator" />
        <div className="trust-item"><LockKeyhole size={18} /><span>Privacy first</span></div>
        <span className="trust-separator" />
        <div className="trust-item"><Globe2 size={18} /><span>Designed for Rwanda</span></div>
      </section>

      <section className="check-section section-wrap" id="check-device">
        <div className="section-heading">
          <div className="eyebrow eyebrow-dark"><span className="eyebrow-dot" /> A SMARTER SECOND-HAND CHECK</div>
          <h2>Buying a device?<br /><span>Start with its identity.</span></h2>
          <p>Check an IMEI or serial number before you buy. The registry shows confirmed theft reports only; a clear result is not proof of ownership or legitimacy.</p>
        </div>
        <div className="checker-card">
          <div className="checker-head">
            <div className="checker-icon"><Search size={20} /></div>
            <div>
              <h3>Check a device</h3>
              <p>Enter the IMEI or serial number</p>
            </div>
            <span className="demo-pill"><span /> REGISTRY</span>
          </div>
          <form className="check-form" onSubmit={handleCheck}>
            <label className="sr-only" htmlFor="device-id">IMEI or serial number</label>
            <input
              id="device-id"
              value={identifier}
              minLength={6}
              maxLength={64}
              pattern="[A-Za-z0-9._\x2F\x2D]+"
              onChange={(event) => {
                setIdentifier(event.target.value);
                setMessage("");
              }}
              placeholder="e.g. 356938035643809"
              autoComplete="off"
              spellCheck={false}
            />
            <button type="submit" disabled={checkBusy}>{checkBusy ? "Checking…" : "Check device"} <ArrowRight size={16} /></button>
          </form>
          <div className={`checker-message${message ? " checker-message-visible" : ""}`} aria-live="polite">
            {message ? <><CircleHelp size={16} /> {message}</> : <><LockKeyhole size={14} /> Checks return status only. Owner details stay private.</>}
          </div>
          <div className="checker-divider" />
          <div className="checker-foot">
            <span><Smartphone size={15} /> Phones & tablets</span>
            <span><Laptop size={15} /> Laptops & more</span>
            <button type="button" className="quiet-help" title="Check an IMEI or device serial number">
              What can I check? <ChevronDown size={14} />
            </button>
          </div>
        </div>
      </section>

      <AccountPanel />

      <section className="how-section" id="how-it-works">
        <div className="section-wrap">
          <div className="how-intro">
            <div>
              <div className="eyebrow"><span className="eyebrow-dot" /> TRUST, FROM THE FIRST CHECK</div>
              <h2>Protection starts<br />with <span>knowing.</span></h2>
            </div>
            <p>Devices change hands every day. Their identity shouldn’t get lost along the way. We’re creating a clearer path from registration to verification and, when needed, recovery.</p>
          </div>
          <div className="steps-grid">
            {steps.map(({ number, title, description, icon: Icon }) => (
              <article className="step-card" key={number}>
                <div className="step-top"><span>{number}</span><Icon size={20} /></div>
                <h3>{title}</h3>
                <p>{description}</p>
                <div className="step-rule" />
              </article>
            ))}
          </div>
          <p className="capability-note"><LockKeyhole size={15} /> A device registry can help identify devices; it does not provide live location tracking.</p>
        </div>
      </section>

      <section className="business-section section-wrap" id="for-business">
        <div className="business-copy">
          <div className="eyebrow eyebrow-dark"><span className="eyebrow-dot" /> A NETWORK BUILT TOGETHER</div>
          <h2>Better device trust<br />takes <span>all of us.</span></h2>
          <p>Retailers, distributors, institutions, and technology partners can help make device ownership more transparent. We’re at the beginning of that conversation.</p>
          <a href="#about" className="button button-dark">Our approach <ArrowUpRight size={16} /></a>
        </div>
        <div className="network-card">
          <div className="network-orbit orbit-a" />
          <div className="network-orbit orbit-b" />
          <div className="network-center"><Shield size={26} /><span>DEVIGUARD</span></div>
          <div className="network-node node-retail"><span><Smartphone size={18} /></span><small>RETAILERS</small></div>
          <div className="network-node node-owner"><span><Fingerprint size={18} /></span><small>OWNERS</small></div>
          <div className="network-node node-trade"><span><Laptop size={18} /></span><small>BUSINESSES</small></div>
          <div className="network-node node-authority"><span><ShieldCheck size={18} /></span><small>INSTITUTIONS</small></div>
          <div className="network-caption">A CONNECTED DEVICE ECOSYSTEM <span>· CONCEPT</span></div>
        </div>
      </section>

      <section className="closing-section" id="about">
        <div className="closing-inner">
          <div className="closing-mark"><ShieldCheck size={23} /></div>
          <div className="eyebrow"><span className="eyebrow-dot" /> THE FUTURE OF DEVICE TRUST</div>
          <h2>Every device.<br /><span>One identity.</span></h2>
          <p>Starting in Rwanda. Building for a world where every device has a story worth protecting.</p>
          <a className="button button-lime" href="#check-device">Explore the preview <ArrowRight size={17} /></a>
        </div>
      </section>

      <footer className="site-footer">
        <a className="brand footer-brand" href="#top">
          <span className="brand-mark"><Shield size={21} strokeWidth={2.25} /><span className="brand-spark" /></span>
          <span className="brand-word">devi<span>guard</span></span>
        </a>
        <span className="footer-legal">DEVIGUARD TECHNOLOGIES LTD <span>·</span> RWANDA</span>
        <span className="footer-tagline">Every Device. One Identity. Greater Protection.</span>
        <span className="footer-copy">© {new Date().getFullYear()} Deviguard</span>
      </footer>
    </main>
  );
}

export default App;
