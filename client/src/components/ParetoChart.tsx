import React from 'react';
import type { MissionMetricResult, ParetoAxis } from '@shared/types';

interface ParetoChartProps {
  axes: [ParetoAxis, ParetoAxis, ParetoAxis];
  metrics: MissionMetricResult;
}

export function getBucketIndex(axis: ParetoAxis, value: number): number {
  const span = Math.max(1e-6, axis.max - axis.min);
  const ratio = Math.min(0.999, Math.max(0, (value - axis.min) / span));
  return Math.floor(ratio * axis.bins.length);
}

export function beatsTarget(axis: ParetoAxis, value: number): boolean {
  return axis.direction === 'lower' ? value <= axis.target : value >= axis.target;
}

export const ParetoChart: React.FC<ParetoChartProps> = ({ axes, metrics }) => {
  return (
    <div className="space-y-2.5" data-testid="pareto-chart">
      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[#9AA3B2]">
        <span className="font-medium text-[#EAE4D7]">How Your Solution Compares (3 Engineering Trade-Offs)</span>
        <div className="flex flex-wrap items-center gap-3 font-mono-tech text-[10px]">
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-full bg-[#EAE4D7]" /> Your Run
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-[#5CA4EA]/70" /> Target
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="inline-block h-2 w-2 rounded-sm bg-[#2B3546]" /> Typical Runs
          </span>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {axes.map((axis) => {
          const val = metrics[axis.key];
          const maxCount = Math.max(...axis.bins, 1);
          const bucketIdx = getBucketIndex(axis, val);
          const targetIdx = getBucketIndex(axis, axis.target);
          const won = beatsTarget(axis, val);

          return (
            <div key={axis.key} className="panel-inset p-3">
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-xs font-medium text-[#9AA3B2]">{axis.label}</span>
                <span className={`font-mono-tech text-xs font-bold ${won ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}`}>
                  {val} {axis.unit}
                </span>
              </div>
              <div className="mt-2 flex h-16 items-end gap-1" role="img" aria-label={`${axis.label}: ${val} ${axis.unit}`}>
                {axis.bins.map((count, i) => {
                  const hPct = Math.max(12, Math.round((count / maxCount) * 100));
                  const isPlayer = i === bucketIdx;
                  const isTarget = i === targetIdx;
                  return (
                    <div key={i} className="relative flex h-full flex-1 items-end">
                      <div
                        style={{ height: `${hPct}%` }}
                        className={`w-full rounded-t-sm transition-all ${
                          isPlayer
                            ? won
                              ? 'bg-[#3CC7B5]'
                              : 'bg-[#F2A65A]'
                            : isTarget
                              ? 'bg-[#5CA4EA]/55'
                              : 'bg-[#2B3546]'
                        }`}
                      />
                      {isPlayer && (
                        <div className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-[#EAE4D7]" />
                      )}
                    </div>
                  );
                })}
              </div>
              <div className="font-mono-tech mt-1.5 flex items-center justify-between text-[10px]">
                <span className="text-[#6B7688]">
                  Goal {axis.direction === 'lower' ? '≤' : '≥'} {axis.target} {axis.unit}
                </span>
                <span className={won ? 'text-[#3CC7B5]' : 'text-[#F2A65A]'}>
                  {won ? 'Beat Target' : 'Can Optimize'}
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
