'use client';

import { GripVertical, Lock, Plus, Trash2 } from 'lucide-react';
import type { OpportunityFieldType, OpportunityFormField } from '@/lib/adminApi';
import { cn } from '@/lib/utils';
import { inputClass } from './FormChrome';

const FIELD_TYPE_LABELS: Record<OpportunityFieldType, string> = {
  text: 'Short text',
  textarea: 'Long text',
  email: 'Email',
  phone: 'Phone',
  number: 'Number',
  date: 'Date',
  select: 'Dropdown',
  radio: 'Multiple choice (single answer)',
  checkbox: 'Checkboxes (multiple answers)',
  file: 'File upload',
};

const OPTIONS_TYPES: OpportunityFieldType[] = ['select', 'radio', 'checkbox'];

function newField(): OpportunityFormField {
  return {
    id: typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : `field-${Date.now()}`,
    label: '',
    type: 'text',
    required: false,
    options: [],
    fixed: false,
  };
}

// Lab Head's application-form builder, à la Google Forms — one row per
// question, edited inline. The two `fixed` fields (name/email) are always
// present and can't be removed or retyped, since OpportunityApplication
// answers need a reliable way to identify who applied.
export function OpportunityFormFieldsEditor({
  fields,
  onChange,
}: {
  fields: OpportunityFormField[];
  onChange: (fields: OpportunityFormField[]) => void;
}) {
  function updateField(index: number, patch: Partial<OpportunityFormField>) {
    onChange(fields.map((f, i) => (i === index ? { ...f, ...patch } : f)));
  }

  function removeField(index: number) {
    onChange(fields.filter((_, i) => i !== index));
  }

  function addField() {
    onChange([...fields, newField()]);
  }

  return (
    <div className="rounded-2xl bg-gray-50 p-6">
      <div className="mb-1 flex items-center justify-between">
        <label className="block text-xs font-semibold uppercase tracking-wide text-gray-500">
          Application form ({fields.length} question{fields.length === 1 ? '' : 's'})
        </label>
      </div>
      <p className="mb-4 text-xs text-gray-400">
        Shown to visitors on this open opportunity, Google-Forms-style. Hidden automatically once the opportunity is
        closed.
      </p>

      <div className="space-y-3">
        {fields.map((field, index) => (
          <div key={field.id} className="rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-start gap-3">
              <GripVertical size={16} className="mt-3 shrink-0 text-gray-300" aria-hidden />

              <div className="min-w-0 flex-1 space-y-3">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="text"
                    placeholder="Question label"
                    value={field.label}
                    disabled={field.fixed}
                    onChange={(e) => updateField(index, { label: e.target.value })}
                    className={cn(inputClass('sky'), 'flex-1 disabled:bg-gray-50 disabled:text-gray-500')}
                  />
                  <select
                    value={field.type}
                    disabled={field.fixed}
                    onChange={(e) => updateField(index, { type: e.target.value as OpportunityFieldType })}
                    className={cn(inputClass('sky'), 'w-auto disabled:bg-gray-50 disabled:text-gray-500')}
                  >
                    {Object.entries(FIELD_TYPE_LABELS).map(([value, label]) => (
                      <option key={value} value={value}>
                        {label}
                      </option>
                    ))}
                  </select>
                </div>

                {OPTIONS_TYPES.includes(field.type) && (
                  <input
                    type="text"
                    placeholder="Choices, comma-separated (e.g. Yes, No, Maybe)"
                    value={field.options.join(', ')}
                    onChange={(e) =>
                      updateField(index, {
                        options: e.target.value
                          .split(',')
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className={cn(inputClass('sky'), 'w-full')}
                  />
                )}

                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={field.required}
                    disabled={field.fixed}
                    onChange={(e) => updateField(index, { required: e.target.checked })}
                  />
                  Required
                </label>
              </div>

              {field.fixed ? (
                <span title="Always required — used to identify applicants" className="mt-2 shrink-0 text-gray-300">
                  <Lock size={16} />
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => removeField(index)}
                  className="mt-2 shrink-0 text-gray-400 hover:text-red-600"
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      <button
        type="button"
        onClick={addField}
        className="mt-3 inline-flex items-center gap-1.5 rounded-lg border border-dashed border-gray-300 px-4 py-2 text-sm font-medium text-gray-600 transition hover:border-gray-400 hover:text-gray-900"
      >
        <Plus size={15} /> Add question
      </button>
    </div>
  );
}
