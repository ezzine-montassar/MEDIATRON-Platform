import type { FieldDef } from '@/lib/adminResourceConfigs';
import type { AccentColor } from '@/lib/adminTheme';
import { cn } from '@/lib/utils';
import { inputClass } from './FormChrome';

export function FormField({
  field,
  value,
  onChange,
  accent,
  memberOptions,
}: {
  field: FieldDef;
  value: string | boolean;
  onChange: (value: string | boolean) => void;
  accent: AccentColor;
  memberOptions?: { id: string; name: string }[];
}) {
  const cls = inputClass(accent);
  // Long-form fields take the full row in the fields grid; everything else
  // (text/select/date/number/checkbox) sits side by side to fill the wider
  // form card instead of stacking one-per-row.
  const spanClass = field.type === 'textarea' ? 'sm:col-span-2 xl:col-span-3' : '';

  return (
    <div className={spanClass}>
      <label className="mb-2 block text-xs font-semibold uppercase tracking-wide text-gray-500">{field.label}</label>
      {field.type === 'textarea' ? (
        <textarea
          required={field.required}
          rows={3}
          className={cls}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : field.type === 'select' ? (
        <select required={field.required} className={cls} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled>
            Select...
          </option>
          {field.options?.map((opt) => (
            <option key={opt} value={opt}>
              {opt}
            </option>
          ))}
        </select>
      ) : field.type === 'member-select' ? (
        <select required={field.required} className={cls} value={String(value ?? '')} onChange={(e) => onChange(e.target.value)}>
          <option value="" disabled>
            Select a member...
          </option>
          {(memberOptions ?? []).map((m) => (
            <option key={m.id} value={m.id}>
              {m.name}
            </option>
          ))}
        </select>
      ) : field.type === 'checkbox' ? (
        <input
          type="checkbox"
          checked={Boolean(value)}
          onChange={(e) => onChange(e.target.checked)}
          className="h-4 w-4 rounded border-gray-300"
        />
      ) : (
        <input
          required={field.required}
          type={field.type === 'tags' ? 'text' : field.type}
          className={cls}
          value={String(value ?? '')}
          onChange={(e) => onChange(e.target.value)}
        />
      )}
    </div>
  );
}
