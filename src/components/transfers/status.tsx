import { Badge } from "@/components/ui";
import type { TransferStatus } from "@/types";

const LABEL: Record<TransferStatus, string> = { IN_TRANSIT: "In transit", RECEIVED: "Received", CANCELLED: "Cancelled" };
const TONE: Record<TransferStatus, "warning" | "success" | "neutral"> = { IN_TRANSIT: "warning", RECEIVED: "success", CANCELLED: "neutral" };

export const TransferStatusBadge = ({ status }: { status: TransferStatus }) => <Badge tone={TONE[status]}>{LABEL[status]}</Badge>;
