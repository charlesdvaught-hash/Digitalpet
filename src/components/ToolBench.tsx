import { CircleDot, Hand, Sparkles, ThumbsDown, Cookie, Moon, Shrub } from 'lucide-react';
import type { ActiveTool } from '../game/renderer';

interface ToolBenchProps {
  activeTool: ActiveTool;
  resting: boolean;
  onSelectTool: (tool: ActiveTool) => void;
  onPraise: () => void;
  onDiscourage: () => void;
  onTossTreatNearPet: () => void;
  onToggleRest: () => void;
}

export function ToolBench({
  activeTool,
  resting,
  onSelectTool,
  onPraise,
  onDiscourage,
  onTossTreatNearPet,
  onToggleRest,
}: ToolBenchProps) {
  return (
    <div
      className="flex flex-wrap items-center justify-center gap-2.5 px-4 py-2.5 bg-[#2a2038] border-4 border-[#120d1a] rounded-xl snes-bevel"
      role="toolbar"
      aria-label="Playpen Toys and Tools"
    >
      <button
        type="button"
        onClick={() => onSelectTool('ball')}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 text-xs font-pixel transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px] ${
          activeTool === 'ball'
            ? 'bg-[#e64545] border-[#fbf6e8] text-[#fbf6e8]'
            : 'bg-[#3c2f50] border-[#120d1a] text-[#e3daf0] hover:bg-[#4c3c66]'
        }`}
        title="Click in the yard to throw the ball (1)"
      >
        <CircleDot className="w-4 h-4 shrink-0" />
        <span>Ball</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTool('hand')}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 text-xs font-pixel transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px] ${
          activeTool === 'hand'
            ? 'bg-[#4294c9] border-[#fbf6e8] text-[#fbf6e8]'
            : 'bg-[#3c2f50] border-[#120d1a] text-[#e3daf0] hover:bg-[#4c3c66]'
        }`}
        title="Click to pet, or click and hold to carry your companion (2)"
      >
        <Hand className="w-4 h-4 shrink-0" />
        <span>Pet</span>
      </button>

      <button
        type="button"
        onClick={onPraise}
        className="flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-[#120d1a] bg-[#ffd64d] hover:bg-[#ffe178] text-[#181221] text-xs font-pixel snes-bevel transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px]"
        title="Praise right after something good happens! (3)"
      >
        <Sparkles className="w-4 h-4 shrink-0" />
        <span>Praise</span>
      </button>

      <button
        type="button"
        onClick={onDiscourage}
        className="flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-[#120d1a] bg-[#5c487d] hover:bg-[#705996] text-[#fbf6e8] text-xs font-pixel snes-bevel transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px]"
        title="Gently discourage if your companion gets stuck or distracted (6)"
      >
        <ThumbsDown className="w-4 h-4 shrink-0" />
        <span>Discourage</span>
      </button>

      <button
        type="button"
        onClick={() => {
          if (activeTool === 'treat') {
            onTossTreatNearPet();
          } else {
            onSelectTool('treat');
          }
        }}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 text-xs font-pixel transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px] ${
          activeTool === 'treat'
            ? 'bg-[#db7c32] border-[#fbf6e8] text-[#fbf6e8]'
            : 'bg-[#3c2f50] border-[#120d1a] text-[#e3daf0] hover:bg-[#4c3c66]'
        }`}
        title="Click the yard to drop a treat, or click again to toss one nearby (4)"
      >
        <Cookie className="w-4 h-4 shrink-0" />
        <span>Treat</span>
      </button>

      <button
        type="button"
        onClick={() => onSelectTool('briar')}
        aria-pressed={activeTool === 'briar'}
        className="flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-[#120d1a] bg-[#3c2f50] text-[#e3daf0] hover:bg-[#4c3c66] aria-pressed:bg-[#8b3554] aria-pressed:border-[#fbf6e8] text-xs font-pixel cursor-pointer min-h-[42px]"
        title="Plant or drag a thorny patch and practice warning your companion (7)"
      >
        <Shrub className="w-4 h-4" />
        Briars
      </button>

      <button
        type="button"
        onClick={onToggleRest}
        className={`flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 text-xs font-pixel transition-colors cursor-pointer whitespace-nowrap shrink-0 min-h-[42px] ${
          resting
            ? 'bg-[#6d59a8] border-[#fbf6e8] text-[#fbf6e8]'
            : 'bg-[#3c2f50] border-[#120d1a] text-[#e3daf0] hover:bg-[#4c3c66]'
        }`}
        title="Let your companion curl up and recover energy (5)"
      >
        <Moon className="w-4 h-4 shrink-0" />
        <span>{resting ? 'Wake' : 'Nap'}</span>
      </button>
    </div>
  );
}
