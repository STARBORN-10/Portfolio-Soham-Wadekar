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
- `index.html` — single-page layout built around the **Job Application Autopilot demo**: hero, flagship demo section (video player + chapters, V1→V2 story, pipeline), selected work, toolkit, experience, honors ledger, certifications and contact. SEO/social meta and JSON-LD `Person` data included.
- `styles.css` — dark-first "midnight pipeline" design system with a light theme (CSS variables on `[data-theme]`), responsive down to phones.
- `script.js` — custom video player (chapters, scrubber with chapter ticks, deep seek), theme toggle, filters, accessible case-study modals (focus trap, `#project-<id>` deep links), scroll-spy and reveal animations, and a **Ctrl/Cmd + K** quick-jump palette. Honors `prefers-reduced-motion`.
- `assets/` — `job-autopilot-demo.mp4` (the demo, `preload="none"` so it only downloads on play), `demo-poster.webp`, `chapters/ch1-9.webp`, WebP portraits and the 1200×630 `og-image.jpg`.
- `dev-server.mjs` — tiny local server with HTTP Range support (needed to seek in the video). `python -m http.server` does **not** work for the video.
- `_archive/` — original PNG sources and the matting script; excluded from deployment via `.vercelignore`.
- `vercel.json` — security and cache headers.

**Run locally:** `node dev-server.mjs` then open http://127.0.0.1:8765

**Adding a project:** add a card in `index.html` (with a `data-id`) and a matching entry in `projectDatabase` in `script.js`; it then shows up in the modal, the deep links and the Ctrl+K palette automatically.

---

## 📬 Connect with Soham
- **Email**: [shwadekar10@gmail.com](mailto:shwadekar10@gmail.com)
- **Phone**: +91 8766768668
- **LinkedIn**: [soham-wadekar](https://www.linkedin.com/in/soham-wadekar-76bb3a286)
- **GitHub**: [@STARBORN-10](https://github.com/STARBORN-10)
- **Location**: Jaipur, Rajasthan, India
