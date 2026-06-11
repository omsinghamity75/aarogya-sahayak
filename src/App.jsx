/**
 * Aarogya Sahayak — Community Health Support Portal
 * Mini project | Healthcare + AI track
 *
 * Features:
 *  - Patient / Volunteer / Caregiver registration form
 *  - AI chatbot (FAQ assistant) powered via Anthropic API
 *  - Basic dashboard stats on homepage
 *
 * Tech: React (hooks), Tailwind-equivalent via CSS vars, fetch API
 *
 * Known limitations / TODO if time permits:
 *  - No backend yet; form submissions just get logged to console
 *    (in production this would POST to /api/register)
 *  - Chat history not persisted across page refresh
 *  - Should add input debounce on the chat field
 */

import { useState, useRef, useEffect } from "react";

// ── Clinic config ──────────────────────────────────────────────────────────
// Centralised so changing the clinic name / contact doesn't touch render code
const CLINIC = {
  name: "Aarogya Sahayak",
  tagline: "Swasth Samaj, Swasth Bharat",
  address: "Near Civil Hospital, Rajendra Nagar, Patna – 800016",
  phone: "0612-223-4567",
  email: "help@aarogyasahayak.in",
  hours: "Mon–Sat  8:00 am – 7:00 pm",
  emergency: "24 × 7",
};

// Hardcoded for demo; in real version fetch from /api/stats
const STATS = [
  { value: "3,840", label: "Patients this year" },
  { value: "214",   label: "Active volunteers" },
  { value: "98%",   label: "Appointment kept" },
];

const SERVICES = [
  { icon: "ti-stethoscope", name: "General OPD",       note: "Walk-in & appointments" },
  { icon: "ti-brain",       name: "Mental health",     note: "Free counselling sessions" },
  { icon: "ti-flask",       name: "Diagnostics",       note: "Reports within 12 hrs" },
  { icon: "ti-pill",        name: "Pharmacy",          note: "Generic medicines available" },
  { icon: "ti-wheelchair",  name: "Palliative care",   note: "Home visit on request" },
  { icon: "ti-heart-pulse", name: "Mother & child",    note: "ANC / immunisation" },
];

// Quick-tap FAQ buttons shown above the chat input
// Tried to keep these realistic — things people actually ask at reception
const FAQ_CHIPS = [
  "What are your visiting hours?",
  "How do I register as a volunteer?",
  "Do you offer free treatment?",
  "How to book an appointment?",
  "Is there a helpline number?",
];

// ── Chatbot system prompt ──────────────────────────────────────────────────
// Keeping it short and scoped — generic prompts hallucinate clinic-specific details
const BOT_SYSTEM = `
You are Sahayak Bot, a helpful front-desk assistant for Aarogya Sahayak clinic in Patna, Bihar.
Answer questions about:
- Services: General OPD, mental health counselling, diagnostics, pharmacy, palliative care, mother & child health
- Hours: Mon–Sat 8 am – 7 pm. Emergency 24x7.
- Volunteering: fill the form on the Register tab; team contacts within 48 hrs
- Appointments: call 0612-223-4567 or fill the registration form
- Cost: OPD ₹30 registration fee; most services subsidised; BPL cardholders free
- Location: Near Civil Hospital, Rajendra Nagar, Patna 800016

Rules:
- Be concise (≤80 words). Warm but professional.
- If it sounds like a medical emergency, immediately say "Call 112 or go to your nearest ER right now."
- Never diagnose. Never give dosage advice.
- If unsure, say "Please call 0612-223-4567 for accurate information."
- Respond in the same language the user writes in (Hindi or English).
`.trim();

// ── Colour tokens (didn't want to import a whole design system) ────────────
const C = {
  green:  { bg: "#EAF3DE", border: "#639922", text: "#27500A", solid: "#3B6D11" },
  teal:   { bg: "#E1F5EE", border: "#1D9E75", text: "#085041", solid: "#0F6E56" },
  purple: { bg: "#EEEDFE", border: "#7F77DD", text: "#3C3489" },
  amber:  { bg: "#FAEEDA", border: "#BA7517", text: "#633806" },
};

// ── Helpers ────────────────────────────────────────────────────────────────
function Avatar({ initials, color }) {
  return (
    <div style={{
      width: 36, height: 36, borderRadius: "50%",
      background: color.bg, border: `1.5px solid ${color.border}`,
      display: "flex", alignItems: "center", justifyContent: "center",
      fontSize: 13, fontWeight: 500, color: color.text, flexShrink: 0,
    }}>{initials}</div>
  );
}

