import Link from 'next/link';
import { SearchX } from 'lucide-react';
import { Empty } from '@/components/admin/ui';

export default function AdminNotFound() {
  return (
    <div className="pt-10">
      <Empty title="این مورد پیدا نشد" icon={<SearchX size={22} />}>
        ممکن است حذف شده باشد یا نشانی اشتباه باشد. <Link href="/admin" className="font-bold text-accent-ink">بازگشت به پیشخوان</Link>
      </Empty>
    </div>
  );
}
