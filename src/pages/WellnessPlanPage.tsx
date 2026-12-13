import { useState, useEffect } from "react";
import PlusGate from "@/components/PlusGate";
import { usePlusAccess } from "@/hooks/usePlusAccess";
import { useNavigate } from "react-router-dom";
import { handleAiGateError } from "@/lib/aiGate";
import { supabase } from "@/lib/supabase";
import { aiInvoke } from "@/lib/aiFunctions";
import { useAuth } from "@/hooks/useAuth";
import { useLanguage } from "@/contexts/LanguageContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import {
  Loader2, ChevronDown, ChevronUp, Salad, Dumbbell, Moon, Pill, Heart,
  BookOpen, RefreshCw,
} from "lucide-react";
import PageMeta from "@/components/PageMeta";

const HEALTH_GOALS = [
  "Lose weight", "Manage stress", "Improve sleep", "More energy",
  "Manage a condition", "General wellness",
];

const DIET_PREFERENCES = [
  "No restrictions", "Vegetarian", "Vegan", "Halal", "Kosher",
  "Gluten-free", "Dairy-free", "Low sodium", "Diabetic-friendly", "Heart-healthy",
];

const HOLISTIC_OPTIONS = [
  "Herbal/natural supplements", "Mindfulness & meditation", "Acupuncture",
  "Yoga", "Ayurveda", "Islamic medicine (Tibb)", "No preference",
];

const AGE_RANGES = ["18-25", "26-35", "36-50", "51-65", "65+"];
const ACTIVITY_LEVELS = [
  { value: "sedentary", label: "Sedentary" },
  { value: "light", label: "Light (1-2x/week)" },
  { value: "moderate", label: "Moderate (3-4x/week)" },
  { value: "active", label: "Active (5+/week)" },
];

interface WellnessPlan {
  nutrition?: { summary: string; recommendations: string[]; sources: string[] };
  exercise?: { summary: string; recommendations: string[]; sources: string[] };
  stressSleep?: { summary: string; recommendations: string[]; sources: string[] };
  supplements?: { applicable: boolean; summary: string; recommendations: string[]; disclaimer: string; sources: string[] };
  mindfulness?: { applicable: boolean; summary: string; recommendations: string[]; sources: string[] };
}

interface Preferences {
  ageRange: string;
  healthGoals: string[];
  conditions: string;
  dietPreferences: string[];
  activityLevel: string;
  limitations: string;
  holisticPreferences: string[];
}

const ChipSelect = ({
  options,
  selected,
  onChange,
}: {
  options: string[];
  selected: string[];
  onChange: (v: string[]) => void;
}) => (
  <div className="flex flex-wrap gap-2">
    {options.map((opt) => {
      const active = selected.includes(opt);
      return (
        <button
          key={opt}
          type="button"
          onClick={() =>
            onChange(active ? selected.filter((s) => s !== opt) : [...selected, opt])
          }
          className={`px-3 py-1.5 text-[12px] font-medium rounded-full border transition-colors ${
            active
              ? "bg-primary text-primary-foreground border-primary"
              : "border-border text-muted-foreground hover:border-foreground hover:text-foreground"
          }`}
          style={{ fontFamily: "'DM Sans', sans-serif" }}
        >
          {opt}
        </button>
      );
    })}
  </div>
);

