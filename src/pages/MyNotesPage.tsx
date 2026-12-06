import { useState, useEffect, useMemo, useRef } from "react";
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
import { Textarea } from "@/components/ui/textarea";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useToast } from "@/hooks/use-toast";
import { Plus, CalendarIcon, Loader2, Trash2, Search, MoreHorizontal, FileDown, Mail, Copy, Tag as TagIcon, X, HelpCircle } from "lucide-react";
import { format } from "date-fns";
import { cn } from "@/lib/utils";
import PageMeta from "@/components/PageMeta";
import MarkdownAnswer from "@/components/MarkdownAnswer";
import VisitRecorder from "@/components/notes/VisitRecorder";
import AIInputNotice from "@/components/AIInputNotice";
import StructuredBreakdown, { Structured } from "@/components/notes/StructuredBreakdown";
import TranscriptView from "@/components/notes/TranscriptView";
import { exportVisitToPdf } from "@/lib/exportVisitPdf";

const MAX_RECORDING_BYTES = 18 * 1024 * 1024;
const AUDIO_EXT: Record<string, string> = {
  "audio/mpeg": "mp3", "audio/mp3": "mp3", "audio/mp4": "m4a",
  "audio/x-m4a": "m4a", "audio/m4a": "m4a", "audio/wav": "wav",
  "audio/x-wav": "wav", "audio/webm": "webm", "audio/ogg": "ogg", "audio/flac": "flac",
};
const SPECIALTIES = [
  "Primary Care", "Cardiology", "Dermatology", "Endocrinology",
  "Gastroenterology", "Neurology", "Oncology", "Orthopedics",
  "Pediatrics", "Psychiatry", "Pulmonology", "Rheumatology",
  "Urology", "OB/GYN", "Ophthalmology", "ENT", "Other",
];

interface TranscriptSeg { speaker?: string; text?: string; start?: number }
interface KeyTerm { term?: string; definition?: string }

interface VisitNote {
  id: string;
  doctor_name: string;
  visit_date: string;
  specialty: string | null;
  raw_notes: string | null;
  recording_url: string | null;
  ai_summary: string | null;
  ai_plain_english: string | null;
  ai_transcript: { transcript?: TranscriptSeg[]; key_terms?: KeyTerm[] } | null;
  ai_structured: Structured | null;
  ai_follow_up_questions: string[] | null;
  tags: string[];
  duration_seconds: number | null;
  processing_status: string | null;
  language: string | null;
  created_at: string;
}

