# MizanAI UAE · ميزان

**A human-in-the-loop AI copilot for UAE workplace-dispute conciliation.**
AI reads the complaint, checks the payroll, computes every statutory dirham with a tested legal engine, predicts what both sides will accept, and proposes **3 ranked settlement options**. **A human mediator decides**, and only then is a bilingual (English/Arabic) settlement drafted.

| | |
|---|---|
| **Live demo** | **https://rithikhc.github.io/hah26-side_quest/** |
| **Track** | **04 · Future of Work** — internal tools, workflow automation and collaboration technology |
| **Pitch deck** | [`/pitch/MizanAI_Pitch_Deck.pdf`](pitch/MizanAI_Pitch_Deck.pdf) |
| **Demo case** | [`#/case/MZ-2026-04172`](https://rithikhc.github.io/hah26-side_quest/#/case/MZ-2026-04172) — 5 steps, about 2 minutes |

> ⚠️ Prototype. **All people, employers, cases and training data are synthetic.** MizanAI is not affiliated with MoHRE and does not produce official documents.

![MizanAI queue](docs/screenshots/01-queue.png)

---

## 1 · Problem

UAE conciliation specialists resolve workplace disputes (unpaid wages, end-of-service gratuity, notice pay, leave encashment) inside a **14-day window**. Today they:

- read each complaint, employment contract and 12 months of **WPS** (Wage Protection System) payroll records **by hand**;
- calculate entitlements under **Federal Decree-Law No. 33 of 2021** with spreadsheets and calculators;
- negotiate a compromise from intuition, with no data on which offers actually settle.

Our problem statement puts the volume at **185,793 disputes in H1 2026**, and notes that MoHRE opened a public consultation (Nov 2026) asking whether AI should **calculate entitlements and propose amicable settlements reviewed by human specialists**. That question has two sides: manual processing is slow, and unchecked AI rulings are risky. *(Please re-check these figures against MoHRE's official releases before you present.)*

**Who hurts:** low-wage workers waiting months for wages, specialists buried in arithmetic, and the courts, which receive cases that could have settled.

## 2 · Solution

MizanAI is a mediator workstation with five steps:

| Step | What happens | Who |
|---|---|---|
| **1. AI intake** | Complaint (EN/AR) is classified into 7 claim types. Salary, dates, leave and overtime are extracted and **reconciled** against the contract and WPS record. Entitlements the worker **forgot to claim** are flagged. | AI proposes, mediator confirms |
| **2. Entitlements** | A **deterministic** UAE Labour Law engine computes every line with its article and formula: Art. 22 wages, Art. 51 gratuity, Art. 43 notice, Art. 29 leave, Art. 19 overtime, Art. 13 ticket. A **jurisdiction gate** applies Art. 54 (≤ AED 50k goes to a MoHRE binding decision, > 50k to the Labour Court). WPS anomalies are detected month by month. | Engine; mediator can edit facts |
| **3. Risk & precedents** | A **dual-party acceptance model** predicts P(worker accepts) × P(employer accepts). Each prediction comes with an exact explanation, a **k-NN precedent search** over past cases and an **escalation forecast** (days and expected recovery if talks fail). | AI |
| **4. Decide** | **3 ranked options:** **A** full statutory payout · **B** balanced fast-track compromise (the AI picks the % that maximises the worker's risk- and time-adjusted value; earned wages are never discounted) · **C** structured WPS installments with a court-ready packet if one is missed. | **Human approves**; overrides need a written reason |
| **5. Settlement** | A bilingual **English + Arabic** agreement draft, a plain-language notice to the worker, a downloadable audit record and a **SHA-256 seal**. | Generated only after approval |

### What's new here
1. **Zero AI math.** Learned models never produce an AED figure. Every number comes from tested, article-cited functions.
2. **Dual-party model.** Settlement needs *two* yeses with opposite incentives. Modelling them separately raised AUC from 0.72 to **0.81** and gives a separate driver explanation for each side.
3. **Worker-protective guardrails.** Unpaid wages are *protected* (never discounted). Compromises have an 80% floor unless the mediator writes a justification. Unclaimed entitlements are surfaced.
4. **Value-optimised compromise.** Option B is the result of an optimisation (acceptance × payout × liquidity discount vs. escalation outcome), not a hard-coded percentage.
5. **Privacy by design.** All inference runs **in the browser**. No complaint text leaves the device, and no API keys are needed.
6. **Built for MoHRE's consultation.** AI calculates and proposes, humans review and approve, and every step is logged.

## 3 · Architecture

![How it works](docs/screenshots/05-how.png)

```
Complaint (EN/AR) ─┐        ┌─ Claim classifier (TF-IDF → OvR logistic regression) + rule-based NER
Contract record ───┼──► AI ─┼─ WPS analyser (robust z-score anomaly detection)
WPS payroll ───────┤        └─ Dual-party acceptance model + k-NN precedents + escalation forecast
Case history ──────┘                   │
                     Deterministic UAE Labour Law engine (Decree-Law 33/2021) ── jurisdiction gate (Art. 54)
                                       │
                     3-Option Decision Engine (A / B / C, ranked, guardrails)
                                       │
                     HUMAN MEDIATOR ── review · adjust · approve (reason required on override)
                                       │
                     Bilingual settlement draft + worker notice + audit trail (SHA-256)
```

| Layer | Files |
|---|---|
| Legal engine (deterministic) | [`src/engine/labourLaw.ts`](src/engine/labourLaw.ts) |
| Decision engine | [`src/engine/options.ts`](src/engine/options.ts) |
| Feature engineering (shared train/inference) | [`src/ai/features.ts`](src/ai/features.ts), [`src/ai/text.ts`](src/ai/text.ts) |
| In-browser inference | [`src/ai/models.ts`](src/ai/models.ts), [`src/ai/extract.ts`](src/ai/extract.ts) |
| Data generator & training | [`ml/generate.ts`](ml/generate.ts), [`ml/train.ts`](ml/train.ts) → [`ml/metrics.json`](ml/metrics.json) |
| UI (React + TypeScript + Vite) | [`src/components/`](src/components) |
| Tests | [`tests/labourLaw.test.ts`](tests/labourLaw.test.ts) |

## 4 · AI / data component: what, why, how tested

| Component | What | Why | How tested | Result |
|---|---|---|---|---|
| **Dual-party settlement model** | P(settle) = σ(w_W·x) × σ(w_E·x). Two logistic regressions on 15 dispute features, trained jointly by maximum likelihood (Adam) | Mutual acceptance is two decisions with opposite incentives; one model can't learn that "more money" helps one side and hurts the other | 80/20 split of 6,000 cases: AUC, accuracy, Brier score, calibration curve, subgroup slices, compared against baselines | **AUC 0.814**, accuracy 73.4% (rule-of-thumb 56.8%, majority 54.8%, single LR AUC 0.723), Brier 0.175, well calibrated, AUC 0.80–0.82 across salary bands |
| **Claim-type classifier** | TF-IDF uni+bi-grams with Arabic normalisation → one-vs-rest logistic regression, class-balanced, 7 labels | Tags every complaint automatically and explains each tag word by word (highlighted in the UI) | Held-out *phrasing families* never seen in training (generalisation, not memorisation) | **Micro-F1 0.797**, macro-F1 0.767, English 0.847, Arabic 0.524 (known gap, mitigated by mediator confirmation) |
| **Entity extraction** | Rule-based NER for salary, dates, leave, overtime, unpaid months | Deterministic suggestions that are reconciled against official records | Demo complaints in the queue | Mismatches are shown, never auto-resolved |
| **WPS anomaly detection** | Paid/expected ratio, robust z-score (MAD), late/partial/missed classification | Unpaid-wage evidence comes straight from payroll, not from the worker's memory | Unit tests on shortfall arithmetic | Feeds the protected wage line |
| **Precedent search** | k-NN (k=25) over 1,500 past outcomes on dispute facts only | Grounds every recommendation in comparable cases | Visual inspection plus blending with population statistics | Escalation forecast (days, recovery %) |
| **Decision optimiser** | Searches compromise levels 80–95% to maximise the worker's risk- and time-adjusted value | Replaces a fixed 88% guess with a case-specific optimum | Unit tests: protected wages untouched, floor respected, ranking valid | Example: demo case recommends B at 86%, acceptance 65% vs 19% for full payout |
| **Legal engine** | Pure functions for Articles 13, 19, 22, 29, 43, 47, 51 and 54 | Arithmetic must be exact and auditable | **20 Vitest unit tests** with hand-calculated cases | All pass (`npm test`) |

Full metrics are in [`ml/metrics.json`](ml/metrics.json) and on the **Model card & tests** page of the app.

**Legal assumptions (configurable, to validate with MoHRE legal):** daily wage = monthly ÷ 30; gratuity and leave on basic wage; notice pay and unpaid wages on total wage; overtime = hourly basic × 1.25 (normal days); gratuity capped at 24 × basic; claims > 1 year after exit flagged for limitation; Art. 54 threshold of AED 50,000 as amended by Federal Decree-Law No. 9 of 2024.

**Limitations:** the models are trained on a documented **synthetic simulator** ([`ml/generate.ts`](ml/generate.ts)) because real complaint files are confidential. The metrics show the pipeline works end to end. Real-world accuracy must be re-measured on anonymised MoHRE records in a pilot. Protected attributes (nationality, gender, religion) are never used as features.

## 5 · Run it locally

Requires **Node.js 18+**.

```bash
git clone https://github.com/RithikhC/hah26-side_quest.git
cd hah26-side_quest
npm install
npm run dev          # → http://localhost:5173
```

| Command | What it does |
|---|---|
| `npm test` | Runs the 20 legal-engine & guardrail unit tests |
| `npm run ml` | Regenerates the synthetic datasets and retrains/evaluates both models (~2 min) → `src/models/*.json`, `ml/metrics.json` |
| `npm run build` | Type-checks and builds the static site into `dist/` |
| `npm run preview` | Serves the production build |

The trained models ship in `src/models/`, so `npm run ml` is optional.

### 2-minute demo script
1. **Queue:** 8 complaints, AI-triaged by SLA urgency, worker vulnerability and escalation risk.
2. Open **Arjun Menon vs Falcon Ridge** → **AI intake**: highlighted entities and classifier evidence, reconciliation table, and a worker-protection alert for leave encashment.
3. **Entitlements:** AED 39,226 line by line with articles, WPS heat-strip (Sep partial, Oct missed), MoHRE jurisdiction gate.
4. **Risk:** worker 99% / employer 19% at full payout → only 19% mutual. Driver explanation, frontier chart, similar cases.
5. **Decide:** AI recommends **B (86%, AED 33,765, 65% acceptance, cash in ~7 days vs ~74 days)**. Tick review → Approve.
6. **Settlement:** bilingual agreement, Arabic worker notice, audit trail with SHA-256 seal. Print to PDF.
7. Show the Arabic case **Mohammed Rafiq** (claims detected from Arabic text, gratuity flagged as unclaimed) and the **Model card**.

## 6 · Datasets, models & libraries (credits)

- **Datasets:** synthetic, generated by [`ml/generate.ts`](ml/generate.ts) (seeded and reproducible): `data/historical_cases.csv` (6,000 conciliation outcomes) and `data/complaints.jsonl` (3,500 EN/AR complaints). No real personal data is used.
- **Legal sources:** UAE Federal Decree-Law No. 33 of 2021 on the Regulation of Labour Relations and its Executive Regulations (Cabinet Resolution No. 1 of 2022); Federal Decree-Law No. 9 of 2024 (Art. 54 amendment). Public information on the UAE Wage Protection System.
- **Models:** our own implementations, trained from scratch in TypeScript (no pretrained weights): TF-IDF + logistic regression, dual-party logistic model (Adam optimiser), k-NN.
- **Libraries:** [React](https://react.dev) (MIT), [Vite](https://vitejs.dev) (MIT), [TypeScript](https://www.typescriptlang.org) (Apache-2.0), [Vitest](https://vitest.dev) (MIT), [tsx](https://github.com/privatenumber/tsx) (MIT). Fonts: Inter, Space Grotesk, JetBrains Mono, IBM Plex Sans Arabic (Google Fonts, OFL).
- **AI assistance:** parts of the code and documentation were written with Claude (Anthropic) as a coding assistant.

## 7 · Team

| Member | Role |
|---|---|
| Rithikh Chandran | Team lead · product & pitch |
| Tejaswini Rammohan | ML & data |
| Chrislyn Ann | Frontend & UX |
| Hania Faizal | Legal research & testing |

## 8 · Repository layout

```
├── src/            React app, legal engine, decision engine, in-browser AI, trained models (JSON)
├── ml/             data generator, training & evaluation scripts, metrics.json
├── data/           synthetic datasets (CSV / JSONL)
├── tests/          Vitest unit tests for the legal engine & guardrails
├── pitch/          pitch deck (PDF + HTML source)
└── docs/           screenshots
```
