import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router";
import { registrationsApi, type BatchDetail } from "../api/registrationsApi";
import { useRegistration } from "../lib/registrationStore";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "../components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "../components/ui/table";
import { Badge } from "../components/ui/badge";
import { Button } from "../components/ui/button";
import { Loader2, ArrowLeft, CheckCircle2, XCircle } from "lucide-react";

const statusMeta: Record<string, { label: string; variant: "default" | "secondary" | "destructive" | "outline"; className?: string }> = {
  SUCCESS: { label: "Thành công", variant: "secondary", className: "bg-emerald-100 text-emerald-800 border-emerald-300" },
  FAILED: { label: "Thất bại", variant: "destructive" },
  CANCELLED: { label: "Đã hủy", variant: "secondary" },
  PENDING: { label: "Đang xử lý", variant: "outline", className: "animate-pulse" },
};

export function BatchResultPage() {
  const { batchId } = useParams<{ batchId: string }>();
  const navigate = useNavigate();
  const { refresh } = useRegistration();
  const [batch, setBatch] = useState<BatchDetail | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout>;
    let isCancelled = false;

    const fetchBatch = async () => {
      try {
        const res = await registrationsApi.getBatchResult(batchId!);
        if (isCancelled) return;
        
        setBatch(res.data);
        
        if (res.data.status === "PENDING") {
          timeoutId = setTimeout(fetchBatch, 1000); // poll every 1s
        } else {
          refresh(); // refresh global registration store when batch completes
        }
      } catch (err: any) {
        if (isCancelled) return;
        setError(err.response?.data?.message || "Không thể lấy thông tin batch");
      }
    };

    fetchBatch();
    return () => {
      isCancelled = true;
      clearTimeout(timeoutId);
    };
  }, [batchId, refresh]);

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-12 space-y-4">
        <XCircle className="size-12 text-destructive" />
        <h2 className="text-xl font-semibold">Lỗi tải dữ liệu</h2>
        <p className="text-muted-foreground">{error}</p>
        <Button onClick={() => navigate("/register")}><ArrowLeft className="size-4 mr-2" /> Quay lại trang đăng ký</Button>
      </div>
    );
  }

  if (!batch) {
    return (
      <div className="flex flex-col items-center justify-center py-24 space-y-4">
        <Loader2 className="size-10 animate-spin text-primary" />
        <p className="text-lg font-medium text-muted-foreground">Đang lấy thông tin giao dịch...</p>
      </div>
    );
  }

  const isCompleted = batch.status === "COMPLETED";

  return (
    <div className="space-y-6 max-w-5xl mx-auto pt-4">
      <div>
        <Button variant="ghost" className="-ml-4 mb-4 text-muted-foreground hover:text-foreground" onClick={() => navigate("/register")}>
          <ArrowLeft className="size-4 mr-2" /> Quay lại Đăng ký
        </Button>
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold flex items-center gap-2">
              Kết quả {batch.type === "CREATE" ? "Đăng ký" : "Hủy"} tín chỉ
              {isCompleted && <CheckCircle2 className="size-6 text-emerald-500" />}
            </h1>
            <p className="text-muted-foreground mt-1">
              Mã giao dịch: <span className="font-mono text-xs bg-muted px-1 py-0.5 rounded">{batch.id}</span>
            </p>
          </div>
        </div>
      </div>

      <Card>
        <CardHeader>
          <div className="flex justify-between items-start">
            <div>
              <CardTitle>Trạng thái xử lý: <Badge variant={batch.status === "PENDING" ? "outline" : "default"} className={batch.status === "PENDING" ? "animate-pulse" : ""}>{batch.status}</Badge></CardTitle>
              <CardDescription className="mt-1">
                Thời gian tạo: {new Date(batch.createdAt).toLocaleString("vi-VN")}
                {batch.processedAt && ` · Hoàn tất lúc: ${new Date(batch.processedAt).toLocaleString("vi-VN")}`}
              </CardDescription>
            </div>
          </div>
        </CardHeader>
        <CardContent>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Lớp học phần</TableHead>
                <TableHead>Môn học</TableHead>
                <TableHead>Trạng thái</TableHead>
                <TableHead>Ghi chú</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {batch.items.map((item) => {
                const sMeta = statusMeta[item.status] || statusMeta.PENDING;
                return (
                  <TableRow key={item.id}>
                    <TableCell className="font-medium">
                      {item.classSection?.sectionCode || item.classSectionId || "N/A"}
                      {item.classSection?.sectionType && (
                        <Badge variant="outline" className="ml-2 text-[10px]">{item.classSection.sectionType}</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      {item.classSection?.course?.name || "-"}
                      <div className="text-xs text-muted-foreground">{item.classSection?.course?.code}</div>
                    </TableCell>
                    <TableCell>
                      <Badge variant={sMeta.variant} className={sMeta.className}>{sMeta.label}</Badge>
                    </TableCell>
                    <TableCell className="text-sm">
                      {item.failureReason ? (
                        <span className="text-destructive">{item.failureReason}</span>
                      ) : item.remainingSlots !== null ? (
                        <span className="text-muted-foreground">Còn {item.remainingSlots} chỗ</span>
                      ) : (
                        "-"
                      )}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
      
      {!isCompleted && (
        <div className="flex items-center justify-center gap-2 text-muted-foreground">
          <Loader2 className="size-4 animate-spin" />
          <span className="text-sm">Hệ thống đang xử lý giao dịch của bạn, vui lòng đợi trong giây lát...</span>
        </div>
      )}
    </div>
  );
}
