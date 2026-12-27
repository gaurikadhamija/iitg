import React, { useState } from 'react';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  CheckCircle2,
  Eye,
  Menu,
  X,
} from 'lucide-react';
import { AuthSession, PublicPage, UserRole } from '../types';
import { fastApiClient, isExternalBackendConfigured } from '../services/apiClient';
import { AgentVisualGlyph, ProvenanceNotice } from '../components/ui/DataTag';

interface PublicSiteProps {
  page: PublicPage;
  onNavigate: (page: PublicPage) => void;
  onEnterDemo: (role?: UserRole, initialGoal?: string) => void;
  onLoginSuccess: (session: AuthSession) => void;
}

const HERO_IMG = '/src/assets/images/hero_campaign_studio_1798358980661.jpg';
const GLASS_IMG = '/src/assets/images/editorial_glass_layers_1798358983039.jpg';
const SUNSCREEN_IMG = '/src/assets/images/campaign_sunscreen_editorial_1798358981262.jpg';

export const PublicSite: React.FC<PublicSiteProps> = ({
  page,
  onNavigate,
  onEnterDemo,
  onLoginSuccess,
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [quickGoal, setQuickGoal] = useState(
    'I have ₹10 lakh for a sunscreen campaign targeting college students in Delhi. Prioritize engagement and brand safety.'
  );

  // Auth form states
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [signupName, setSignupName] = useState('');
  const [signupEmail, setSignupEmail] = useState('');
  const [signupPassword, setSignupPassword] = useState('');
  const [signupRole, setSignupRole] = useState<UserRole>('brand');
  const [workspaceName, setWorkspaceName] = useState('');
  const [roleField, setRoleField] = useState('');
  const [authError, setAuthError] = useState('');
  const [authNotice, setAuthNotice] = useState('');
  const [authLoading, setAuthLoading] = useState(false);

  const apiConnected = isExternalBackendConfigured();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    if (!apiConnected) {
      setAuthNotice(
        'No external FastAPI server is configured (VITE_API_BASE_URL is empty). Use "Enter Demo Workspace" below to explore the full interactive preview without a backend.'
      );
      return;
    }
    setAuthLoading(true);
    try {
      const session = await fastApiClient.login(loginEmail, loginPassword);
      onLoginSuccess(session);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Unable to sign in.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setAuthNotice('');
    if (!apiConnected) {
      setAuthNotice(
        'No external FastAPI server is configured in preview. Registration connects directly to your POST /users endpoint once VITE_API_BASE_URL is set. Use Demo Mode below to continue.'
      );
      return;
    }
    setAuthLoading(true);
    try {
      const payload = {
        name: signupName,
        email: signupEmail,
        password: signupPassword,
        role: signupRole,
        workspace_name: workspaceName,
        ...(signupRole === 'creator' ? { niche: roleField } : {}),
        ...(signupRole === 'brand' ? { brand_name: roleField } : {}),
        ...(signupRole === 'agency' ? { agency_name: roleField } : {}),
      };
      const res = await fastApiClient.register(payload);
      setAuthNotice(res.message || 'Registration successful! You can now sign in.');
      onNavigate('login');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Registration failed.');
    } finally {
      setAuthLoading(false);
    }
  };

  const navItems: Array<{ id: PublicPage; label: string }> = [
    { id: 'overview', label: 'Overview' },
    { id: 'features', label: 'Features' },
    { id: 'how-it-works', label: 'How It Works' },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      {/* Strict 3-zone top bar contract */}
      <header className="sticky top-0 z-30 border-b border-[#E3D8EB]/85 bg-[#FDFBFD]/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-5 py-4 sm:px-8">
          <button
            type="button"
            onClick={() => onNavigate('landing')}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#321B48] whitespace-nowrap shrink-0"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#B99AE9] via-[#EFA5CB] to-[#F2B7A7]" />
            Spend It Right
          </button>

          <nav className="hidden items-center gap-7 text-sm font-medium text-[#71677A] md:flex">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigate(item.id)}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#321B48] ${
                  page === item.id ? 'text-[#321B48] font-semibold' : ''
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => onEnterDemo('brand')}
              className="transition-colors whitespace-nowrap shrink-0 hover:text-[#321B48]"
            >
              Demo
            </button>
          </nav>

          <div className="hidden items-center md:flex shrink-0">
            <button
              type="button"
              onClick={() => onNavigate('login')}
              className="rounded-xl bg-[#321B48] px-4 py-2 text-sm font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] transition-colors hover:bg-[#261238] whitespace-nowrap shrink-0"
            >
              Sign in
            </button>
          </div>

          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label="Toggle navigation menu"
            className="rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] p-2 text-[#321B48] md:hidden"
          >
            {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileMenuOpen && (
          <div className="border-t border-[#E3D8EB] bg-[#FDFBFD] px-5 py-4 md:hidden">
            <div className="flex flex-col gap-3">
              {navItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    onNavigate(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className="text-left text-sm font-medium text-[#71677A] hover:text-[#321B48] py-1"
                >
                  {item.label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onEnterDemo('brand');
                }}
                className="text-left text-sm font-medium text-[#805CB8] py-1"
              >
                Explore demo
              </button>
              <button
                type="button"
                onClick={() => {
                  onNavigate('login');
                  setMobileMenuOpen(false);
                }}
                className="mt-1 rounded-xl bg-[#321B48] px-4 py-2.5 text-center text-sm font-semibold text-[#FDFBFD]"
              >
                Sign in
              </button>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">
        {page === 'landing' && (
          <div className="mx-auto max-w-6xl px-5 pt-10 pb-20 sm:px-8 lg:pt-14">
            {/* Hero Split — Balanced height */}
            <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-12">
              <motion.div
                initial={{ opacity: 0, y: 14 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="flex flex-col justify-center lg:col-span-6"
              >
                <p className="text-xs font-semibold tracking-wide text-[#805CB8]">
                  EnCode IIT Guwahati · Creator Campaign Intelligence
                </p>
                <h1 className="mt-3 font-display text-[clamp(2.25rem,4.4vw,3.65rem)] font-bold leading-[1.08] tracking-tight text-[#321B48]">
                  Plan creator spend with evidence, not spreadsheets.
                </h1>
                <p className="mt-5 max-w-xl text-[16px] leading-relaxed text-[#71677A]">
                  Describe your campaign goal and budget in a sentence. Three specialist agents coordinate trend forecasting, calibrated performance ranges, and neutral audit reviews into one plan you can question and adapt.
                </p>

                <div className="mt-8 flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => onEnterDemo('brand', quickGoal)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#321B48] px-6 py-3 text-sm font-semibold text-[#FDFBFD] shadow-[0_12px_28px_-10px_rgba(50,27,72,0.48)] transition-colors hover:bg-[#261238] whitespace-nowrap shrink-0"
                  >
                    Open demo workspace
                    <ArrowRight className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('how-it-works')}
                    className="text-sm font-semibold text-[#71677A] transition-colors hover:text-[#321B48] whitespace-nowrap shrink-0"
                  >
                    How it works
                  </button>
                </div>

                <p className="mt-5 text-xs text-[#71677A]">
                  Demo Mode uses anonymized creators (Creator_01–08) and simulated INR prices · No real handles exposed
                </p>
              </motion.div>

              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.55, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="lg:col-span-6"
              >
                <div className="relative h-full min-h-[300px] overflow-hidden rounded-[26px] border border-[#E3D8EB] bg-[#E9DDF1] shadow-[0_22px_54px_-22px_rgba(50,27,72,0.18)]">
                  <img
                    src={HERO_IMG}
                    alt="Layered translucent lavender glass sheets representing multi-agent campaign analysis"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                  <div className="absolute inset-x-4 bottom-4 rounded-2xl border border-[#FDFBFD]/80 bg-[#FDFBFD]/90 px-4 py-3.5 shadow-[0_10px_30px_-14px_rgba(50,27,72,0.16)] backdrop-blur-md">
                    <p className="text-xs font-semibold text-[#805CB8]">Example manager brief</p>
                    <p className="mt-1 text-sm font-medium text-[#321B48]">
                      “We have ₹10 lakh for a sunscreen launch targeting college students in Delhi.”
                    </p>
                  </div>
                </div>
              </motion.div>
            </div>

            {/* Interactive Goal Launcher directly below Hero */}
            <motion.section
              initial={{ opacity: 0, y: 14 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.25 }}
              transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
              className="mt-16 rounded-[26px] border border-[#E3D8EB] bg-[#FDFBFD] p-6 shadow-[0_10px_30px_-14px_rgba(50,27,72,0.1)] sm:p-8"
            >
              <div className="grid gap-6 lg:grid-cols-12 lg:items-center">
                <div className="lg:col-span-4">
                  <h2 className="font-display text-xl font-bold text-[#321B48]">
                    Start from a goal, not a filter form.
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#71677A]">
                    Edit this sample prompt and launch straight into the Campaign Planner to watch the three agents collaborate and resolve conflicts.
                  </p>
                </div>
                <div className="lg:col-span-8">
                  <label htmlFor="landing-goal" className="sr-only">
                    Campaign goal
                  </label>
                  <textarea
                    id="landing-goal"
                    rows={2}
                    value={quickGoal}
                    onChange={(e) => setQuickGoal(e.target.value)}
                    className="w-full resize-none rounded-2xl border border-[#E3D8EB] bg-[#F7F0F7] px-4 py-3.5 text-sm text-[#321B48] transition-colors focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                  />
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                    <span className="text-xs text-[#71677A]">
                      Runs server-side intent parsing when configured, or local rule parsing in Demo Mode.
                    </span>
                    <button
                      type="button"
                      onClick={() => onEnterDemo('brand', quickGoal)}
                      className="inline-flex items-center gap-2 rounded-xl bg-[#321B48] px-5 py-2.5 text-sm font-semibold text-[#FDFBFD] shadow-[0_8px_20px_-10px_rgba(50,27,72,0.42)] transition-colors hover:bg-[#261238] whitespace-nowrap shrink-0"
                    >
                      Generate demo plan
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Three Collaborating Agents — Asymmetric Editorial Rhythm */}
            <motion.section
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              className="mt-20"
            >
              <div className="max-w-2xl">
                <p className="text-xs font-semibold text-[#805CB8]">Unified intelligence</p>
                <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-[#321B48]">
                  Three specialist agents behind one clear decision.
                </h2>
                <p className="mt-3 text-[15px] leading-relaxed text-[#71677A]">
                  When agents disagree—such as a creator riding a growing topic while showing unusual historical spikes—Spend It Right explains the conflict and adjusts spend transparently.
                </p>
              </div>

              <div className="mt-10 grid gap-6 lg:grid-cols-12">
                <div className="rounded-[24px] border border-[#F3CBE0] bg-[#FDFBFD] p-7 shadow-[0_12px_32px_-16px_rgba(239,165,203,0.45)] lg:col-span-5">
                  <AgentVisualGlyph agent="intel" size={48} />
                  <p className="mt-5 text-[11px] font-semibold text-[#B84C88]">Primary ML engine</p>
                  <h3 className="mt-1 font-display text-xl font-bold text-[#321B48]">
                    01. Influencer Intel
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-[#71677A]">
                    Core predictive engine designed around a trained regression model on real historical posts—forecasting next-post performance relative to a creator’s own baseline with calibrated 80% intervals.
                  </p>
                  <p className="mt-4 text-xs text-[#71677A]">
                    ML pipeline ready for Colab training · Illustrative Demo Mode shown in preview
                  </p>
                </div>

                <div className="grid gap-6 lg:col-span-7 sm:grid-cols-2">
                  <div className="rounded-[24px] border border-[#D9C6F2] bg-[#FDFBFD] p-7 shadow-[0_12px_32px_-16px_rgba(185,154,233,0.42)]">
                    <AgentVisualGlyph agent="trend" size={46} />
                    <p className="mt-5 text-[11px] font-semibold text-[#805CB8]">Forecasting radar</p>
                    <h3 className="mt-1 font-display text-lg font-bold text-[#321B48]">
                      02. Trend Scout
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#71677A]">
                      Tracks weekly hashtag and topic momentum over time so campaigns back rising themes rather than peaking trends.
                    </p>
                  </div>

                  <div className="rounded-[24px] border border-[#F3CFC4] bg-[#FDFBFD] p-7 shadow-[0_12px_32px_-16px_rgba(242,183,167,0.45)]">
                    <AgentVisualGlyph agent="auditor" size={46} />
                    <p className="mt-5 text-[11px] font-semibold text-[#A4513C]">Trust & review</p>
                    <h3 className="mt-1 font-display text-lg font-bold text-[#321B48]">
                      03. Campaign Auditor
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-[#71677A]">
                      Spots unusual engagement patterns and checks brief compatibility using neutral review flags—never unfounded accusations.
                    </p>
                  </div>

                  <div className="rounded-[24px] border border-[#E3D8EB] bg-[#F2EBF7]/75 p-7 sm:col-span-2">
                    <div className="grid gap-5 sm:grid-cols-12 sm:items-center">
                      <div className="sm:col-span-8">
                        <h3 className="font-display text-lg font-bold text-[#321B48]">
                          Built for pushback, not static exports.
                        </h3>
                        <p className="mt-1.5 text-sm leading-relaxed text-[#71677A]">
                          Ask “Why not Creator_04?” or say “Cut the budget to ₹6 lakh” and inspect the recalculated 3D spend landscape, conflict caps, and opportunity costs instantly.
                        </p>
                      </div>
                      <div className="sm:col-span-4 flex sm:justify-end">
                        <button
                          type="button"
                          onClick={() => onEnterDemo('brand')}
                          className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] px-4 py-2.5 text-sm font-semibold text-[#321B48] transition-colors hover:bg-[#E9DDF1] whitespace-nowrap shrink-0"
                        >
                          <Eye className="h-4 w-4 text-[#805CB8]" />
                          Inspect workspace
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.section>
          </div>
        )}

        {page === 'overview' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-6xl px-5 py-14 sm:px-8"
          >
            <div className="grid items-stretch gap-10 lg:grid-cols-12">
              <div className="lg:col-span-6 flex flex-col justify-center">
                <p className="text-xs font-semibold text-[#805CB8]">Product overview</p>
                <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#321B48]">
                  From unclear goal to defensible spending plan.
                </h1>
                <p className="mt-4 text-[15px] leading-relaxed text-[#71677A]">
                  Brands routinely commit creator budgets before knowing whether engagement is durable, whether a topic is already cooling, or whether metrics deserve a second look. Spend It Right organizes evidence around decisions rather than raw analytics clutter.
                </p>
                <div className="mt-6 space-y-3 text-sm text-[#71677A]">
                  {[
                    'Campaign Goal → structured constraints without filter fatigue',
                    'Agent Collaboration → Trend Scout, Influencer Intel & Campaign Auditor',
                    'Disagreement Resolution → visible caps or human-review holds',
                    'Pushback Adaptation → live recalculation on budget or safety edits',
                  ].map((line) => (
                    <div key={line} className="flex items-start gap-2.5">
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#245C44]" />
                      <span>{line}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="lg:col-span-6">
                <div className="overflow-hidden rounded-[26px] border border-[#E3D8EB] bg-[#FDFBFD] shadow-[0_22px_54px_-22px_rgba(50,27,72,0.16)] h-full min-h-[280px]">
                  <img
                    src={GLASS_IMG}
                    alt="Three overlapping translucent glass planes symbolizing Trend Scout, Influencer Intel, and Campaign Auditor"
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {page === 'features' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-6xl px-5 py-14 sm:px-8"
          >
            <div className="max-w-2xl">
              <p className="text-xs font-semibold text-[#805CB8]">Platform capabilities</p>
              <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#321B48]">
                Every visualization and agent earns its place.
              </h1>
            </div>
            <div className="mt-10 grid gap-6 md:grid-cols-2 lg:grid-cols-3">
              {[
                {
                  title: 'Natural-language planning',
                  desc: 'Extract budget, region, niche, and brand-safety expectations from a plain sentence. Only asks clarifying questions when missing context alters the allocation.',
                  tint: 'border-[#E3D8EB]',
                },
                {
                  title: '3D Agent Collaboration Orbit',
                  desc: 'Interactive Three.js spatial model linking all three agents into the central Decision Engine with flowing signal particles and a crisp 2D SVG fallback.',
                  tint: 'border-[#D9C6F2]',
                },
                {
                  title: '3D Spend & Uncertainty Landscape',
                  desc: 'Compare ₹ allocations beside translucent 80% prediction-interval shells, updating smoothly on pushback—paired with a Recharts 2D fallback.',
                  tint: 'border-[#F3CBE0]',
                },
                {
                  title: 'Neutral Campaign Auditing',
                  desc: 'Flags unusual spikes or missing disclosures for human verification without making unsupported fraud accusations.',
                  tint: 'border-[#F3CFC4]',
                },
                {
                  title: 'CSV Import & Provenance',
                  desc: 'Client-side CSV inspection previews detected headers, preserves nulls honestly (never converting unknown metrics to zero), and logs source types.',
                  tint: 'border-[#E3D8EB]',
                },
                {
                  title: 'FastAPI & Colab ready',
                  desc: 'Configured via VITE_API_BASE_URL to connect cleanly to your existing PostgreSQL FastAPI backend without exposing secrets.',
                  tint: 'border-[#C6DFD2]',
                },
              ].map((feat) => (
                <div
                  key={feat.title}
                  className={`rounded-[22px] border ${feat.tint} bg-[#FDFBFD] p-6 shadow-[0_10px_30px_-14px_rgba(50,27,72,0.08)]`}
                >
                  <h2 className="font-display text-lg font-bold text-[#321B48]">{feat.title}</h2>
                  <p className="mt-2 text-sm leading-relaxed text-[#71677A]">{feat.desc}</p>
                </div>
              ))}
            </div>
          </motion.div>
        )}

        {page === 'how-it-works' && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-6xl px-5 py-14 sm:px-8"
          >
            <div className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-5">
                <p className="text-xs font-semibold text-[#805CB8]">How it works</p>
                <h1 className="mt-2 font-display text-4xl font-bold tracking-tight text-[#321B48]">
                  Five transparent steps from brief to approval.
                </h1>
                <div className="mt-6 overflow-hidden rounded-[24px] border border-[#E3D8EB] bg-[#FDFBFD] shadow-[0_12px_32px_-16px_rgba(50,27,72,0.12)]">
                  <img
                    src={SUNSCREEN_IMG}
                    alt="Minimalist matte sunscreen bottle on pale lavender stone representing a real creator launch campaign"
                    referrerPolicy="no-referrer"
                    className="aspect-[4/3] w-full object-cover"
                  />
                </div>
              </div>
              <div className="space-y-4 lg:col-span-7">
                {[
                  ['01. State your goal', 'Type the objective, audience, and budget in INR. No form walls or manual spreadsheet filters.'],
                  ['02. Agents evaluate evidence', 'Trend Scout scores topic momentum, Influencer Intel estimates next-post performance + 80% uncertainty range, and Campaign Auditor reviews metric patterns and disclosures.'],
                  ['03. Conflicts are settled explicitly', 'When upside and caution disagree, the Decision Engine applies capped spend or holds the creator pending review—and explains why.'],
                  ['04. Push back in plain language', 'Change budgets (“Reduce to ₹6 lakh”), shift priorities (“Engagement over followers”), or ask why a specific creator was deferred.'],
                  ['05. Honest report & handoff', 'Review opportunity costs, falsifiability notes, and evaluation checks before approving spend. Real ML metrics replace Demo Mode once Colab training finishes.'],
                ].map(([title, desc]) => (
                  <div
                    key={title}
                    className="rounded-[20px] border border-[#E3D8EB] bg-[#FDFBFD] px-6 py-5 shadow-[0_8px_24px_-14px_rgba(50,27,72,0.08)]"
                  >
                    <h2 className="font-display text-base font-bold text-[#321B48]">{title}</h2>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#71677A]">{desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}

        {(page === 'login' || page === 'signup') && (
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35 }}
            className="mx-auto max-w-lg px-5 py-12 sm:px-8"
          >
            <div className="rounded-[26px] border border-[#E3D8EB] bg-[#FDFBFD] p-7 shadow-[0_22px_54px_-22px_rgba(50,27,72,0.16)] sm:p-8">
              <h1 className="font-display text-2xl font-bold text-[#321B48]">
                {page === 'login' ? 'Sign in to Spend It Right' : 'Create your workspace'}
              </h1>
              <p className="mt-1.5 text-sm text-[#71677A]">
                {apiConnected
                  ? 'Connected to your configured FastAPI backend.'
                  : 'Preview mode active — external FastAPI server is optional.'}
              </p>

              {authNotice && (
                <div className="mt-4">
                  <ProvenanceNotice text={authNotice} compact />
                </div>
              )}
              {authError && (
                <div className="mt-4 rounded-xl border border-[#F3CBE0] bg-[#FDF0F7] px-3.5 py-2.5 text-xs text-[#8E2F52]">
                  {authError}
                </div>
              )}

              {page === 'login' ? (
                <form onSubmit={handleLogin} className="mt-6 space-y-4">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#71677A]">Email</label>
                    <input
                      type="email"
                      required
                      value={loginEmail}
                      onChange={(e) => setLoginEmail(e.target.value)}
                      placeholder="brand@example.com"
                      className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#71677A]">Password</label>
                    <input
                      type="password"
                      required
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#321B48] py-2.5 text-sm font-semibold text-[#FDFBFD] shadow-[0_10px_24px_-10px_rgba(50,27,72,0.45)] transition-colors hover:bg-[#261238] disabled:opacity-60"
                  >
                    {authLoading ? 'Signing in...' : 'Sign in'}
                  </button>
                </form>
              ) : (
                <form onSubmit={handleSignup} className="mt-6 space-y-4">
                  <div className="grid grid-cols-3 gap-2">
                    {(['brand', 'agency', 'creator'] as UserRole[]).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setSignupRole(r)}
                        className={`rounded-xl border py-2 text-xs font-semibold capitalize transition-colors ${
                          signupRole === r
                            ? 'border-[#B99AE9] bg-[#E9DDF1] text-[#321B48]'
                            : 'border-[#E3D8EB] bg-[#F7F0F7] text-[#71677A]'
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                  <input
                    type="text"
                    required
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    placeholder="Full name"
                    className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                  />
                  <input
                    type="email"
                    required
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    placeholder="Work email"
                    className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                  />
                  <input
                    type="password"
                    required
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    placeholder="Password"
                    className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={workspaceName}
                    onChange={(e) => setWorkspaceName(e.target.value)}
                    placeholder="Workspace name"
                    className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                  />
                  <input
                    type="text"
                    required
                    value={roleField}
                    onChange={(e) => setRoleField(e.target.value)}
                    placeholder={
                      signupRole === 'brand'
                        ? 'Brand name (required)'
                        : signupRole === 'agency'
                        ? 'Agency name (required)'
                        : 'Primary niche (required)'
                    }
                    className="w-full rounded-xl border border-[#E3D8EB] bg-[#F7F0F7] px-3.5 py-2.5 text-sm text-[#321B48] focus:border-[#B99AE9] focus:bg-[#FDFBFD] focus:outline-none"
                  />
                  <button
                    type="submit"
                    disabled={authLoading}
                    className="w-full rounded-xl bg-[#321B48] py-2.5 text-sm font-semibold text-[#FDFBFD] transition-colors hover:bg-[#261238] disabled:opacity-60"
                  >
                    {authLoading ? 'Creating account...' : 'Create account'}
                  </button>
                </form>
              )}

              <div className="my-5 flex items-center gap-3">
                <div className="h-px flex-1 bg-[#E3D8EB]" />
                <span className="text-xs text-[#71677A]">or explore instantly</span>
                <div className="h-px flex-1 bg-[#E3D8EB]" />
              </div>

              <button
                type="button"
                onClick={() => onEnterDemo(signupRole)}
                className="w-full rounded-xl border border-[#E3D8EB] bg-[#E9DDF1]/65 py-2.5 text-sm font-semibold text-[#321B48] transition-colors hover:bg-[#E9DDF1]"
              >
                Enter Demo Workspace (No Login Required)
              </button>

              <p className="mt-5 text-center text-xs text-[#71677A]">
                {page === 'login' ? (
                  <>
                    Need a workspace?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError('');
                        setAuthNotice('');
                        onNavigate('signup');
                      }}
                      className="font-semibold text-[#805CB8] hover:underline"
                    >
                      Sign up
                    </button>
                  </>
                ) : (
                  <>
                    Already registered?{' '}
                    <button
                      type="button"
                      onClick={() => {
                        setAuthError('');
                        setAuthNotice('');
                        onNavigate('login');
                      }}
                      className="font-semibold text-[#805CB8] hover:underline"
                    >
                      Sign in
                    </button>
                  </>
                )}
              </p>
            </div>
          </motion.div>
        )}
      </main>

      <footer className="border-t border-[#E3D8EB] bg-[#FDFBFD]/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-5 py-6 text-xs text-[#71677A] sm:px-8">
          <span className="font-medium text-[#321B48]">Spend It Right · EnCode IIT Guwahati</span>
          <span>Demo Mode clearly labelled · Real trained model connected via FastAPI + Colab pipeline</span>
        </div>
      </footer>
    </div>
  );
};
