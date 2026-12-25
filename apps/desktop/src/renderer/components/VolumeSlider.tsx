import { Volume2, VolumeX } from 'lucide-react';

interface VolumeSliderProps {
  label: string;
  value: number;
  onChange: (value: number) => void;
}

export function VolumeSlider({ label, value, onChange }: VolumeSliderProps) {
  const Icon = value === 0 ? VolumeX : Volume2;
  return (
    <label className="flex items-center gap-2 text-muted">
      <Icon aria-hidden size={15} className="shrink-0" />
      <input
        type="range"
        aria-label={label}
        min={0}
        max={100}
        value={Math.round(value * 100)}
        onChange={(event) => onChange(event.target.valueAsNumber / 100)}
        className="h-4 w-full min-w-0 accent-azure"
      />
    </label>
  );
}
