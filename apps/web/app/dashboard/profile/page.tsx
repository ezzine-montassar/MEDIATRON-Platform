'use client';

import { useEffect, useState, type FormEvent, type ReactNode } from 'react';
import { Plus, Trash2, X as XIcon, UserRound, Sparkles, Share2, ScrollText, type LucideIcon } from 'lucide-react';
import { Reveal } from '@/components/motion/Reveal';
import { useCurrentUser } from '@/components/auth/AuthContext';
import { membersApi, ApiError, type MemberApiOut, type MemberSelfUpdate } from '@/lib/api';
import { SOCIAL_PLATFORMS, socialPlatformMeta } from '@/lib/socialPlatforms';
import { MemberPhotoField, type MemberPhoto } from '@/components/members/MemberPhotoField';

const inputClass =
  'focus-ring w-full rounded-md border border-border bg-background px-3.5 py-2.5 text-body-sm text-foreground';
const labelClass = 'font-mono text-label uppercase tracking-wider text-muted-foreground';

type SocialRow = { platformId: string; customLabel: string; url: string };

function socialLinksToRows(links: Record<string, string>): SocialRow[] {
  return Object.entries(links).map(([key, url]) => {
    const isKnown = SOCIAL_PLATFORMS.some((p) => p.id === key);
    return isKnown ? { platformId: key, customLabel: '', url } : { platformId: 'other', customLabel: key, url };
  });
}

function rowsToSocialLinks(rows: SocialRow[]): Record<string, string> {
  const out: Record<string, string> = {};
  for (const row of rows) {
    const url = row.url.trim();
    const key = (row.platformId === 'other' ? row.customLabel : row.platformId).trim();
    if (url && key) out[key] = url;
  }
  return out;
}

/** One topic panel of the profile form — same card language as the rest of
 * the member area (rounded-2xl border/bg-card), just with an icon + title
 * header so a wide, multi-section form still reads as organized rather than
 * one long scroll of fields. */
function FormSection({
  icon: Icon,
  title,
  subtitle,
  children,
}: {
  icon: LucideIcon;
  title: string;
  subtitle: string;
  children: ReactNode;
}) {
  return (
    <section className="rounded-2xl border border-border bg-card p-6 sm:p-8">
      <div className="flex items-center gap-3">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-muted text-foreground">
          <Icon className="h-4 w-4" />
        </span>
        <div>
          <h3 className="font-display text-heading-3 text-card-foreground">{title}</h3>
          <p className="mt-0.5 text-body-sm text-muted-foreground">{subtitle}</p>
        </div>
      </div>
      <div className="mt-6 space-y-6">{children}</div>
    </section>
  );
}

