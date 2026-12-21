import { BookOpen, Heart, Volume2, VolumeX, HelpCircle, LogOut } from 'lucide-react';

interface SideRailProps {
  muted: boolean;
  onToggleMute: () => void;
  onOpenJournal: () => void;
  onOpenBreedRoster: () => void;
  onOpenGuide: () => void;
  onSaveAndExit: () => void;
}

export function SideRail({
  muted,
  onToggleMute,
  onOpenJournal,
  onOpenBreedRoster,
  onOpenGuide,
  onSaveAndExit,
}: SideRailProps) {
  const btnClass =
    'w-11 h-11 flex items-center justify-center rounded-lg bg-[#2a2038] hover:bg-[#3c2f50] border-2 border-[#120d1a] text-[#fbf6e8] snes-bevel transition-colors cursor-pointer';

  return (
    <aside
      className="flex flex-row md:flex-col items-center gap-2.5 shrink-0 panel-gold bg-[#271e35]/90 rounded-xl p-2"
      aria-label="Playpen Menu"
    >
      <button
        type="button"
        onClick={onOpenJournal}
        className={btnClass}
        title="Meadow Journal & Save File"
        aria-label="Meadow Journal and Save File"
      >
        <BookOpen className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onOpenBreedRoster}
        className={btnClass}
        title="Keep & Breed Companions"
        aria-label="Keep and Breed Companions"
      >
        <Heart className="w-5 h-5 text-[#ff8fb1]" />
      </button>

      <button
        type="button"
        onClick={onToggleMute}
        className={btnClass}
        title={muted ? 'Unmute Sound' : 'Mute Sound'}
        aria-label={muted ? 'Unmute Sound' : 'Mute Sound'}
      >
        {muted ? <VolumeX className="w-5 h-5 text-[#b8adc9]" /> : <Volume2 className="w-5 h-5" />}
      </button>

      <button
        type="button"
        onClick={onOpenGuide}
        className={btnClass}
        title="How to Play"
        aria-label="How to Play"
      >
        <HelpCircle className="w-5 h-5" />
      </button>

      <button
        type="button"
        onClick={onSaveAndExit}
        className={btnClass}
        title="Save & Return to Title"
        aria-label="Save and Return to Title"
      >
        <LogOut className="w-5 h-5 text-[#ff8a75]" />
      </button>
    </aside>
  );
}
