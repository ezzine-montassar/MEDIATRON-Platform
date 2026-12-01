'use client';

import { Trash2 } from 'lucide-react';
import type { AccentColor } from '@/lib/adminTheme';
import { inputClass, FIELDS_GRID_CLASS, formSurface, type FormSurface } from './FormChrome';

export type PublicationFormState = {
  type: string;
  title: string;
  doi: string;
  publication_date: string;
  oa_url: string;
  abstract: string;
  journal_name: string;
  volume: string;
  impact_factor: string;
  quartile: string;
  indexation: string;
  conference_name: string;
  editors: string;
  publisher_link: string;
  edition: string;
  isbn_issn: string;
  classification: string;
  publisher: string;
  book_year: string;
};

export function emptyPublicationForm(): PublicationFormState {
  return {
    type: 'journal',
    title: '',
    doi: '',
    publication_date: '',
    oa_url: '',
    abstract: '',
    journal_name: '',
    volume: '',
    impact_factor: '',
    quartile: '',
    indexation: '',
    conference_name: '',
    editors: '',
    publisher_link: '',
    edition: '',
    isbn_issn: '',
    classification: '',
    publisher: '',
    book_year: '',
  };
}

export const PUBLICATION_TYPE_OPTIONS = [
  { value: 'journal', label: 'Journal article' },
  { value: 'conference', label: 'Conference paper' },
  { value: 'book_chapter', label: 'Book chapter' },
  { value: 'preprint', label: 'Preprint' },
];

export type AuthorDraft = {
  is_internal: boolean;
  member_id?: string;
  external_name?: string;
  external_email?: string;
  external_country?: string;
  affiliation?: string;
};

const SECTION_GRID = 'grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3';

export function PublicationFields({
  form,
  onChange,
  accent,
  typeLocked,
  surface = 'admin',
}: {
  form: PublicationFormState;
  onChange: (name: keyof PublicationFormState, value: string) => void;
  accent: AccentColor;
  typeLocked: boolean;
  surface?: FormSurface;
}) {
  const cls = inputClass(accent, surface);
  const s = formSurface(surface);
  const LABEL_CLASS = s.label;
  const SECTION_CLASS = `${SECTION_GRID} ${s.panel}`;

  return (
    <>
      <div className={FIELDS_GRID_CLASS}>
        <div>
          <label className={LABEL_CLASS}>Type</label>
          <select disabled={typeLocked} className={cls} value={form.type} onChange={(e) => onChange('type', e.target.value)}>
            {PUBLICATION_TYPE_OPTIONS.map((t) => (
              <option key={t.value} value={t.value}>
                {t.label}
              </option>
            ))}
          </select>
        </div>

        <div className="sm:col-span-1 xl:col-span-2">
          <label className={LABEL_CLASS}>Title</label>
          <input required className={cls} value={form.title} onChange={(e) => onChange('title', e.target.value)} />
        </div>

        <div>
          <label className={LABEL_CLASS}>DOI</label>
          <input className={cls} value={form.doi} onChange={(e) => onChange('doi', e.target.value)} />
        </div>
        <div>
          <label className={LABEL_CLASS}>Publication date</label>
          <input type="date" className={cls} value={form.publication_date} onChange={(e) => onChange('publication_date', e.target.value)} />
        </div>

        <div className="sm:col-span-2 xl:col-span-3">
          <label className={LABEL_CLASS}>Open-access full-text URL</label>
          <input
            type="url"
            placeholder="https://… — a free-to-read PDF or landing page; used on the public page when no PDF is attached"
            className={cls}
            value={form.oa_url}
            onChange={(e) => onChange('oa_url', e.target.value)}
          />
        </div>

        <div className="sm:col-span-2 xl:col-span-3">
          <label className={LABEL_CLASS}>Abstract</label>
          <textarea rows={3} className={cls} value={form.abstract} onChange={(e) => onChange('abstract', e.target.value)} />
        </div>
      </div>

      {form.type === 'journal' && (
        <div className={SECTION_CLASS}>
          <input placeholder="Journal name" className={cls} value={form.journal_name} onChange={(e) => onChange('journal_name', e.target.value)} />
          <input placeholder="Volume" className={cls} value={form.volume} onChange={(e) => onChange('volume', e.target.value)} />
          <input
            placeholder="Impact factor"
            type="number"
            step="0.01"
            className={cls}
            value={form.impact_factor}
            onChange={(e) => onChange('impact_factor', e.target.value)}
          />
          <select className={cls} value={form.quartile} onChange={(e) => onChange('quartile', e.target.value)}>
            <option value="">Quartile...</option>
            <option value="Q1">Q1</option>
            <option value="Q2">Q2</option>
            <option value="Q3">Q3</option>
            <option value="Q4">Q4</option>
            <option value="Other">Other</option>
          </select>
          <input placeholder="Indexation" className={cls} value={form.indexation} onChange={(e) => onChange('indexation', e.target.value)} />
        </div>
      )}

      {form.type === 'conference' && (
        <div className={SECTION_CLASS}>
          <input
            placeholder="Conference / proceedings name"
            className={`sm:col-span-2 xl:col-span-3 ${cls}`}
            value={form.conference_name}
            onChange={(e) => onChange('conference_name', e.target.value)}
          />
          <input placeholder="Editors" className={cls} value={form.editors} onChange={(e) => onChange('editors', e.target.value)} />
          <input placeholder="Edition" className={cls} value={form.edition} onChange={(e) => onChange('edition', e.target.value)} />
          <input
            placeholder="Publisher link"
            className={cls}
            value={form.publisher_link}
            onChange={(e) => onChange('publisher_link', e.target.value)}
          />
          <input placeholder="ISBN/ISSN" className={cls} value={form.isbn_issn} onChange={(e) => onChange('isbn_issn', e.target.value)} />
          <select className={cls} value={form.classification} onChange={(e) => onChange('classification', e.target.value)}>
            <option value="">Classification...</option>
            <option value="A">A</option>
            <option value="B">B</option>
            <option value="C">C</option>
          </select>
        </div>
      )}

      {form.type === 'book_chapter' && (
        <div className={SECTION_CLASS}>
          <input placeholder="Publisher" className={cls} value={form.publisher} onChange={(e) => onChange('publisher', e.target.value)} />
          <input placeholder="Edition" className={cls} value={form.edition} onChange={(e) => onChange('edition', e.target.value)} />
          <input placeholder="Year" type="number" className={cls} value={form.book_year} onChange={(e) => onChange('book_year', e.target.value)} />
          <input placeholder="ISBN/ISSN" className={cls} value={form.isbn_issn} onChange={(e) => onChange('isbn_issn', e.target.value)} />
        </div>
      )}
    </>
  );
}

