import React, { useState } from 'react';
import { CheckCircle2, Cpu, Key, X } from 'lucide-react';
import { getStoredGeminiKey, setStoredGeminiKey } from '../services/aiService';

interface SettingsModalProps {
  isOpen: boolean;
  serverOnline: boolean;
  serverGeminiConfigured: boolean;
  useDemoMode: boolean;
  onToggleDemoMode: (val: boolean) => void;
  onKeyUpdated: () => void;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  serverOnline,
  serverGeminiConfigured,
  useDemoMode,
  onToggleDemoMode,
  onKeyUpdated,
  onClose,
}) => {
  const [apiKey, setApiKey] = useState(() => getStoredGeminiKey());
  const [savedToast, setSavedToast] = useState(false);

  if (!isOpen) return null;

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setStoredGeminiKey(apiKey);
    onKeyUpdated();
    setSavedToast(true);
    setTimeout(() => setSavedToast(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="settings-modal-title"
    >
      <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between">
          <div>
            <h2 id="settings-modal-title" className="text-lg font-bold text-slate-900">
              AI Engine & Gemini Configuration
            </h2>
            <p className="mt-1 text-xs text-slate-500">
              Switch between live Gemini API analysis and built-in Demo Mode.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 transition hover:bg-slate-100 hover:text-slate-700"
            aria-label="Close modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs">
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600">API Server Proxy</span>
            <span
              className={`font-mono-num font-semibold ${
                serverOnline ? 'text-emerald-700' : 'text-slate-500'
              }`}
            >
              {serverOnline ? 'Connected' : 'Offline (Browser Fallback)'}
            </span>
          </div>
          <div className="flex items-center justify-between">
            <span className="font-medium text-slate-600">Server GEMINI_API_KEY</span>
            <span
              className={`font-mono-num font-semibold ${
                serverGeminiConfigured ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {serverGeminiConfigured ? 'Configured' : 'Not set in .env'}
            </span>
          </div>
        </div>

        <label className="mt-4 flex cursor-pointer items-center justify-between rounded-xl border border-slate-200 p-3.5 hover:bg-slate-50">
          <div className="pr-3">
            <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
              <Cpu className="h-4 w-4 text-indigo-600" />
              Force Built-in Demo Mode
            </span>
            <span className="mt-0.5 block text-xs text-slate-500">
              Uses instant local keyword & scoring heuristics without calling Gemini.
            </span>
          </div>
          <input
            type="checkbox"
            checked={useDemoMode}
            onChange={(e) => onToggleDemoMode(e.target.checked)}
            className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
          />
        </label>

        <form onSubmit={handleSave} className="mt-4 space-y-3">
          <div>
            <label className="mb-1 flex items-center gap-1.5 text-xs font-semibold text-slate-700">
              <Key className="h-3.5 w-3.5 text-slate-500" />
              Optional Browser Gemini API Key
            </label>
            <input
              type="password"
              value={apiKey}
              onChange={(e) => setApiKey(e.target.value)}
              placeholder="AIza..."
              className="font-mono w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-xs text-slate-900 focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
            />
            <p className="mt-1 text-[11px] text-slate-500">
              Stored only in your browser&apos;s localStorage to test live Gemini calls if the
              server <code className="font-mono">.env</code> key isn&apos;t set.
            </p>
          </div>

          <div className="flex items-center justify-between pt-1">
            {savedToast ? (
              <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Saved
              </span>
            ) : (
              <span />
            )}
            <button
              type="submit"
              className="min-h-[40px] rounded-xl bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-slate-800"
            >
              Save Settings
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
