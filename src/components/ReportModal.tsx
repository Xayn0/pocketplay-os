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
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 p-0 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Report Toy Content"
    >
      <div
        data-testid="report-modal"
        className="w-full sm:max-w-md rounded-t-2xl sm:rounded-xl bg-[#1a1b20] border border-[#2f323e] text-slate-100 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-3.5 border-b border-[#2b2e38] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="h-8 w-8 rounded-lg bg-rose-500/12 border border-rose-500/30 text-rose-400 flex items-center justify-center">
              <Flag size={16} />
            </span>
            <div>
              <h2 className="text-sm sm:text-base font-semibold leading-tight">Report App</h2>
              <p className="text-xs text-slate-400">
                {app.customization.title} · v{app.currentVersion}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Report Modal"
            className="h-8 w-8 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 flex items-center justify-center cursor-pointer"
          >
            <X size={16} />
          </button>
        </div>

        <div className="p-5">
          {submitted ? (
            <div className="space-y-4 text-center py-2">
              <CheckCircle2 size={36} className="mx-auto text-emerald-400" />
              <div className="space-y-1">
                <h3 className="text-sm font-semibold">Report Recorded Locally</h3>
                <p className="text-xs text-slate-400 leading-relaxed">
                  PocketPlay OS runs locally on your device with zero cloud telemetry. Your report has been saved to your
                  local audit log, and you can immediately remove this app below.
                </p>
              </div>
              <div className="flex items-center justify-center gap-2 pt-1">
                {onDeleteApp && (
                  <button
                    type="button"
                    onClick={() => onDeleteApp(app)}
                    className="px-3.5 py-2 rounded-md bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/35 text-rose-200 text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer"
                  >
                    <Trash2 size={13} />
                    Remove This App
                  </button>
                )}
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 text-xs font-medium cursor-pointer"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="rounded-lg bg-amber-500/10 border border-amber-500/25 p-3 text-[11px] text-amber-200 flex items-start gap-2">
                <ShieldAlert size={14} className="shrink-0 mt-0.5 text-amber-300" />
                <span>
                  Generated mini-apps are stored strictly on your device. Flag any unwanted or broken output to log it
                  locally or remove the app.
                </span>
              </div>

              <div className="space-y-1.5">
                <div className="text-xs font-medium text-slate-300">Reason</div>
                <div className="space-y-1.5">
                  {REPORT_REASONS.map((item) => (
                    <label
                      key={item}
                      className={`flex items-center gap-2.5 px-3 py-2 rounded-md border text-xs cursor-pointer ${
                        reason === item
                          ? 'bg-rose-500/12 border-rose-400/45 text-rose-100'
                          : 'bg-[#22242c] border-[#2e323d] text-slate-300 hover:bg-[#292c36]'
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
                <label htmlFor="report-details" className="text-xs font-medium text-slate-300">
                  Additional Details (Optional)
                </label>
                <textarea
                  id="report-details"
                  rows={3}
                  value={details}
                  onChange={(e) => setDetails(e.target.value)}
                  placeholder="Describe the issue or concern..."
                  className="w-full rounded-md bg-[#141519] border border-[#2f323e] px-3 py-2 text-xs outline-none focus:border-rose-400/60 resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-3.5 py-2 rounded-md bg-[#23252d] hover:bg-[#2d303a] border border-white/8 text-xs font-medium cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-md bg-rose-500 hover:bg-rose-400 text-white font-semibold text-xs cursor-pointer"
                >
                  Submit Report
                </button>
              </div>
            </form>
          )}
        </div>
        <div className="px-5 py-3 border-t border-[#2b2e38] bg-[#16171c] flex items-center justify-between text-[11px] text-slate-400">
          <span>Local on-device safety log</span>
          <a
            href="./privacy.html"
            target="_blank"
            rel="noopener noreferrer"
            className="font-medium text-[#ff8a7a] hover:underline whitespace-nowrap"
          >
            Privacy Policy ↗
          </a>
        </div>
      </div>
    </div>
  );
}
