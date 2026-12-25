"use client";

import { useI18n } from "@imajilearn/ui";
import { CalendarDaysIcon, ClockIcon, FileTextIcon, PencilLineIcon, Trash2Icon } from "lucide-react";
import "./skeleton.css";

const Shape = ({ className = "" }: { className?: string }) => <span className={`loading-shape ${className}`} />;

const Line = ({ short }: { short?: boolean }) => <Shape className={short ? "loading-line is-short" : "loading-line"} />;

function Rows({ schedule }: { schedule?: boolean }) {
  const RowIcon = schedule ? CalendarDaysIcon : FileTextIcon;
  return (
    <div className="loading-rows">
      {[0, 1, 2].map((row) => (
        <div className="loading-row" key={row}>
          <span className="loading-icon">
            <RowIcon size={schedule ? 24 : 26} />
          </span>
          <div>
            <Line />
            <Line short />
          </div>
        </div>
      ))}
    </div>
  );
}

function Days() {
  return (
    <div className="loading-schedule-grid">
      {[2, 1, 1].map((cards, day) => (
        <div key={day}>
          <Shape className="loading-day-title" />
          {Array.from({ length: cards }, (_, card) => (
            <div className="loading-schedule-card" key={card}>
              <div className="loading-schedule-time">
                <ClockIcon size={17} />
                <Shape />
              </div>
              <Shape className="loading-schedule-subject" />
              <div className="loading-schedule-bottom">
                <Shape />
                <span>
                  <PencilLineIcon size={18} />
                  <Trash2Icon size={18} />
                </span>
              </div>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}

function SchedulePage() {
  return (
    <>
      <div className="loading-schedule-heading">
        <Shape />
        <Shape />
      </div>
      <div className="loading-schedule-filters">
        {[0, 1, 2].map((field) => (
          <div key={field}>
            <Line short />
            <Shape className="loading-field" />
          </div>
        ))}
      </div>
      <Days />
    </>
  );
}

const shapes = { list: <Rows />, schedule: <Rows schedule />, "schedule-days": <Days />, "schedule-page": <SchedulePage /> };

/** The outline of what is about to appear, read out as one loading status. */
export function Skeleton({ kind = "list", label }: { kind?: keyof typeof shapes; label?: string }) {
  const { t } = useI18n();
  return (
    <div className={`loading-skeleton loading-${kind}`} role="status" aria-label={label ?? t("loading")} aria-busy>
      <div aria-hidden>{shapes[kind]}</div>
    </div>
  );
}