const MyNotesPage = () => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const access=usePlusAccess(user?.id,authLoading);
  const { t, lang } = useLanguage();
  const { toast } = useToast();

  const [notes, setNotes] = useState<VisitNote[]>([]);
  const [loadingNotes, setLoadingNotes] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [activeTag, setActiveTag] = useState<string | null>(null);

  // Form
  const [doctorName, setDoctorName] = useState("");
  const [visitDate, setVisitDate] = useState<Date>(new Date());
  const [specialty, setSpecialty] = useState("");
  const [rawNotes, setRawNotes] = useState("");
  const [documentName, setDocumentName] = useState("");
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [audioFile, setAudioFile] = useState<File | null>(null);
  const [audioDuration, setAudioDuration] = useState(0);
  const [submitting, setSubmitting] = useState(false);

  const pollRef = useRef<number | null>(null);
  const [signedUrls, setSignedUrls] = useState<Record<string, string>>({});
  const currentUserId = useRef(user?.id);
  currentUserId.current = user?.id;

  // Extract storage path from either a stored path or a legacy public URL
  const extractRecordingPath = (val: string | null): string | null => {
    if (!val || !user) return null;
    let path = val;
    try {
      if (/^https?:\/\//i.test(val)) {
        const url = new URL(val);
        const marker = "/recordings/";
        const idx = url.pathname.indexOf(marker);
        if (url.origin !== "https://tdpoayxdmwjwoooybpxn.supabase.co" || idx < 0) return null;
        path = decodeURIComponent(url.pathname.slice(idx + marker.length));
      }
    } catch { return null; }
    if (!path.startsWith(user.id + "/") || path.split("/").some(p => !p || p === "." || p === "..") || /[\\?#%]/.test(path)) return null;
    return path;
  };

  const getSignedRecordingUrl = async (val: string | null): Promise<string | null> => {
    const path = extractRecordingPath(val);
    if (!path) return null;
    const { data } = await supabase.storage.from("recordings").createSignedUrl(path, 900);
    return data?.signedUrl ?? null;
  };

  useEffect(() => {
    // Guests see the membership information.
  }, [authLoading, user, navigate]);

  useEffect(() => {
    setNotes([]); setSignedUrls({}); setExpandedId(null); setQuery(""); setActiveTag(null);
    setModalOpen(false); resetForm(); setLoadingNotes(!!user);
    if (user) void fetchNotes();
  }, [user?.id, authLoading]);

  useEffect(() => {
    // Poll while anything is processing
    const anyProcessing = notes.some((n) => n.processing_status && n.processing_status !== "done" && n.processing_status !== "failed");
    if (anyProcessing && !pollRef.current) {
      pollRef.current = window.setInterval(fetchNotes, 4000);
    }
    if (!anyProcessing && pollRef.current) {
      window.clearInterval(pollRef.current); pollRef.current = null;
    }
    return () => {
      if (pollRef.current) { window.clearInterval(pollRef.current); pollRef.current = null; }
    };
  }, [notes]);

  const fetchNotes = async () => {
    const owner = user?.id;
    if (!owner || currentUserId.current !== owner) return;
    const { data, error } = await supabase.from("visit_notes").select("*").eq("user_id", owner).order("visit_date", { ascending: false });
    if (currentUserId.current !== owner) return;
    if (error) { setLoadingNotes(false); toast({ title: "Could not load visits", variant: "destructive" }); return; }
    setNotes((data as unknown as VisitNote[]) || []); setLoadingNotes(false);
  };

  const loadRecording = async (note: VisitNote) => {
    const owner = user?.id;
    const url = await getSignedRecordingUrl(note.recording_url);
    if (!owner || currentUserId.current !== owner) return;
    if (!url) { toast({ title: "Recording unavailable", variant: "destructive" }); return; }
    setSignedUrls(prev => ({ ...prev, [note.id]: url }));
  };

  const allTags = useMemo(() => {
    const s = new Set<string>();
    notes.forEach((n) => n.tags?.forEach((t) => s.add(t)));
    return [...s].sort();
  }, [notes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (activeTag && !n.tags?.includes(activeTag)) return false;
      if (!q) return true;
      const hay = [
        n.doctor_name, n.specialty, n.raw_notes, n.ai_summary, n.ai_plain_english,
        ...(n.tags || []),
        ...(n.ai_transcript?.transcript || []).map((s) => s.text),
      ].filter(Boolean).join(" ").toLowerCase();
      return hay.includes(q);
    });
  }, [notes, query, activeTag]);

  const resetForm = () => {
    setDoctorName(""); setVisitDate(new Date()); setSpecialty("");
    setRawNotes(""); setDocumentName(""); setPdfFile(null); setAudioFile(null); setAudioDuration(0);
  };

  const handleDocumentUpload = async (file?: File) => {
    if (!file) return;
    if (!/\.(txt|md|csv|pdf)$/i.test(file.name)) {
      toast({ title: "Unsupported document", description: "Upload TXT, MD, CSV or PDF.", variant: "destructive" });
      return;
    }
    if (file.size > (file.name.toLowerCase().endsWith(".pdf") ? 2_000_000 : 200_000)) {
      toast({ title: "File too large", description: "Upload text under 200 KB.", variant: "destructive" });
      return;
    }
    try {
      if (file.name.toLowerCase().endsWith(".pdf")) { if (await file.slice(0, 5).text() !== "%PDF-") throw new Error("Invalid PDF"); setPdfFile(file); setDocumentName(file.name); return; }
      setPdfFile(null);
      const content = await file.text();
      if (!content.trim()) throw new Error("Document contains no text");
      setRawNotes(content);
      setDocumentName(file.name);
    } catch {
      toast({ title: "Could not read document", variant: "destructive" });
    }
  };

  const handleSubmit = async () => {
    if (!access.paid) return;
    if (!user || !doctorName.trim()) return;
    if (rawNotes.length > 40000) { toast({ title: "Notes too long", description: "Use up to 40,000 characters.", variant: "destructive" }); return; }
    if (audioFile && (!audioFile.size || audioFile.size > MAX_RECORDING_BYTES || !Object.prototype.hasOwnProperty.call(AUDIO_EXT, audioFile.type.split(";")[0].toLowerCase()))) {
      toast({ title: "Unsupported recording", description: "Use a supported audio file up to 18 MiB.", variant: "destructive" }); return;
    }
    setSubmitting(true);

    let recordingUrl: string | null = null;
    let audioMimeType: string | null = null;

    if (audioFile) {
      audioMimeType = audioFile.type.split(";")[0].toLowerCase();
      const ext = AUDIO_EXT[audioMimeType];
      const path = `${user.id}/${crypto.randomUUID()}.${ext}`;
      const { error: uploadError } = await supabase.storage.from("recordings").upload(path, audioFile, { contentType: audioMimeType, upsert: false, cacheControl: "0" });
      if (uploadError) { toast({ title: "Could not upload recording", description: "Please try again.", variant: "destructive" }); setSubmitting(false); return; }
      if (!uploadError) {
        // Store the path; we generate short-lived signed URLs at read time
        recordingUrl = path;
      }

    }

    const { data: inserted, error } = await supabase.from("visit_notes").insert({
      user_id: user.id,
      doctor_name: doctorName.trim(),
      visit_date: format(visitDate, "yyyy-MM-dd"),
      specialty: specialty || null,
      raw_notes: rawNotes || null,
      recording_url: recordingUrl,
      duration_seconds: audioDuration || null,
      processing_status: recordingUrl ? "transcribing" : rawNotes.trim() || pdfFile ? "analyzing" : null,
      language: lang,
    }).select().single();

    setSubmitting(false);
    if (error) {
      // Clean up only on known database rejection, not an ambiguous network failure.
      if (recordingUrl && currentUserId.current === user.id && /^(23[0-9A-Z]{3}|42501)$/.test(error.code || "")) {
        const { error: cleanupError } = await supabase.storage.from("recordings").remove([recordingUrl]);
        if (cleanupError) toast({ title: "Recording cleanup failed", description: "Contact support to remove the unsaved recording.", variant: "destructive" });
      }
      toast({ title: "Save failed", description: "Refresh your visits before trying again.", variant: "destructive" }); return;
    }

    if (currentUserId.current !== user.id) return;
    setModalOpen(false); resetForm(); fetchNotes();

    if (inserted?.id) {
      if (recordingUrl) processAudio(inserted.id, "", audioMimeType || "audio/webm", recordingUrl);
      else if (rawNotes.trim() || pdfFile) processText(inserted.id, rawNotes.trim(), pdfFile);
    }
  };

  const processAudio = async (id: string, audioBase64: string, mimeType: string, recordingPath?: string) => {
    try {
      const { data, error } = await aiInvoke("transcribe-audio", {
        body: { ...(recordingPath ? { recordingPath } : {audioBase64}), mimeType, language: lang },
      });
    if (error && (await handleAiGateError(error, navigate))) return;
      if (error) throw error;
      const parsed: any = data;
      if (typeof parsed.summary !== "string" || !parsed.summary.trim()) {
        throw new Error("Transcription returned no summary");
      }
      await supabase.from("visit_notes").update({
        ai_summary: (parsed.summary || "").slice(0, 300),
        ai_plain_english: parsed.summary || null,
        ai_transcript: { transcript: parsed.transcript || [], key_terms: parsed.key_terms || [] },
        ai_structured: parsed.structured || null,
        ai_follow_up_questions: parsed.follow_up_questions || [],
        processing_status: "done",
      }).eq("id", id);
    } catch (err) {
      // Do not log medical data or provider errors.
      await supabase.from("visit_notes").update({ processing_status: "failed" }).eq("id", id);
      toast({ title: "Transcription failed", description: "Please try again.", variant: "destructive" });
    }
    fetchNotes();
  };

  const processText = async (id: string, text: string, document?: File | null) => {
    try {
      let pdfBase64: string | undefined;
      if (document) {
        const bytes = new Uint8Array(await document.arrayBuffer());
        let binary = ""; const CHUNK = 8192;
        for (let i = 0; i < bytes.length; i += CHUNK) binary += String.fromCharCode(...bytes.subarray(i, i + CHUNK));
        pdfBase64 = btoa(binary);
      }
      const { data, error } = await aiInvoke("analyze-visit", {
        body: { text, language: lang, pdfBase64 },
      });
    if (error && (await handleAiGateError(error, navigate))) return;
      if (error) throw error;
      if (!data || typeof data.summary !== "string" || !data.summary.trim()) {
        throw new Error("Analysis returned no summary");
      }
      await supabase.from("visit_notes").update({
        ai_summary: (data.summary || "").slice(0, 300),
        ai_plain_english: data?.summary || null,
        ai_structured: data?.structured || null,
        ai_follow_up_questions: data?.follow_up_questions || [],
        ai_transcript: data?.key_terms ? { transcript: [], key_terms: data.key_terms } : null,
        processing_status: "done",
      }).eq("id", id);
    } catch (err) {
      // Do not log medical data or provider errors.
      await supabase.from("visit_notes").update({ processing_status: "failed" }).eq("id", id);
      toast({ title: "Analysis failed", description: "Please try again.", variant: "destructive" });
    }
    fetchNotes();
  };

  const reprocess = async (note: VisitNote) => {
    if(!access.paid){navigate("/plus");return;}
    if (note.recording_url) {
      await supabase.from("visit_notes").update({ processing_status: "transcribing" }).eq("id", note.id);
      fetchNotes();
      try {
        const url = await getSignedRecordingUrl(note.recording_url);
        if (!url) throw new Error("No recording URL");
        const res = await fetch(url);
        if (!res.ok) throw new Error("Recording unavailable");
        const blob = await res.blob();
        if (blob.size > MAX_RECORDING_BYTES) throw new Error("Recording too large");
        const buf = await blob.arrayBuffer();
        const bytes = new Uint8Array(buf);
        let bin = ""; const CH = 8192;
        for (let i = 0; i < bytes.length; i += CH) {
          bin += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, Math.min(i + CH, bytes.length))));
        }
        const b64 = btoa(bin);
        const mime = blob.type || "audio/webm";
        processAudio(note.id, b64, mime, extractRecordingPath(note.recording_url) || undefined);
      } catch (err) {
      // Do not log medical data or provider errors.
        await supabase.from("visit_notes").update({ processing_status: "failed" }).eq("id", note.id);
        toast({ title: "Could not load recording", variant: "destructive" });
        fetchNotes();
      }
      return;
    }
    await supabase.from("visit_notes").update({ processing_status: "analyzing" }).eq("id", note.id);
    fetchNotes();
    if (note.raw_notes) processText(note.id, note.raw_notes);
  };

  const handleDelete = async (id: string) => {
    if (!user || !window.confirm("Delete this visit and its saved recording? This cannot be undone.")) return;
    const note = notes.find(n => n.id === id); if (!note) return;
    if (note.recording_url) {
      const path = extractRecordingPath(note.recording_url);
      if (!path) { toast({ title: "Could not verify recording path", variant: "destructive" }); return; }
      const { error } = await supabase.storage.from("recordings").remove([path]);
      if (error) { toast({ title: "Could not delete recording", description: "Please retry.", variant: "destructive" }); return; }
    }
    const { error } = await supabase.from("visit_notes").delete().eq("id", id).eq("user_id", user.id);
    if (error) { toast({ title: "Could not delete visit", description: "Please retry.", variant: "destructive" }); return; }
    setSignedUrls({}); await fetchNotes();
  };

  const addTag = async (note: VisitNote, tag: string) => {
    const t = tag.trim(); if (!t) return;
    const next = Array.from(new Set([...(note.tags || []), t]));
    await supabase.from("visit_notes").update({ tags: next }).eq("id", note.id);
    fetchNotes();
  };
  const removeTag = async (note: VisitNote, tag: string) => {
    const next = (note.tags || []).filter((x) => x !== tag);
    await supabase.from("visit_notes").update({ tags: next }).eq("id", note.id);
    fetchNotes();
  };

  const buildHtml = (n: VisitNote) => {
    const s = n.ai_structured;
    const li = (arr?: string[]) => (arr?.length ? `<ul>${arr.map((x) => `<li>${escapeHtml(x)}</li>`).join("")}</ul>` : "");
    return `
      <div style="font-family:system-ui,sans-serif;color:#222;line-height:1.5">
        <h2 style="font-family:Georgia,serif">${escapeHtml(n.doctor_name)} — ${n.visit_date}</h2>
        <p style="background:#fff8dc;border:1px solid #e6c98a;padding:8px;border-radius:6px;font-size:13px">Not clinician-approved. AI-generated summary for personal understanding only.</p>
        ${n.ai_summary ? `<h3>Summary</h3><p>${escapeHtml(n.ai_summary)}</p>` : ""}
        ${s?.diagnosis ? `<h3>Diagnosis</h3><p>${escapeHtml(s.diagnosis)}</p>` : ""}
        ${s?.medications?.length ? `<h3>Medications</h3><ul>${s.medications.map((m) => `<li><b>${escapeHtml(m.name || "")}</b> ${escapeHtml([m.dose, m.frequency].filter(Boolean).join(" · "))}${m.purpose ? ` — ${escapeHtml(m.purpose)}` : ""}</li>`).join("")}</ul>` : ""}
        ${s?.tests_ordered?.length ? `<h3>Tests ordered</h3>${li(s.tests_ordered)}` : ""}
        ${s?.follow_ups?.length ? `<h3>Follow-ups</h3><ul>${s.follow_ups.map((f) => `<li>${escapeHtml(f.what || "")}${f.when ? ` · ${escapeHtml(f.when)}` : ""}</li>`).join("")}</ul>` : ""}
        ${s?.red_flags?.length ? `<h3>Watch for</h3>${li(s.red_flags)}` : ""}
        ${n.ai_follow_up_questions?.length ? `<h3>Questions to ask next visit</h3>${li(n.ai_follow_up_questions)}` : ""}
      </div>`;
  };

  const emailMe = async (n: VisitNote) => {
    if (!user?.email) { toast({ title: "No email on file", variant: "destructive" }); return; }
    toast({ title: "Sending…" });
    const { error } = await supabase.functions.invoke("send-email", {
      body: { to: user.email, subject: `Visit summary — ${n.doctor_name} · ${n.visit_date}`, html: buildHtml(n) },
    });
    if (error) toast({ title: "Send failed", description: error.message, variant: "destructive" });
    else toast({ title: "Sent to your inbox" });
  };

  const copyToClipboard = async (n: VisitNote) => {
    const txt = stripHtml(buildHtml(n));
    await navigator.clipboard.writeText(txt);
    toast({ title: "Copied to clipboard" });
  };

  const exportPdf = (n: VisitNote, includeTranscript = false) => {
    exportVisitToPdf({
      doctor_name: n.doctor_name,
      visit_date: n.visit_date,
      specialty: n.specialty,
      ai_summary: n.ai_summary,
      ai_structured: n.ai_structured,
      ai_follow_up_questions: n.ai_follow_up_questions,
      key_terms: n.ai_transcript?.key_terms,
      transcript: n.ai_transcript?.transcript,
      includeTranscript,
    });
  };

  if (authLoading || access.loading) {
    return <main className="min-h-screen flex items-center justify-center pt-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></main>;
  }

  return (
    <>
      <PageMeta title="My Doctor Visits | Clarify Health" description="Keep track of your doctor visits and get AI-powered summaries." canonical="/my-notes" />
      <main className="min-h-screen pt-28 pb-24 px-6">
        <div className="mx-auto max-w-[840px]">
          <div className="flex items-center justify-between mb-8 gap-4 flex-wrap">
            <h1 className="text-[36px] md:text-[44px] font-medium" style={{ fontFamily: "'Playfair Display', serif", letterSpacing: "-0.5px" }}>
              {t("notes.title")}
            </h1>
            {access.paid && <Dialog open={modalOpen} onOpenChange={(o) => { setModalOpen(o); if (!o) resetForm(); }}>
              <DialogTrigger asChild>
                <Button className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2">
                  <Plus className="h-4 w-4" />{t("notes.add")}
                </Button>
              </DialogTrigger>
              <DialogContent className="max-w-[520px] max-h-[90vh] overflow-y-auto">
                <DialogHeader>
                  <DialogTitle style={{ fontFamily: "'Playfair Display', serif" }}>{t("notes.addVisit")}</DialogTitle>
                </DialogHeader>
                <div className="space-y-4 mt-4">
                  <AIInputNotice />
                  <p className="text-xs text-muted-foreground">Only record a visit with the permission of everyone involved. Saved visit notes and recordings remain in your account until deleted.</p>
                  <div>
                    <Label className="text-[13px]">{t("notes.doctorName")}</Label>
                    <Input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Dr. Smith" className="mt-1" />
                  </div>
                  <div>
                    <Label className="text-[13px]">{t("notes.date")}</Label>
                    <Popover>
                      <PopoverTrigger asChild>
                        <Button variant="outline" className={cn("w-full justify-start text-left font-normal mt-1", !visitDate && "text-muted-foreground")}>
                          <CalendarIcon className="mr-2 h-4 w-4" />
                          {visitDate ? format(visitDate, "PPP") : "Pick a date"}
                        </Button>
                      </PopoverTrigger>
                      <PopoverContent className="w-auto p-0" align="start">
                        <Calendar mode="single" selected={visitDate} onSelect={(d) => d && setVisitDate(d)} initialFocus className="p-3 pointer-events-auto" />
                      </PopoverContent>
                    </Popover>
                  </div>
                  <div>
                    <Label className="text-[13px]">{t("notes.specialty")}</Label>
                    <Select value={specialty} onValueChange={setSpecialty}>
                      <SelectTrigger className="mt-1"><SelectValue placeholder="Select specialty" /></SelectTrigger>
                      <SelectContent>
                        {SPECIALTIES.map((s) => <SelectItem key={s} value={s}>{s}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </div>
                  <div>
                    <Label className="text-[13px]">{t("notes.notesLabel")}</Label>
                    <Textarea value={rawNotes} onChange={(e) => setRawNotes(e.target.value)} placeholder={t("notes.notesPlaceholder")} className="mt-1 min-h-[180px] text-[15px] leading-7" />
                    <div className="mt-3">
                      <Label htmlFor="medical-notes-upload" className="text-[13px]">Upload medical document (.txt, .md, .csv, .pdf)</Label>
                      <Input id="medical-notes-upload" type="file" accept=".txt,.md,.csv,.pdf,text/plain,text/markdown,text/csv,application/pdf" className="mt-1" onChange={(e) => void handleDocumentUpload(e.target.files?.[0])} />
                      {documentName && <p className="text-[12px] text-muted-foreground mt-1">Loaded: {documentName}</p>}
                    </div>
                  </div>
                  <div>
                    <Label className="text-[13px] mb-1.5 block">{t("notes.recording")}</Label>
                    <VisitRecorder
                      existingFile={audioFile}
                      onReady={(f, sec) => { setAudioFile(f); if (sec) setAudioDuration(sec); }}
                      onClear={() => { setAudioFile(null); setAudioDuration(0); }}
                    />
                  </div>
                  <Button onClick={handleSubmit} disabled={submitting || !doctorName.trim()} className="w-full bg-primary text-primary-foreground hover:bg-primary/90">
                    {submitting ? <Loader2 className="h-4 w-4 animate-spin" /> : t("notes.save")}
                  </Button>
                </div>
              </DialogContent>
            </Dialog>}
          </div>
          {!access.paid && <PlusGate signedIn={!!user} error={access.error}>Create and analyze new doctor visit notes with Plus. Your existing notes remain available to view, export or delete.</PlusGate>}

          {/* Search + tag filter */}
          {!loadingNotes && notes.length > 0 && (
            <div className="space-y-3 mb-6">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search visits, transcripts, tags…" className="pl-9" />
              </div>
              {allTags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  <button onClick={() => setActiveTag(null)} className={cn("text-[12px] px-2.5 py-1 rounded-full border", !activeTag ? "bg-primary text-primary-foreground border-primary" : "border-input text-muted-foreground hover:bg-muted")}>All</button>
                  {allTags.map((tg) => (
                    <button key={tg} onClick={() => setActiveTag(tg === activeTag ? null : tg)} className={cn("text-[12px] px-2.5 py-1 rounded-full border", activeTag === tg ? "bg-primary text-primary-foreground border-primary" : "border-input text-muted-foreground hover:bg-muted")}>
                      {tg}
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {loadingNotes ? (
            <div className="flex justify-center py-20"><Loader2 className="h-6 w-6 animate-spin text-primary" /></div>
          ) : notes.length === 0 ? (
            <div className="text-center py-20">
              <p className="text-muted-foreground text-[15px] mb-4" style={{ fontFamily: "'DM Sans', sans-serif" }}>{t("notes.empty")}</p>
              {access.paid && <Button onClick={() => setModalOpen(true)} className="bg-primary text-primary-foreground hover:bg-primary/90 gap-2"><Plus className="h-4 w-4" />{t("notes.add")}</Button>}
            </div>
          ) : filtered.length === 0 ? (
            <p className="text-center py-12 text-muted-foreground text-[14px]">No visits match.</p>
          ) : (
            <div className="space-y-4">
              {filtered.map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  recordingSignedUrl={signedUrls[note.id]}
                  expanded={expandedId === note.id}
                  onToggle={() => { setExpandedId(expandedId === note.id ? null : note.id); setSignedUrls({}); }}
                  onLoadRecording={() => void loadRecording(note)}
                  onDelete={() => handleDelete(note.id)}
                  onAddTag={(t) => addTag(note, t)}
                  onRemoveTag={(t) => removeTag(note, t)}
                  onReprocess={() => reprocess(note)}
                  onEmail={() => emailMe(note)}
                  onCopy={() => copyToClipboard(note)}
                  onExportPdf={(t) => exportPdf(note, t)}
                />
              ))}
            </div>
          )}
        </div>
      </main>
    </>
  );
};

function NoteCard({
  note, recordingSignedUrl, expanded, onToggle, onLoadRecording, onDelete, onAddTag, onRemoveTag, onReprocess, onEmail, onCopy, onExportPdf,
}: {
  note: VisitNote; recordingSignedUrl?: string; expanded: boolean; onToggle: () => void; onLoadRecording: () => void; onDelete: () => void;
  onAddTag: (t: string) => void; onRemoveTag: (t: string) => void;
  onReprocess: () => void; onEmail: () => void; onCopy: () => void;
  onExportPdf: (includeTranscript: boolean) => void;
}) {
  const [tagInput, setTagInput] = useState("");
  const processing = note.processing_status && note.processing_status !== "done" && note.processing_status !== "failed";

  return (
    <div className="rounded-md p-5 transition-colors" style={{ border: "0.5px solid hsl(var(--border))", background: "hsl(var(--card))" }}>
      <div className="flex items-start justify-between gap-3">
        <button className="text-left flex-1" onClick={onToggle}>
          <h3 className="text-[16px] font-medium text-foreground" style={{ fontFamily: "'DM Sans', sans-serif" }}>{note.doctor_name}</h3>
          <div className="flex items-center gap-3 mt-1 text-[13px] text-muted-foreground flex-wrap">
            <span>{format(new Date(note.visit_date), "MMM d, yyyy")}</span>
            {note.specialty && <><span>·</span><span>{note.specialty}</span></>}
            {note.duration_seconds ? <><span>·</span><span>{Math.round(note.duration_seconds / 60)} min recording</span></> : null}
            {processing && (
              <span className="inline-flex items-center gap-1 text-primary">
                <Loader2 className="h-3 w-3 animate-spin" />
                {note.processing_status === "transcribing" ? "Transcribing…" : "Analyzing…"}
              </span>
            )}
            {note.processing_status === "failed" && <span className="text-destructive">Processing failed</span>}
          </div>
          {note.ai_summary && !expanded && <p className="mt-2 text-[13px] text-muted-foreground line-clamp-2">{note.ai_summary}</p>}
          {!!note.tags?.length && (
            <div className="flex flex-wrap gap-1 mt-2">
              {note.tags.map((tg) => (
                <span key={tg} className="text-[11px] px-2 py-0.5 rounded-full bg-muted text-muted-foreground">{tg}</span>
              ))}
            </div>
          )}
        </button>
        <div className="flex items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="p-2 text-muted-foreground hover:text-foreground transition-colors" title="More">
                <MoreHorizontal className="h-4 w-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end">
              <DropdownMenuItem onClick={() => onExportPdf(false)} className="gap-2"><FileDown className="h-4 w-4" />Export PDF</DropdownMenuItem>
              {note.ai_transcript?.transcript?.length ? (
                <DropdownMenuItem onClick={() => onExportPdf(true)} className="gap-2"><FileDown className="h-4 w-4" />Export PDF with transcript</DropdownMenuItem>
              ) : null}
              <DropdownMenuItem onClick={onEmail} className="gap-2"><Mail className="h-4 w-4" />Email to me</DropdownMenuItem>
              <DropdownMenuItem onClick={onCopy} className="gap-2"><Copy className="h-4 w-4" />Copy summary</DropdownMenuItem>
              {(note.recording_url || note.raw_notes) && !processing && (
                <DropdownMenuItem onClick={onReprocess} className="gap-2">
                  <HelpCircle className="h-4 w-4" />
                  {note.recording_url ? "Transcribe & analyze recording" : "Re-analyze"}
                </DropdownMenuItem>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <button onClick={onDelete} className="p-2 text-muted-foreground hover:text-destructive transition-colors" title="Delete">
            <Trash2 className="h-4 w-4" />
          </button>
        </div>
      </div>

      {expanded && (
        <div className="mt-4 pt-4" style={{ borderTop: "0.5px solid hsl(var(--border))" }}>
          <div className="flex items-center justify-between mb-3 gap-3 flex-wrap">
            <span className="text-[10px] uppercase tracking-[1px] px-2 py-1 rounded-full bg-amber-100 text-amber-900 font-medium">Not clinician-approved</span>
            {note.recording_url && <div className="flex flex-wrap items-center gap-2">{recordingSignedUrl && <audio controls preload="none" src={recordingSignedUrl} className="h-9 max-w-full" />}<Button variant="outline" size="sm" onClick={onLoadRecording}>{recordingSignedUrl ? "Refresh playback link" : "Load recording"}</Button></div>}
          </div>

          <Tabs defaultValue="summary" className="w-full">
            <TabsList className="grid w-full grid-cols-4">
              <TabsTrigger value="summary">Summary</TabsTrigger>
              <TabsTrigger value="transcript" disabled={!note.ai_transcript?.transcript?.length}>Transcript</TabsTrigger>
              <TabsTrigger value="questions" disabled={!note.ai_follow_up_questions?.length}>Questions</TabsTrigger>
              <TabsTrigger value="glossary" disabled={!note.ai_transcript?.key_terms?.length}>Glossary</TabsTrigger>
            </TabsList>

            <TabsContent value="summary" className="mt-5 space-y-6">
              {note.raw_notes && (
                <div>
                  <p className="text-[11px] uppercase tracking-[1.2px] text-muted-foreground mb-1">Your notes</p>
                  <p className="text-[14px] whitespace-pre-wrap">{note.raw_notes}</p>
                </div>
              )}
              {note.ai_plain_english && (
                <div className="rounded-lg px-5 py-6 sm:px-7 sm:py-7" style={{ background: "hsl(var(--section-bg))" }}>
                  <p className="text-[11px] uppercase tracking-[1.2px] text-muted-foreground mb-4">Plain-English summary</p>
                  <MarkdownAnswer text={note.ai_plain_english} className="visit-summary-markdown" />
                </div>
              )}
              <StructuredBreakdown data={note.ai_structured} />
              {!!note.ai_follow_up_questions?.length && (
                <section className="rounded-lg border border-border/70 bg-card px-5 py-5 sm:px-6">
                  <h4 className="text-[16px] font-semibold mb-3">Questions to bring to your doctor</h4>
                  <ol className="list-decimal pl-5 space-y-2 text-[15px] leading-7">
                    {note.ai_follow_up_questions.map((question, i) => <li key={i}>{question}</li>)}
                  </ol>
                </section>
              )}
              {processing && !note.ai_plain_english && (
                <div className="flex items-center gap-2 text-[13px] text-muted-foreground">
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />Working on it…
                </div>
              )}
            </TabsContent>

            <TabsContent value="transcript" className="mt-4">
              <TranscriptView transcript={note.ai_transcript?.transcript} keyTerms={note.ai_transcript?.key_terms} />
            </TabsContent>

            <TabsContent value="questions" className="mt-4">
              <p className="text-[12px] text-muted-foreground mb-2">Personalized questions to ask at your next visit.</p>
              <ol className="list-decimal pl-5 space-y-2 text-[14px]">
                {(note.ai_follow_up_questions || []).map((q, i) => <li key={i}>{q}</li>)}
              </ol>
            </TabsContent>

            <TabsContent value="glossary" className="mt-4">
              <ul className="space-y-3">
                {(note.ai_transcript?.key_terms || []).map((k, i) => (
                  <li key={i}>
                    <div className="text-[14px] font-medium">{k.term}</div>
                    <div className="text-[13px] text-muted-foreground">{k.definition}</div>
                  </li>
                ))}
              </ul>
            </TabsContent>
          </Tabs>

          {/* Tag editor */}
          <div className="mt-5 pt-4" style={{ borderTop: "0.5px solid hsl(var(--border))" }}>
            <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-[1.2px] text-muted-foreground mb-2"><TagIcon className="h-3 w-3" />Tags</div>
            <div className="flex flex-wrap gap-1.5 items-center">
              {(note.tags || []).map((tg) => (
                <span key={tg} className="inline-flex items-center gap-1 text-[12px] px-2 py-1 rounded-full bg-muted">
                  {tg}
                  <button onClick={() => onRemoveTag(tg)} className="hover:text-destructive"><X className="h-3 w-3" /></button>
                </span>
              ))}
              <input
                value={tagInput}
                onChange={(e) => setTagInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && tagInput.trim()) { e.preventDefault(); onAddTag(tagInput); setTagInput(""); }
                }}
                placeholder="Add tag…"
                className="text-[12px] px-2 py-1 rounded-full border border-input bg-background w-28 outline-none focus:border-primary"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function escapeHtml(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]!));
}
function stripHtml(s: string) { return s.replace(/<[^>]+>/g, "").replace(/\s+\n/g, "\n").trim(); }

export default MyNotesPage;