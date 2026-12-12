import { useState } from 'react';
import { CheckCircle2, Flag, ShieldAlert, Trash2, X } from 'lucide-react';
import type { ToyApp } from '../types/os';

const REPORTS_STORAGE_KEY = 'pocketplay:v1:reports';

const REPORT_REASONS = [
  'Inappropriate or Unsafe Content',
  'Trademark / Intellectual Property Concern',
  'Crash, Freeze, or Broken Gameplay',
  'Sandbox / Security Concern',
];

export interface ReportModalProps {
  app: ToyApp;
  onClose: () => void;
  onDeleteApp?: (app: ToyApp) => void;
}

export function ReportModal({ app, onClose, onDeleteApp }: ReportModalProps) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');
  const [submitted, setSubmitted] = useState(false);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const record = {
      id: `rep_${Date.now().toString(36)}`,
      timestamp: Date.now(),
      appId: app.id,
      slug: app.slug,
      title: app.customization.title,
      version: app.currentVersion,
      reason,
      details: details.trim(),
    };
    try {
      const existingRaw = localStorage.getItem(REPORTS_STORAGE_KEY);
      const list = existingRaw ? (JSON.parse(existingRaw) as unknown[]) : [];
      if (Array.isArray(list)) {
        list.push(record);
        localStorage.setItem(REPORTS_STORAGE_KEY, JSON.stringify(list));
      }
    } catch {
      // Best-effort local storage
    }
    setSubmitted(true);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-slate-950/75 backdrop-blur-md p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report Toy Content"
    >
      <div
        data-testid="report-modal"
        className="w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl os-glass-strong text-slate-100 shadow-2xl overflow-hidden border border-white/15"
      >
        <div className="px-5 py-4 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-9 w-9 rounded-2xl bg-rose-500/20 border border-rose-500/35 text-rose-300 flex items-center justify-center">
              <Flag size={18} />
            </span>
            <div>
              <h2 className="text-base font-bold leading-tight">Report AI-Generated Toy</h2>
              <p className="text-xs text-slate-400">
                {app.customization.title} · v{app.currentVersion}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Report Modal"
            className="h-9 w-9 rounded-xl bg-white/5 hover:bg-white/15 flex items-center justify-center cursor-pointer"
          >
            <X size={18} />
          </button>
        </div>

        <div className="p-5">
          {submitted ? (
            <div className="space-y-4 text-center py-2">
              <CheckCircle2 size={40} className="mx-auto text-emerald-400" />
              <div className="space-y-1">
                <h3 className="text-sm font-bold">Report Recorded Locally</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  PocketPlay OS runs 100% locally on your device with zero cloud servers. Your report has been saved to
                  your local audit log, and you can immediately remove this toy from your vault below.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                {onDeleteApp && (
                  <button
                    type="button"
                    onClick={() => onDeleteApp(app)}
                    className="px-3.5 py-2 rounded-xl bg-rose-500/20 hover:bg-rose-500/35 border border-rose-500/40 text-rose-200 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={14} />
                    Remove This Toy
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-xs font-bold cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-xl bg-amber-500/10 border border-amber-400/25 p-3 text-[11px] text-amber-200 flex items-start gap-2">
                <ShieldAlert size={15} className="shrink-0 mt-0.5 text-amber-300" />
                <span>
                  AI-generated mini-apps are stored strictly on your device. Flag any unwanted, infringing, or broken
                  output to record it locally or delete the app immediately.
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-semibold text-slate-300">Reason</div>
                <div className="space-y-1.5">
                  {REPORT_REASONS.map((item) => (
                    <label
                      key={item}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-xl border text-xs cursor-pointer ${
                        reason === item
                          ? 'bg-rose-500/15 border-rose-400/50 text-rose-100'
                          : 'bg-slate-900/60 border-white/10 text-slate-300 hover:bg-white/10'
                      }`}
                    >
                      <input
                        type="radio"
                        name="report-reason"
                        checked={reason === item}
                        onChange={() => setReason(item)}
                        className="accent-rose-400"
                      />
                      <span>{item}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div className="space-y-1">
                <label htmlFor="report-details" className="text-xs font-semibold text-slate-300">
                  Additional Details (Optional)
                </label>
                <textarea
                  id="report-details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the issue or concern..."
                  className="w-full rounded-xl bg-slate-900/80 border border-white/15 px-3 py-2 text-xs outline-none focus:border-rose-400/60 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-xl bg-white/8 hover:bg-white/15 text-xs font-semibold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-rose-500 hover:bg-rose-400 text-white font-bold text-xs cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="px-5 py-3 border-t border-white/10 bg-slate-950/40 flex items-center justify-between text-[11px] text-slate-400">
          <span>Local on-device safety log</span>
          <a
            href="./privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-cyan-300 hover:text-cyan-200 hover:underline whitespace-nowrap"
          >
            Privacy Policy ↗
          </a>
        </div>
      </div>
    </div>
  );
}
