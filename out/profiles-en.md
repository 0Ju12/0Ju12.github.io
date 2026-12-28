# 채용 플랫폼 프로필 문구 (LinkedIn · 원티드 · 리멤버)

data/portfolio.yaml에서 자동 생성됩니다. 각 칸에 그대로 복사해 붙여넣으세요.
LinkedIn 경력 설명은 2,000자 제한이 있어서, 묶음 활동은 하위 프로젝트마다 칸을 나누고 핵심 문장만 넣었습니다.

## 1. 한 줄 소개 (LinkedIn 헤드라인, 220자 이내)

```
AI & Data Engineer | M.S. (SCIE first author) · Spatiotemporal deep learning · LLM fine-tuning & RAG · Data pipelines
```

## 2. 자기소개 / About

```
M.S. in Environment and Energy (Jeonbuk National University, 2026) with a B.S. in Mineral Resources and Energy Engineering. As an undergraduate researcher I wrote a first-author paper interpreting seismic images of large overseas CO2 storage sites in light of plate-tectonic history, and in the IAB convergence-major capstone I designed and trained a spatiotemporal deep learning model (U-LSTM) that predicts wildfire spread. In my master's I separated overlapping gravity and magnetic signals with wavenumber-domain correlation analysis and published a first-author paper in SPE Journal (SCIE); across both degrees: 3 papers, 6 conference presentations and an outstanding student paper award. At the POSCO Youth AI & Big Data Academy (with POSTECH) I built the training data and ran model experiments for an English expression correction system (FLAN-T5 + RAG) that won an Encouragement Award, and at the Samsung Software & AI Academy for Youth (SSAFY) I build personal projects: a RAG guide that verifies its citation numbers in code, and a fridge-life coach agent (Hankki) whose stock and portion decisions stay in code. For the SSAFY final project I led a team of two and did the design and development of a web service for practising 107 first-time adult situations. Two research stays at the University of Calgary; ADsP (Advanced Data Analytics Semi-Professional) and SQLD (SQL Developer) certified.

My main SSAFY project is Hankki, a fridge-inventory meal and workout coach agent where the model only interprets and words answers while code decides stock and portions (github.com/0Ju12/ai-agents); I also built a heritage RAG guide whose citations are re-checked in code (github.com/0Ju12/heritage-rag-guide).

Looking for: AI & Data Engineer (data engineering · analytics · LLM applications) · Available: H1 2027 · Location: Open to any location

Portfolio: https://0ju12.github.io  (English: https://0ju12.github.io/en.html)
GitHub: https://github.com/0Ju12
Research history: https://www.geoverselab.com/ko/research-history/13/
```

## 3. 경력·활동 항목 (칸 하나씩)

### Public-data projects — earthquake pipeline · equipment anomaly detection · power demand forecasting · DART data mart · dbt warehouse
- **직함/역할:** Collection · cleaning · modelling · validation · automation
- **회사/기관:** Personal · GitHub (data-projects)
- **기간:** 2026.11 – present
- **설명:**
```
Data pipelines, anomaly detection, demand forecasting and a SQL data mart built on public data from energy, resources, manufacturing and finance, validated with time-ordered evaluation
• Earthquake pipeline: incremental collection from the USGS FDSN API with per-region minimum magnitude and start date (re-fetching the last 3 days so runs are idempotent); only newer revisions replace an event; events without magnitude, out of range or non-earthquake are quarantined and counted; CSV (source) and SQLite (query) storage; Mc and b-value (Aki–Utsu, Shi & Bolt error); a Leaflet dashboard refreshed daily by GitHub Actions
• Equipment anomaly detection: 136 cycle features from 2,205 cycles × 17 sensors of the UCI hydraulic rig; per-component normal models (Ledoit-Wolf Mahalanobis, 1% false-alarm threshold) with a k-consecutive alert rule; RandomForest vs LDA diagnosis under random and time-block splits
• Power demand forecasting: day-ahead 24-hour forecasts from KPX 2025 national hourly demand and Open-Meteo temperature — features use only values at least 24 hours old (with a leakage test), holidays included; baseline, linear, GBM and ensemble tested on October–December
• DART data mart: OpenDART collection (status-code handling, rate-limit waits), standardised accounts, pivot/LAG/RANK SQL views, and evidence search over business-report paragraphs with character-bigram BM25, returned with sources (API key only via Secrets)
✔ Power demand: MAPE 6.17% for the same-hour-last-week baseline → 3.23% for the ensemble; daily-peak error 2.64%
✔ Sensor diagnosis: RandomForest scored 0.99+ on every component with a random split but 0.81 ± 0.10 on the valve under 5-fold time-series CV; LDA held 0.99 ± 0.02 (valve) and 1.00 (pump) across test windows, while the accumulator (0.47) remains open
✔ Earthquakes: b = 1.11 ± 0.05 for M4+ events in East Asia (a catalogue updated daily since 2023-11) · CI checks the numbers in the READMEs and this portfolio against the result files
✔ Analysis: above 17.5 °C weekday demand rises +1,636 MW per °C, below 13 °C +969 MW (R² 0.83); Saturdays −10.8% and Sundays/holidays −16.7% vs weekdays; Lunar New Year and Chuseok −21.6% and −18.7% vs nearby weekdays; on 14 of 22 April weekdays midday demand fell below the night minimum · data-engineer postings mention SQL 90% and Spark 68%, data-analyst postings SQL 51% and Tableau 27% (107 postings over one week, so no trend claims yet)
✔ Warehouse: 44 models (12 analysis tables) · 129 dbt tests · 42 pytest cases; the analysis dashboard is recomputed daily · Airflow verified for a single DAG run only (not operated continuously)
✔ API monitoring: success rate is reported only as the share of observed checks (not called uptime), and the rules are covered by 34 tests — about 130 pytest tests across the eight projects
Skills: Python, SQL, dbt, DuckDB, Airflow, Docker, scikit-learn, GitHub Actions, Time series
Details: https://0ju12.github.io/projects/data-projects-en.html
```

