"use client";

import { useState } from "react";
import { CREATOR_PROFILE } from "@/data/profile";
import { openPortfolioAssistant } from "@/components/PortfolioAssistant";
import { useToast } from "@/components/ToastProvider";

export function PortfolioSections() {
  const { toast } = useToast();
  const [senderName, setSenderName] = useState("");
  const [senderEmail, setSenderEmail] = useState("");
  const [message, setMessage] = useState("");

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const subject = encodeURIComponent(`Portfolio Inquiry from ${senderName || "Visitor"}`);
    const body = encodeURIComponent(
      `Name: ${senderName}\nEmail: ${senderEmail}\n\nMessage:\n${message}`
    );
    window.location.href = `mailto:${CREATOR_PROFILE.email}?subject=${subject}&body=${body}`;
    toast("Opening your mail client with your message ready.");
  };

  return (
    <>
      {/* ABOUT, EXPERIENCE, EDUCATION & ACHIEVEMENTS */}
      <section id="about" style={{ scrollMarginTop: 84 }}>
        <h2 className="sec reveal">
          About <span className="grad">{CREATOR_PROFILE.name}</span>
        </h2>
        <p className="sec-sub reveal">{CREATOR_PROFILE.headline}</p>

        <div className="grid g2">
          <div className="card glow hover reveal">
            <div className="between" style={{ marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>👤 Profile &amp; Background</h3>
              <span className="tag medium">{CREATOR_PROFILE.currentExperienceTitle}</span>
            </div>
            {CREATOR_PROFILE.about.map((para, i) => (
              <p key={i} className="muted" style={{ marginTop: i === 0 ? 4 : 10 }}>
                {para}
              </p>
            ))}
            <div className="row" style={{ marginTop: 16 }}>
              <button
                type="button"
                className="btn sm"
                onClick={() => openPortfolioAssistant("Tell me about Tahsein's experience and achievements")}
              >
                🤖 Ask AI about me
              </button>
              <a className="btn ghost sm" href={CREATOR_PROFILE.githubUrl} target="_blank" rel="noreferrer">
                GitHub ↗
              </a>
            </div>
          </div>

          <div className="card hover reveal">
            <h3 style={{ margin: "0 0 12px" }}>💼 Experience &amp; Education</h3>
            {CREATOR_PROFILE.experience.map((exp, i) => (
              <div className="find" key={i}>
                <div>
                  <b>{exp.role}</b> · <span className="muted">{exp.period}</span>
                  <small>{exp.organization}</small>
                  <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>
                    {exp.details}
                  </div>
                </div>
              </div>
            ))}
            {CREATOR_PROFILE.education.map((edu, i) => (
              <div className="find" key={`edu-${i}`}>
                <div>
                  <b>🎓 {edu.title}</b> · <span className="muted">{edu.period}</span>
                  <small>{edu.institution}</small>
                  <div className="muted" style={{ fontSize: 13.5, marginTop: 4 }}>
                    {edu.focus}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="card hover reveal" style={{ marginTop: 18 }}>
          <h3 style={{ margin: "0 0 10px" }}>🏆 Key Achievements</h3>
          <ul className="checks">
            {CREATOR_PROFILE.achievements.map((item, i) => (
              <li key={i}>{item}</li>
            ))}
          </ul>
        </div>
      </section>

      {/* SKILLS */}
      <section id="skills" style={{ scrollMarginTop: 84 }}>
        <h2 className="sec reveal">
          Technical <span className="grad">skills</span>
        </h2>
        <p className="sec-sub reveal">
          Full-stack engineering across Python data pipelines, Next.js interfaces, real-time 3D WebGL2, and edge cloud deployment.
        </p>

        <div className="grid g3">
          {CREATOR_PROFILE.skills.map((group) => (
            <div className="card hover reveal" key={group.category}>
              <div className="row" style={{ marginBottom: 12 }}>
                <span style={{ fontSize: 22 }}>{group.icon}</span>
                <h3 style={{ margin: 0, fontSize: 18 }}>{group.category}</h3>
              </div>
              {group.items.map((skill) => (
                <div className="skill-bar" key={skill.name}>
                  <div className="top">
                    <span>{skill.name}</span>
                    <span className="muted">{skill.level}%</span>
                  </div>
                  <div className="tr">
                    <i style={{ width: `${skill.level}%` }} />
                  </div>
                  <div className="muted" style={{ fontSize: 12, marginTop: 3 }}>
                    {skill.note}
                  </div>
                </div>
              ))}
            </div>
          ))}
        </div>
      </section>

      {/* PROJECTS */}
      <section id="projects" style={{ scrollMarginTop: 84 }}>
        <h2 className="sec reveal">
          Featured <span className="grad">projects</span>
        </h2>
        <p className="sec-sub reveal">
          Production builds combining evidence-first analytics, clean UX, and scalable backends.
        </p>

        <div className="grid g3">
          {CREATOR_PROFILE.projects.map((proj) => (
            <article className="card glow hover reveal" key={proj.id} style={{ display: "flex", flexDirection: "column" }}>
              <div
                style={{
                  borderRadius: 12,
                  overflow: "hidden",
                  border: "1px solid var(--line)",
                  marginBottom: 14,
                  transform: "translateZ(14px)",
                  aspectRatio: "16 / 9",
                  background: "var(--obsidian2)",
                }}
              >
                <img
                  src={proj.image}
                  alt={`${proj.title} preview`}
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                  loading="lazy"
                />
              </div>
              <div className="between" style={{ marginBottom: 8 }}>
                <span className="tag medium">{proj.badge}</span>
              </div>
              <h3 style={{ margin: "4px 0 4px", fontSize: 20 }}>{proj.title}</h3>
              <div className="muted" style={{ fontSize: 13, fontWeight: 600, marginBottom: 10 }}>
                {proj.tagline}
              </div>
              <p className="muted" style={{ fontSize: 14, flex: 1 }}>
                {proj.summary}
              </p>
              <ul className="checks" style={{ marginTop: 10, fontSize: 13 }}>
                {proj.highlights.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
              <div className="stack-row">
                {proj.stack.map((tech) => (
                  <span className="stack-pill" key={tech}>
                    {tech}
                  </span>
                ))}
              </div>
              <div className="row" style={{ marginTop: 16 }}>
                {proj.liveUrl && (
                  <a className="btn sm" href={proj.liveUrl} target="_blank" rel="noreferrer">
                    Live Demo ↗
                  </a>
                )}
                {proj.repoUrl && (
                  <a className="btn ghost sm" href={proj.repoUrl} target="_blank" rel="noreferrer">
                    Code ↗
                  </a>
                )}
              </div>
            </article>
          ))}
        </div>
      </section>

      {/* SERVICES */}
      <section id="services" style={{ scrollMarginTop: 84 }}>
        <h2 className="sec reveal">
          Services &amp; <span className="grad">capabilities</span>
        </h2>
        <p className="sec-sub reveal">
          How I help teams turn raw ideas and spreadsheets into fast, interactive software.
        </p>

        <div className="grid g2">
          {CREATOR_PROFILE.services.map((srv) => (
            <div className="card feat hover reveal" key={srv.title}>
              <div className="ico">{srv.icon}</div>
              <h3>{srv.title}</h3>
              <p>{srv.description}</p>
              <div className="stack-row">
                {srv.deliverables.map((d) => (
                  <span className="stack-pill" key={d}>
                    {d}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* CONTACT */}
      <section id="contact" style={{ scrollMarginTop: 84 }}>
        <h2 className="sec reveal">
          Get in <span className="grad">touch</span>
        </h2>
        <p className="sec-sub reveal">
          Have a project, analytics dashboard, or internship/engineering opportunity? Reach out directly or ask the AI assistant.
        </p>

        <div className="grid g2">
          <div className="card glow hover reveal">
            <h3 style={{ margin: "0 0 12px" }}>📬 Direct Channels</h3>
            <div className="find">
              <div>
                <b>Email</b>
                <small>{CREATOR_PROFILE.email}</small>
              </div>
            </div>
            <div className="find">
              <div>
                <b>GitHub</b>
                <small>{CREATOR_PROFILE.githubUrl}</small>
              </div>
            </div>
            <div className="find">
              <div>
                <b>Live Platform</b>
                <small>{CREATOR_PROFILE.liveDemoUrl}</small>
              </div>
            </div>
            <div className="row" style={{ marginTop: 18 }}>
              <a className="btn sm" href={`mailto:${CREATOR_PROFILE.email}`}>
                ✉ Email Directly
              </a>
              <button
                type="button"
                className="btn ghost sm"
                onClick={() => openPortfolioAssistant("How can I contact or collaborate with Tahsein?")}
              >
                🤖 Ask AI Assistant
              </button>
            </div>
          </div>

          <div className="card hover reveal">
            <h3 style={{ margin: "0 0 12px" }}>💬 Send a Message</h3>
            <form onSubmit={handleContactSubmit}>
              <div className="field">
                <label>Your Name</label>
                <input
                  type="text"
                  required
                  placeholder="Enter your name"
                  value={senderName}
                  onChange={(e) => setSenderName(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Your Email</label>
                <input
                  type="email"
                  required
                  placeholder="you@example.com"
                  value={senderEmail}
                  onChange={(e) => setSenderEmail(e.target.value)}
                />
              </div>
              <div className="field">
                <label>Message</label>
                <textarea
                  required
                  placeholder="Tell me about your project or question..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                />
              </div>
              <button type="submit" className="btn sm">
                Send Inquiry →
              </button>
            </form>
          </div>
        </div>
      </section>
    </>
  );
}
