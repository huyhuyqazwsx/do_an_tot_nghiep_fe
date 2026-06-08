import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "./ui/button";

export type PaginationMeta = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
};

export function PaginationControls({
  meta,
  itemLabel = "bản ghi",
  onPageChange,
}: {
  meta: PaginationMeta;
  itemLabel?: string;
  onPageChange: (page: number) => void;
}) {
  const totalPages = Math.max(meta.totalPages || 1, 1);
  const page = Math.min(Math.max(meta.page || 1, 1), totalPages);
  const from = meta.total === 0 ? 0 : (page - 1) * meta.limit + 1;
  const to = Math.min(page * meta.limit, meta.total);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
      <div>
        Hiển thị {from}-{to} / {meta.total} {itemLabel}
      </div>
      <div className="flex items-center gap-2">
        <Button
          variant="outline"
          size="sm"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="gap-1.5"
        >
          <ChevronLeft className="size-4" />
          Trước
        </Button>
        <span className="min-w-20 text-center">
          Trang {page}/{totalPages}
        </span>
        <Button
          variant="outline"
          size="sm"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="gap-1.5"
        >
          Sau
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