### NEO — a personal agent that delegates to several AIs and checks the results (Python · DuckDB · SQLite · Electron)
- **직함/역할:** Planning · design · verification · operation
- **회사/기관:** Personal · Windows app and phone page (code and records are private)
- **기간:** 2026.11 – present
- **설명:**
```
A personal agent in which ChatGPT, Claude and Gemini share debates, web research and data analysis while code re-checks the numbers and sources. It collects AI technology trends daily and runs on my PC and phone
• Data analysis: CSV, Excel, JSON and Parquet files are loaded into DuckDB per task, and models only write SQL. sqlglot checks that it is a single SELECT over the uploaded tables; a separate process then runs it read-only with external access off, 1 GB of memory and 30 seconds per query. The report uses only the results, and another model compares the numbers
• Collection pipeline: RSS feeds of 35 YouTube channels three times a day and GitHub star counts once a day, stored by date. Code computes ranks and gains, and any line of the AI summary naming a repository or number that is not in the data is dropped
• Web research: several models split the questions, and NEO opens each cited page to mark whether the quote is really there. Sentences resting only on unchecked sources are labelled as such, and a model other than the writer compares the report again
• Debate: ChatGPT and Claude analyse without seeing each other's answer, agree on criteria, then repeat critique and revision. Rebuttals without evidence are not accepted, and the loop stops when the score no longer improves
✔ A Windows desktop app and a phone page with nine working modes and two daily collectors, in personal use
✔ 733 Python tests run with 0 failures and 18 skipped where a tool was missing · 49 JavaScript tests for the screens pass (Linux, 2026-12-28)
✔ Still to verify: measuring answer quality in numbers, clearing tests that fail only on Windows, and running one experiment end to end on the real device, from approval to report
Skills: Python, SQLite, DuckDB, SQL, sqlglot, JavaScript, Electron, GitHub Actions, Playwright
Details: https://0ju12.github.io/projects/neo-en.html
```

### Data-driven portfolio generator — YAML → Korean/English site · resume PDFs · automated checks
- **직함/역할:** Design · development · operation
- **회사/기관:** Personal · GitHub Pages
- **기간:** 2026.11 – present
- **설명:**
```
A static-site generator that keeps portfolio content as YAML data; the build produces Korean/English pages, project pages, resume PDFs and a search index, and deploys only after automated checks pass
• Data: activities and projects stored in STAR form in data/portfolio.yaml (Korean) and portfolio.en.yaml (English); per-project design decisions and retrospectives in case_notes.yaml
• Build: Python + Jinja2 generate the main page, 14 project pages (KO/EN), resumes (1-page, full, data/AI role, English) with 5 PDFs printed by Playwright, a search index, share images, sitemap and Notion/LinkedIn text in one run
• Checks: missing fields and links fail the build under --strict; link checks on every page and desktop/phone layout checks (overflow, overlap) run before deploy
• Private material: contact details, evidence and interview answers are committed only as files sealed with a public key (RSA-OAEP + AES-GCM); GitHub Actions unseals them with a secret key and emits encrypted pages only — no plaintext in the repository
✔ One edit updates the Korean/English site, resume PDFs and project pages together, so an error such as an award's English name is fixed everywhere at once
✔ Every deploy must pass link checks on all pages (90+) and desktop/phone layout checks
Skills: Python, Jinja2, YAML, GitHub Actions, Playwright, JavaScript
Details: https://0ju12.github.io/projects/portfolio-site-en.html
```

