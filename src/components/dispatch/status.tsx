import { Badge } from "@/components/ui";
import type { DispatchStatus } from "@/types";

const LABEL: Record<DispatchStatus, string> = { OUT: "Out", RECONCILED: "Reconciled", CANCELLED: "Cancelled" };
const TONE: Record<DispatchStatus, "warning" | "success" | "neutral"> = { OUT: "warning", RECONCILED: "success", CANCELLED: "neutral" };

export const DispatchStatusBadge = ({ status }: { status: DispatchStatus }) => (
  <Badge tone={TONE[status]}>{LABEL[status]}</Badge>
);
