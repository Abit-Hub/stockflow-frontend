"use client";

import { useQuery } from "@tanstack/react-query";
import { reviewApi } from "@/lib/api";
import { getApiError } from "@/lib/utils";
import { History } from "@/components/dispatch/History";
import { Alert, Card, PageHeader, Skeleton } from "@/components/ui";

export default function ActivityPage() {
  const { data, isLoading, error, refetch } = useQuery({ queryKey: ["recent-activity"], queryFn: reviewApi.recent });
  return (
    <div className="space-y-5">
      <PageHeader title="Activity" description="Who changed what, newest first." />
      {error && <Alert tone="danger" title="Could not load activity" onRetry={() => refetch()}>{getApiError(error)}</Alert>}
      {isLoading && <Skeleton className="h-64 rounded-lg" />}
      {data && (
        <Card className="p-5">
          <History entries={data.entries} names={data.products} />
        </Card>
      )}
    </div>
  );
}