### Encrypted study notes & interview-prep apps — a PBKDF2 · AES-GCM PWA on static hosting
- **직함/역할:** Planning · design · development
- **회사/기관:** Personal · GitHub Pages
- **기간:** 2026.11 – present
- **설명:**
```
Study and interview-practice apps whose content is encrypted at build time, hosted as a static site and decrypted in the browser with a password
• Encryption: at build time each page is sealed with AES-GCM under a key derived by PBKDF2-SHA256 (600k iterations) and decrypted with the browser's Web Crypto; one key per build, so a single unlock per tab opens both apps. Builds without a password emit empty lock pages only
• Study app: titles, outlines and summaries extracted from 66 notes; 2,027 practice questions (multiple choice, cloze, written), keyword cards, weakness report and mock exams; the full-text index is gzipped and encrypted with the same key; spaced review at 1·3·7·14·30 days
• Interview app: question bank with typical vs strong answers, answer skeletons and decks generated from portfolio data (presenter mode; PDF/PPTX built in the unlocked browser), timed/recorded mock interviews, an OPIc practice set, recruiting info for 38 organisations, 30 cover-letter prompts with core-experience balancing, goal D-days and weekly checks
• Operation: the scheduled job adds new questions as public-key-sealed add-on files without the private key and the deploy build merges them; math fonts moved to one shared file to cut note size by more than half; progress moves between devices as password-protected files that merge rather than overwrite
✔ Runs on GitHub Pages with no server and leaves no plaintext in the repository or the deployment · moving math fonts to a shared file cut encrypted notes from about 44 MB to 20 MB
✔ Bottom tab bar on phones and offline install (PWA); main desktop and phone flows pass automated checks
Skills: JavaScript, Web Crypto, PWA, Python, cryptography, Playwright
Details: https://0ju12.github.io/projects/prep-apps-en.html
```

### Hankki — a fridge-inventory meal and workout coach agent (LangGraph · FastAPI · Android)
- **직함/역할:** Solo · planning, design, agent, backend, UI
- **회사/기관:** Samsung SSAFY 16th cohort · AI core project 3 (solo)
- **기간:** 2026.11 – present
- **설명:**
```
A Korean web and Android app that works out menus, missing ingredients and the time left after cooking from fridge stock (weight and use-by date), and turns one sentence about your situation into a recommendation, a shopping list and a cooking mode
• Agent flow: LangGraph analyse (model: natural language → conditions) → plan (rules fix the core tasks; the model only picks helper tools from the tool list via a structured Plan output) → execute (worker) → judge (stock, use-by date, missing grams, cooking time — in code) ⟲ replan (max 3) → verify → respond (sentences from confirmed values only)
• Safeguards: unregistered tools and duplicate tasks are dropped in code; if the model call fails the rule plan carries on alone · a missing provider key is reported as MISSING_KEY with a direct search link · keys and raw exceptions never reach user replies or run logs
• Task chaining: 'I want kimchi stew — what do I need to buy?' → recipe lookup → compare with fridge stock → pass only the missing ingredients to shopping search. 'Two of us, only what we have' applies servings and leaves the cart alone · every action is shown with an undo button
• Run records: event bus → logging agent (no LLM) → SQLite subscription stores analyse/plan/execute/judge/respond with tool arguments, latency and replan reasons, and flags duplicate calls, off-plan calls, repeated failures of one tool and the replan cap — logging errors never block the conversation
✔ Six representative scenarios (enough ingredients, candidate replan, replan cap, missing provider key, no tool needed, time limit) match expected values, tool-call counts and replan counts
✔ 110 automated tests passing, 4 real-account checks run on demand (final submission re-run 2026-11-20) · ingredient entry → cooking → intake → records exercised by hand in mobile 390×844 and desktop 1440×940 browsers
✔ Still to verify: the full path with real model, food-safety and YouTube keys; Health Connect permission revocation and notifications on a real Android device; account-level storage
Skills: Python, LangGraph, LangChain, FastAPI, Pydantic, SQLite, ChromaDB, Android, pytest
Details: https://0ju12.github.io/projects/hankki-en.html
```

