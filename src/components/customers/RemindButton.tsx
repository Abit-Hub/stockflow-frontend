"use client";

import { MessageCircle } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { customerApi } from "@/lib/api";
import { buttonStyles } from "@/components/ui";

/**
 * Opens WhatsApp with the customer's number and the reminder already typed.
 * Nothing is sent until the owner presses send in WhatsApp; we only note that it was opened.
 */
export function RemindButton({ customerId, url, size = "sm" }: { customerId: string; url: string | null; size?: "sm" | "md" }) {
  const queryClient = useQueryClient();
  if (!url) {
    return <span className="text-sm text-muted-foreground">Add a valid WhatsApp number to send a reminder</span>;
  }
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={buttonStyles({ variant: "secondary", size })}
      onClick={() => {
        void customerApi.reminded(customerId).then(() => {
          queryClient.invalidateQueries({ queryKey: ["debtors"] });
          queryClient.invalidateQueries({ queryKey: ["statement", customerId] });
        });
      }}
    >
      <MessageCircle /> Remind on WhatsApp
    </a>
  );
}
