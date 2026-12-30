const PATHS = {
  plus: "M8 3v10M3 8h10",
  minus: "M3 8h10",
  clock: "M8 4.6V8l2.3 1.5M14 8A6 6 0 1 1 2 8a6 6 0 0 1 12 0Z",
  again: "M13.2 6.4A5.6 5.6 0 0 0 3.3 5M2.8 9.6A5.6 5.6 0 0 0 12.7 11M3 2.2V5.2h3M13 13.8v-3h-3",
  pencil: "M3 13l.7-3L10.6 3.1a1.2 1.2 0 0 1 1.7 0l.6.6a1.2 1.2 0 0 1 0 1.7L6 12.3 3 13Z",
  check: "M4 8.4l2.7 2.7L12 5.4",
  bin: "M2.8 4.5h10.4M6.2 4.3V2.8h3.6v1.5M4.2 4.6l.6 8.6h6.4l.6-8.6M6.8 7.2v3.6M9.2 7.2v3.6",
  close: "M4 4l8 8M12 4l-8 8",
} as const;

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" viewBox="0 0 16 16" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