### Adulting Practice Book — a simulation of 107 first-time situations (Django · FastAPI · Three.js)
- **직함/역할:** Team lead · design and development
- **회사/기관:** Samsung SSAFY 16th cohort · final project
- **기간:** 2026.12
- **설명:**
```
A Korean web service where people practise 107 situations in job interviews, living alone, accidents, contracts and work life, then see a server-graded result with reasons. I designed and developed it in a team of two
• Separation of roles: browser → Django (questions, grading, storage) → internal AI server (FastAPI). Scores, amounts and progress come only from server rules, so the same actions always get the same score. Model keys stay on the AI server, whose port is not exposed in the Docker setup
• Content apart from screens: actions are grouped into 8 types (talk, pick, sort, order, mark, fill, look, split), so a new situation is one JSON file. 82 situations were added this way; 25 that need 3D handling have their own screens and grading
• Protected answers: answers and points stay on the server, and automated tests check that no score, reason or answer is mixed into what the screen receives. Situation files are checked for missing fields and points before the tests pass
• Helper Ari: looks through 668 prepared answers first, then searches 1,250 entries (laws, youth support, workplace terms, recipes) with BM25 and passes them to the AI (GPT-6.1 Sol, Claude Opus 5.5). It says so when the material has no answer, and does not store what was asked
✔ A working web service with 107 situations in five areas (interviews 20 · living alone 20 · accidents 19 · contracts 21 · work life 27), a ten-day story mode and four everyday tools
✔ 365 automated tests (Django 278 · AI server and models 87) and 15 browser scenarios pass (2026-12-23) · all 82 JSON situations played to the end at desktop, laptop and phone screen sizes
✔ After the evidence rule changed, MRR on 6 check questions went from 0.72 to 0.89 (a small set, for reference only) · emotion classifier accuracy 0.70, macro F1 0.47
✔ Still to verify: use by people outside the team, 3D speed across devices, and answer quality and latency with real model keys
Skills: Python, Django, Django REST Framework, FastAPI, JavaScript, Three.js, JWT, SQLite, Docker Compose, Playwright
Details: https://0ju12.github.io/projects/adult-lab-en.html
```

### POSPEAK (KILL KONG) — Konglish → natural English correction AI (FLAN-T5 · Qwen + RAG)
- **직함/역할:** Dataset building & model experiments
- **회사/기관:** POSCO Youth AI & Big Data Academy (with POSTECH) · team project
- **기간:** 2025.06 – 2025.08
- **설명:**
```
A generator plus retrieval (RAG) that rewrites awkward or Konglish sentences into natural English
• [Own] Built and cleaned word-level and context-level correction pairs
• [Own] Fine-tuned FLAN-T5 with LoRA and compared three strategies (word→context, context→word, joint) with BERTScore
• [Final service KILL KONG — the final version of POSPEAK] Qwen-2.5 (1.5B) fine-tuned on 2,000 conversational lines from Friends + a 630-entry Konglish RAG DB + per-user memory (mistake notes), combined with LangChain in a React Native · FastAPI mobile app
• [Team] RAG pipeline and CLI that retrieve the top-5 similar correction examples with multilingual sentence embeddings (paraphrase-multilingual-MiniLM) and FAISS and feed them to the model
✔ Found catastrophic forgetting in sequential training (BERTScore F1 0.47 → 0.32) and switched to joint training
✔ The jointly trained model reached a validation BERTScore F1 of about 0.74 (vs 0.32–0.47 for sequential training)
✔ Team project Encouragement Award
Skills: Python, Hugging Face, FLAN-T5, LoRA, RAG, FAISS
Details: https://0ju12.github.io/projects/posco-pospeak-en.html
```

### Heritage guide — citation-verified RAG
- **직함/역할:** Individual project, collection through UI
- **회사/기관:** SSAFY 16
- **기간:** 2026.10
- **설명:**
```
Collect official heritage documents and Wikipedia, index them in ChromaDB, and validate citation numbers in code.
• Collect XML/EUC-KR official data and link relevant Wikipedia documents.
• Keep stable chunk IDs for idempotent indexing.
• Validate generated citation numbers; test with fake LLMs and APIs.
✔ 55 offline tests; real-model quality requires a separate evaluation.
Skills: LangGraph, ChromaDB, FastAPI, Streamlit, pytest
Details: https://0ju12.github.io/projects/heritage-en.html
```

