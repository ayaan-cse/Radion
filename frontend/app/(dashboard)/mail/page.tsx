"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import {
  Mail,
  MessageCircle,
  BookOpen,
  RefreshCw,
  Search,
  ExternalLink,
  CheckCircle2,
  AlertCircle,
} from "lucide-react";
import { useDashboard } from "@/hooks/useDashboard";
import { useToast } from "@/hooks/useToast";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassBadge } from "@/components/ui/GlassBadge";
import { StatusDot } from "@/components/ui/StatusDot";
import { EmptyState } from "@/components/shared/EmptyState";
import { Platform } from "@/lib/types";

const platformMeta: Record<
  string,
  { icon: typeof Mail; label: string; color: string; bg: string; badge: string }
> = {
  GMAIL: {
    icon: Mail,
    label: "Gmail",
    color: "text-red-400",
    bg: "bg-red-500/15 border-red-500/25",
    badge: "text-red-300 border-red-400/30",
  },
  CLASSROOM: {
    icon: BookOpen,
    label: "Classroom",
    color: "text-amber-400",
    bg: "bg-amber-500/15 border-amber-500/25",
    badge: "text-amber-300 border-amber-400/30",
  },
  WHATSAPP: {
    icon: MessageCircle,
    label: "WhatsApp",
    color: "text-emerald-400",
    bg: "bg-emerald-500/15 border-emerald-500/25",
    badge: "text-emerald-300 border-emerald-400/30",
  },
};

export default function MailPage() {
  const { data, isLoading, isError, triggerSync } = useDashboard();
  const { addToast } = useToast();
  const [searchQuery, setSearchQuery] = useState("");
  const [platformFilter, setPlatformFilter] = useState<"ALL" | Platform>("ALL");
  const [isSyncing, setIsSyncing] = useState(false);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const ok = await triggerSync();
      addToast(
        ok ? "Mail sync completed successfully" : "Sync failed. Please try again.",
        ok ? "success" : "error"
      );
    } finally {
      setIsSyncing(false);
    }
  };

  const gmailConnection = data?.connections.find((c) => c.platform === "GMAIL");

  const filteredMessages = useMemo(() => {
    const messages = data?.recentMessages || [];
    const q = searchQuery.trim().toLowerCase();
    return messages.filter((msg) => {
      if (platformFilter !== "ALL" && msg.platform !== platformFilter) {
        return false;
      }
      if (!q) return true;
      return (
        msg.title.toLowerCase().includes(q) ||
        msg.summary.toLowerCase().includes(q)
      );
    });
  }, [data?.recentMessages, platformFilter, searchQuery]);

  if (isError) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <GlassCard className="p-6 text-center max-w-sm w-full">
          <h2 className="text-white text-base font-bold mb-2">Connection Error</h2>
          <p className="text-white/60 text-sm">
            Failed to load mail feed. Please ensure the backend is running.
          </p>
        </GlassCard>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col pt-2 md:pt-4 overflow-y-auto custom-scrollbar pr-1 md:pr-4 gap-4 md:gap-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">
            Mail &amp; AI Feed
          </h1>
          <p className="text-[11px] md:text-sm text-white/60 mt-0.5">
            Emails analyzed by Radion AI and turned into calendar events &amp; tasks.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://mail.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white transition-colors"
          >
            <span>Open Gmail</span>
            <ExternalLink className="w-3.5 h-3.5 opacity-70" />
          </a>
          <button
            onClick={handleSync}
            disabled={isSyncing || isLoading}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-white/15 hover:bg-white/25 border border-white/25 text-xs font-semibold text-white transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
            <span>{isSyncing ? "Syncing..." : "Sync Now"}</span>
          </button>
        </div>
      </header>

      {/* Connection Status Strip */}
      <GlassCard className="px-4 py-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5 min-w-0">
          {gmailConnection?.status === "CONNECTED" ? (
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 text-amber-400 shrink-0" />
          )}
          <span className="text-xs md:text-sm text-white/80 truncate">
            {gmailConnection?.status === "CONNECTED"
              ? `Connected to ${gmailConnection.accountEmail || "Gmail"}`
              : "Gmail is not connected yet"}
          </span>
        </div>
        <div className="flex items-center gap-3 text-xs text-white/50">
          <span>Last sync: {data?.lastSyncTime || "Never"}</span>
          <Link
            href="/integrations"
            className="text-white/80 hover:text-white underline underline-offset-4"
          >
            Manage
          </Link>
        </div>
      </GlassCard>

      {/* Search & Filter */}
      <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
        <div className="relative flex-1 max-w-md">
          <Search className="w-4 h-4 text-white/40 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search subjects or AI summaries..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-white/10 border border-white/15 text-xs md:text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-white/35"
          />
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto">
          {(["ALL", "GMAIL", "CLASSROOM"] as const).map((filter) => (
            <button
              key={filter}
              onClick={() => setPlatformFilter(filter)}
              className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-colors ${
                platformFilter === filter
                  ? "bg-white/20 border-white/35 text-white"
                  : "bg-white/5 border-white/10 text-white/60 hover:text-white"
              }`}
            >
              {filter === "ALL" ? "All" : filter === "GMAIL" ? "Gmail" : "Classroom"}
            </button>
          ))}
        </div>
      </div>

      {/* Messages List */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="flex-1 min-h-0"
      >
        <GlassCard className="p-4 md:p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-bold text-sm md:text-base">
              Processed Messages ({filteredMessages.length})
            </h2>
          </div>

          {isLoading || !data ? (
            <EmptyState message="Loading processed emails..." />
          ) : filteredMessages.length === 0 ? (
            <EmptyState
              message={
                searchQuery
                  ? "No messages matched your search."
                  : "No processed messages yet. Send an email and click Sync Now."
              }
            />
          ) : (
            <div className="flex flex-col divide-y divide-white/10">
              {filteredMessages.map((msg) => {
                const meta = platformMeta[msg.platform] || {
                  icon: Mail,
                  label: msg.platform,
                  color: "text-white/70",
                  bg: "bg-white/10 border-white/15",
                  badge: "text-white/70 border-white/20",
                };
                const Icon = meta.icon;

                return (
                  <div
                    key={msg.id}
                    className="py-3.5 first:pt-0 last:pb-0 flex items-start gap-3"
                  >
                    <div
                      className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 mt-0.5 ${meta.bg}`}
                    >
                      <Icon className={`w-4 h-4 ${meta.color}`} />
                    </div>

                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="text-sm font-semibold text-white truncate max-w-full">
                          {msg.title}
                        </h3>
                        <GlassBadge colorClass={meta.badge}>{meta.label}</GlassBadge>
                        {msg.isUnread && (
                          <StatusDot colorClass="bg-semantic-blue shrink-0" />
                        )}
                      </div>
                      <p className="text-xs md:text-[13px] text-white/65 mt-1 leading-relaxed break-words">
                        {msg.summary}
                      </p>
                    </div>

                    <span className="text-[11px] font-medium text-white/45 shrink-0 whitespace-nowrap mt-0.5">
                      {msg.timestamp}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </GlassCard>
      </motion.div>
    </div>
  );
}
