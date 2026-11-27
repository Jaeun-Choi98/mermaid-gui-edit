import type { FlowShapeKey } from "./guides";

/** flowchart 도형 팔레트용 작은 SVG 아이콘 */
export function ShapeIcon({ shape }: { shape: FlowShapeKey }) {
  return (
    <svg width="32" height="20" viewBox="0 0 32 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
      {renderShape(shape)}
    </svg>
  );
}

function renderShape(shape: FlowShapeKey) {
  switch (shape) {
    case "rect":
      return <rect x="2" y="3" width="28" height="14" />;
    case "rounded":
      return <rect x="2" y="3" width="28" height="14" rx="4" />;
    case "stadium":
      return <rect x="2" y="3" width="28" height="14" rx="7" />;
    case "subroutine":
      return (
        <>
          <rect x="2" y="3" width="28" height="14" />
          <line x1="6" y1="3" x2="6" y2="17" />
          <line x1="26" y1="3" x2="26" y2="17" />
        </>
      );
    case "cylinder":
      return (
        <>
          <ellipse cx="16" cy="5" rx="10" ry="3" />
          <path d="M6 5v10c0 1.7 4.5 3 10 3s10-1.3 10-3V5" />
        </>
      );
    case "circle":
      return <circle cx="16" cy="10" r="8" />;
    case "doubleCircle":
      return (
        <>
          <circle cx="16" cy="10" r="8.5" />
          <circle cx="16" cy="10" r="5.5" />
        </>
      );
    case "rhombus":
      return <path d="M16 1l13 9-13 9-13-9z" />;
    case "hexagon":
      return <path d="M7 3h18l5 7-5 7H7l-5-7z" />;
    case "parallelogram":
      return <path d="M8 3h22l-6 14H2z" />;
    case "trapezoid":
      return <path d="M8 3h16l6 14H2z" />;
    case "asymmetric":
      return <path d="M2 3h28v14H2l6-7z" />;
  }
}
