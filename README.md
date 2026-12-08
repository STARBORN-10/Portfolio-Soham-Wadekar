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
- `index.html` — one page, "Gotham above the stars": a Bat-signal hero with the portrait, a flagship **Job Application Autopilot** demo (player, chapter list, v1-vs-v2 table, animated five-step flow), a **3D star map** where every project is a planet orbiting the signal (with the plain project index below it), a typographic skills table, experience, honors ledger, certifications and a "Light the signal" contact scene. SEO/social meta and JSON-LD `Person` data included.
- `styles.css` — design system: Big Shoulders Display + Chakra Petch + Geist, signal yellow (`--hl`) on blue-black, chamfered corners, HUD details, skyline silhouettes. Fallback styles for `.no-webgl` and `.fx-off`.
- `cosmos.js` — the 3D layer (three.js r160, vendored in `assets/vendor/`, no CDN): a scroll-driven starfield / nebula / ringed planet / asteroid belt behind the page, and the interactive project star map (hover, click, drag to tilt, category filter dimming). No WebGL or a failed import falls back to the plain page; reduced motion or the header **FX** toggle renders a static frame.
- `script.js` — custom video player with chapters, **floating mini-player** while the demo plays, FX toggle, intro flicker, HUD clock, generated skyline, project filters, accessible case-study modals (focus trap, `#project-<id>` deep links), scroll-driven flow animation, hero parallax and a **Ctrl/Cmd + K** quick-jump palette. Honors `prefers-reduced-motion`.
- `assets/` — `job-autopilot-demo.mp4` (the demo, `preload="none"` so it only downloads on play), `demo-poster.webp`, `chapters/ch1-9.webp`, WebP portraits and the 1200×630 `og-image.jpg`.
- `dev-server.mjs` — tiny local server with HTTP Range support (needed to seek in the video). `python -m http.server` does **not** work for the video.
- `_archive/` — original PNG sources and the matting script; excluded from deployment via `.vercelignore`.
- `vercel.json` — security and cache headers.

**Run locally:** `node dev-server.mjs` then open http://127.0.0.1:8765

**Adding a project:** add a card in `index.html` (with a `data-id`) and a matching entry in `projectDatabase` in `script.js`; it then shows up in the modal, the deep links, the Ctrl+K palette and (as a new planet, up to 7 orbit slots) the star map automatically.

---

## 📬 Connect with Soham
- **Email**: [shwadekar10@gmail.com](mailto:shwadekar10@gmail.com)
- **Phone**: +91 8766768668
- **LinkedIn**: [soham-wadekar](https://www.linkedin.com/in/soham-wadekar-76bb3a286)
- **GitHub**: [@STARBORN-10](https://github.com/STARBORN-10)
- **Location**: Jaipur, Rajasthan, India
