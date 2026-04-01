import React from 'react';
import { EvaluationResult } from '../types';
import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts';

interface ResultsViewProps {
  result: EvaluationResult;
  onRestart: () => void;
}

const ResultsView: React.FC<ResultsViewProps> = ({ result, onRestart }) => {
  const chartData = Object.entries(result.scorecard || {}).map(([key, value]) => ({
    name: key.replace(/([A-Z])/g, ' $1').trim(), // Add space before camelCase
    score: value as number
  }));

  const getScoreColor = (score: number) => {
    if (score >= 8) return '#10b981'; // emerald-500
    if (score >= 5) return '#f59e0b'; // amber-500
    return '#ef4444'; // red-500
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 text-center">
        <h2 className="text-3xl font-bold text-slate-100 mb-2">Evaluation Complete</h2>
        <div className={`text-xl font-bold inline-block px-4 py-1 rounded-full ${
          (result.outcome || '').toLowerCase().includes('book') || (result.outcome || '').toLowerCase().includes('close') 
            ? 'bg-emerald-500/20 text-emerald-400' 
            : 'bg-red-500/20 text-red-400'
        }`}>
          {result.outcome || 'Completed'}
        </div>
        <p className="mt-4 text-slate-300 max-w-2xl mx-auto italic">"{result.reason}"</p>
      </div>

      <div className="grid md:grid-cols-2 gap-6">
        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-xl font-bold text-slate-100 mb-4">Performance Scorecard</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%" minWidth={0}>
              <BarChart data={chartData} layout="vertical" margin={{ left: 40 }}>
                <XAxis type="number" domain={[0, 10]} hide />
                <YAxis type="category" dataKey="name" width={100} tick={{ fill: '#94a3b8', fontSize: 12 }} />
                <Tooltip 
                  contentStyle={{ backgroundColor: '#1e293b', border: 'none', color: '#fff' }}
                  cursor={{ fill: 'transparent' }}
                />
                <Bar dataKey="score" radius={[0, 4, 4, 0]}>
                  {chartData.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={getScoreColor(entry.score)} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
          <h3 className="text-xl font-bold text-slate-100 mb-4">Top 3 Fixes</h3>
          <ul className="space-y-4">
            {(result.topFixes || []).map((fix, idx) => (
              <li key={idx} className="flex items-start">
                <span className="flex-shrink-0 w-6 h-6 rounded-full bg-blue-500/20 text-blue-400 flex items-center justify-center text-sm font-bold mr-3 mt-0.5">
                  {idx + 1}
                </span>
                <span className="text-slate-300">{fix}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="bg-slate-800 p-8 rounded-xl border border-slate-700">
        <h3 className="text-xl font-bold text-emerald-400 mb-6 border-b border-slate-700 pb-2">Prescribed Drills</h3>
        <div className="grid md:grid-cols-3 gap-6">
          <div className="space-y-2">
            <h4 className="font-bold text-slate-200">Discovery Drill</h4>
            <div className="bg-slate-900/50 p-4 rounded-lg text-sm text-slate-300 border border-slate-700">
              {result.drills?.discovery || 'No specific drill provided.'}
            </div>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-slate-200">Pitch Drill</h4>
            <div className="bg-slate-900/50 p-4 rounded-lg text-sm text-slate-300 border border-slate-700">
              {result.drills?.pitch || 'No specific drill provided.'}
            </div>
          </div>
          <div className="space-y-2">
            <h4 className="font-bold text-slate-200">Objection Drill</h4>
            <div className="bg-slate-900/50 p-4 rounded-lg text-sm text-slate-300 border border-slate-700">
              {result.drills?.objections || 'No specific drill provided.'}
            </div>
          </div>
        </div>
      </div>

      <div className="text-center">
        <button
          onClick={onRestart}
          className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 px-8 rounded-full transition-transform hover:scale-105 shadow-lg shadow-emerald-900/20"
        >
          Start New Session
        </button>
      </div>
    </div>
  );
};

export default ResultsView;