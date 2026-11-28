> **Design-Referenz für den optionalen React-Entwicklungszweig.** Der lauffähige lokale Browser-Beobachter liegt in `dashboard/`; beide Ansichten werden derzeit nicht als pixelgleich behauptet.

{
  "design_personality": {
    "north_star": "Bestehende RimWorld/Sims-Observer-Dashboard-Ästhetik beibehalten: warm-dunkle Panels, amber Akzente, monospace Eyebrows/Chips, hohe Informationsdichte, klare Provenienz (bestätigt/abgeleitet/unbekannt) und nachvollziehbare KI-Entscheidungen.",
    "do_not_redesign": [
      "Keine neue Farbwelt/kein Rebrand: vorhandene Tokens und Panel-Farben bleiben Grundlage.",
      "Keine transparenten Hintergründe für Content-Flächen (keine Glassmorphism-Flächen).",
      "Map/Canvas nicht neu gestalten; nur kleine Overlays/Indikatoren ergänzen.",
      "Animationen sparsam (Polling 350ms): nur kurze Hover/Press/Expand Transitions; keine dauerhaften großen Motion-Effekte."
    ],
    "layout_principles": [
      "Progressive Disclosure: erst Zusammenfassung (Gauges/Chips), dann Details via Accordion/Collapsible/Sheet.",
      "RimWorld-Logik: Gedanken/Traits/Incidents als kompakte Karten mit klarer +/- Wirkung und Dauer.",
      "Auditierbarkeit: jede KI-Aktion hat Zeit, Agent, Typ, Outcome, Kosten und expandierbare Rohdaten (JSON)."
    ]
  },

  "typography": {
    "fonts": {
      "ui": "Sora (bereits in index.css)",
      "mono": "IBM Plex Mono (bereits in App.css/index.css)"
    },
    "scale": {
      "h1": "text-4xl sm:text-5xl lg:text-6xl (nur Landing/Onboarding; im Dashboard selten)",
      "h2": "text-base md:text-lg (Inspector/Sheets Titel)",
      "body": "text-sm md:text-base (Dashboard-Text; bevorzugt text-[13px] bis text-[14px] in dichten Listen)",
      "small": "text-xs (Meta, Zeitstempel, Provenienz)",
      "eyebrow": "10.5px uppercase mono (bestehend: .eyebrow)"
    },
    "numbers": {
      "rule": "Tabular numbers überall für Zeit, Werte, Budgets: className=\"mono tabular-nums\" oder .mono (bestehend)."
    }
  },

  "color_system_extensions": {
    "note": "Bestehende CSS Vars NICHT ersetzen; nur ergänzen. Werte sind kompatibel mit warm-dunklem Theme und vorhandenen --amber/--panel/--line.",
    "css_custom_properties_to_add": {
      "location": "/app/frontend/src/App.css (:root) oder index.css :root (bevorzugt index.css für shadcn tokens)",
      "tokens": {
        "--mood-pos": "hsl(152 55% 52%)",
        "--mood-neg": "hsl(0 70% 60%)",
        "--mood-mid": "hsl(38 82% 60%)",
        "--thought-pos-bg": "hsl(152 55% 52% / .10)",
        "--thought-neg-bg": "hsl(0 70% 60% / .10)",
        "--thought-border": "hsl(222 14% 19%)",
        "--reflection": "hsl(205 75% 62%)",
        "--reflection-bg": "hsl(205 75% 62% / .10)",
        "--incident": "hsl(30 14% 58%)",
        "--incident-bg": "hsl(30 14% 58% / .10)",
        "--ai": "hsl(205 75% 62%)",
        "--ai-bg": "hsl(205 75% 62% / .08)",
        "--conversation": "hsl(38 82% 60%)",
        "--conversation-bg": "hsl(38 82% 60% / .08)",
        "--plan": "hsl(152 55% 52%)",
        "--plan-bg": "hsl(152 55% 52% / .08)",
        "--chip-bg": "hsl(222 24% 8%)",
        "--chip-hover": "hsl(31 11% 13%)"
      }
    },
    "semantic_usage": {
      "mood": {
        "positive": "--mood-pos",
        "neutral": "--mood-mid",
        "negative": "--mood-neg"
      },
      "categories": {
        "KI": "--ai",
        "Gespräche": "--conversation",
        "Chronik": "--incident",
        "Plan": "--plan",
        "Reflexion": "--reflection"
      }
    }
  },

  "components": {
    "component_path": {
      "tabs": "/app/frontend/src/components/ui/tabs.jsx",
      "sheet": "/app/frontend/src/components/ui/sheet.jsx",
      "dialog": "/app/frontend/src/components/ui/dialog.jsx",
      "accordion": "/app/frontend/src/components/ui/accordion.jsx",
      "collapsible": "/app/frontend/src/components/ui/collapsible.jsx",
      "scroll_area": "/app/frontend/src/components/ui/scroll-area.jsx",
      "progress": "/app/frontend/src/components/ui/progress.jsx",
      "slider": "/app/frontend/src/components/ui/slider.jsx",
      "badge": "/app/frontend/src/components/ui/badge.jsx",
      "tooltip": "/app/frontend/src/components/ui/tooltip.jsx",
      "popover": "/app/frontend/src/components/ui/popover.jsx",
      "table": "/app/frontend/src/components/ui/table.jsx",
      "separator": "/app/frontend/src/components/ui/separator.jsx",
      "avatar": "/app/frontend/src/components/ui/avatar.jsx",
      "button": "/app/frontend/src/components/ui/button.jsx",
      "switch": "/app/frontend/src/components/ui/switch.jsx",
      "select": "/app/frontend/src/components/ui/select.jsx",
      "input": "/app/frontend/src/components/ui/input.jsx",
      "textarea": "/app/frontend/src/components/ui/textarea.jsx",
      "sonner_toast": "/app/frontend/src/components/ui/sonner.jsx"
    },

    "inspector_innenleben_tab": {
      "placement": "Rechter Inspector: Tabs erweitern um Tab 'Innenleben' (neben bestehenden Tabs).",
      "layout": {
        "sections_order": [
          "Stimmung (Valenz -100..100) + Kurzlabel",
          "Gedanken (RimWorld-Liste)",
          "Eigenschaften (Traits Chips)",
          "Tagesplan (06:00–22:00 Timeline)",
          "Erinnerungsstrom (Memory Stream + Reflexionen)",
          "Beziehungen (Affinity Bars + Trend)"
        ],
        "spacing": "Nutze bestehende Inspector padding (14px 16px). Zwischen Sektionen: 14–18px; innerhalb Listen: 6px gap."
      },
      "mood_gauge": {
        "component": "Progress + custom marker",
        "spec": {
          "value": "valence -100..100 mapped to 0..100",
          "label": "mono small: 'Valenz' + numeric; daneben human label (zufrieden/angespannt/etc.)",
          "colors": "neg -> --mood-neg, mid -> --amber, pos -> --mood-pos",
          "tailwind": "rounded-md border border-[color:var(--line)] bg-[hsl(222_24%_8%)] p-3",
          "micro_interaction": "on hover show Tooltip with breakdown count (Gedanken + Traits modifiers)"
        },
        "data_testids": {
          "container": "resident-inner-life-mood",
          "value": "resident-inner-life-mood-value",
          "label": "resident-inner-life-mood-label"
        }
      },
      "thoughts_list": {
        "component": "Card-like list rows (custom divs) + optional Accordion for details",
        "row_spec": {
          "left": "+/- value chip (mono) colored pos/neg",
          "main": "Gedanke Titel (13px semibold) + source/provenance dot",
          "right": "Restdauer (mono, e.g. '2.4h')",
          "background": "pos uses --thought-pos-bg, neg uses --thought-neg-bg, neutral uses panel-2",
          "border": "1px solid var(--line); hover border-color amber/ai depending on provenance"
        },
        "sorting": "Default: strongest absolute impact first; secondary: shortest remaining duration.",
        "empty_state": "Text: 'Keine aktiven Gedanken.' + hint 'Warte auf Beobachtungen/Reflexionen'.",
        "data_testids": {
          "list": "resident-inner-life-thoughts-list",
          "row": "resident-inner-life-thought-row"
        }
      },
      "traits_chips": {
        "component": "Badge (shadcn) but styled to match existing .dim/.prov chips",
        "spec": {
          "variants": [
            "neutral (default)",
            "positive (green outline)",
            "negative (red outline)",
            "social (info outline)"
          ],
          "tailwind": "text-[11px] mono tracking-wide border border-[color:var(--line)] bg-[hsl(222_20%_12%)] text-[hsl(40_18%_78%)] rounded-[6px] px-2 py-0.5"
        },
        "data_testids": {
          "wrap": "resident-inner-life-traits",
          "chip": "resident-inner-life-trait-chip"
        }
      },
      "todays_plan_timeline": {
        "component": "Custom timeline grid (no heavy libs)",
        "spec": {
          "hours": "06:00–22:00 in 30min blocks (32 slots) OR 60min blocks (16 slots) depending on density; mobile uses 60min.",
          "row": "Each block is a pill segment with status color",
          "statuses": {
            "done": "bg-[hsl(152_55%_52%_/_.14)] border-[hsl(152_55%_52%_/_.35)] text-[hsl(152_55%_52%)]",
            "active": "bg-[hsl(38_82%_60%_/_.18)] border-[hsl(38_82%_60%_/_.55)] text-[hsl(38_82%_60%)] shadow-[0_0_0_1px_hsl(38_82%_60%_/_.25)]",
            "upcoming": "bg-[hsl(222_24%_8%)] border-[color:var(--line)] text-foreground",
            "skipped": "bg-[hsl(0_70%_60%_/_.10)] border-[hsl(0_70%_60%_/_.35)] text-[hsl(0_70%_60%)]"
          },
          "interaction": "Hover shows Tooltip with task name + rationale (if AI planned) + provenance.",
          "performance": "Render as simple div grid; avoid per-block animations; only hover transitions."
        },
        "data_testids": {
          "timeline": "resident-inner-life-plan-timeline",
          "block": "resident-inner-life-plan-block"
        }
      },
      "memory_stream": {
        "component": "ScrollArea + list rows; reflections highlighted",
        "row_spec": {
          "meta": "time (mono) + importance dots (1-10) + provenance",
          "title": "short observation summary",
          "reflection": "if type=REFLECTION: left border 2px solid --reflection + subtle bg --reflection-bg",
          "importance": "dots are 2px/3px squares (like .cat-dot) to match existing language"
        },
        "filters": "Chips: Alle / Beobachtungen / Reflexionen / Pläne (reuse .btn-chip style)",
        "data_testids": {
          "stream": "resident-inner-life-memory-stream",
          "entry": "resident-inner-life-memory-entry",
          "filter": "resident-inner-life-memory-filter"
        }
      },
      "relationships_list": {
        "component": "Custom rows + Progress bar",
        "spec": {
          "left": "Avatar + Name",
          "middle": "Affinity bar (-100..100 mapped) with center marker",
          "right": "trend arrow (lucide) + last interaction stamp",
          "colors": "positive green, negative red, neutral amber",
          "interaction": "Click row opens mini history popover (last 5 interactions)"
        },
        "data_testids": {
          "list": "resident-inner-life-relationships",
          "row": "resident-inner-life-relationship-row"
        }
      }
    },

    "global_ki_mind_panel": {
      "entrypoint": "TopBar: neuer Ghost-Button 'KI' (Brain icon) öffnet Sheet von rechts.",
      "component": "Sheet (shadcn) + Tabs inside",
      "tabs": [
        "Status",
        "Trace",
        "Einstellungen (nur Operator)"
      ],
      "status_tab": {
        "provider_status": {
          "ui": "Status-pill (bestehend) + provider chip",
          "fields": [
            "Provider: Auto/Gemini/Emergent/Aus",
            "Model: gemini-...",
            "Fallback: regelbasiert (wenn Budget leer/offline)",
            "Letzter Call: Zeit + Dauer"
          ],
          "data_testids": {
            "provider": "ai-panel-provider-status",
            "model": "ai-panel-model-name",
            "fallback": "ai-panel-fallback-indicator"
          }
        },
        "daily_budget_gauge": {
          "ui": "Progress + mono numbers",
          "spec": "Used/Limit + Tokens + Kostenschätzung (EUR) in 2-column grid",
          "data_testids": {
            "gauge": "ai-panel-daily-budget-gauge",
            "used": "ai-panel-daily-budget-used",
            "limit": "ai-panel-daily-budget-limit"
          }
        }
      },
      "trace_tab": {
        "ui": "Table (shadcn) on desktop; stacked cards on mobile",
        "columns": [
          "Zeit",
          "Bewohner",
          "Typ (PLAN/REFLECTION/CONVERSATION/INTENTION/INCIDENT)",
          "Outcome (ACCEPTED/REJECTED)",
          "Kosten (tokens/€)",
          "Expand"
        ],
        "expand": "Accordion/Collapsible row reveals: prompt summary (not full prompt by default), response JSON (monospace digest-box style), tool errors.",
        "badges": {
          "type_color": {
            "PLAN": "--plan",
            "REFLECTION": "--reflection",
            "CONVERSATION": "--conversation",
            "INCIDENT": "--incident"
          },
          "outcome": {
            "ACCEPTED": "--ok",
            "REJECTED": "--bad"
          }
        },
        "data_testids": {
          "list": "ai-panel-trace-list",
          "row": "ai-panel-trace-row",
          "expand": "ai-panel-trace-expand",
          "json": "ai-panel-trace-json"
        }
      },
      "settings_tab_operator_only": {
        "visibility": "Nur wenn operator mode aktiv (bestehend: .shell.is-operator).",
        "controls": [
          "Provider Select (Auto/Gemini/Emergent/Aus)",
          "Budget Slider (EUR/Tag oder Tokens/Tag)",
          "Switch: Trace speichern",
          "Switch: Prompt-Details anzeigen (warn: sensitive)"
        ],
        "components": [
          "Select",
          "Slider",
          "Switch"
        ],
        "data_testids": {
          "provider_select": "ai-settings-provider-select",
          "budget_slider": "ai-settings-budget-slider",
          "save_trace_switch": "ai-settings-save-trace-switch"
        }
      }
    },

    "gespraeche_feed": {
      "placement": "Entweder eigener Inspector-Tab 'Gespräche' oder zentraler Feed via Sheet/Drawer; minimal-invasiv: eigener Tab im Inspector wenn Bewohner selektiert, plus globale Ansicht über Ribbon Filter.",
      "card_spec": {
        "header": "Zeit + Ort (mono) + cat-tag 'Gespräch'",
        "body": "Alternierende Sprechzeilen: links/rechts alignment, jeweils Avatar + Name + Text bubble (solid panel-2, border line)",
        "footer": "Relationship delta chip: '+2 Sympathie' (green) oder '-3' (red)"
      },
      "micro_interaction": "Hover on line shows provenance + which memory ids referenced (if available) in Tooltip.",
      "data_testids": {
        "feed": "conversations-feed",
        "card": "conversations-card",
        "line": "conversations-line"
      }
    },

    "chronik_storyteller_incidents": {
      "placement": "Inspector Tab 'Chronik' (global) oder Ribbon filter 'Chronik' + detail in Inspector.",
      "incident_card": {
        "label": "Eyebrow: 'Erzähler-Ereignis' (mono uppercase) + icon",
        "title": "Incident name",
        "effects": "List affected residents with mood delta chips",
        "disclaimer": "Small muted text: 'Keine Weltressourcen verändert.'"
      },
      "data_testids": {
        "list": "chronicle-incident-list",
        "card": "chronicle-incident-card"
      }
    },

    "event_ribbon_integration": {
      "filters": {
        "ui": "Reuse existing .ribbon-filters buttons; add chips: Alle/Welt/KI/Gespräche/Chronik",
        "colors": "Active uses amber (existing). Category dot uses per-category token (ai/conversation/incident).",
        "data_testids": {
          "filters": "event-ribbon-filters",
          "filter_chip": "event-ribbon-filter-chip"
        }
      },
      "inline_markers": {
        "ai_decision": "Small brain icon (lucide) + cat-tag 'KI'",
        "conversation": "cat-tag 'Gespräch'",
        "chronicle": "cat-tag 'Chronik'",
        "spec": "Keep row height; icons 14px; no extra animations."
      }
    },

    "map_overlays": {
      "conversation_bubble": {
        "spec": "Small speech bubble indicator above resident sprite when in conversation. Use simple SVG/Canvas overlay; color uses --conversation; outline 1px dark.",
        "performance": "No CSS animations; optional subtle pulse only when reduce-motion not set and only for active conversation start (max 1.2s).",
        "data_testids": {
          "bubble": "map-conversation-indicator"
        }
      },
      "mood_tint_dot_in_rail": {
        "spec": "Add second tiny dot next to resident-dot or ring around portrait: green/amber/red based on mood band.",
        "data_testids": {
          "dot": "resident-mood-dot"
        }
      }
    }
  },

  "layout_grid_and_responsiveness": {
    "respect_existing_breakpoints": [
      "<=1279px: inspector becomes slide-in panel",
      "<=767px: inspector becomes bottom sheet"
    ],
    "new_panels_rules": [
      "KI Mind Panel uses Sheet from right on desktop; on mobile use Drawer from bottom (shadcn drawer.jsx) if already used; otherwise Sheet with side='bottom'.",
      "Tables collapse to stacked cards under 768px.",
      "Avoid horizontal scroll inside Inspector; use ScrollArea for long lists."
    ]
  },

  "motion_micro_interactions": {
    "allowed": [
      "Hover: background-color/border-color changes (200ms)",
      "Press: transform scale(0.98) on primary buttons only",
      "Expand/collapse: height/opacity via shadcn Collapsible/Accordion (keep duration <= 220ms)",
      "Entry: reuse existing 'rise' animation for newly rendered list items (already in App.css)"
    ],
    "avoid": [
      "No infinite shimmer/skeleton on frequently updating areas",
      "No parallax",
      "No transition: all"
    ],
    "reduce_motion": "Respect existing .reduce-motion class: ensure any new animations are disabled under it."
  },

  "accessibility": {
    "keyboard": [
      "All new buttons/filters/rows must be focusable and show focus-visible outline (existing rule).",
      "Accordion/Collapsible triggers must be buttons with aria-expanded."
    ],
    "contrast": [
      "Use muted-foreground only for meta; never for primary values.",
      "Red/green states must also include icon/label (not color-only)."
    ],
    "screen_reader": [
      "Provide aria-label for icon-only buttons (e.g., KI panel open).",
      "For mood gauge include sr-only text with numeric value and label."
    ]
  },

  "libraries": {
    "required": [],
    "optional": [
      {
        "name": "recharts",
        "why": "Optional for budget history sparkline or mood trend mini-chart; keep minimal to avoid perf issues.",
        "install": "npm i recharts",
        "usage_note": "Only render charts when panel is visible; memoize data; disable animations (isAnimationActive={false})."
      }
    ]
  },

  "image_urls": {
    "note": "Keine externen Bilder nötig; UI ist system-/simulationsgetrieben. Icons via lucide-react."
  },

  "instructions_to_main_agent": [
    "Erweitere bestehende CSS/Classes statt neue Design-Systeme einzuführen. Nutze vorhandene .btn-chip/.prov/.dim/.trace/.ribbon-* Patterns.",
    "Neue UI in React .js Dateien bauen (kein TSX).",
    "Für neue Panels: shadcn Sheet/Tabs/ScrollArea/Accordion verwenden; keine nativen HTML dropdown/calendar/toast Komponenten.",
    "Alle interaktiven Elemente und kritischen Info-Outputs mit data-testid (kebab-case) versehen.",
    "Polling 350ms: vermeide re-render heavy components; nutze React.memo, useMemo, virtualization nur falls nötig. Keine dauerhaften Animationen.",
    "KI Trace: standardmäßig nur Zusammenfassung anzeigen; Roh-JSON erst nach Expand (Performance + Sicherheit).",
    "EventRibbon Filter: implementiere als reine UI-Filterung (client-side) ohne zusätzliche Polling-Last.",
    "Map overlays: implementiere als lightweight overlay layer; keine DOM-heavy tooltips pro tile."
  ],

  "general_ui_ux_design_guidelines_appendix": "<General UI UX Design Guidelines>  \n    - You must **not** apply universal transition. Eg: `transition: all`. This results in breaking transforms. Always add transitions for specific interactive elements like button, input excluding transforms\n    - You must **not** center align the app container, ie do not add `.App { text-align: center; }` in the css file. This disrupts the human natural reading flow of text\n   - NEVER: use AI assistant Emoji characters like`🤖🧠💭💡🔮🎯📚🎭🎬🎪🎉🎊🎁🎀🎂🍰🎈🎨🎰💰💵💳🏦💎🪙💸🤑📊📈📉💹🔢🏆🥇 etc for icons. Always use **FontAwesome cdn** or **lucid-react** library already installed in the package.json\n\n **GRADIENT RESTRICTION RULE**\nNEVER use dark/saturated gradient combos (e.g., purple/pink) on any UI element.  Prohibited gradients: blue-500 to purple 600, purple 500 to pink-500, green-500 to blue-500, red to pink etc\nNEVER use dark gradients for logo, testimonial, footer etc\nNEVER let gradients cover more than 20% of the viewport.\nNEVER apply gradients to text-heavy content or reading areas.\nNEVER use gradients on small UI elements (<100px width).\nNEVER stack multiple gradient layers in the same viewport.\n\n**ENFORCEMENT RULE:**\n    • Id gradient area exceeds 20% of viewport OR affects readability, **THEN** use solid colors\n\n**How and where to use:**\n   • Section backgrounds (not content backgrounds)\n   • Hero section header content. Eg: dark to light to dark color\n   • Decorative overlays and accent elements only\n   • Hero section with 2-3 mild color\n   • Gradients creation can be done for any angle say horizontal, vertical or diagonal\n\n- For AI chat, voice application, **do not use purple color. Use color like light green, ocean blue, peach orange etc**\n\n</Font Guidelines>\n\n- Every interaction needs micro-animations - hover states, transitions, parallax effects, and entrance animations. Static = dead. \n   \n- Use 2-3x more spacing than feels comfortable. Cramped designs look cheap.\n\n- Subtle grain textures, noise overlays, custom cursors, selection states, and loading animations: separates good from extraordinary.\n   \n- Before generating UI, infer the visual style from the problem statement (palette, contrast, mood, motion) and immediately instantiate it by setting global design tokens (primary, secondary/accent, background, foreground, ring, state colors), rather than relying on any library defaults. Don't make the background dark as a default step, always understand problem first and define colors accordingly\n    Eg: - if it implies playful/energetic, choose a colorful scheme\n           - if it implies monochrome/minimal, choose a black–white/neutral scheme\n\n**Component Reuse:**\n\t- Prioritize using pre-existing components from src/components/ui when applicable\n\t- Create new components that match the style and conventions of existing components when needed\n\t- Examine existing components to understand the project's component patterns before creating new ones\n\n**IMPORTANT**: Do not use HTML based component like dropdown, calendar, toast etc. You **MUST** always use `/app/frontend/src/components/ui/ ` only as a primary components as these are modern and stylish component\n\n**Best Practices:**\n\t- Use Shadcn/UI as the primary component library for consistency and accessibility\n\t- Import path: ./components/[component-name]\n\n**Export Conventions:**\n\t- Components MUST use named exports (export const ComponentName = ...)\n\t- Pages MUST use default exports (export default function PageName() {...})\n\n**Toasts:**\n  - Use `sonner` for toasts\"\n  - Sonner component are located in `/app/src/components/ui/sonner.tsx`\n\nUse 2–4 color gradients, subtle textures/noise overlays, or CSS-based noise to avoid flat visuals.\n</General UI UX Design Guidelines>"
}
