import { X } from 'lucide-react';

interface GuideModalProps {
  onClose: () => void;
}

export function GuideModal({ onClose }: GuideModalProps) {
  return (
    <div
      className="fixed inset-0 z-40 bg-black/70 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-title"
    >
      <div className="w-full max-w-md max-h-[90dvh] overflow-y-auto bg-[#271e35] panel-gold rounded-xl p-6 snes-bevel text-[#fbf6e8]">
        <div className="flex items-center justify-between mb-5">
          <h2 id="guide-title" className="font-pixel text-lg text-[#ffd64d]">
            How to Play
          </h2>
          <button
            type="button"
            onClick={onClose}
            className="w-9 h-9 flex items-center justify-center rounded-lg bg-[#3c2f50] hover:bg-[#4c3c66] border-2 border-[#120d1a] cursor-pointer"
            aria-label="Close guide"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="space-y-3.5 text-sm text-[#e3daf0] leading-relaxed">
          <p>
            <strong className="text-[#ffd64d]">Throw the Ball:</strong> Select{' '}
            <span className="font-pixel text-xs">Ball</span> and tap anywhere in the yard to toss
            from your feet.
          </p>
          <p>
            <strong className="text-[#ffd64d]">Shape Through Play:</strong> Your companion explores
            on its own—rustling grass, chasing butterflies, or resting in sun and shade. Tap{' '}
            <span className="font-pixel text-xs">Praise</span> or toss a{' '}
            <span className="font-pixel text-xs">Treat</span> within about half a second of a
            pickup, carry or return. Each move earns credit once. Tap <span className="font-pixel text-xs">Discourage</span> if it
            gets stuck.
          </p>
          <p>
            <strong className="text-[#ffd64d]">Pet &amp; Carry:</strong> Choose Pet and tap your
            companion to pet it. With any tool, hold and drag to carry it around the yard.
          </p>
          <p>
            <strong className="text-[#ffd64d]">Briars</strong> · Tap the grass to plant a thorny
            patch; hold and drag to pull it through the yard — a patch that comes to her teaches
            her to dodge what lunges. When time slows and yellow marks appear, tap Warn. Earlier
            warnings teach less. Warnings and brushes
            help your pet recognize danger. Move the patch and watch quietly, or throw a ball
            past it. Clear removes the thorns. Your pet remembers the lesson.
          </p>
          <p>
            <strong className="text-[#ffd64d]">Keep &amp; Breed:</strong> Open the Heart button in
            the side menu to save raised companions and hatch a hybrid offspring.
          </p>
          <p className="text-xs text-[#b8adc9] pt-2 border-t border-[#3d3152]">
            Shortcuts: 1 Ball · 2 Pet · 3 Praise · 4 Treat · 5 Nap · 6 Discourage · 7 Briars · Space praises
            unless Warn or Clear has focus.
          </p>
        </div>
      </div>
    </div>
  );
}
