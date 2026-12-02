import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { useMemo } from "react";

import { DataTable, type Column } from "@/components/common/DataTable";
import { StatusBadge } from "@/components/common/StatusBadge";
import { getBatches, getEmailLogs, getLeads, type LogStatus } from "@/lib/api";
import { formatDateTime } from "@/lib/date-format";
import { formatEmailFailureReason } from "@/lib/email-error";

export const Route = createFileRoute("/marketing/email-campaign/logs")({
  head: () => ({
    meta: [
      { title: "Email Logs — Vantage CRM" },
      { name: "description", content: "Track all outgoing campaign emails and delivery statuses." },
    ],
  }),
  component: EmailLogsPage,
});

type LogRow = {
  id: string;
  batchId: string;
  batchName: string;
  leadId: string;
  leadName: string;
  subject: string;
  status: LogStatus;
  step: number;
  sentAt: string;
  templateName: string;
  error?: string;
};

function EmailLogsPage() {
  const campaignsQuery = useQuery({
    queryKey: ["campaigns"],
    queryFn: getBatches,
    refetchInterval: (query) =>
      query.state.data?.some(
        (campaign) => campaign.status === "scheduled" || campaign.status === "sending",
      )
        ? 5_000
        : false,
    refetchIntervalInBackground: false,
  });
  const leadsQuery = useQuery({ queryKey: ["leads"], queryFn: getLeads });
  const logsQuery = useQuery({
    queryKey: ["logs"],
    queryFn: getEmailLogs,
    refetchInterval: campaignsQuery.data?.some((campaign) => campaign.status === "sending")
      ? 5_000
      : false,
    refetchIntervalInBackground: false,
    refetchOnWindowFocus: false,
  });

  const rows = useMemo<LogRow[]>(() => {
    const batchMap = new Map((campaignsQuery.data ?? []).map((campaign) => [campaign.id, campaign.name]));
    const leadMap = new Map((leadsQuery.data ?? []).map((lead) => [lead.id, `Enquiry #${lead.srNo} · ${lead.enquiryFor}`]));

    return (logsQuery.data ?? []).map((log) => ({
      id: log.id,
      batchId: log.batchId,
      batchName: batchMap.get(log.batchId) ?? "Unknown campaign",
      leadId: log.leadId,
      leadName: leadMap.get(log.leadId) ?? "Unknown lead",
      subject: log.subject,
      status: log.status,
      step: log.step,
      sentAt: log.sentAt,
      templateName: log.templateName || "—",
      error: log.error,
    }));
  }, [campaignsQuery.data, leadsQuery.data, logsQuery.data]);

  const columns = useMemo<Column<LogRow>[]>(
    () => [
      {
        key: "batchName",
        header: "Campaign",
        cell: (row) => <span className="font-medium">{row.batchName}</span>,
      },
      {
        key: "leadName",
        header: "Lead",
        cell: (row) => <span className="text-muted-foreground">{row.leadName}</span>,
      },
      {
        key: "subject",
        header: "Subject",
        cell: (row) => <span className="text-muted-foreground">{row.subject}</span>,
      },
      {
        key: "templateName",
        header: "Template",
        cell: (row) => <span className="font-mono text-[11px]">{row.templateName}</span>,
      },
      {
        key: "step",
        header: "Step",
        cell: (row) => <span className="font-mono text-[11px]">#{row.step}</span>,
      },
      {
        key: "status",
        header: "Status",
        cell: (row) => <StatusBadge status={row.status} />,
      },
      {
        key: "error",
        header: "Failure reason",
        className: "max-w-[280px]",
        cell: (row) =>
          row.status === "failed" ? (
            <span
              className="block max-w-[260px] truncate text-xs text-destructive"
              title={formatEmailFailureReason(row.error, 1000)}
            >
              {formatEmailFailureReason(row.error)}
            </span>
          ) : (
            <span className="text-muted-foreground">—</span>
          ),
      },
      {
        key: "sentAt",
        header: "Sent At",
        filterType: "date",
        filterValue: (row) => row.sentAt,
        cell: (row) => (
          <span className="font-mono text-[11px] text-muted-foreground">
            {formatDateTime(row.sentAt)}
          </span>
        ),
      },
    ],
    [],
  );

  return (
    <div className="space-y-6">
      <div className="rise flex flex-wrap items-end justify-between gap-3 rounded-xl border border-line bg-card/60 p-5 shadow-sm">
        <div>
          <div className="font-mono text-[11px] tracking-[0.18em] text-muted-foreground">COMMUNICATION</div>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight">Email Logs</h1>
          <p className="mt-2 text-sm text-muted-foreground">Review delivery activity, recipients, and campaign performance.</p>
        </div>
        <div className="rounded-lg border border-line bg-background/60 px-3 py-2 text-right">
          <div className="font-mono text-lg font-semibold">{rows.length}</div>
          <div className="text-[11px] text-muted-foreground">messages tracked</div>
        </div>
      </div>

      <div className="rise" style={{ animationDelay: "80ms" }}>
        <DataTable<LogRow>
          data={rows}
          columns={columns}
          searchKeys={["batchName", "leadName", "subject", "templateName", "error"]}
          searchPlaceholder="Search logs..."
          storageKey="email-logs"
          emptyMessage={logsQuery.isLoading ? "Loading email logs…" : "No emails have been sent yet."}
        />
      </div>
    </div>
  );
}