export default function DashboardProfilePage() {
  const user = useCurrentUser();
  const [member, setMember] = useState<MemberApiOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [title, setTitle] = useState('');
  const [bio, setBio] = useState('');
  const [photo, setPhoto] = useState<MemberPhoto | null>(null);
  const [joinedYear, setJoinedYear] = useState('');
  const [interests, setInterests] = useState<string[]>([]);
  const [interestDraft, setInterestDraft] = useState('');
  const [googleScholar, setGoogleScholar] = useState('');
  const [linkedin, setLinkedin] = useState('');
  const [orcid, setOrcid] = useState('');
  const [socialRows, setSocialRows] = useState<SocialRow[]>([]);
  const [newPlatform, setNewPlatform] = useState<string>(SOCIAL_PLATFORMS[0].id);

  const [thesisTitle, setThesisTitle] = useState('');
  const [thesisDirector, setThesisDirector] = useState('');
  const [thesisCoDirector, setThesisCoDirector] = useState('');
  const [thesisEnrollmentYear, setThesisEnrollmentYear] = useState('');

  useEffect(() => {
    membersApi
      .me()
      .then((m) => {
        setMember(m);
        setFirstName(m.first_name);
        setLastName(m.last_name);
        setTitle(m.title ?? '');
        setBio(m.bio ?? '');
        setPhoto(
          m.photo_media_id && m.photo_url
            ? {
                photo_media_id: m.photo_media_id,
                photo_url: m.photo_url,
                position_x: m.photo_position_x,
                position_y: m.photo_position_y,
                zoom: m.photo_zoom,
              }
            : null,
        );
        setJoinedYear(m.joined_year?.toString() ?? '');
        setInterests(m.research_interests);
        setGoogleScholar(m.google_scholar_url ?? '');
        setLinkedin(m.linkedin_url ?? '');
        setOrcid(m.orcid ?? '');
        setSocialRows(socialLinksToRows(m.social_links));
        setThesisTitle(m.thesis_title ?? '');
        setThesisDirector(m.thesis_director_name ?? '');
        setThesisCoDirector(m.thesis_co_director_name ?? '');
        setThesisEnrollmentYear(m.thesis_first_enrollment_year?.toString() ?? '');
      })
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : 'Could not load your profile.'))
      .finally(() => setLoading(false));
  }, []);

  function addInterest() {
    const value = interestDraft.trim();
    if (value && !interests.includes(value)) setInterests((prev) => [...prev, value]);
    setInterestDraft('');
  }
  function removeInterest(value: string) {
    setInterests((prev) => prev.filter((i) => i !== value));
  }

  const availablePlatforms = SOCIAL_PLATFORMS.filter((p) => !socialRows.some((r) => r.platformId === p.id));
  const isPhdStudent = member?.category === 'phd_student';

  function addSocialRow() {
    setSocialRows((prev) => [...prev, { platformId: newPlatform, customLabel: '', url: '' }]);
  }
  function updateSocialRow(index: number, patch: Partial<SocialRow>) {
    setSocialRows((prev) => prev.map((row, i) => (i === index ? { ...row, ...patch } : row)));
  }
  function removeSocialRow(index: number) {
    setSocialRows((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      const payload: MemberSelfUpdate = {
        first_name: firstName,
        last_name: lastName,
        title,
        bio,
        joined_year: joinedYear ? Number(joinedYear) : null,
        research_interests: interests,
        photo_media_id: photo?.photo_media_id ?? null,
        photo_position_x: photo?.position_x ?? 50,
        photo_position_y: photo?.position_y ?? 50,
        photo_zoom: photo?.zoom ?? 1,
        google_scholar_url: googleScholar || null,
        linkedin_url: linkedin || null,
        orcid: orcid || null,
        social_links: rowsToSocialLinks(socialRows),
        ...(isPhdStudent
          ? {
              thesis_title: thesisTitle || null,
              thesis_director_name: thesisDirector || null,
              thesis_co_director_name: thesisCoDirector || null,
              thesis_first_enrollment_year: thesisEnrollmentYear ? Number(thesisEnrollmentYear) : null,
            }
          : {}),
      };
      const updated = await membersApi.updateMe(payload);
      setMember(updated);
      setSaved(true);
      setTimeout(() => setSaved(false), 3000);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save your profile.');
    } finally {
      setSaving(false);
    }
  }

  if (loading) {
    return <p className="text-body-sm text-muted-foreground">Loading...</p>;
  }

  if (!member) {
    return <p className="text-body-sm text-muted-foreground">{loadError ?? 'Member profile not found.'}</p>;
  }

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      <Reveal className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-heading-2">My profile</h2>
          <p className="mt-1 text-body-sm text-muted-foreground">
            Changes here publish immediately to your public profile page — no review needed.
          </p>
        </div>
        <div className="flex items-center gap-2 rounded-full border border-border bg-card px-4 py-2 text-body-sm">
          <span className="text-muted-foreground">{user.email}</span>
          <span className="text-border">·</span>
          <span className="capitalize text-foreground">{user.role.replace('_', ' ')}</span>
        </div>
      </Reveal>

      <form onSubmit={handleSubmit} className="space-y-6">
        <Reveal delay={0.05}>
          <FormSection icon={UserRound} title="Basic information" subtitle="Your name, title, and how you introduce yourself.">
            <div className="grid gap-8 sm:grid-cols-[200px_1fr]">
              <div className="flex justify-center sm:justify-start">
                <MemberPhotoField photo={photo} onChange={setPhoto} />
              </div>
              <div className="space-y-6">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <label className="block">
                    <span className={labelClass}>First name</span>
                    <input
                      required
                      className={`${inputClass} mt-1.5`}
                      value={firstName}
                      onChange={(e) => setFirstName(e.target.value)}
                    />
                  </label>
                  <label className="block">
                    <span className={labelClass}>Last name</span>
                    <input
                      required
                      className={`${inputClass} mt-1.5`}
                      value={lastName}
                      onChange={(e) => setLastName(e.target.value)}
                    />
                  </label>
                </div>

                <label className="block">
                  <span className={labelClass}>Title</span>
                  <input
                    placeholder="e.g. PhD Candidate"
                    className={`${inputClass} mt-1.5`}
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>Bio</span>
                  <textarea
                    rows={4}
                    className={`${inputClass} mt-1.5`}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                  />
                </label>

                <label className="block max-w-[10rem]">
                  <span className={labelClass}>Joined MEDIATRON</span>
                  <input
                    type="number"
                    placeholder="e.g. 2021"
                    className={`${inputClass} mt-1.5`}
                    value={joinedYear}
                    onChange={(e) => setJoinedYear(e.target.value)}
                  />
                </label>
              </div>
            </div>
          </FormSection>
        </Reveal>

        {isPhdStudent && (
          <Reveal delay={0.08}>
            <FormSection icon={ScrollText} title="Thesis" subtitle="Shown on your public profile in place of the title/bio block.">
              <label className="block">
                <span className={labelClass}>Thesis title</span>
                <input
                  className={`${inputClass} mt-1.5`}
                  value={thesisTitle}
                  onChange={(e) => setThesisTitle(e.target.value)}
                />
              </label>
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className="block">
                  <span className={labelClass}>Supervisor</span>
                  <input
                    className={`${inputClass} mt-1.5`}
                    value={thesisDirector}
                    onChange={(e) => setThesisDirector(e.target.value)}
                  />
                </label>
                <label className="block">
                  <span className={labelClass}>Co-supervisor</span>
                  <input
                    className={`${inputClass} mt-1.5`}
                    value={thesisCoDirector}
                    onChange={(e) => setThesisCoDirector(e.target.value)}
                  />
                </label>
              </div>
              <label className="block max-w-[10rem]">
                <span className={labelClass}>Year of enrollment</span>
                <input
                  type="number"
                  className={`${inputClass} mt-1.5`}
                  value={thesisEnrollmentYear}
                  onChange={(e) => setThesisEnrollmentYear(e.target.value)}
                />
              </label>
            </FormSection>
          </Reveal>
        )}

        <Reveal delay={0.1}>
          <FormSection icon={Sparkles} title="Research interests" subtitle="Topics you work on — shown as tags on your public profile.">
            {interests.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {interests.map((interest) => (
                  <span
                    key={interest}
                    className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 text-body-sm text-foreground"
                  >
                    {interest}
                    <button
                      type="button"
                      onClick={() => removeInterest(interest)}
                      className="text-muted-foreground hover:text-foreground"
                    >
                      <XIcon className="h-3 w-3" />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <div className="flex gap-2">
              <input
                className={inputClass}
                placeholder="Add a research interest..."
                value={interestDraft}
                onChange={(e) => setInterestDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addInterest();
                  }
                }}
              />
              <button
                type="button"
                onClick={addInterest}
                className="focus-ring shrink-0 rounded-md border border-border px-3 text-body-sm text-muted-foreground hover:text-foreground"
              >
                Add
              </button>
            </div>
          </FormSection>
        </Reveal>

        <Reveal delay={0.15}>
          <FormSection icon={Share2} title="Links & social" subtitle="Where people can find and follow your work.">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
              <label className="block">
                <span className={labelClass}>Google Scholar</span>
                <input
                  className={`${inputClass} mt-1.5`}
                  value={googleScholar}
                  onChange={(e) => setGoogleScholar(e.target.value)}
                  placeholder="https://scholar.google.com/..."
                />
              </label>
              <label className="block">
                <span className={labelClass}>LinkedIn</span>
                <input
                  className={`${inputClass} mt-1.5`}
                  value={linkedin}
                  onChange={(e) => setLinkedin(e.target.value)}
                  placeholder="https://linkedin.com/in/..."
                />
              </label>
              <label className="block">
                <span className={labelClass}>ORCID</span>
                <input
                  className={`${inputClass} mt-1.5`}
                  value={orcid}
                  onChange={(e) => setOrcid(e.target.value)}
                  placeholder="0000-0000-0000-0000"
                />
              </label>
            </div>

            <div className="border-t border-border pt-6">
              <span className={labelClass}>Other platforms</span>
              <p className="mt-1 text-body-sm text-muted-foreground">
                Add any platform where people can find you — pick from the list, or add your own.
              </p>

              {socialRows.length > 0 && (
                <div className="mt-3 space-y-3">
                  {socialRows.map((row, i) => {
                    const meta = row.platformId === 'other' ? null : socialPlatformMeta(row.platformId);
                    const Icon = meta?.icon;
                    return (
                      <div key={i} className="flex items-center gap-2">
                        {row.platformId === 'other' ? (
                          <input
                            className={`${inputClass} w-36 shrink-0`}
                            placeholder="Platform name"
                            value={row.customLabel}
                            onChange={(e) => updateSocialRow(i, { customLabel: e.target.value })}
                          />
                        ) : (
                          <span className="flex h-10 w-36 shrink-0 items-center gap-2 rounded-md border border-border px-3 text-body-sm text-muted-foreground">
                            {Icon && <Icon className="h-4 w-4" />}
                            {meta?.label}
                          </span>
                        )}
                        <input
                          className={inputClass}
                          placeholder={SOCIAL_PLATFORMS.find((p) => p.id === row.platformId)?.placeholder ?? 'https://...'}
                          value={row.url}
                          onChange={(e) => updateSocialRow(i, { url: e.target.value })}
                        />
                        <button
                          type="button"
                          onClick={() => removeSocialRow(i)}
                          className="shrink-0 text-muted-foreground hover:text-foreground"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              <div className="mt-3 flex gap-2">
                <select
                  className="focus-ring rounded-md border border-border bg-background px-3 py-2 text-body-sm text-foreground"
                  value={newPlatform}
                  onChange={(e) => setNewPlatform(e.target.value)}
                >
                  {availablePlatforms.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                  <option value="other">Other...</option>
                </select>
                <button
                  type="button"
                  onClick={addSocialRow}
                  className="focus-ring inline-flex shrink-0 items-center gap-1.5 rounded-md border border-border px-3 text-body-sm text-muted-foreground hover:text-foreground"
                >
                  <Plus className="h-4 w-4" /> Add platform
                </button>
              </div>
            </div>
          </FormSection>
        </Reveal>

        {/* Plain (not Reveal-wrapped): this is the only way to save the form, so
         * it must never depend on a scroll-in-view animation firing. */}
        <div className="flex flex-wrap items-center justify-end gap-4">
          {error && <p className="text-body-sm text-red-600">{error}</p>}
          {saved && <p className="text-body-sm text-primary">Saved — your public profile is up to date.</p>}
          <button
            type="submit"
            disabled={saving}
            className="focus-ring rounded-md bg-primary px-5 py-2.5 text-body-sm font-medium text-primary-foreground hover:bg-brand-300 disabled:opacity-60"
          >
            {saving ? 'Saving...' : 'Save changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