const PlanSection = ({
  icon: Icon,
  title,
  data,
}: {
  icon: React.ElementType;
  title: string;
  data: { summary: string; recommendations: string[]; sources: string[]; disclaimer?: string };
}) => {
  const [open, setOpen] = useState(false);
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const { t } = useLanguage();

  return (
    <Collapsible open={open} onOpenChange={setOpen}>
      <CollapsibleTrigger asChild>
        <button
          className="flex items-center justify-between w-full p-4 rounded-md transition-colors hover:bg-muted/50 text-left"
          style={{ border: "0.5px solid hsl(var(--border))" }}
        >
          <div className="flex items-center gap-3">
            <Icon className="h-5 w-5 text-primary" />
            <span
              className="text-[16px] font-medium text-foreground"
              style={{ fontFamily: "'DM Sans', sans-serif" }}
            >
              {title}
            </span>
          </div>
          {open ? <ChevronUp className="h-4 w-4 text-muted-foreground" /> : <ChevronDown className="h-4 w-4 text-muted-foreground" />}
        </button>
      </CollapsibleTrigger>
      <CollapsibleContent className="px-4 pb-4 pt-2">
        <p className="text-[14px] text-muted-foreground mb-3" style={{ fontFamily: "'DM Sans', sans-serif" }}>
          {data.summary}
        </p>
        <ul className="space-y-2 mb-4">
          {data.recommendations.map((rec, i) => (
            <li key={i} className="flex gap-2 text-[14px] text-foreground">
              <span className="text-primary mt-0.5">•</span>
              <span>{rec}</span>
            </li>
          ))}
        </ul>
        {data.disclaimer && (
          <p className="text-[12px] text-muted-foreground italic mb-3 p-3 rounded" style={{ background: "hsl(var(--section-bg))" }}>
            ⚠️ {data.disclaimer}
          </p>
        )}
        {data.sources && data.sources.length > 0 && (
          <Collapsible open={sourcesOpen} onOpenChange={setSourcesOpen}>
            <CollapsibleTrigger asChild>
              <button className="flex items-center gap-1.5 text-[12px] text-muted-foreground hover:text-foreground transition-colors">
                <BookOpen className="h-3 w-3" />
                {t("wellness.sources")}
                {sourcesOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
              </button>
            </CollapsibleTrigger>
            <CollapsibleContent className="mt-2 space-y-1">
              {data.sources.map((src, i) => (
                <p key={i} className="text-[12px] text-muted-foreground">{src}</p>
              ))}
            </CollapsibleContent>
          </Collapsible>
        )}
      </CollapsibleContent>
    </Collapsible>
  );
};

const WellnessPlanPage = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const access=usePlusAccess(user?.id,authLoading);
  const { t, lang } = useLanguage();

  const [prefs, setPrefs] = useState<Preferences>({
    ageRange: "",
    healthGoals: [],
    conditions: "",
    dietPreferences: [],
    activityLevel: "",
    limitations: "",
    holisticPreferences: [],
  });

  const [plan, setPlan] = useState<WellnessPlan | null>(null);
  const [existingId, setExistingId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [formOpen, setFormOpen] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    // Guests see the membership information instead of a blank form.
  }, [authLoading, user, navigate]);

  useEffect(() => {
    if (user) loadExisting(); else if(!authLoading) {setPlan(null);setExistingId(null);setLoading(false);}
  }, [user,authLoading]);

  const loadExisting = async () => {
    setLoading(true);
    const { data } = await supabase
      .from("wellness_plans")
      .select("*")
      .order("created_at", { ascending: false })
      .limit(1);

    if (data && data.length > 0) {
      const row = data[0] as any;
      setExistingId(row.id);
      if (row.preferences) setPrefs(row.preferences as Preferences);
      if (row.plan) {
        setPlan(row.plan as WellnessPlan);
        setFormOpen(false);
      }
    }
    setLoading(false);
  };

  const handleGenerate = async () => {
    if (!user || !access.paid) return;
    setGenerating(true);
    setError("");

    try {
      const { data, error: fnError } = await aiInvoke("wellness-plan", {
        body: { preferences: prefs, language: lang },
      });
    if (fnError && (await handleAiGateError(fnError, navigate))) return;

      if (fnError) throw fnError;
      if (data?.error) {
        setError(data.error);
        setGenerating(false);
        return;
      }

      const generatedPlan = data.plan as WellnessPlan;
      setPlan(generatedPlan);
      setFormOpen(false);

      // Save to DB
      if (existingId) {
        await supabase
          .from("wellness_plans")
          .update({ preferences: prefs as any, plan: generatedPlan as any, updated_at: new Date().toISOString() })
          .eq("id", existingId);
      } else {
        const { data: inserted } = await supabase
          .from("wellness_plans")
          .insert({ user_id: user.id, preferences: prefs as any, plan: generatedPlan as any })
          .select("id")
          .single();
        if (inserted) setExistingId(inserted.id);
      }
    } catch (err: any) {
      setError(err?.message || "Something went wrong. Please try again.");
    }
    setGenerating(false);
  };

  if (authLoading || loading || access.loading) {
    return (
      <main className="min-h-screen flex items-center justify-center pt-20">
        <Loader2 className="h-6 w-6 animate-spin text-primary" />
      </main>
    );
  }

  return (
    <>
      <PageMeta
        title={t("wellness.meta.title")}
        description={t("wellness.meta.desc")}
        canonical="/wellness-plan"
      />
      <main className="min-h-screen pt-28 pb-24 px-6">
        <div className="mx-auto max-w-[700px]">

          {/* Hero */}
          <div className="mb-10">
            <div className="w-[60px] h-[3px] bg-primary mb-6" />
            <h1
              className="text-[36px] md:text-[44px] font-medium leading-[1.1] mb-3"
              style={{ fontFamily: "'Playfair Display', serif", letterSpacing: "-0.5px" }}
            >
              {t("wellness.title")}
            </h1>
            <p
              className="text-[15px] text-muted-foreground max-w-[520px]"
              style={{ fontFamily: "'DM Sans', sans-serif" }}
            >
              {t("wellness.sub")}
            </p>
          </div>

          {/* Onboarding Form */}
          <p role="status" className="mb-6 rounded-lg border border-border p-4 text-sm">New personalized wellness plans are temporarily paused. Previously saved plans remain available. You can export or request deletion in Account Settings.</p>


          {/* Plan Display */}
          {plan && (
            <div className="space-y-3">
              <div className="flex items-center justify-between mb-4">
                <h2
                  className="text-[22px] font-medium"
                  style={{ fontFamily: "'Playfair Display', serif" }}
                >
                  {t("wellness.yourPlan")}
                </h2>

              </div>

              {plan.nutrition && (
                <PlanSection icon={Salad} title={t("wellness.section.nutrition")} data={plan.nutrition} />
              )}
              {plan.exercise && (
                <PlanSection icon={Dumbbell} title={t("wellness.section.exercise")} data={plan.exercise} />
              )}
              {plan.stressSleep && (
                <PlanSection icon={Moon} title={t("wellness.section.stressSleep")} data={plan.stressSleep} />
              )}
              {plan.supplements?.applicable && (
                <PlanSection icon={Pill} title={t("wellness.section.supplements")} data={plan.supplements} />
              )}
              {plan.mindfulness?.applicable && (
                <PlanSection icon={Heart} title={t("wellness.section.mindfulness")} data={plan.mindfulness} />
              )}

              <p className="text-[12px] text-muted-foreground text-center mt-8 leading-relaxed">
                {t("wellness.disclaimer")}
              </p>
            </div>
          )}
        </div>
      </main>
    </>
  );
};

export default WellnessPlanPage;