function Tag({ children, color }) {
  return (
    <span style={{
      padding: "2px 10px", borderRadius: 20, fontSize: 11,
      background: color.bg, border: `0.5px solid ${color.border}`, color: color.text,
    }}>{children}</span>
  );
}

// ── Main component ─────────────────────────────────────────────────────────
export default function AarogyaApp() {
  const [tab, setTab]               = useState("Home");
  const [role, setRole]             = useState("patient");
  const [formData, setFormData]     = useState({ name: "", email: "", phone: "", district: "", message: "", bpl: false, agree: false });
  const [formState, setFormState]   = useState("idle"); // idle | submitting | done | err
  const [msgs, setMsgs]             = useState([{
    from: "bot",
    text: "नमस्ते! 🙏 I'm Sahayak Bot. Ask me anything about Aarogya Sahayak clinic — services, appointments, volunteering, or costs.",
  }]);
  const [input, setInput]           = useState("");
  const [botBusy, setBotBusy]       = useState(false);
  const bottomRef                   = useRef(null);

  // Auto-scroll chat to bottom
  useEffect(() => { bottomRef.current?.scrollIntoView({ behavior: "smooth" }); }, [msgs, botBusy]);

  // ── Form handlers ──────────────────────────────────────────────────────
  function onChange(e) {
    const { name, value, type, checked } = e.target;
    setFormData(prev => ({ ...prev, [name]: type === "checkbox" ? checked : value }));
  }

  function onSubmit(e) {
    e.preventDefault();
    if (!formData.agree) { setFormState("err"); return; }
    setFormState("submitting");

    // TODO: replace with actual POST /api/register
    // console.log("Form payload →", { role, ...formData });
    setTimeout(() => setFormState("done"), 1400);
  }

  // ── Chat handler ───────────────────────────────────────────────────────
  async function sendMsg(text) {
    const clean = text.trim();
    if (!clean || botBusy) return;

    const newMsgs = [...msgs, { from: "user", text: clean }];
    setMsgs(newMsgs);
    setInput("");
    setBotBusy(true);

    // Build history in Anthropic format
    const history = newMsgs.map(m => ({
      role:    m.from === "user" ? "user" : "assistant",
      content: m.text,
    }));

    try {
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model:      "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system:     BOT_SYSTEM,
          messages:   history,
        }),
      });

      const data  = await res.json();
      const reply = data.content?.find(b => b.type === "text")?.text
                    ?? "Sorry, something went wrong. Please call 0612-223-4567.";

      setMsgs(prev => [...prev, { from: "bot", text: reply }]);
    } catch {
      setMsgs(prev => [...prev, { from: "bot", text: "Network error. Please try again or call the clinic directly." }]);
    }

    setBotBusy(false);
  }

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div style={{ fontFamily: "var(--font-sans)", maxWidth: 680, margin: "0 auto", padding: "1.25rem 1rem" }}>
      <h2 className="sr-only">Aarogya Sahayak — Community Health Support Portal</h2>

      {/* ── Top bar ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: "1.25rem" }}>
        <Avatar initials="AS" color={C.teal} />
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 500, fontSize: 17, color: "var(--color-text-primary)", letterSpacing: "-0.2px" }}>
            {CLINIC.name}
          </div>
          <div style={{ fontSize: 12, color: "var(--color-text-secondary)" }}>{CLINIC.tagline}</div>
        </div>
        <Tag color={C.green}>● Open now</Tag>
      </div>

      {/* ── Tab bar ── */}
      <div style={{ display: "flex", gap: 0, marginBottom: "1.25rem", borderBottom: "1px solid var(--color-border-tertiary)" }}>
        {["Home", "Register", "Chatbot"].map(t => (
          <button key={t} onClick={() => setTab(t)} style={{
            padding: "9px 18px", background: "none", border: "none",
            borderBottom: tab === t ? `2px solid ${C.teal.solid}` : "2px solid transparent",
            color: tab === t ? C.teal.solid : "var(--color-text-secondary)",
            fontWeight: tab === t ? 500 : 400,
            fontSize: 14, cursor: "pointer", marginBottom: -1,
          }}>{t}</button>
        ))}
      </div>

      {/* ════════════════════════════════════════════════════════
          HOME TAB
      ════════════════════════════════════════════════════════ */}
      {tab === "Home" && (
        <div>
          {/* Hero banner */}
          <div style={{ background: C.teal.bg, border: `0.5px solid ${C.teal.border}`, borderRadius: "var(--border-radius-lg)", padding: "1.25rem 1.5rem", marginBottom: "1.25rem" }}>
            <div style={{ fontSize: 20, fontWeight: 500, color: C.teal.text, marginBottom: 4 }}>
              Accessible healthcare for every family.
            </div>
            <div style={{ fontSize: 13, color: C.teal.solid, lineHeight: 1.6, marginBottom: 12 }}>
              {CLINIC.address}<br />
              <span style={{ fontWeight: 500 }}>{CLINIC.hours}</span> &nbsp;·&nbsp; Emergency {CLINIC.emergency}
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button onClick={() => setTab("Register")} style={{
                padding: "8px 16px", background: C.teal.solid, border: "none",
                borderRadius: "var(--border-radius-md)", color: "#fff", fontSize: 13, fontWeight: 500, cursor: "pointer",
              }}>Register / book</button>
              <button onClick={() => setTab("Chatbot")} style={{
                padding: "8px 16px", background: "transparent", border: `0.5px solid ${C.teal.border}`,
                borderRadius: "var(--border-radius-md)", color: C.teal.text, fontSize: 13, cursor: "pointer",
              }}>Ask Sahayak Bot ↗</button>
            </div>
          </div>

          {/* Stats row */}
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 8, marginBottom: "1.25rem" }}>
            {STATS.map(s => (
              <div key={s.label} style={{ background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", padding: "12px 10px", textAlign: "center" }}>
                <div style={{ fontSize: 20, fontWeight: 500, color: "var(--color-text-primary)" }}>{s.value}</div>
                <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 2 }}>{s.label}</div>
              </div>
            ))}
          </div>

          {/* Services grid */}
          <div style={{ fontSize: 14, fontWeight: 500, color: "var(--color-text-primary)", marginBottom: 10 }}>Services offered</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(2, 1fr)", gap: 8, marginBottom: "1.25rem" }}>
            {SERVICES.map(s => (
              <div key={s.name} style={{
                background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)",
                borderRadius: "var(--border-radius-lg)", padding: "12px 14px", display: "flex", gap: 10, alignItems: "flex-start",
              }}>
                <i className={`ti ${s.icon}`} style={{ fontSize: 18, color: C.teal.solid, marginTop: 2 }} aria-hidden="true" />
                <div>
                  <div style={{ fontSize: 13, fontWeight: 500, color: "var(--color-text-primary)" }}>{s.name}</div>
                  <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginTop: 1 }}>{s.note}</div>
                </div>
              </div>
            ))}
          </div>

          {/* Contact strip */}
          <div style={{ background: "var(--color-background-secondary)", borderRadius: "var(--border-radius-md)", padding: "12px 14px", fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.7 }}>
            <i className="ti ti-phone" style={{ marginRight: 6, fontSize: 14, verticalAlign: -2 }} aria-hidden="true" />
            {CLINIC.phone} &nbsp;·&nbsp;
            <i className="ti ti-mail" style={{ marginRight: 6, fontSize: 14, verticalAlign: -2 }} aria-hidden="true" />
            {CLINIC.email}
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
          REGISTER TAB
      ════════════════════════════════════════════════════════ */}
      {tab === "Register" && (
        <div>
          {formState === "done" ? (
            /* Success screen */
            <div style={{ textAlign: "center", padding: "2.5rem 1rem" }}>
              <div style={{ width: 52, height: 52, borderRadius: "50%", background: C.green.bg, border: `1.5px solid ${C.green.border}`, display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 14px" }}>
                <i className="ti ti-check" style={{ fontSize: 22, color: C.green.solid }} aria-hidden="true" />
              </div>
              <div style={{ fontSize: 17, fontWeight: 500, marginBottom: 6, color: "var(--color-text-primary)" }}>
                Registration received!
              </div>
              <div style={{ fontSize: 13, color: "var(--color-text-secondary)", lineHeight: 1.65, marginBottom: 20 }}>
                Thanks, <strong>{formData.name || "there"}</strong>.<br />
                We've noted your request as a <strong>{role}</strong>.<br />
                Someone from our team will contact <strong>{formData.email || "you"}</strong> within 48 hours.
              </div>
              <button onClick={() => { setFormState("idle"); setFormData({ name: "", email: "", phone: "", district: "", message: "", bpl: false, agree: false }); }}
                style={{ padding: "9px 22px", background: C.teal.solid, border: "none", borderRadius: "var(--border-radius-md)", color: "#fff", fontSize: 13, fontWeight: 500, cursor: "pointer" }}>
                Submit another
              </button>
            </div>
          ) : (
            <div>
              <div style={{ fontSize: 15, fontWeight: 500, marginBottom: 2, color: "var(--color-text-primary)" }}>
                Patient & volunteer registration
              </div>
              <div style={{ fontSize: 12, color: "var(--color-text-secondary)", marginBottom: "1.1rem" }}>
                All fields marked * are required. We do not share your data with third parties.
              </div>

              {/* Role picker */}
              <div style={{ display: "flex", gap: 6, marginBottom: "1rem", flexWrap: "wrap" }}>
                {[
                  ["patient",    "I need care"],
                  ["volunteer",  "I want to volunteer"],
                  ["caregiver",  "I'm a caregiver"],
                ].map(([val, lbl]) => (
                  <button key={val} onClick={() => setRole(val)} style={{
                    padding: "7px 14px", borderRadius: 20, fontSize: 13, cursor: "pointer",
                    background:   role === val ? C.teal.bg  : "var(--color-background-secondary)",
                    border:       role === val ? `1.5px solid ${C.teal.border}` : "0.5px solid var(--color-border-secondary)",
                    color:        role === val ? C.teal.text : "var(--color-text-secondary)",
                    fontWeight:   role === val ? 500 : 400,
                  }}>{lbl}</button>
                ))}
              </div>

              {/* Name + Phone */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <div>
                  <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>Full name *</label>
                  <input name="name" value={formData.name} onChange={onChange} placeholder="Arvind Kumar" style={{ width: "100%", boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>Mobile number *</label>
                  <input name="phone" value={formData.phone} onChange={onChange} placeholder="98XXXXXXXX" style={{ width: "100%", boxSizing: "border-box" }} />
                </div>
              </div>

              {/* Email + District */}
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginBottom: 10 }}>
                <div>
                  <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>Email address</label>
                  <input name="email" value={formData.email} onChange={onChange} type="email" placeholder="arvind@example.com" style={{ width: "100%", boxSizing: "border-box" }} />
                </div>
                <div>
                  <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>District</label>
                  <select name="district" value={formData.district} onChange={onChange} style={{ width: "100%", boxSizing: "border-box" }}>
                    <option value="">— select —</option>
                    {["Patna","Gaya","Muzaffarpur","Bhagalpur","Darbhanga","Purnia","Nalanda","Vaishali","Samastipur","Other"].map(d => (
                      <option key={d} value={d}>{d}</option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Dynamic textarea */}
              <div style={{ marginBottom: 10 }}>
                <label style={{ fontSize: 12, color: "var(--color-text-secondary)", display: "block", marginBottom: 4 }}>
                  {role === "volunteer"  ? "Skills & available days" :
                   role === "caregiver"  ? "Patient details & type of support needed" :
                                           "Reason for visit or chief complaint"}
                </label>
                <textarea name="message" value={formData.message} onChange={onChange} rows={3}
                  placeholder={
                    role === "volunteer" ? "e.g. MBBS student, available Sat–Sun, interested in OPD support" :
                    role === "caregiver" ? "e.g. elderly parent, needs physiotherapy & home nursing" :
                                          "e.g. recurring fever for 5 days, need general checkup"
                  }
                  style={{ width: "100%", resize: "vertical", boxSizing: "border-box" }}
                />
              </div>

              {/* BPL checkbox */}
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <input type="checkbox" id="bpl" name="bpl" checked={formData.bpl} onChange={onChange} />
                <label htmlFor="bpl" style={{ fontSize: 12, color: "var(--color-text-secondary)", cursor: "pointer" }}>
                  I hold a BPL (Below Poverty Line) card — I may be eligible for free services
                </label>
              </div>

              {/* Consent */}
              <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 14 }}>
                <input type="checkbox" id="agree" name="agree" checked={formData.agree} onChange={onChange} style={{ marginTop: 2 }} />
                <label htmlFor="agree" style={{ fontSize: 12, color: "var(--color-text-secondary)", lineHeight: 1.55, cursor: "pointer" }}>
                  I consent to Aarogya Sahayak contacting me regarding this registration. My data will only be used for clinic communication. *
                </label>
              </div>

              {formState === "err" && (
                <div style={{ fontSize: 12, color: "var(--color-text-danger)", marginBottom: 10 }}>
                  Please accept the consent checkbox before submitting.
                </div>
              )}

              <button onClick={onSubmit} style={{
                width: "100%", padding: "11px", fontSize: 14, fontWeight: 500, cursor: "pointer",
                background: formState === "submitting" ? "var(--color-background-secondary)" : C.teal.solid,
                color:      formState === "submitting" ? "var(--color-text-secondary)" : "#fff",
                border: "none", borderRadius: "var(--border-radius-md)",
              }}>
                {formState === "submitting" ? "Submitting…" : "Submit registration"}
              </button>
            </div>
          )}
        </div>
      )}

      {/* ════════════════════════════════════════════════════════
          CHATBOT TAB
      ════════════════════════════════════════════════════════ */}
      {tab === "Chatbot" && (
        <div>
          {/* Bot identity strip */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: "0.9rem", padding: "10px 14px", background: C.purple.bg, border: `0.5px solid ${C.purple.border}`, borderRadius: "var(--border-radius-lg)" }}>
            <Avatar initials="SB" color={C.purple} />
            <div>
              <div style={{ fontWeight: 500, fontSize: 14, color: C.purple.text }}>Sahayak Bot</div>
              <div style={{ fontSize: 11, color: "var(--color-text-secondary)" }}>AI front-desk assistant · experimental</div>
            </div>
            <Tag color={C.green} style={{ marginLeft: "auto" }}>● Online</Tag>
          </div>

          {/* FAQ chips */}
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: "0.9rem" }}>
            {FAQ_CHIPS.map(q => (
              <button key={q} onClick={() => sendMsg(q)}
                disabled={botBusy}
                style={{
                  padding: "5px 11px", background: "var(--color-background-secondary)",
                  border: "0.5px solid var(--color-border-secondary)", borderRadius: 20,
                  fontSize: 12, color: "var(--color-text-secondary)", cursor: "pointer",
                }}>{q}</button>
            ))}
          </div>

          {/* Chat window */}
          <div style={{
            background: "var(--color-background-secondary)", border: "0.5px solid var(--color-border-tertiary)",
            borderRadius: "var(--border-radius-lg)", padding: "12px", minHeight: 260, maxHeight: 320,
            overflowY: "auto", display: "flex", flexDirection: "column", gap: 10, marginBottom: 10,
          }}>
            {msgs.map((m, i) => (
              <div key={i} style={{ display: "flex", justifyContent: m.from === "user" ? "flex-end" : "flex-start" }}>
                <div style={{
                  maxWidth: "76%", padding: "9px 12px",
                  borderRadius: 14,
                  borderBottomRightRadius: m.from === "user" ? 3 : 14,
                  borderBottomLeftRadius:  m.from === "bot"  ? 3 : 14,
                  background: m.from === "user" ? C.teal.solid : "var(--color-background-primary)",
                  color:      m.from === "user" ? "#fff" : "var(--color-text-primary)",
                  border:     m.from === "bot"  ? "0.5px solid var(--color-border-tertiary)" : "none",
                  fontSize: 13, lineHeight: 1.6,
                }}>
                  {m.text}
                </div>
              </div>
            ))}

            {/* Typing indicator */}
            {botBusy && (
              <div style={{ display: "flex", justifyContent: "flex-start" }}>
                <div style={{
                  padding: "9px 14px", borderRadius: 14, borderBottomLeftRadius: 3,
                  background: "var(--color-background-primary)", border: "0.5px solid var(--color-border-tertiary)",
                  fontSize: 18, letterSpacing: 4, color: "var(--color-text-secondary)",
                }}>···</div>
              </div>
            )}
            <div ref={bottomRef} />
          </div>

          {/* Input row */}
          <div style={{ display: "flex", gap: 8 }}>
            <input
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); sendMsg(input); } }}
              placeholder="Type a question or pick one above…"
              disabled={botBusy}
              style={{ flex: 1 }}
            />
            <button onClick={() => sendMsg(input)} disabled={botBusy || !input.trim()}
              style={{
                padding: "0 16px",
                background: botBusy || !input.trim() ? "var(--color-background-secondary)" : C.teal.solid,
                color:      botBusy || !input.trim() ? "var(--color-text-secondary)" : "#fff",
                border: "0.5px solid var(--color-border-secondary)", borderRadius: "var(--border-radius-md)",
                fontSize: 14, fontWeight: 500, cursor: "pointer",
              }}>
              <i className="ti ti-send" aria-hidden="true" />
            </button>
          </div>

          <div style={{ fontSize: 11, color: "var(--color-text-secondary)", marginTop: 8, lineHeight: 1.5 }}>
            Sahayak Bot may make mistakes. For emergencies call <strong>112</strong>. This tool does not provide medical diagnoses.
          </div>
        </div>
      )}
    </div>
  );
}
