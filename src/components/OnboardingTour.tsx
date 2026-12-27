import React, { useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Compass,
  Layers,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  X,
} from 'lucide-react';
import { AgentVisualGlyph } from './ui/DataTag';

interface OnboardingTourProps {
  open: boolean;
  onClose: () => void;
  onLaunchPlanner: () => void;
}

const STEPS = [
  {
    title: 'Welcome to Spend It Right',
    subtitle: 'AI-native creator campaign planning, built around decisions — not filter tables.',
    icon: Compass,
    accentBg: 'bg-[#F2EBF7] text-[#805CB8] border border-[#E3D8EB]',
    body: 'Instead of exporting spreadsheets and guessing who might perform, describe your campaign goal and budget in plain language. The platform coordinates three specialist agents into one transparent spending plan.',
    detail:
      'Preview uses clearly labelled Demo Mode data (anonymized Creator_01–08, simulated INR fees, and illustrative intervals). Real trained-model metrics connect once your Colab ML pipeline exports an evaluated artifact.',
  },
  {
    title: 'Three Specialist Agents, One Answer',
    subtitle: 'Trend Scout, Influencer Intel, and Campaign Auditor work together.',
    icon: Layers,
    accentBg: 'bg-[#FDF0F7] text-[#B84C88] border border-[#F3CBE0]',
    body: 'Trend Scout tracks topic momentum over time. Influencer Intel estimates next-post performance with low-to-high uncertainty bounds. Campaign Auditor flags unusual metric patterns neutrally — never making unfounded accusations.',
    detail:
      'When two agents disagree — for example, a creator riding a fast-rising topic with unusual historical spikes — the central Decision Engine surfaces the trade-off and adjusts spend or holds the creator for human review.',
    showAgents: true,
  },
  {
    title: 'Start From a Goal, Not a Search Form',
    subtitle: 'Natural-language brief to budget allocation in seconds.',
    icon: TrendingUp,
    accentBg: 'bg-[#F2EBF7] text-[#805CB8] border border-[#D9C6F2]',
    body: 'Type something like: "I have ₹10 lakh for a sunscreen campaign targeting college students in Delhi. Prioritize engagement and brand safety." The app extracts structured constraints and immediately drafts a balanced plan.',
    detail:
      'Where a server-side language model is active, it only parses constraints and explains verified outputs — it never invents engagement numbers or prices.',
  },
  {
    title: 'Challenge and Adapt the Plan',
    subtitle: 'Push back in plain language and watch allocations recalculate live.',
    icon: ShieldCheck,
    accentBg: 'bg-[#FCF0EC] text-[#A4513C] border border-[#F3CFC4]',
    body: 'Ask "Why not Creator_04?", say "Reduce the budget to ₹6 lakh", or request "Remove creators with unresolved brand-safety concerns." Every plan update preserves version history, trade-offs, and uncertainty intervals.',
    detail:
      'You stay in full control: inspect the 3D Agent Orbit, compare the 3D Budget Landscape against its 2D fallback, review CSV import mapping, and verify all disclosures before approving spend.',
  },
  {
    title: 'Ready to Explore Your Workspace',
    subtitle: 'You can replay this guide anytime from Workspace Settings.',
    icon: UserCheck,
    accentBg: 'bg-[#DDEDE5] text-[#245C44] border border-[#C6DFD2]',
    body: 'Head into the Campaign Planner to test a real brief, switch between 3D spatial views and 2D analytical charts, or explore each specialist agent individually.',
    detail:
      'No external database connection or API key is required to test the full Demo Mode workflow right now.',
  },
];

