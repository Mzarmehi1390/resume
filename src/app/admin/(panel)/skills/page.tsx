import { Gauge } from 'lucide-react';
import { requireUser } from '@/lib/auth';
import { deleteSkillAction, saveSkillAction } from '@/lib/actions/admin/portfolio';
import { skillGroupLabel } from '@/lib/i18n';
import { listSkills } from '@/lib/repo/portfolio';
import { SKILL_GROUPS, type Skill } from '@/lib/types';
import { SubmitButton } from '@/components/admin/client';
import { Card, Notice, PageHeader } from '@/components/admin/ui';

export const metadata = { title: 'مهارت‌ها' };

function Row({ s }: { s?: Skill }) {
  return (
    <form action={saveSkillAction} className="grid grid-cols-2 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_150px_120px_80px_auto]">
      {s && <input type="hidden" name="id" value={s.id} />}
      <input name="name" defaultValue={s?.name} placeholder="نام مهارت" required className="neu-input col-span-2 sm:col-span-1" dir="auto" aria-label="نام" />
      <select name="group_key" defaultValue={s?.group_key ?? 'frontend'} className="neu-input" aria-label="گروه">
        {SKILL_GROUPS.map((g) => <option key={g} value={g}>{skillGroupLabel.fa[g]}</option>)}
      </select>
      <label className="flex items-center gap-2">
        <input name="level" type="number" min={0} max={100} defaultValue={s?.level ?? 80} className="neu-input text-center" dir="ltr" aria-label="سطح" />
        <span className="text-xs text-muted">٪</span>
      </label>
      <input name="sort" type="number" defaultValue={s?.sort ?? 0} className="neu-input text-center" dir="ltr" aria-label="ترتیب" />
      <div className="col-span-2 flex justify-end gap-1.5 sm:col-span-1">
        <SubmitButton variant={s ? 'default' : 'primary'} className="neu-btn-sm">{s ? 'ذخیره' : 'افزودن'}</SubmitButton>
        {s && <SubmitButton formAction={deleteSkillAction} variant="default" className="neu-btn-sm text-danger" confirm={`«${s.name}» حذف شود؟`}>حذف</SubmitButton>}
      </div>
    </form>
  );
}

export default async function Skills({ searchParams }: { searchParams: Promise<Record<string, string | undefined>> }) {
  await requireUser('portfolio');
  const sp = await searchParams;
  const all = listSkills();
  return (
    <>
      <PageHeader title="مهارت‌ها" description="نام مهارت‌ها برای هر دو زبان مشترک است. سطح، طول نوار پیشرفت را تعیین می‌کند." icon={<Gauge size={20} />} />
      <Notice notice={sp.notice} error={sp.error} />
      <div className="grid gap-6">
        <Card title="افزودن مهارت"><Row /></Card>
        {SKILL_GROUPS.map((g) => {
          const items = all.filter((s) => s.group_key === g);
          if (!items.length) return null;
          return (
            <Card key={g} title={skillGroupLabel.fa[g]}>
              <div className="grid gap-3">{items.map((s) => <Row key={s.id} s={s} />)}</div>
            </Card>
          );
        })}
      </div>
    </>
  );
}
