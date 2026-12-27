import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import {
  Compass,
  Database,
  FileBarChart2,
  Layers,
  LayoutDashboard,
  LogOut,
  Menu,
  Settings,
  ShieldCheck,
  TrendingUp,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  AppPage,
  AuthSession,
  DataImportRecord,
  PlanSnapshot,
  PublicPage,
  PushbackMessage,
  UserRole,
} from './types';
import {
  DEMO_CREATORS,
  DEMO_DATA_IMPORTS,
  DEMO_TREND_SIGNALS,
} from './data/demoData';
import {
  buildCampaignPlan,
  parseGoalLocally,
} from './services/decisionEngine';
import { AmbientCanvas } from './components/AmbientCanvas';
import { OnboardingTour } from './components/OnboardingTour';
import { PublicSite } from './pages/PublicSite';
import { CampaignPlanner } from './pages/CampaignPlanner';
import { AgentViews } from './pages/AgentViews';
import { DataAndReports } from './pages/DataAndReports';

const DEFAULT_GOAL =
  'I have ₹10 lakh for a sunscreen campaign targeting college students in Delhi. Recommend creators who can generate strong engagement while maintaining brand safety.';

const NAV_GROUPS: Array<{
  label: string;
  items: Array<{
    id: AppPage;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    accentClass?: string;
  }>;
}> = [
  {
    label: 'Workspace',
    items: [
      { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      { id: 'planner', label: 'Campaign Planner', icon: Compass },
      { id: 'agents', label: 'Agent Analysis', icon: Layers },
    ],
  },
  {
    label: 'Specialist Agents',
    items: [
      { id: 'trend-scout', label: 'Trend Scout', icon: TrendingUp, accentClass: 'text-[#805CB8]' },
      { id: 'influencer-intel', label: 'Influencer Intel', icon: UserCheck, accentClass: 'text-[#B84C88]' },
      { id: 'campaign-auditor', label: 'Campaign Auditor', icon: ShieldCheck, accentClass: 'text-[#A4513C]' },
    ],
  },
  {
    label: 'Intelligence & Data',
    items: [
      { id: 'creators', label: 'Creators', icon: Users },
      { id: 'reports', label: 'Reports', icon: FileBarChart2 },
      { id: 'imports', label: 'Data Imports', icon: Database },
      { id: 'settings', label: 'Settings', icon: Settings },
    ],
  },
];

export default function App() {
  const [session, setSession] = useState<AuthSession | null>(null);
  const [publicPage, setPublicPage] = useState<PublicPage>('landing');
  const [appPage, setAppPage] = useState<AppPage>('planner');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [tourOpen, setTourOpen] = useState(false);

  const [goalDraft, setGoalDraft] = useState(DEFAULT_GOAL);
  const [selectedCreatorCode, setSelectedCreatorCode] = useState(DEMO_CREATORS[0].code);
  const [imports, setImports] = useState<DataImportRecord[]>(DEMO_DATA_IMPORTS);
  const [approvedVersion, setApprovedVersion] = useState<number | null>(null);

  const initialPlan = useMemo(() => {
    const constraints = parseGoalLocally(DEFAULT_GOAL);
    return buildCampaignPlan(
      constraints,
      DEMO_CREATORS,
      DEMO_TREND_SIGNALS,
      1,
      constraints.campaignName,
      'local-deterministic'
    );
  }, []);

  const [planHistory, setPlanHistory] = useState<PlanSnapshot[]>([initialPlan]);
  const [activeVersion, setActiveVersion] = useState(1);
  const [messages, setMessages] = useState<PushbackMessage[]>([
    {
      id: 'welcome-1',
      role: 'system',
      text: initialPlan.summaryNarrative,
      meta: 'Plan v1 · Demo Mode illustrative baseline',
      timestamp: 'Ready',
    },
  ]);

  const activePlan =
    planHistory.find((p) => p.version === activeVersion) ?? planHistory[planHistory.length - 1];

  const handleEnterDemo = (role: UserRole = 'brand', customGoal?: string) => {
    const nextGoal = customGoal?.trim() || DEFAULT_GOAL;
    setGoalDraft(nextGoal);

    const parsed = parseGoalLocally(nextGoal);
    const firstPlan = buildCampaignPlan(
      parsed,
      DEMO_CREATORS,
      DEMO_TREND_SIGNALS,
      1,
      parsed.campaignName,
      'local-deterministic'
    );
    setPlanHistory([firstPlan]);
    setActiveVersion(1);
    setApprovedVersion(null);
    setMessages([
      {
        id: `demo-init-${Date.now()}`,
        role: 'system',
        text: firstPlan.summaryNarrative,
        meta: 'Plan v1 · Demo Mode',
        timestamp: 'Ready',
      },
    ]);

    setSession({
      mode: 'demo',
      user: {
        id: 'demo-user',
        name: 'Brand Manager',
        email: 'demo@spenditright.local',
        role,
      },
      workspace: {
        id: 'demo-ws',
        name: 'Demo Brand Workspace',
      },
    });
    setAppPage('planner');

    const seenTour =
      typeof window !== 'undefined' && window.localStorage.getItem('sir_tour_seen') === '1';
    if (!seenTour) {
      setTourOpen(true);
    }
  };

  const handleCloseTour = () => {
    setTourOpen(false);
    try {
      window.localStorage.setItem('sir_tour_seen', '1');
    } catch {
      // Ignore storage failures
    }
  };

  const handleUpdatePlan = (nextPlan: PlanSnapshot, nextMessages: PushbackMessage[]) => {
    setPlanHistory((prev) => [...prev, nextPlan]);
    setActiveVersion(nextPlan.version);
    setMessages(nextMessages);
  };

  const handleToggleCreatorInPlan = (code: string, include: boolean) => {
    const nextConstraints = {
      ...activePlan.constraints,
      excludedCreatorCodes: include
        ? activePlan.constraints.excludedCreatorCodes.filter((c) => c !== code)
        : Array.from(new Set([...activePlan.constraints.excludedCreatorCodes, code])),
      forcedIncludeCodes: include
        ? Array.from(new Set([...activePlan.constraints.forcedIncludeCodes, code]))
        : activePlan.constraints.forcedIncludeCodes.filter((c) => c !== code),
    };
    const nextVer = planHistory.length + 1;
    const nextPlan = buildCampaignPlan(
      nextConstraints,
      DEMO_CREATORS,
      DEMO_TREND_SIGNALS,
      nextVer,
      include ? `Included ${code}` : `Excluded ${code}`
    );
    handleUpdatePlan(nextPlan, [
      ...messages,
      {
        id: `toggle-${Date.now()}`,
        role: 'system',
        text: `${include ? 'Included' : 'Excluded'} ${code} from the active campaign. ${nextPlan.summaryNarrative}`,
        meta: `Plan v${nextVer}`,
        timestamp: new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const handleInspectCreator = (code: string) => {
    setSelectedCreatorCode(code);
    setAppPage('creators');
    setSidebarOpen(false);
  };

  const handleSignOut = () => {
    setSession(null);
    setPublicPage('landing');
    setSidebarOpen(false);
  };

  if (!session) {
    return (
      <>
        <AmbientCanvas intensity="soft" />
        <PublicSite
          page={publicPage}
          onNavigate={setPublicPage}
          onEnterDemo={handleEnterDemo}
          onLoginSuccess={(s) => {
            setSession(s);
            setAppPage('dashboard');
          }}
        />
      </>
    );
  }

  return (
    <div className="min-h-screen flex">
      <AmbientCanvas intensity="subtle" />

      {/* Mobile Sidebar Backdrop */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-[#321B48]/24 backdrop-blur-xs lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Soft Porcelain Left Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-[258px] flex-col border-r border-[#E3D8EB] bg-[#FDFBFD]/95 shadow-[8px_0_32px_-20px_rgba(50,27,72,0.12)] backdrop-blur-md transition-transform duration-200 lg:static lg:translate-x-0 ${
          sidebarOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex items-center justify-between border-b border-[#E3D8EB] px-5 py-5">
          <button
            type="button"
            onClick={() => setAppPage('dashboard')}
            className="flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-[#321B48]"
          >
            <span className="inline-block h-2.5 w-2.5 rounded-full bg-gradient-to-br from-[#B99AE9] via-[#EFA5CB] to-[#F2B7A7]" />
            Spend It Right
          </button>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close sidebar"
            className="rounded-lg p-1 text-[#71677A] lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 overflow-y-auto px-3 py-5 space-y-6">
          {NAV_GROUPS.map((group) => (
            <div key={group.label}>
              <p className="px-3 text-[11px] font-medium text-[#71677A]/80">{group.label}</p>
              <div className="mt-2 space-y-1">
                {group.items.map((item) => {
                  const Icon = item.icon;
                  const active = appPage === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        setAppPage(item.id);
                        setSidebarOpen(false);
                      }}
                      className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors whitespace-nowrap ${
                        active
                          ? 'bg-[#E9DDF1] text-[#321B48] shadow-[inset_0_0_0_1px_rgba(185,154,233,0.45)]'
                          : 'text-[#71677A] hover:bg-[#F2EBF7] hover:text-[#321B48]'
                      }`}
                    >
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          active ? item.accentClass ?? 'text-[#321B48]' : item.accentClass ?? ''
                        }`}
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-[#E3D8EB] p-4 space-y-3">
          <div className="rounded-2xl border border-[#E3D8EB] bg-[#F2EBF7]/80 px-3.5 py-2.5 text-xs">
            <div className="font-semibold text-[#321B48]">{session.workspace.name}</div>
            <div className="text-[#71677A] capitalize">
              {session.mode === 'demo' ? 'Demo Mode' : 'Connected API'} · {session.user.role}
            </div>
          </div>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-xs font-medium text-[#71677A] transition-colors hover:bg-[#F9DCE6] hover:text-[#8E2F52]"
          >
            <LogOut className="h-4 w-4" />
            Exit workspace
          </button>
        </div>
      </aside>

      {/* Main Authenticated Canvas */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-[#E3D8EB] bg-[#FDFBFD]/90 px-4 py-3 backdrop-blur-md sm:px-8">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] p-2 text-[#321B48] lg:hidden"
            >
              <Menu className="h-4 w-4" />
            </button>
            <p className="truncate text-xs font-medium text-[#71677A]">
              {session.mode === 'demo'
                ? 'Demo Mode · Simulated INR pricing & illustrative predictions (not from a trained model)'
                : `Connected to FastAPI workspace · ${session.workspace.name}`}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setTourOpen(true)}
            className="rounded-xl border border-[#E3D8EB] bg-[#FDFBFD] px-3 py-1.5 text-xs font-medium text-[#321B48] transition-colors hover:bg-[#E9DDF1] whitespace-nowrap shrink-0"
          >
            Guided tour
          </button>
        </header>

        <main className="mx-auto w-full max-w-[1220px] flex-1 px-4 py-6 sm:px-8 sm:py-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={appPage}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -4 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {appPage === 'planner' && (
                <CampaignPlanner
                  goalDraft={goalDraft}
                  onChangeGoalDraft={setGoalDraft}
                  creators={DEMO_CREATORS}
                  trends={DEMO_TREND_SIGNALS}
                  planHistory={planHistory}
                  activePlan={activePlan}
                  messages={messages}
                  approvedVersion={approvedVersion}
                  onUpdatePlan={handleUpdatePlan}
                  onSelectVersion={setActiveVersion}
                  onApprovePlan={(ver) => setApprovedVersion(ver)}
                  onInspectCreator={handleInspectCreator}
                />
              )}

              {(appPage === 'agents' ||
                appPage === 'trend-scout' ||
                appPage === 'influencer-intel' ||
                appPage === 'campaign-auditor') && (
                <AgentViews
                  page={appPage}
                  plan={activePlan}
                  creators={DEMO_CREATORS}
                  trends={DEMO_TREND_SIGNALS}
                  onNavigate={setAppPage}
                  onInspectCreator={handleInspectCreator}
                />
              )}

              {(appPage === 'dashboard' ||
                appPage === 'creators' ||
                appPage === 'reports' ||
                appPage === 'imports' ||
                appPage === 'settings') && (
                <DataAndReports
                  page={appPage}
                  session={session}
                  plan={activePlan}
                  creators={DEMO_CREATORS}
                  selectedCreatorCode={selectedCreatorCode}
                  onSelectCreatorCode={setSelectedCreatorCode}
                  imports={imports}
                  onAddImport={(rec) => setImports((prev) => [rec, ...prev])}
                  onNavigate={setAppPage}
                  onReplayOnboarding={() => setTourOpen(true)}
                  onToggleInPlan={handleToggleCreatorInPlan}
                />
              )}
            </motion.div>
          </AnimatePresence>
        </main>
      </div>

      <OnboardingTour
        open={tourOpen}
        onClose={handleCloseTour}
        onLaunchPlanner={() => setAppPage('planner')}
      />
    </div>
  );
}
