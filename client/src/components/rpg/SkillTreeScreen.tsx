import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Lock, Play, Sparkles } from 'lucide-react';
import {
  SKILL_BRANCHES,
  SKILL_TREE_NODES,
  computeArchitectStats,
  type SkillTreeNode,
} from '@shared/rpgData';
import type { MissionId, MissionProgress } from '@shared/types';
import { ArchitectPortrait } from '@client/game/characterRig';
import { audioEngine } from '@client/audio/audioEngine';

interface SkillTreeScreenProps {
  playerName: string;
  progress: Record<string, MissionProgress | undefined>;
  unlockedCount: number;
  onBack: () => void;
  onLaunchMission: (missionId: MissionId) => void;
}

export const SkillTreeScreen: React.FC<SkillTreeScreenProps> = ({
  playerName,
  progress,
  unlockedCount,
  onBack,
  onLaunchMission,
}) => {
  const [selectedNodeId, setSelectedNodeId] = useState<string>('node-5.1');
  const stats = useMemo(() => computeArchitectStats(progress, unlockedCount), [progress, unlockedCount]);

  const isNodeCleared = (node: SkillTreeNode) => {
    if (node.id === 'root-architect') return true;
    if (!node.missionId) return false;
    const st = progress[node.missionId]?.status;
    return st === 'cleared' || st === 'mastered';
  };

  const isNodeAvailable = (node: SkillTreeNode) => {
    if (isNodeCleared(node)) return true;
    return node.prereqs.every((pid) => {
      const parent = SKILL_TREE_NODES.find((n) => n.id === pid);
      return parent ? isNodeCleared(parent) : false;
    });
  };

  const branchColor = (branchId: SkillTreeNode['branchId']) => {
    if (branchId === 'root') return '#00E5FF';
    return SKILL_BRANCHES.find((b) => b.id === branchId)?.color ?? '#00E5FF';
  };

  const selectedNode = SKILL_TREE_NODES.find((n) => n.id === selectedNodeId) ?? SKILL_TREE_NODES[0];
  const selectedCleared = isNodeCleared(selectedNode);
  const selectedAvail = isNodeAvailable(selectedNode);

  return (
    <div data-testid="skill-tree-view" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <ArchitectPortrait size={44} mood="focused" />
          <div>
            <div className="font-mono-tech text-[10px] uppercase tracking-widest text-[#00E5FF]">
              {playerName} · LVL {stats.level} · Skill Points: {stats.skillPointsAvailable}
            </div>
            <h1 className="text-xl font-bold text-[#EAE4D7] sm:text-2xl">
              Knowledge Matrix Skill Tree
            </h1>
          </div>
        </div>
        <button
          type="button"
          onClick={onBack}
          className="touch-btn inline-flex items-center gap-1.5 rounded-lg border border-[#2B3546] bg-[#171D27] px-3 text-xs font-medium text-[#EAE4D7] hover:border-[#00E5FF]"
        >
          <ArrowLeft size={14} /> World Map
        </button>
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Interactive SVG Constellation */}
        <div className="panel-card overflow-x-auto border-[#00E5FF]/35 bg-[#080F1D] p-2 lg:col-span-8">
          <svg
            viewBox="0 0 1000 520"
            className="h-auto min-w-[640px] w-full select-none"
            role="img"
            aria-label="Knowledge Matrix constellation skill tree"
          >
            <defs>
              <radialGradient id="nf-root-glow" cx="50%" cy="85%" r="55%">
                <stop offset="0%" stopColor="#00E5FF" stopOpacity="0.22" />
                <stop offset="100%" stopColor="#080F1D" stopOpacity="0" />
              </radialGradient>
            </defs>
            <rect width="1000" height="520" fill="url(#nf-root-glow)" />

            {/* Branch Titles */}
            <text x="112" y="152" textAnchor="middle" fill="#5CA4EA" fontSize="11" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
              CS & HARDWARE
            </text>
            <text x="240" y="62" fill="#A855F7" fontSize="11" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
              MATH & DEEP LEARNING
            </text>
            <text x="500" y="88" textAnchor="middle" fill="#00E5FF" fontSize="11" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
              AUTONOMOUS AGENTS
            </text>
            <text x="720" y="66" textAnchor="middle" fill="#E85D4A" fontSize="11" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
              CYBER & SANDBOXING
            </text>
            <text x="860" y="38" textAnchor="middle" fill="#F2A65A" fontSize="11" fontWeight="700" fontFamily="Space Grotesk, sans-serif">
              PROD MLOPS & RAG
            </text>

            {/* Constellation edges */}
            {SKILL_TREE_NODES.map((node) =>
              node.prereqs.map((pid) => {
                const parent = SKILL_TREE_NODES.find((p) => p.id === pid);
                if (!parent) return null;
                const lit = isNodeCleared(parent);
                const col = branchColor(node.branchId);
                return (
                  <line
                    key={`${pid}->${node.id}`}
                    x1={parent.pos.x}
                    y1={parent.pos.y}
                    x2={node.pos.x}
                    y2={node.pos.y}
                    stroke={lit ? col : '#2B3546'}
                    strokeWidth={lit ? 3 : 1.6}
                    strokeOpacity={lit ? 0.9 : 0.7}
                    strokeDasharray={lit ? undefined : '5 5'}
                  />
                );
              }),
            )}

            {/* Nodes */}
            {SKILL_TREE_NODES.map((node) => {
              const cleared = isNodeCleared(node);
              const avail = isNodeAvailable(node);
              const isSel = node.id === selectedNode.id;
              const col = branchColor(node.branchId);
              const r = node.id === 'root-architect' ? 28 : 17;

              return (
                <g
                  key={node.id}
                  data-testid={`skill-node-${node.id}`}
                  onClick={() => {
                    audioEngine.play('click');
                    setSelectedNodeId(node.id);
                  }}
                  className="cursor-pointer"
                >
                  {isSel && (
                    <circle cx={node.pos.x} cy={node.pos.y} r={r + 8} fill="none" stroke="#FFFFFF" strokeWidth="2" strokeOpacity="0.85" />
                  )}
                  <circle
                    cx={node.pos.x}
                    cy={node.pos.y}
                    r={r}
                    fill={cleared ? '#122238' : avail ? '#0D1729' : '#090F1A'}
                    stroke={cleared ? col : avail ? col : '#334155'}
                    strokeWidth={cleared ? 3 : 2}
                    opacity={avail ? 1 : 0.55}
                  />
                  <text
                    x={node.pos.x}
                    y={node.pos.y + 4}
                    textAnchor="middle"
                    fill={cleared ? '#3CC7B5' : avail ? col : '#6B7688'}
                    fontSize={node.id === 'root-architect' ? '10' : '9.5'}
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {node.id === 'root-architect' ? 'ROOT' : node.missionId}
                  </text>
                  <text
                    x={node.pos.x}
                    y={node.pos.y + r + 14}
                    textAnchor="middle"
                    fill={isSel ? '#FFFFFF' : avail ? '#EAE4D7' : '#6B7688'}
                    stroke="#080F1D"
                    strokeWidth="4"
                    strokeLinejoin="round"
                    style={{ paintOrder: 'stroke' }}
                    fontSize="10"
                    fontWeight={isSel ? '700' : '500'}
                    fontFamily="Space Grotesk, sans-serif"
                  >
                    {node.label}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>

        {/* Right Node Inspector */}
        <div data-testid="skill-node-inspector" className="panel-card flex flex-col justify-between gap-4 border-[#2B3546] bg-[#0D1626] p-4 lg:col-span-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between gap-2">
              <span
                className="font-mono-tech rounded px-2 py-0.5 text-[10px] font-bold uppercase"
                style={{ backgroundColor: `${branchColor(selectedNode.branchId)}25`, color: branchColor(selectedNode.branchId) }}
              >
                {selectedCleared ? 'MASTERED' : selectedAvail ? 'AVAILABLE' : 'LOCKED'}
              </span>
              {selectedCleared ? (
                <CheckCircle2 size={18} className="text-[#3CC7B5]" />
              ) : !selectedAvail ? (
                <Lock size={16} className="text-[#6B7688]" />
              ) : (
                <Sparkles size={16} className="text-[#F2A65A]" />
              )}
            </div>

            <div>
              <div className="font-mono-tech text-[10px] uppercase text-[#9AA3B2]">
                {selectedNode.missionId ? `Linked Mission ${selectedNode.missionId}` : 'Foundation Core'}
              </div>
              <h2 className="text-lg font-bold text-[#EAE4D7]">{selectedNode.label}</h2>
            </div>

            <div className="panel-inset space-y-2 p-3 text-xs leading-relaxed text-[#EAE4D7]/90">
              <p>{selectedNode.perkSummary}</p>
              <p className="text-[#3CC7B5]">{selectedNode.unlocksDetail}</p>
            </div>

            {selectedNode.prereqs.length > 0 && (
              <div className="font-mono-tech text-[11px] text-[#9AA3B2]">
                Prerequisite:{' '}
                {selectedNode.prereqs
                  .map((id) => SKILL_TREE_NODES.find((n) => n.id === id)?.label ?? id)
                  .join(', ')}
              </div>
            )}
          </div>

          {selectedNode.missionId && (
            <button
              type="button"
              data-testid="skill-launch-lab-btn"
              onClick={() => onLaunchMission(selectedNode.missionId!)}
              className="touch-btn inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#00E5FF] px-4 py-2.5 text-xs font-bold text-[#0A111D] hover:bg-[#5ceeff]"
            >
              <Play size={14} /> {selectedCleared ? `Replay Lab ${selectedNode.missionId}` : `Launch Lab ${selectedNode.missionId}`}
            </button>
          )}
        </div>
      </div>

      {/* Bottom completion strip */}
      <div className="panel-card flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 font-mono-tech text-[11px] text-[#9AA3B2]">
        <span>Curriculum Completion: <strong className="text-[#00E5FF]">{stats.completionPct}%</strong></span>
        <span>Cleared Nodes: <strong className="text-[#3CC7B5]">{stats.clearedCount} / {stats.totalMissions}</strong></span>
        <span>Mastery Tier: <strong className="text-[#F2A65A]">{stats.title}</strong></span>
      </div>
    </div>
  );
};
