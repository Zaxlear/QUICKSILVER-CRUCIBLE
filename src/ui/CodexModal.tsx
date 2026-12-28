/**
 * 五分页「炼金秘录（Codex）」主弹窗（src/ui/CodexModal.tsx，严格 <= 110 行）。
 */

import { useEffect, useState } from 'preact/hooks';
import {
  CodexArsenalTab, CodexBestiaryTab, CodexChronicleTab, CodexControlsTab, CodexWorldTab,
} from './CodexTabs';

export type CodexTabId = 'CONTROLS' | 'ARSENAL' | 'WORLD' | 'BESTIARY' | 'CHRONICLE';

export interface CodexModalProps {
  readonly open: boolean;
  readonly initialTab: CodexTabId;
  readonly onClose: () => void;
}

const CODEX_TABS: ReadonlyArray<{ readonly id: CodexTabId; readonly labelZh: string }> = [
  { id: 'CONTROLS', labelZh: '操作与机制' },
  { id: 'ARSENAL', labelZh: '兵器与技艺' },
  { id: 'WORLD', labelZh: '群落与征兆' },
  { id: 'BESTIARY', labelZh: '万象图鉴' },
  { id: 'CHRONICLE', labelZh: '残页纪事' },
];

export function CodexModal({ open, initialTab, onClose }: CodexModalProps) {
  const [tab, setTab] = useState<CodexTabId>(initialTab);

  useEffect(() => {
    if (open) setTab(initialTab);
  }, [open, initialTab]);

  if (!open) return null;

  return (
    <div
      data-testid="codex-modal"
      role="dialog"
      aria-modal="true"
      class="pointer-events-auto fixed inset-0 z-45 bg-[#0B0C10]/88 flex items-center justify-center qc-modal-backdrop"
    >
      <div class="qc-panel qc-anim-fade max-w-4xl w-full max-h-full flex flex-col">
        <div class="flex flex-wrap items-center justify-between gap-2 border-b border-[#3D2817] px-4 py-3">
          <div>
            <div class="text-[9px] tracking-[0.24em] text-[#38BDF8] uppercase">
              ALCHEMICAL CODEX · 炼金秘录
            </div>
            <h2 class="text-sm font-bold text-[#F8FAFC]">尖塔战斗法则、兵械图谱与大煅烧编年史</h2>
          </div>
          <button
            type="button"
            data-ui-interactive="true"
            data-testid="btn-close-codex"
            onClick={onClose}
            class="cursor-pointer px-2.5 py-1 bg-[#240B12] hover:bg-[#3B121E] border border-[#E11D48] text-[10px] font-bold text-[#FB7185]"
          >
            关闭 <span class="qc-kbd ml-1">ESC</span>
          </button>
        </div>

        <div class="flex flex-wrap items-center gap-1.5 px-4 py-2 border-b border-[#272C42] bg-[#0B0C10]/65">
          {CODEX_TABS.map((t) => (
            <button
              key={t.id}
              type="button"
              data-ui-interactive="true"
              data-testid={`codex-tab-${t.id}`}
              onClick={() => setTab(t.id)}
              class={`cursor-pointer px-3 py-1 border text-[11px] font-bold transition-colors ${
                tab === t.id
                  ? 'bg-[#3D2817] border-[#FBBF24] text-[#FBBF24]'
                  : 'bg-[#11131C] hover:bg-[#1E2233] border-[#323954] text-[#B8C4D4]'
              }`}
            >
              {t.labelZh}
            </button>
          ))}
        </div>

        <div class="p-4 overflow-y-auto qc-scroll-region flex-1">
          {tab === 'CONTROLS' && <CodexControlsTab />}
          {tab === 'ARSENAL' && <CodexArsenalTab />}
          {tab === 'WORLD' && <CodexWorldTab />}
          {tab === 'BESTIARY' && <CodexBestiaryTab />}
          {tab === 'CHRONICLE' && <CodexChronicleTab />}
        </div>
      </div>
    </div>
  );
}
