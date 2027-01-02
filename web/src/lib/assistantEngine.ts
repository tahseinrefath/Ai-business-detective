import { CREATOR_PROFILE } from "@/data/profile";

export interface AssistantReply {
  answer: string;
  followUps: string[];
}

interface IntentRule {
  id: string;
  keywords: string[];
  answer: () => string;
  followUps: string[];
}

const RULES: IntentRule[] = [
  {
    id: "greeting",
    keywords: ["hello", "hi", "hey", "greetings", "good morning", "good evening", "who are you"],
    answer: () =>
      `Hello! I'm the **AI Detective Assistant** for **${CREATOR_PROFILE.name}** (${CREATOR_PROFILE.currentExperienceTitle}).\n\nI can answer questions about Tahsein's skills, experience, education, projects (including AI Business Detective), achievements, services, or how to use the live dashboard and 3D analytics stage. What would you like to explore?`,
    followUps: [
      "Tell me about Tahsein",
      "What are Tahsein's skills?",
      "Explain AI Business Detective",
      "How can I contact Tahsein?",
    ],
  },
  {
    id: "about",
    keywords: ["about", "tahsein", "rifath", "bio", "background", "yourself", "creator", "developer"],
    answer: () =>
      `**${CREATOR_PROFILE.name}** is a **${CREATOR_PROFILE.role}** currently working as a **${CREATOR_PROFILE.currentExperienceTitle}**.\n\n${CREATOR_PROFILE.about.join("\n\n")}\n\n• GitHub: ${CREATOR_PROFILE.githubUrl}\n• Email: ${CREATOR_PROFILE.email}`,
    followUps: ["What experience does he have?", "List top achievements", "Show all projects"],
  },
  {
    id: "education",
    keywords: ["education", "college", "university", "degree", "study", "school", "academic", "qualification"],
    answer: () => {
      const ed = CREATOR_PROFILE.education[0];
      return `**Education & Technical Focus**\n• **Track:** ${ed.title}\n• **Focus Areas:** ${ed.focus}\n\n*(Note: Institution name and graduation details can be customized anytime in \`web/src/data/profile.ts\`.)*`;
    },
    followUps: ["What is his work experience?", "What skills does he use?", "Show achievements"],
  },
  {
    id: "experience",
    keywords: ["experience", "intern", "internship", "work", "job", "career", "role", "worked"],
    answer: () =>
      `**Experience**\n${CREATOR_PROFILE.experience
        .map((e) => `• **${e.role}** (${e.period}) — ${e.organization}\n  ${e.details}`)
        .join("\n\n")}`,
    followUps: ["What projects has he built?", "What are his core skills?", "Services offered"],
  },
  {
    id: "skills",
    keywords: ["skill", "tech", "stack", "language", "python", "sql", "next", "fastapi", "three", "pandas", "tools"],
    answer: () =>
      `**Technical Skills & Stack**\n${CREATOR_PROFILE.skills
        .map(
          (g) =>
            `${g.icon} **${g.category}:**\n` +
            g.items.map((item) => `  • ${item.name} (${item.level}%) — ${item.note}`).join("\n")
        )
        .join("\n\n")}`,
    followUps: ["How does the 3D engine work?", "Tell me about AI Business Detective", "Available services"],
  },
  {
    id: "projects",
    keywords: ["project", "portfolio", "built", "work samples", "lost", "restaurant", "detective", "demo"],
    answer: () =>
      `**Featured Projects**\n${CREATOR_PROFILE.projects
        .map(
          (p, i) =>
            `${i + 1}. **${p.title}** (${p.badge})\n   ${p.summary}\n   Stack: ${p.stack.join(", ")}`
        )
        .join("\n\n")}`,
    followUps: ["Deep dive into AI Business Detective", "Show achievements", "Contact Tahsein"],
  },
  {
    id: "achievements",
    keywords: ["achieve", "achievement", "accomplishment", "award", "test", "pytest", "metric", "milestone", "highlight"],
    answer: () =>
      `**Key Achievements & Engineering Highlights**\n${CREATOR_PROFILE.achievements
        .map((a) => `• ${a}`)
        .join("\n")}`,
    followUps: ["Explain the 3D WebGL2 engine", "What services does he offer?", "How can I reach him?"],
  },
  {
    id: "services",
    keywords: ["service", "hire", "freelance", "offer", "help", "build", "consulting", "collaborate"],
    answer: () =>
      `**Services Offered**\n${CREATOR_PROFILE.services
        .map((s) => `${s.icon} **${s.title}** — ${s.description}\n   Deliverables: ${s.deliverables.join(" · ")}`)
        .join("\n\n")}`,
    followUps: ["How do I contact Tahsein?", "See featured projects", "Check tech stack"],
  },
  {
    id: "contact",
    keywords: ["contact", "email", "reach", "github", "message", "connect", "social", "talk"],
    answer: () =>
      `**Contact & Links**\n• **Email:** ${CREATOR_PROFILE.email}\n• **GitHub:** ${CREATOR_PROFILE.githubUrl}\n• **Repository:** ${CREATOR_PROFILE.repoUrl}\n• **Live App:** ${CREATOR_PROFILE.liveDemoUrl}\n\nYou can also scroll to the **Contact** section on the homepage or email directly anytime.`,
    followUps: ["What services does he provide?", "Tell me about his background"],
  },
  {
    id: "3d",
    keywords: ["3d", "webgl", "three", "pbr", "msu", "shadow", "volumetric", "shader", "gpu", "instancing", "color grading"],
    answer: () =>
      "**WebGL2 3D Graphics & Rendering Architecture**\n• **Global Backdrop:** GPU-instanced Three.js constellation (140 nodes in 1 draw call) + perspective grid + cursor parallax + site-wide 3D card tilt & tactile buttons.\n• **3D Analytics Stage:** Procedural extruded octagonal plinth, chamfered data pillars & CNC lathe lens ring.\n• **Materials & Lighting:** Channel-packed **MSU PBR** textures (R=Uniformity/AO, G=Roughness, B=Metallic) with PMREM studio lighting, PCFSoftShadowMap shadows, 160 GPU-instanced shards, custom GLSL **volumetric light shafts**, and EffectComposer bloom + ACES Filmic **color grading**.",
    followUps: ["How does the live dashboard sync?", "What charts are included?", "Who built this?"],
  },
  {
    id: "dashboard",
    keywords: ["dashboard", "chart", "pie", "bar", "line", "heatmap", "bubble", "data", "crud", "edit", "upload", "sync"],
    answer: () =>
      "**Live Dynamic Dashboard & Visualizations**\n• **Auto-Sync:** Adding, editing, or deleting rows in /data or clicking + Add row on /dashboard broadcasts updates immediately across KPIs, filters, Health Score, 3D pillars, and charts.\n• **Charts Included:** Monthly Bar + Line combo, Daily Area + 7-day trend line, Category Pie/Donut, Product & Region Horizontal Bars, Region × Product Heatmap, Discount Band Bar, Product Sales vs Margin Bubble Matrix, and Next-Month Projection.",
    followUps: ["Explain the 3D stage", "What file formats are supported?", "Show creator skills"],
  },
];

