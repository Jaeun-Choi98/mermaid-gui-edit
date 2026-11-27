import type { ReactNode } from "react";
import { GuideTip, Tooltip } from "../Tooltip";
import type { Guide } from "./guides";
import styles from "./Palette.module.css";

interface OptionGroupProps<T extends Guide & { key: string }> {
  label: string;
  options: T[];
  /** 선택된 key. 목록에 없는 값이면 null */
  value: T["key"] | null;
  onChange: (key: T["key"]) => void;
  /** 버튼에 이름 대신 보여줄 내용 (아이콘 등) */
  renderOption?: (option: T) => ReactNode;
  grid?: boolean;
}

/** 툴팁이 붙은 단일 선택 버튼 묶음 */
export function OptionGroup<T extends Guide & { key: string }>({ label, options, value, onChange, renderOption, grid }: OptionGroupProps<T>) {
  return (
    <div role="radiogroup" aria-label={label} className={grid ? styles.optionGrid : styles.optionRow}>
      {options.map((o) => (
        <Tooltip key={o.key} content={<GuideTip name={o.name} meaning={o.meaning} syntax={o.syntax} />}>
          <button
            type="button"
            role="radio"
            aria-checked={value === o.key}
            className={value === o.key ? `${styles.option} ${styles.optionSelected}` : styles.option}
            onClick={() => onChange(o.key)}
          >
            {renderOption ? renderOption(o) : o.name}
          </button>
        </Tooltip>
      ))}
    </div>
  );
}
