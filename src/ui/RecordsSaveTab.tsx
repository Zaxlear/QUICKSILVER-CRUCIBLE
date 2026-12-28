/**
 * 轮回纪事「存档导入 / 导出」分页子组件（src/ui/RecordsSaveTab.tsx，严格 <= 100 行）。
 */

import { useState } from 'preact/hooks';
import { PlayerProfile } from '../core/PlayerProfileStore';

export function RecordsSaveTab() {
  const [importDraft, setImportDraft] = useState('');
  const [saveNotice, setSaveNotice] = useState<{ readonly ok: boolean; readonly text: string } | null>(null);

  const handleDownloadJson = (): void => {
    const json = PlayerProfile.exportSaveJson();
    try {
      const blob = new Blob([json], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `quicksilver-crucible-save-${Date.now()}.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSaveNotice({ ok: true, text: '已下载本地 JSON 存档备份文件。' });
    } catch {
      setImportDraft(json);
      setSaveNotice({ ok: true, text: '已生成存档 JSON 内容于下方文本框中，请复制保存。' });
    }
  };

  const handleCopyJson = (): void => {
    const json = PlayerProfile.exportSaveJson();
    setImportDraft(json);
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(json).then(
        () => setSaveNotice({ ok: true, text: '存档 JSON 已复制到剪贴板！' }),
        () => setSaveNotice({ ok: true, text: '已填入下方文本框，可手动全选复制。' })
      );
    } else {
      setSaveNotice({ ok: true, text: '已填入下方文本框，可手动全选复制。' });
    }
  };

  const handleImportJson = (): void => {
    const res = PlayerProfile.importSaveJson(importDraft.trim());
    setSaveNotice({ ok: res.ok, text: res.messageZh });
  };

  return (
    <div class="space-y-2.5">
      <div class="text-[10px] text-[#B8C4D4] leading-relaxed">
        可将本地成就、印记、称号、九号涂装、万象图鉴、轮回战绩与自定义键位打包导出为 JSON 文件，随时在任意设备恢复。
      </div>
      <div class="flex flex-wrap gap-2">
        <button
          type="button"
          data-ui-interactive="true"
          data-testid="btn-export-save-file"
          onClick={handleDownloadJson}
          class="cursor-pointer px-3 py-1.5 bg-[#0B1F1D] hover:bg-[#12332F] border border-[#3CE682] text-[11px] font-bold text-[#3CE682]"
        >
          ↓ 导出 JSON 存档文件
        </button>
        <button
          type="button"
          data-ui-interactive="true"
          data-testid="btn-copy-save-json"
          onClick={handleCopyJson}
          class="cursor-pointer px-3 py-1.5 bg-[#161824] hover:bg-[#1E2233] border border-[#38BDF8] text-[11px] font-bold text-[#38BDF8]"
        >
          ⎘ 复制存档 JSON
        </button>
        <button
          type="button"
          data-ui-interactive="true"
          data-testid="btn-import-save-json"
          onClick={handleImportJson}
          class="cursor-pointer px-3 py-1.5 bg-[#3D2817] hover:bg-[#593A1E] border border-[#FBBF24] text-[11px] font-bold text-[#FBBF24]"
        >
          ↑ 从下方文本导入恢复
        </button>
      </div>
      {saveNotice && (
        <div
          class={`text-[10px] px-2.5 py-1.5 border ${
            saveNotice.ok ? 'bg-[#0B1F1D] border-[#3CE682] text-[#3CE682]' : 'bg-[#240B12] border-[#E11D48] text-[#FB7185]'
          }`}
        >
          {saveNotice.text}
        </div>
      )}
      <textarea
        value={importDraft}
        onInput={(ev) => setImportDraft((ev.currentTarget as HTMLTextAreaElement).value)}
        placeholder="在此粘贴《水银坩埚》导出的 JSON 档案内容，再点击上方「导入恢复」..."
        rows={7}
        class="w-full bg-[#0B0C10] border border-[#414A6B] p-2 text-[10px] text-[#E8EFF5] outline-none focus:border-[#FBBF24] select-text"
      />
    </div>
  );
}
