import React from 'react';
import { SmartSelect, type SelectOption } from '../ui/SmartSelect';

export interface SectionOption<T extends string = string> {
  id: T;
  label: string;
  description: string;
  icon?: React.ReactNode;
}

interface SectionSelectProps<T extends string> {
  label: string;
  value: T;
  options: SectionOption<T>[];
  onChange: (value: T) => void;
}

export function SectionSelect<T extends string>({
  label,
  value,
  options,
  onChange,
}: SectionSelectProps<T>) {
  const selected = options.find(option => option.id === value);
  const selectOptions: SelectOption<T>[] = options.map(option => ({
    value: option.id,
    label: option.label,
    description: option.description,
    icon: option.icon,
  }));

  return (
    <div className="max-w-2xl">
      <SmartSelect
        label={label}
        aria-label={label}
        value={value}
        onChange={next => {
          if (next !== null) onChange(next);
        }}
        options={selectOptions}
        clearable={false}
        searchable={false}
      />
      {selected && <p className="mt-1 text-xs text-text-secondary">{selected.description}</p>}
    </div>
  );
}