export const OnboardingTour: React.FC<OnboardingTourProps> = ({
  open,
  onClose,
  onLaunchPlanner,
}) => {
  const [stepIndex, setStepIndex] = useState(0);
  const current = STEPS[stepIndex];
  const Icon = current.icon;
  const isLast = stepIndex === STEPS.length - 1;

  const handleFinish = () => {
    setStepIndex(0);
    onClose();
    onLaunchPlanner();
  };

  const handleDismiss = () => {
    setStepIndex(0);
    onClose();
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#321B48]/28 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="onboarding-title"
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.96, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 12 }}
            transition={{ duration: 0.26, ease: [0.16, 1, 0.3, 1] }}
            className="relative w-full max-w-xl rounded-[26px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 shadow-[0_24px_60px_-20px_rgba(50,27,72,0.24)] sm:p-8"
          >
            <button
              type="button"
              onClick={handleDismiss}
              aria-label="Close onboarding tour"
              className="absolute top-5 right-5 rounded-full p-2 text-[#71677A] transition-colors hover:bg-[#E9DDF1] hover:text-[#321B48]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="mb-6 flex items-center gap-3">
              <div className={`flex h-11 w-11 items-center justify-center rounded-2xl ${current.accentBg}`}>
                <Icon className="h-5 w-5" />
              </div>
              <div className="text-xs font-medium text-[#71677A]">
                Step {stepIndex + 1} of {STEPS.length} · Guided walkthrough
              </div>
            </div>

            <AnimatePresence mode="wait">
              <motion.div
                key={stepIndex}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.2 }}
              >
                <h2
                  id="onboarding-title"
                  className="font-display text-2xl font-bold tracking-tight text-[#321B48]"
                >
                  {current.title}
                </h2>
                <p className="mt-1.5 text-sm font-medium text-[#805CB8]">{current.subtitle}</p>
                <p className="mt-4 text-[15px] leading-relaxed text-[#71677A]">{current.body}</p>

                {current.showAgents && (
                  <div className="mt-4 grid grid-cols-3 gap-2.5">
                    <div className="flex flex-col items-center rounded-2xl border border-[#E3D8EB] bg-[#F7F0F7] px-2.5 py-3 text-center">
                      <AgentVisualGlyph agent="trend" size={38} />
                      <span className="mt-2 text-xs font-semibold text-[#321B48]">Trend Scout</span>
                      <span className="text-[10px] text-[#71677A]">Topic momentum</span>
                    </div>
                    <div className="flex flex-col items-center rounded-2xl border border-[#F3CBE0] bg-[#FDF0F7] px-2.5 py-3 text-center">
                      <AgentVisualGlyph agent="intel" size={38} />
                      <span className="mt-2 text-xs font-semibold text-[#321B48]">Influencer Intel</span>
                      <span className="text-[10px] text-[#71677A]">80% forecasts</span>
                    </div>
                    <div className="flex flex-col items-center rounded-2xl border border-[#F3CFC4] bg-[#FCF0EC] px-2.5 py-3 text-center">
                      <AgentVisualGlyph agent="auditor" size={38} />
                      <span className="mt-2 text-xs font-semibold text-[#321B48]">Campaign Auditor</span>
                      <span className="text-[10px] text-[#71677A]">Neutral review</span>
                    </div>
                  </div>
                )}

                <div className="mt-5 rounded-2xl border border-[#E3D8EB] bg-[#F2EBF7]/75 px-4 py-3 text-xs leading-relaxed text-[#71677A]">
                  {current.detail}
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Step progress bars */}
            <div className="mt-6 flex items-center gap-2">
              {STEPS.map((_, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setStepIndex(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className={`h-1.5 flex-1 rounded-full transition-colors ${
                    idx <= stepIndex
                      ? idx === 1
                        ? 'bg-[#EFA5CB]'
                        : idx === 3
                        ? 'bg-[#F2B7A7]'
                        : 'bg-[#B99AE9]'
                      : 'bg-[#E9DDF1]'
                  }`}
                />
              ))}
            </div>

            <div className="mt-6 flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleDismiss}
                className="text-sm font-medium text-[#71677A] transition-colors hover:text-[#321B48]"
              >
                Skip tour
              </button>

              <div className="flex items-center gap-2.5">
                {stepIndex > 0 && (
                  <button
                    type="button"
                    onClick={() => setStepIndex((s) => Math.max(0, s - 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] px-4 py-2 text-sm font-medium text-[#321B48] transition-colors hover:bg-[#E9DDF1] whitespace-nowrap shrink-0"
                  >
                    <ArrowLeft className="h-4 w-4" />
                    Back
                  </button>
                )}

                {isLast ? (
                  <button
                    type="button"
                    onClick={handleFinish}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#321B48] px-5 py-2.5 text-sm font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] transition-colors hover:bg-[#261238] whitespace-nowrap shrink-0"
                  >
                    Start exploring
                    <ArrowRight className="h-4 w-4" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setStepIndex((s) => Math.min(STEPS.length - 1, s + 1))}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#321B48] px-5 py-2.5 text-sm font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] transition-colors hover:bg-[#261238] whitespace-nowrap shrink-0"
                  >
                    Next
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