### VQA challenge — probability ensemble
- **직함/역할:** Team project, training and data refinement
- **회사/기관:** SSAFY 16
- **기간:** 2026.09
- **설명:**
```
Combine Qwen QLoRA, Gemma, OCR and multiple views; select candidates by fixes minus breaks.
• Evaluate each candidate by per-sample fixes versus regressions (fixes − breaks).
• Protect the best submission and inspect category regressions.
• Validate submission IDs, row counts and hashes for reproducibility.
✔ Public Score 0.96961; this is not a private-test or general-purpose VQA score.
Skills: PyTorch, Hugging Face, QLoRA, Qwen, Gemma, OCR
Details: https://0ju12.github.io/projects/vqa-en.html
```

### Wavenumber correlation of gravity & magnetic data for salt/basement structure (M.S. · SPE Journal first author)
- **직함/역할:** Graduate researcher
- **회사/기관:** Geophysical Computing Lab · Dept. of Environment and Energy
- **기간:** 2024.03 – 2026.08
- **설명:**
```
Separated overlapping gravity and magnetic signals in the wavenumber domain to resolve salt and basement structures offshore Abu Dhabi
• Built a wavenumber correlation filtering (WCF) pipeline — upward continuation and normalization, then the correlation coefficient CC(k) between the two signals at each wavenumber
• Designed two indices — SLFI from positively correlated components (basement) and DLFI from weak/negative ones (salt)
• Chose thresholds from energy–correlation trade-off curves instead of by eye (upward continuation 1,500 m at the knee point; SLFI band 0.5–1.0 keeps ~half the energy at correlation 0.85)
• Validated against three independent published models with map, profile and 3-D density comparisons
✔ SLFI basement structure agrees with three independent models at r ≥ 0.94 (profile correlation 0.95–0.98 after shift alignment)
✔ DLFI reproduces the salt distribution and suggests an additional salt uplift west of Ghasha
✔ First-author paper in SPE Journal (SCIE, 2026, with Univ. of Calgary and Khalifa Univ.) · 3 conference talks (2024)
✔ M.S. degree conferred 2026.08.21
Skills: Signal processing, Correlation analysis, Index design, Gravity & magnetic data
Details: https://0ju12.github.io/projects/masters-en.html
```

### Research stay at the University of Calgary — joint interpretation of gravity & magnetic data
- **직함/역할:** Visiting graduate researcher
- **회사/기관:** University of Calgary
- **기간:** 2024.06 – 2024.12
- **설명:**
```
Combined gravity and magnetic surveys to characterize the Ghasha salt dome and basement
• Funded by the MSIT/IITP Global Talent program in digital fields (AI & digital-twin smart CCS)
• Worked with the Department of Geomatics Engineering on wavenumber correlation of airborne gravity and magnetic data
• Extended the work into a 3-institution collaboration with Khalifa University (UAE)
• Joined a field geophysical survey in Kananaskis (Canadian Rockies) and co-wrote the English Field Exploration Report (2024.08)
✔ The stay led to a first-author paper accepted in SPE Journal (SCIE, 2026)
✔ Completed the same research as the M.S. thesis (2026)
Skills: Gravity & magnetic data, Joint interpretation, International collaboration
Details: https://0ju12.github.io/projects/calgary-2024-en.html
```

### Seismic interpretation of large overseas CO2 storage sites considering plate-tectonic history (first-author paper)
- **직함/역할:** Undergraduate researcher · first author
- **회사/기관:** Geophysical Computing Lab (undergraduate researcher)
- **기간:** 2022 – 2024.02
- **설명:**
```
Reconstructed how large overseas CO2 storage sites formed and interpreted their seismic images from a structural-geology perspective
• Reconstructed the plate-tectonic history of four regions with GPlates (PALEOMAP PaleoAtlas)
• Interpreted seismic images of two representative CCS projects per region — Quest & Weyburn-Midale, Northern Lights & PORTHOS, Gorgon & Moomba, Uthmaniyah & Qatar LNG — focusing on reservoir and cap rock
• Earlier studies: applicability of GPU-based 4D seismic monitoring (2022); case reviews of deep-learning seismic imaging in Saudi Arabia and geophysical monitoring at Sleipner, Norway (2023)
• Short stay at Univ. of Calgary (2023.12–2024.02): processed gravity data from the Utah FORGE geothermal site → poster at the KSEG Spring Conference 2024
✔ First-author paper: Analysis on Seismic Interpretation for Overseas Large-scale CO2 Storage Considering Geological History Related to Plate Tectonics, Geophysics and Geophysical Exploration 27(1), 1–22 (2024)
✔ Showed that stratigraphy in each seismic image reflects the region's tectonic history → a basis for rejecting geologically unrealistic velocity models when processing domestic data
✔ 1 second-author paper (CarbonNet CCS, Gippsland Basin, 2023) · 3 conference talks (2022–2023)
✔ Outstanding Student Paper Award (poster), KSEG Spring Conference 2024 — accuracy of seismic velocity and density models at the Utah FORGE site
Skills: Seismic interpretation, GPlates, Plate reconstruction, CCS
Details: https://0ju12.github.io/projects/undergrad-research-en.html
```

