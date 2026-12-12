'use server';
import { ipHash, requireUser } from '@/lib/auth';
import { audit } from '@/lib/repo/audit';
import { createBackup, deleteBackup, importContent } from '@/lib/repo/tools';
import { go, refreshSite, str } from './_util';

export async function importAction(form: FormData) {
  const user = await requireUser('tools');
  const file = form.get('file');
  if (!(file instanceof File) || file.size === 0 || file.size > 20 * 1024 * 1024) go('/admin/tools', { error: 'import' });
  try {
    importContent(JSON.parse(await file.text()), user.id);
  } catch {
    go('/admin/tools', { error: 'import' });
  }
  audit(user.id, 'tools.import', file.name, '', await ipHash());
  refreshSite();
  go('/admin/tools', { notice: 'imported' });
}

export async function backupAction() {
  const user = await requireUser('tools');
  const name = await createBackup();
  audit(user.id, 'tools.backup', name);
  go('/admin/tools', { notice: 'backup' });
}

export async function deleteBackupAction(form: FormData) {
  const user = await requireUser('tools');
  deleteBackup(str(form, 'name'));
  audit(user.id, 'tools.backup_delete', str(form, 'name'));
  go('/admin/tools', { notice: 'deleted' });
}