export function answerVisitorQuestion(rawQuery: string): AssistantReply {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return {
      answer: "Please type a question about Tahsein's profile, skills, projects, services, or this website's analytics & 3D features.",
      followUps: ["Tell me about Tahsein", "What are his skills?", "Show projects"],
    };
  }

  const scored = RULES.map((rule) => {
    let score = 0;
    for (const kw of rule.keywords) {
      if (q.includes(kw)) {
        score += kw.length > 4 ? 3 : 2;
      }
    }
    return { rule, score };
  })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scored.length === 0) {
    return {
      answer: `I can share accurate details about **${CREATOR_PROFILE.name}** (${CREATOR_PROFILE.currentExperienceTitle}), including **skills** (Python, SQL, FastAPI, Next.js, TypeScript, Three.js, Pandas, Cloudflare Workers), **projects** (AI Business Detective, Digital Lost & Found System, Restaurant Ordering UI), **achievements**, **services**, **education**, and **contact info**.\n\nTry asking one of the suggested topics below!`,
      followUps: [
        "Tell me about Tahsein",
        "What are his top skills?",
        "Show achievements & projects",
        "How do I contact him?",
      ],
    };
  }

  // Combine top 2 matching intents if a visitor asks a multi-part question
  const top = scored[0].rule;
  const second = scored[1] && scored[1].score >= 2 && scored[1].rule.id !== "greeting" ? scored[1].rule : null;

  const answer = second && top.id !== "greeting"
    ? `${top.answer()}\n\n---\n\n${second.answer()}`
    : top.answer();

  return {
    answer,
    followUps: top.followUps,
  };
}
