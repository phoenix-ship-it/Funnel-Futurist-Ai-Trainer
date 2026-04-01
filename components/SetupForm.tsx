import React, { useState } from 'react';
import { AppConfig, RoleType, FocusArea, ProspectSource } from '../types';

interface SetupFormProps {
  onComplete: (config: AppConfig) => void;
  isGenerating: boolean;
}

const SetupForm: React.FC<SetupFormProps> = ({ onComplete, isGenerating }) => {
  const [step, setStep] = useState(1);
  const [config, setConfig] = useState<Partial<AppConfig>>({
    role: RoleType.SETTER,
    focus: FocusArea.FULL_CALL,
    market: '',
    offerDetails: '',
    pitch: '',
    prospectSource: ProspectSource.GENERATE
  });

  const handleChange = (field: keyof AppConfig, value: any) => {
    setConfig(prev => ({ ...prev, [field]: value }));
  };

  const nextStep = () => setStep(prev => prev + 1);
  const prevStep = () => setStep(prev => prev - 1);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onComplete(config as AppConfig);
  };

  return (
    <div className="max-w-2xl mx-auto bg-slate-800 p-8 rounded-xl shadow-2xl border border-slate-700 text-slate-100">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-emerald-400 mb-2">Session Setup</h2>
        <div className="flex space-x-2 text-sm text-slate-400">
          <span className={step >= 1 ? "text-emerald-400" : ""}>Role & Focus</span>
          <span>&rarr;</span>
          <span className={step >= 2 ? "text-emerald-400" : ""}>Offer Context</span>
          <span>&rarr;</span>
          <span className={step >= 3 ? "text-emerald-400" : ""}>Prospect</span>
        </div>
      </div>

      <form onSubmit={handleSubmit}>
        {step === 1 && (
          <div className="space-y-6">
            <div>
              <label className="block mb-2 font-medium text-slate-300">Role Type</label>
              <div className="grid grid-cols-2 gap-4">
                {Object.values(RoleType).map((role) => (
                  <button
                    key={role}
                    type="button"
                    onClick={() => handleChange('role', role)}
                    className={`p-4 rounded-lg border-2 transition-all ${
                      config.role === role
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                        : 'border-slate-600 hover:border-slate-500'
                    }`}
                  >
                    {role}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block mb-2 font-medium text-slate-300">Focus Area</label>
              <select
                value={config.focus}
                onChange={(e) => handleChange('focus', e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg p-3 focus:ring-2 focus:ring-emerald-500 outline-none"
              >
                {Object.values(FocusArea).map((focus) => (
                  <option key={focus} value={focus}>{focus}</option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={nextStep}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-lg transition-colors"
            >
              Next: Offer Context
            </button>
          </div>
        )}

        {step === 2 && (
          <div className="space-y-6">
            <div>
              <label className="block mb-2 font-medium text-slate-300">Market / Niche</label>
              <input
                type="text"
                placeholder="e.g. High-ticket fitness coaching for dads"
                value={config.market}
                onChange={(e) => handleChange('market', e.target.value)}
                className="w-full bg-slate-700 border border-slate-600 rounded-lg p-3 outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block mb-2 font-medium text-slate-300">Offer Details (Bullets)</label>
              <textarea
                placeholder="Who it's for, promise, timeline, price, mechanism..."
                value={config.offerDetails}
                onChange={(e) => handleChange('offerDetails', e.target.value)}
                className="w-full h-32 bg-slate-700 border border-slate-600 rounded-lg p-3 outline-none focus:border-emerald-500"
                required
              />
            </div>

            <div>
              <label className="block mb-2 font-medium text-slate-300">Pitch / Script (Optional)</label>
              <textarea
                placeholder="Paste your talk track here or leave blank to auto-generate baseline."
                value={config.pitch}
                onChange={(e) => handleChange('pitch', e.target.value)}
                className="w-full h-24 bg-slate-700 border border-slate-600 rounded-lg p-3 outline-none focus:border-emerald-500"
              />
            </div>

            <div className="flex space-x-4">
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-lg"
              >
                Back
              </button>
              <button
                type="button"
                onClick={nextStep}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-lg"
              >
                Next: Prospect
              </button>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-6">
             <div>
              <label className="block mb-2 font-medium text-slate-300">Prospect Source</label>
              <div className="flex space-x-4">
                {Object.values(ProspectSource).map((source) => (
                  <button
                    key={source}
                    type="button"
                    onClick={() => handleChange('prospectSource', source)}
                    className={`flex-1 p-3 rounded-lg border text-sm ${
                      config.prospectSource === source
                        ? 'border-emerald-500 bg-emerald-500/10 text-emerald-400'
                        : 'border-slate-600'
                    }`}
                  >
                    {source === ProspectSource.GENERATE ? 'Generate AI Prospect' : 'Use Custom Prospect'}
                  </button>
                ))}
              </div>
            </div>

            {config.prospectSource === ProspectSource.GENERATE ? (
              <div className="grid grid-cols-2 gap-4">
                <div className="col-span-2">
                   <label className="block text-xs text-slate-400 mb-1">Temperament</label>
                   <select 
                      onChange={(e) => handleChange('temperament', e.target.value)}
                      className="w-full bg-slate-700 p-2 rounded border border-slate-600"
                   >
                     <option value="Skeptical">Skeptical</option>
                     <option value="Friendly">Friendly</option>
                     <option value="Rushed">Rushed</option>
                     <option value="Analytical">Analytical</option>
                     <option value="Price-sensitive">Price-sensitive</option>
                   </select>
                </div>
                <div>
                   <label className="block text-xs text-slate-400 mb-1">Difficulty</label>
                   <select 
                      onChange={(e) => handleChange('complexity', e.target.value)}
                      className="w-full bg-slate-700 p-2 rounded border border-slate-600"
                   >
                     <option value="Medium">Medium</option>
                     <option value="Simple">Simple</option>
                     <option value="Hard">Hard</option>
                   </select>
                </div>
                <div>
                   <label className="block text-xs text-slate-400 mb-1">Constraint</label>
                   <select 
                      onChange={(e) => handleChange('primaryConstraint', e.target.value)}
                      className="w-full bg-slate-700 p-2 rounded border border-slate-600"
                   >
                     <option value="Money">Money</option>
                     <option value="Time">Time</option>
                     <option value="Trust">Trust</option>
                     <option value="Spouse">Spouse</option>
                   </select>
                </div>
              </div>
            ) : (
               <div>
                <label className="block mb-2 font-medium text-slate-300">Prospect Details</label>
                <textarea
                  placeholder="Name, Age, Job, Goal, Pain, Objections..."
                  value={config.customProspectDetails}
                  onChange={(e) => handleChange('customProspectDetails', e.target.value)}
                  className="w-full h-32 bg-slate-700 border border-slate-600 rounded-lg p-3 outline-none focus:border-emerald-500"
                />
              </div>
            )}

            <div className="flex space-x-4 pt-4">
              <button
                type="button"
                onClick={prevStep}
                className="flex-1 bg-slate-700 hover:bg-slate-600 text-white py-3 rounded-lg"
              >
                Back
              </button>
              <button
                type="submit"
                disabled={isGenerating}
                className="flex-1 bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-lg disabled:opacity-50 flex justify-center items-center"
              >
                {isGenerating ? (
                  <span className="animate-pulse">Initializing...</span>
                ) : (
                  "Start Training"
                )}
              </button>
            </div>
          </div>
        )}
      </form>
    </div>
  );
};

export default SetupForm;
