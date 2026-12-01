import { cn } from 'cn';

const levelClasses = [
  'bg-grid-empty',
  'bg-level-1',
  'bg-level-2',
  'bg-level-3',
  'bg-level-4',
  'bg-level-5',
] as const;

const pattern = [
  [2, 5, 3, 4, 3, 2, 0, 0, 5, 2, 0, 4, 3, 5],
  [0, 3, 4, 2, 1, 1, 1, 4, 5, 4, 2, 5, 3, 5],
  [4, 0, 3, 5, 4, 4, 4, 4, 5, 4, 4, 2, 0, 0],
] as const;

type DecorativeGridProps = {
  columns: number;
  colors: readonly string[];
  className?: string;
};

export function DecorativeGrid({ columns, colors, className }: DecorativeGridProps) {
  return (
    <div
      aria-hidden="true"
      className={cn('grid w-fit gap-1', className)}
      style={{ gridTemplateColumns: `repeat(${String(columns)}, 14px)` }}
    >
      {colors.map((color, row) => (
        <span key={color} data-board-color={color} className="contents">
          {pattern[row]?.slice(0, columns).map((level, column) => (
            <span
              key={`${color}-${String(column)}`}
              className={cn('size-3.5 rounded-[3px]', levelClasses[level])}
            />
          ))}
        </span>
      ))}
    </div>
  );
}