export function PublicationAuthorsFields({
  authors,
  memberOptions,
  accent,
  onAdd,
  onUpdate,
  onRemove,
  surface = 'admin',
}: {
  authors: AuthorDraft[];
  memberOptions: { id: string; name: string }[];
  accent: AccentColor;
  onAdd: (internal: boolean) => void;
  onUpdate: (index: number, patch: Partial<AuthorDraft>) => void;
  onRemove: (index: number) => void;
  surface?: FormSurface;
}) {
  const cls = inputClass(accent, surface);
  const s = formSurface(surface);
  const addBtn =
    surface === 'member'
      ? 'text-label font-medium text-muted-foreground hover:text-foreground'
      : 'text-xs font-medium text-gray-600 hover:text-gray-900';

  return (
    <div className={s.panel}>
      <div className="mb-4 flex items-center justify-between">
        <label className={s.panelLabel}>Authors</label>
        <div className="flex gap-3">
          <button type="button" onClick={() => onAdd(true)} className={addBtn}>
            + Internal
          </button>
          <button type="button" onClick={() => onAdd(false)} className={addBtn}>
            + External
          </button>
        </div>
      </div>
      <div className="space-y-3">
        {authors.map((a, i) => (
          <div key={i} className="flex items-center gap-2">
            {a.is_internal ? (
              <select className={cls} value={a.member_id ?? ''} onChange={(e) => onUpdate(i, { member_id: e.target.value })}>
                <option value="">Select member...</option>
                {memberOptions.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input placeholder="Name" className={cls} value={a.external_name ?? ''} onChange={(e) => onUpdate(i, { external_name: e.target.value })} />
                <input placeholder="Email" className={cls} value={a.external_email ?? ''} onChange={(e) => onUpdate(i, { external_email: e.target.value })} />
                <input
                  placeholder="Country"
                  className={cls}
                  value={a.external_country ?? ''}
                  onChange={(e) => onUpdate(i, { external_country: e.target.value })}
                />
              </>
            )}
            <input
              placeholder="Affiliation"
              className={cls}
              value={a.affiliation ?? ''}
              onChange={(e) => onUpdate(i, { affiliation: e.target.value })}
            />
            <button type="button" onClick={() => onRemove(i)} className={s.removeButton}>
              <Trash2 size={16} />
            </button>
          </div>
        ))}
        {authors.length === 0 && (
          <p className={surface === 'member' ? 'text-label text-muted-foreground' : 'text-xs text-gray-400'}>
            No authors added yet.
          </p>
        )}
      </div>
    </div>
  );
}
