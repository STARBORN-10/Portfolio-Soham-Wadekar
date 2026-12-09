# Soham Wadekar — Portfolio

> **AI & ML Engineer • Data Analyst • AI Automation Engineer**  
> Computer Science & Engineering (AI & ML) @ University of Engineering and Management (UEM), Jaipur  
> **CGPA: 8.4/10** | Minor: Data Science | **17 honors across robotics & innovation competitions**

---

## 🌟 Highlights
- **17 honors & competition results** across premier institutions including IIT Delhi, IIT Ropar, IIT Bombay, NIT Surathkal, COEP Pune, and Technoxian World Robotics Championship.
- **2nd Prize Research Award** at ICAHTE-2026 for *MediSense* (Automated clinical OCR & local LLM summarization pipeline).
- **100,000+ Records Analyzed** during Data Analyst Internship at Renu Sharma Foundation.
- **End-to-End AI Automation**: n8n, Make.com, Groq API (LLaMA 3), Ollama, FastAPI, React, SQL, and Streamlit.

---

## 🛠️ Tech Stack & Toolkit
- **Programming & Scripting**: Python, SQL (MySQL, PostgreSQL), C++, JavaScript, HTML5, Vanilla CSS
- **AI / Machine Learning**: Scikit-learn, TensorFlow, OpenCV, EasyOCR, LLaMA 3, Ollama, Groq API, RAG, Prompt Engineering
- **Data Analytics & BI**: Pandas, NumPy, Power BI, Tableau, Advanced Excel, EDA, Statistical Modeling, CTEs, Window Functions
- **Automation & Cloud**: n8n, Make.com, Webhooks, REST APIs, Google Sheets API, Firebase Realtime Database, Git/GitHub

---

## 🚀 Project Layout
- `index.html` — one page, "a whole new universe": the portrait dissolves into sky-blue particles in front of a glowing orb, a flagship **Job Application Autopilot** demo (player, chapters, v1-vs-v2 table, animated flow), a **3D constellation** of every project and repository, a "More from the lab" repo grid, a **3D photo river** of competition moments streaming between striped hazard rails (with a lightbox), a toolkit marquee with logos, experience, honors ledger, certifications and a contact scene with a 3D spinning SHW logo. SEO/social meta and JSON-LD `Person` data included.
- `styles.css` — design system: Big Shoulders Display + Chakra Petch + Geist, sky blue (`--hl`) on space-black, chamfered glass cards, orbit rings, animated rails. Fallbacks for `.no-webgl` and `.fx-off`.
- `cosmos.js` — the 3D layer (three.js r160, vendored in `assets/vendor/`, no CDN): scroll-driven starfield / nebulae / **spiral galaxy** behind the page, with a **pulsar** far beyond it that swells as you scroll toward the end; the **hero portrait** (alpha-cut photo + particles sampled from its own pixels, dissolve front follows the pointer); the **constellation** (an armillary globe: flagship at the core, case studies on an inner shell, repositories on an outer one, linked by shared technology; hover traces connections, click opens the case study or GitHub repo, drag rotates, category filters dim nodes); the **achievement photo river** (two parallax streams of framed photos, all visible at once; hover slows and enlarges, drag to scrub). No WebGL → plain page and a scrolling photo strip; reduced motion or the header FX toggle → static frames.
- `script.js` — custom video player with chapters, floating mini-player, FX toggle, intro, HUD clock, filters, case-study modals (`#project-<id>` deep links), photo lightbox, scroll-driven flow animation, hero parallax and a **Ctrl/Cmd + K** palette.
- `assets/` — `logos/*.svg` (simple-icons marks used by the marquee), `job-autopilot-demo.mp4` (the demo, `preload="none"` so it only downloads on play), `demo-poster.webp`, `chapters/ch1-9.webp`, `me-*.webp` (the cut-out portrait, from a transparent PNG), `achievements/aNN.webp` (belt textures) and `aNN-l.webp` (lightbox size), and the 1200×630 `og-image.jpg`.
- `dev-server.mjs` — tiny local server with HTTP Range support (needed to seek in the video). `python -m http.server` does **not** work for the video.
- `_archive/` — original PNG sources and the matting script; excluded from deployment via `.vercelignore`.
- `vercel.json` — security and cache headers.

**Run locally:** `node dev-server.mjs` then open http://127.0.0.1:8765

**Adding an achievement photo:** put `aNN.webp` and `aNN-l.webp` in `assets/achievements/` and add one `<li>` to `.belt-list` in `index.html` (copy an existing one; caption lives in its `data-cap` / `data-sub`).

**Adding a project (full case study):** add a card in `index.html` (with a `data-id` and `data-category`) and a matching entry in `projectDatabase` in `script.js`; it then shows up in the modal, the deep links, the Ctrl+K palette and the constellation automatically.

**Adding a repository:** add one `<li>` to `#repoList` in `index.html` (copy an existing one). `data-cat` is `ai`, `data`, `iot` or `other`; `data-tags` is a comma list. Repos that share a tag are linked in the constellation, so reuse tags like `llm`, `cv`, `sql`, `automation`.

---

## 📬 Connect with Soham
- **Email**: [shwadekar10@gmail.com](mailto:shwadekar10@gmail.com)
- **Phone**: +91 8766768668
- **LinkedIn**: [soham-wadekar](https://www.linkedin.com/in/soham-wadekar-76bb3a286)
- **GitHub**: [@STARBORN-10](https://github.com/STARBORN-10)
- **Location**: Jaipur, Rajasthan, India
