"use client";

import { useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Calendar as CalendarIcon,
  Clock,
  CheckCircle2,
  RefreshCw,
  ExternalLink,
  BookOpen,
} from "lucide-react";
import {
  format,
  startOfMonth,
  endOfMonth,
  eachDayOfInterval,
  getDay,
  isToday,
} from "date-fns";
import { useDashboard } from "@/hooks/useDashboard";
import { useToast } from "@/hooks/useToast";
import { GlassCard } from "@/components/ui/GlassCard";
import { GlassBadge } from "@/components/ui/GlassBadge";
import { TodaysEvents } from "@/components/dashboard/TodaysEvents";
import { UpcomingEvents } from "@/components/dashboard/UpcomingEvents";
import { EmptyState } from "@/components/shared/EmptyState";

const WEEK_DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarPage() {
  const { data, isLoading, isError, triggerSync } = useDashboard();
  const { addToast } = useToast();
  const [isSyncing, setIsSyncing] = useState(false);

  const now = useMemo(() => new Date(), []);
  const monthLabel = format(now, "MMMM yyyy");
  const currentMonthShort = format(now, "MMM").toUpperCase();

  const calendarDays = useMemo(() => {
    const start = startOfMonth(now);
    const end = endOfMonth(now);
    return {
      leadingEmptyCount: getDay(start),
      days: eachDayOfInterval({ start, end }),
    };
  }, [now]);

  const activeDayNumbers = useMemo(() => {
    const set = new Set<number>();
    if (data && data.todaysEvents.length > 0) {
      set.add(now.getDate());
    }
    data?.upcomingEvents.forEach((ev) => {
      if (ev.month.toUpperCase() === currentMonthShort) {
        const parsed = parseInt(ev.day, 10);
        if (!Number.isNaN(parsed)) {
          set.add(parsed);
        }
      }
    });
    return set;
  }, [currentMonthShort, data, now]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      const ok = await triggerSync();
      addToast(
        ok ? "Calendar synced successfully" : "Sync failed. Please try again.",
        ok ? "success" : "error"
      );
    } finally {
      setIsSyncing(false);
    }
  };

  if (isError) {
    return (
      <div className="flex-1 flex items-center justify-center p-4">
        <GlassCard className="p-6 text-center max-w-sm w-full">
          <h2 className="text-white text-base font-bold mb-2">Connection Error</h2>
          <p className="text-white/60 text-sm">
            Failed to load calendar events. Please ensure the backend is running.
          </p>
        </GlassCard>
      </div>
    );
  }

  const todaysCount = data?.todaysEvents.length ?? 0;
  const upcomingCount = data?.upcomingEvents.length ?? 0;
  const assignmentsCount = data?.upcomingAssignments.length ?? 0;

  return (
    <div className="flex-1 flex flex-col pt-2 md:pt-4 overflow-y-auto custom-scrollbar pr-1 md:pr-4 gap-4 md:gap-6">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-white tracking-tight">
            Calendar &amp; Schedule
          </h1>
          <p className="text-[11px] md:text-sm text-white/60 mt-0.5">
            AI-scheduled events and deadlines synced with your Google Calendar.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <a
            href="https://calendar.google.com"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-1.5 px-3 py-2 rounded-full bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-medium text-white transition-colors"
          >
            <span>Google Calendar</span>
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

      {/* Summary Stats */}
      <div className="grid grid-cols-3 gap-2.5 md:gap-4">
        <GlassCard className="p-3 md:p-4 flex items-center gap-3">
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-semantic-blue/20 border border-semantic-blue/30 flex items-center justify-center shrink-0">
            <Clock className="w-4 h-4 md:w-5 md:h-5 text-semantic-blue" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs text-white/55 truncate">Today</p>
            <p className="text-base md:text-xl font-bold text-white">{todaysCount}</p>
          </div>
        </GlassCard>

        <GlassCard className="p-3 md:p-4 flex items-center gap-3">
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-semantic-green/20 border border-semantic-green/30 flex items-center justify-center shrink-0">
            <CalendarIcon className="w-4 h-4 md:w-5 md:h-5 text-semantic-green" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs text-white/55 truncate">Upcoming</p>
            <p className="text-base md:text-xl font-bold text-white">{upcomingCount}</p>
          </div>
        </GlassCard>

        <GlassCard className="p-3 md:p-4 flex items-center gap-3">
          <div className="w-8 h-8 md:w-10 md:h-10 rounded-xl bg-semantic-amber/20 border border-semantic-amber/30 flex items-center justify-center shrink-0">
            <BookOpen className="w-4 h-4 md:w-5 md:h-5 text-semantic-amber" />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] md:text-xs text-white/55 truncate">Assignments</p>
            <p className="text-base md:text-xl font-bold text-white">{assignmentsCount}</p>
          </div>
        </GlassCard>
      </div>

      {/* Main Grid */}
      <motion.div
        initial={{ opacity: 0, y: 12 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="grid grid-cols-1 lg:grid-cols-12 gap-4 md:gap-6 pb-4"
      >
        {/* Left: Month Overview */}
        <GlassCard className="lg:col-span-5 p-4 md:p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-white font-bold text-sm md:text-base">{monthLabel}</h2>
            <GlassBadge colorClass="text-emerald-300 border-emerald-400/30">
              <span className="flex items-center gap-1">
                <CheckCircle2 className="w-3 h-3" />
                GCal Auto-Sync
              </span>
            </GlassBadge>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center mb-2">
            {WEEK_DAYS.map((day) => (
              <span
                key={day}
                className="text-[10px] md:text-xs font-medium text-white/45 py-1"
              >
                {day}
              </span>
            ))}
          </div>

          <div className="grid grid-cols-7 gap-1 text-center">
            {Array.from({ length: calendarDays.leadingEmptyCount }).map((_, idx) => (
              <div key={`empty-${idx}`} className="h-9 md:h-10" />
            ))}
            {calendarDays.days.map((day) => {
              const dayNum = day.getDate();
              const todayFlag = isToday(day);
              const hasEvent = activeDayNumbers.has(dayNum);

              return (
                <div
                  key={day.toISOString()}
                  className={`h-9 md:h-10 rounded-xl flex flex-col items-center justify-center relative text-xs md:text-sm font-medium transition-colors ${
                    todayFlag
                      ? "bg-white/25 text-white font-bold border border-white/40"
                      : hasEvent
                      ? "bg-white/10 text-white border border-white/15"
                      : "text-white/65 hover:bg-white/5"
                  }`}
                >
                  <span>{dayNum}</span>
                  {hasEvent && (
                    <span className="w-1.5 h-1.5 rounded-full bg-semantic-green mt-0.5" />
                  )}
                </div>
              );
            })}
          </div>
        </GlassCard>

        {/* Right: Today's & Upcoming Events */}
        <div className="lg:col-span-7 flex flex-col gap-4 md:gap-6">
          <GlassCard className="p-4 md:p-6">
            <h2 className="text-white font-bold text-sm md:text-base mb-3">
              Today&apos;s Events
            </h2>
            {isLoading || !data ? (
              <EmptyState message="Loading today's schedule..." />
            ) : data.todaysEvents.length === 0 ? (
              <EmptyState message="No events scheduled for today." />
            ) : (
              <TodaysEvents events={data.todaysEvents} />
            )}
          </GlassCard>

          <GlassCard className="p-4 md:p-6">
            <h2 className="text-white font-bold text-sm md:text-base mb-3">
              Upcoming Events &amp; Deadlines
            </h2>
            {isLoading || !data ? (
              <EmptyState message="Loading upcoming events..." />
            ) : data.upcomingEvents.length === 0 ? (
              <EmptyState message="No upcoming events found." />
            ) : (
              <UpcomingEvents events={data.upcomingEvents} />
            )}
          </GlassCard>
        </div>
      </motion.div>
    </div>
  );
}
