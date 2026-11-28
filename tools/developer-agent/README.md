# AI Living World · Selbstadaptierender Entwicklungsagent (Agent Patch)

Ein modularer, eigenständiger Entwicklungsagent für **AI Living World**, basierend auf der **Radium Cloud API** (`tycho-1.0`, `clarke-1.0`, `hal-1.0`).

Diese CLI ist der Entwicklungsmodus für Git-Checkouts. Die Simulation startet über [Radium_Starten.command](../../Radium_Starten.command) und nutzt dieselbe Radium-Verbindung für die Bewohnerentscheidungen. [Startanleitung für die Simulation](../../README.md#radium-in-der-simulation-starten)

---

## Kernfunktionen

1. **Selbstadaptierende Projekt-Erkennung (`discovery.mjs`)**:
   - Liest die Modulgrenzen, Vertragsversionen, Testbefehle und offenen Prüfpunkte aus dem installierten Projekt.

2. **API-Kostenkontrolle mit Vorab-Budgetreservierung (`cost-manager.mjs`)**:
   - **Hard-Cap**: Maximal **2.00 USD** Anfangsbudget für den Testzyklus.
   - **Ticket-basierte Reservierung**: Vor jedem Modellaufruf wird der Worst-Case-Preis (Input + max. Output + 30 % Reservefaktor) reserviert.
   - Bei unzureichendem Restbudget blockiert der Agent externe Anfragen sofort fail-closed (`BUDGET_EXCEEDED`).
   - Präzise Mikro-Dollar-Abrechnung und Erfassung von Erfolgs-/Fehlerquoten pro Modell.

3. **Dynamisches Model-Routing (`model-router.mjs`)**:
   - Keine starre Kaskade, sondern dynamische Bewertung nach Task-Attributen:
     - Schwierigkeit & Reasoning-Bedarf
     - Token-Kosten (Input/Output/Cache)
     - Bisherige empirische Erfolgsquoten
     - Restbudget
   - **Lokaler Vorrang**: Deterministisch lösbare Aufgaben werden ohne API-Aufruf für 0.00 USD gelöst.
   - **Modell-Tarife (Radium Cloud)**:
     - `tycho-1.0`: \$0.10 In / \$0.02 Cached / \$1.50 Out pro 1M Tokens (einfache Tasks, Syntax, Triage)
     - `clarke-1.0`: \$0.75 In / \$0.075 Cached / \$4.50 Out pro 1M Tokens (Standard-Coding, Refactoring)
     - `hal-1.0`: \$2.00 In / \$0.20 Cached / \$10.00 Out pro 1M Tokens (High-Stakes Reasoning)

4. **Isolierter Git-Worktree Patch-Engine (`patch-engine.mjs`)**:
   - Keine direkten Schreibzugriffe auf `main`.
   - Automatisches Erstellen eines isolierten Worktrees unter `.alw-worktrees/<task-id>` auf dem Branch `agent-patch/<task-id>`.
   - Bei Verifikations-Fehlern: Automatisches `discard()` und Löschen des Branches.
   - Bei Erfolg: Änderungen verbleiben auf dem Branch zur manuellen Freigabe durch den Entwickler.

5. **Sicherheits-Guardrails & Zero-Leakage (`config.mjs`)**:
   - Whitelist erlaubter Befehle (`node`, `git`, architecture checkers).
   - Pfad-Traversierungs-Schutz (`..` und absolute Pfade außerhalb des Repos werden abgewiesen).
   - Regex-Redaktion sensibler Muster (`sk_*`, `RADIUM_API_KEY`, Bearer-Tokens) vor jeder Datenübertragung.
   - API-Key wird ausschließlich aus `.env.local` oder `process.env.RADIUM_API_KEY` geladen (niemals im Repo committet).

6. **Startmodi**
   - Die Entwicklungs-CLI erstellt einen Vorschlag im Git-Worktree.
   - `radium-simulation.mjs` handelt beim Radium-Start den Bewohnervertrag mit dem Host aus und liefert Modellausgaben an den vorhandenen Mind.

---

## Befehle & Verwendung

### 1. Testsuite des Agenten ausführen
```bash
node --test tools/developer-agent/agent.test.mjs
```

### 2. Trockenlauf (Dry-Run: Discovery & Routing ohne Änderungen)
```bash
node tools/developer-agent/cli.mjs --dry-run
```

### 3. Vollständigen Entwicklungszyklus starten
```bash
node tools/developer-agent/cli.mjs --budget 2.00
```

### 4. Architekturprüfung des Gesamtsystems
```bash
node tools/check-architecture.mjs
```

---

## Modulübersicht

| Datei | Verantwortlichkeit |
| --- | --- |
| `config.mjs` | Tarife, Budgets, Sicherheit, Whitelists, Redaktion |
| `cost-manager.mjs` | Budgetreservierung, Abrechnung, Hard-Cap (\$2.00) |
| `discovery.mjs` | Automatische Analyse der Projektstruktur |
| `radium-client.mjs` | Anthropic-kompatible REST-Schnittstelle zu Radium Cloud |
| `model-router.mjs` | Dynamische Modellauswahl (Local / Tycho / Clarke / Hal) |
| `patch-engine.mjs` | Git-Worktree-Isolation und Branch-Management |
| `verifier.mjs` | Ausführung von Architektur-, Build- und Unit-Tests |
| `agent.mjs` | Orchestrierung des Entwicklungszyklus |
| `cli.mjs` | CLI-Einstiegspunkt für Entwickler |
| `agent.test.mjs` | 22 Unit-Tests für alle Kernkomponenten |
