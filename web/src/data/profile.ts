export interface PortfolioProject {
  id: string;
  title: string;
  tagline: string;
  summary: string;
  highlights: string[];
  stack: string[];
  image: string;
  liveUrl?: string;
  repoUrl?: string;
  badge: string;
}

export interface SkillGroup {
  category: string;
  icon: string;
  items: { name: string; level: number; note: string }[];
}

export interface ServiceItem {
  title: string;
  icon: string;
  description: string;
  deliverables: string[];
}

export const CREATOR_PROFILE = {
  name: "Tahsein Rifath M",
  role: "Full-Stack Developer & Data Analytics Builder",
  currentExperienceTitle: "Programming Intern",
  headline:
    "Building evidence-first analytics platforms, FastAPI backends, Next.js interfaces, and real-time 3D web experiences.",
  location: "India",
  email: "tahseinrifath@gmail.com",
  githubHandle: "tahseinrefath",
  githubUrl: "https://github.com/tahseinrefath",
  liveDemoUrl: "https://ai-business-detective.tahseinrifath.workers.dev",
  repoUrl: "https://github.com/tahseinrefath/Ai-business-detective",

  about: [
    "I am Tahsein Rifath M, a software developer and Programming Intern focused on full-stack web engineering, Python/SQL data pipelines, and interactive browser visualizations.",
    "My flagship build, AI Business Detective, pairs a decoupled Next.js 15 + TypeScript + Three.js WebGL2 frontend on Cloudflare Workers with a FastAPI + Pandas + scikit-learn backend—ensuring every insight comes from verifiable computation.",
  ],

  education: [
    {
      title: "Computer Science & Programming Foundations",
      institution: "Details configurable in web/src/data/profile.ts",
      period: "Ongoing / Portfolio Profile",
      focus: "Python, SQL, Data Analytics, Full-Stack Web Development, Software Testing & Cloud Deployment.",
    },
  ],

  experience: [
    {
      role: "Programming Intern",
      organization: "Active Internship (from profile)",
      period: "Current",
      details:
        "Applying Python, SQL, REST API design, and modern web frameworks to build reliable full-stack applications and data-driven workflows.",
    },
    {
      role: "Full-Stack & 3D Web Creator — AI Business Detective",
      organization: "Open-Source Portfolio Project",
      period: "2026 – Present",
      details:
        "Migrated backend from Flask to FastAPI, engineered a Next.js 15 TypeScript SPA with 8+ Plotly visualizations, row-level CRUD sync, Three.js WebGL2 PBR/MSU rendering, GitHub Actions CI/CD, and 51 automated pytest tests.",
    },
  ],

  achievements: [
    "Engineered and validated AI Business Detective with 51 automated pytest checks covering auth, CSRF rotation, multi-format ingestion (CSV, Excel, ODS, JSON, PDF, PBIX), Isolation Forest anomalies, and dynamic CRUD.",
    "Built a custom Three.js WebGL2 analytics engine featuring procedural extrude/lathe geometry, channel-packed MSU PBR materials, PCFSoftShadowMap lighting, 160 GPU-instanced nodes, volumetric GLSL beams, and ACES Filmic color grading.",
    "Deployed decoupled Next.js 15 static assets + reverse-proxy Worker globally on Cloudflare Workers with automated GitHub Actions CI/CD across main, prod, uat, and dev branches.",
    "Maintained strict Obsidian / Chrome / Laser 3-color palette compliance verified automatically by automated test suites.",
  ],

  skills: [
    {
      category: "Backend & Data Science",
      icon: "⚙️",
      items: [
        { name: "Python & FastAPI", level: 92, note: "REST APIs, Pydantic v2, Uvicorn, Session & CSRF security" },
        { name: "SQL & SQLite / PostgreSQL", level: 88, note: "Parameterized queries, relational modeling, ContextVar scoping" },
        { name: "Pandas, NumPy & scikit-learn", level: 86, note: "KPI engines, Isolation Forest, data cleaning pipelines" },
      ],
    },
    {
      category: "Frontend & 3D Graphics",
      icon: "🧊",
      items: [
        { name: "Next.js 15, React 19 & TypeScript", level: 90, note: "App Router, static export, BroadcastChannel live sync" },
        { name: "Three.js / WebGL2 & GLSL", level: 85, note: "Procedural geometry, MSU PBR materials, shadows, GPU instancing" },
        { name: "Plotly.js & Interactive Dashboards", level: 88, note: "Combo bar/line, pie, heatmap, bubble matrix & gauges" },
      ],
    },
    {
      category: "Cloud, DevOps & Testing",
      icon: "🚀",
      items: [
        { name: "Cloudflare Workers & Wrangler", level: 86, note: "Static Assets binding, reverse-proxy Workers, custom headers" },
        { name: "GitHub Actions CI/CD & GitFlow", level: 84, note: "Automated test/build/deploy pipelines across dev, uat, prod, main" },
        { name: "Automated Testing (pytest / ESLint / tsc)", level: 90, note: "51 backend & security tests + strict TypeScript checks" },
      ],
    },
  ] satisfies SkillGroup[],

  projects: [
    {
      id: "ai-business-detective",
      title: "AI Business Detective",
      tagline: "Evidence-First Business Analytics & 3D WebGL2 Platform",
      badge: "Flagship · Live on Cloudflare",
      summary:
        "Full-stack analytics app that ingests messy multi-format sales data, performs root-cause contributor ranking, flags anomalies with Isolation Forest, supports live row CRUD syncing to 8+ charts, and renders a 3D PBR analytics stage.",
      highlights: [
        "FastAPI backend with 51 passing pytest tests",
        "Next.js 15 + Three.js WebGL2 PBR/MSU 3D engine",
        "Real-time row add/edit/delete synced across tabs",
      ],
      stack: ["Next.js 15", "Three.js", "FastAPI", "Python", "TypeScript", "Pandas", "Cloudflare Workers"],
      image: "/projects/ai-business-detective.jpg",
      liveUrl: "https://ai-business-detective.tahseinrifath.workers.dev",
      repoUrl: "https://github.com/tahseinrefath/Ai-business-detective",
    },
    {
      id: "digital-lost-and-found",
      title: "Digital Lost & Found System",
      tagline: "Smart Item Reporting & Matching Web Platform",
      badge: "Featured Project",
      summary:
        "Web application designed to streamline lost and found item tracking with structured item reporting, matching workflows, and verification statuses.",
      highlights: [
        "Structured lost/found report & matching workflow",
        "Clean multi-card dashboard UI",
        "Searchable item categorization",
      ],
      stack: ["Web App", "Database", "UI/UX"],
      image: "/projects/digital-lost-found.jpg",
      repoUrl: "https://github.com/tahseinrefath",
    },
    {
      id: "restaurant-ordering-ui",
      title: "Restaurant Menu & Ordering Interface",
      tagline: "Interactive Digital Menu & Order Management UI",
      badge: "UI Showcase",
      summary:
        "Modern food & restaurant ordering interface built with categorized menu cards, order tracking badges, and responsive layout design.",
      highlights: [
        "Categorized visual menu cards",
        "Order summary & item selection flow",
        "Clean high-contrast component system",
      ],
      stack: ["Frontend", "Interactive UI", "Responsive Design"],
      image: "/projects/restaurant-ordering.jpg",
      repoUrl: "https://github.com/tahseinrefath",
    },
  ] satisfies PortfolioProject[],

  services: [
    {
      title: "Full-Stack Web Applications",
      icon: "💻",
      description:
        "End-to-end architecture combining Next.js TypeScript frontends with fast, secure Python FastAPI & SQL backends.",
      deliverables: ["REST/OpenAPI backends", "Session & CSRF auth", "Responsive App Router UI"],
    },
    {
      title: "Data Analytics & Live Dashboards",
      icon: "📊",
      description:
        "Interactive KPI dashboards, CSV/Excel/PDF ingestion pipelines, anomaly detection, and downloadable business reports.",
      deliverables: ["Multi-format ETL cleaning", "Plotly & real-time sync", "HTML / CSV reporting"],
    },
    {
      title: "Interactive 3D Web Experiences",
      icon: "✨",
      description:
        "Hardware-accelerated Three.js WebGL2 scenes featuring procedural modeling, PBR materials, shadow mapping, and smooth 60 FPS UI depth.",
      deliverables: ["Custom GLSL shaders", "GPU-instanced visuals", "Performance optimization"],
    },
    {
      title: "Cloudflare & CI/CD Deployment",
      icon: "☁️",
      description:
        "Edge deployment on Cloudflare Workers with GitHub Actions pipelines across dev, uat, and production branches.",
      deliverables: ["Wrangler static + proxy setup", "GitHub Actions workflows", "Automated test gates"],
    },
  ] satisfies ServiceItem[],
};