### IAB capstone — Wildfire spread prediction with spatiotemporal deep learning
- **직함/역할:** Model design & training
- **회사/기관:** Jeonbuk National University · IAB convergence major
- **기간:** 2023.09 – 2023.12
- **설명:**
```
A U-LSTM that predicts the next wildfire front from the current front, weather and terrain
• Input rasters: fire fronts digitized in GIS from Korea Forest Service fire maps, plus weather, NDVI and elevation
• Designed a U-LSTM (Conv2D encoder → LSTM → Conv2DTranspose decoder) kept shallow at 2,736 parameters because data were scarce
• Expanded the short time series with sliding windows of length 1–19 into 151 training batches
• Implemented the model in TensorFlow and PyTorch and evaluated it with Overall Accuracy and F1-score
✔ Unseen fire (Gangneung): Accuracy 0.90 · F1 0.85 (validation 0.95 · 0.81)
✔ Refactored the team notebooks into a tested Python package and documented the limitations on GitHub
Skills: Python, TensorFlow, PyTorch, U-LSTM, ArcGIS
Details: https://0ju12.github.io/projects/wildfire-capstone-en.html
```

## 4. 논문·발표 (LinkedIn "Publications")
- Wavenumber Correlation of Gravity and Magnetic Anomalies for Constraining Salt/Basement Structure in Offshore Abu Dhabi (SPE Journal (SCIE) · first author, 2026) — https://doi.org/10.2118/236968-PA
- Analysis on Seismic Interpretation for Overseas Large-scale CO2 Storage Considering Geological History Related to Plate Tectonics (Geophysics and Geophysical Exploration 27(1), 1–22 · first author (in Korean), 2024) — https://koreascience.or.kr/article/JAKO202410348585789.page
- Geological Analysis of the CarbonNet CCS Project in the Gippsland Basin, Australia (Geophysics and Geophysical Exploration · second author (in Korean), 2023) — https://koreascience.or.kr/article/JAKO202335272000266.page
- [학회 발표] A global talent program for smart CO2 storage operation through AI and digital-twin convergence (2024)
- [학회 발표] Status of overseas CCS demonstration projects and strategy for international collaboration (2024)
- [학회 발표] A global talent program for smart CO2 geological storage site operation (2024)
- [학회 발표] Geophysical monitoring case analysis of Sleipner, Norway, and international collaboration plan (2023)
- [학회 발표] Deep-learning seismic imaging research in Saudi Arabia and international collaboration plan (2023)
- [학회 발표] Applicability of GPU-based 4D seismic monitoring (2022)

## 5. 스킬 (LinkedIn Skills — 최대 50개, 상위 5개가 프로필에 노출)

```
PyTorch, Hugging Face, LoRA/QLoRA, RAG (LangGraph · ChromaDB), Python, SQL, dbt (DuckDB), SCD2 modelling, Data tests, Airflow, Docker Compose, SQL (window functions), Pandas, Time-series forecasting, Anomaly detection, ArcGIS, Gravity & magnetics, Seismic interpretation
```

## 6. 수상·자격 (LinkedIn "Honors & awards" / "Licenses & certifications")
- Project Encouragement Award, POSCO Youth AI & Big Data Academy (30th) — POSCO HRD Center · POSTECH (2025.08)
- Outstanding Student Paper Award (poster), KSEG Spring Conference 2024 — Korean Society of Earth and Exploration Geophysicists (2024.10)
- SQLD (SQL Developer) — Korea Data Agency (2026.12)
- ADsP (Advanced Data Analytics Semi-Professional) — Korea Data Agency (2022.09)
