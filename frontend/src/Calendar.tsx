import { CalendarPlus } from "lucide-react";
import type { Lesson } from "./model";
import { Button } from "./components/ui/button";
import { roomName } from "./learning";

function escapeField(value: string) {
  return value
    .replace(/\\/g, "\\\\")
    .replace(/\r\n?|\n/g, "\\n")
    .replace(/[,;]/g, "\\$&");
}

// Keep content lines within 75 octets, including continuation whitespace.
function fold(line: string) {
  const encoder = new TextEncoder();
  let size = 0,
    out = "";
  for (const c of line) {
    const bytes = encoder.encode(c).length;
    if (size + bytes > 75) {
      out += "\r\n ";
      size = 1;
    }
    size += bytes;
    out += c;
  }
  return out;
}
function stamp(d: Date) {
  return d.toISOString().replace(/[-:]/g, "").slice(0, 15) + "Z";
}

export function Calendar({ lessons }: { lessons: Lesson[] }) {
  if (!lessons.length) return null;
  function save() {
    const now = stamp(new Date());
    const content = [
      "BEGIN:VCALENDAR",
      "VERSION:2.0",
      "PRODID:-//TUMO Astana//Student Calendar//RU",
    ];
    for (const lesson of lessons) {
      const [start, end] = lesson.time.split(/\s*[-–]\s*/);
      // All sessions in the supplied Astana schedule use UTC+05:00.
      const at = (time: string) =>
        stamp(
          new Date(lesson.date + "T" + time.padStart(5, "0") + ":00+05:00"),
        );
      content.push(
        "BEGIN:VEVENT",
        "UID:" +
          at(start) +
          "-" +
          escapeField(lesson.room) +
          "@tumo-astana.local",
        "DTSTAMP:" + now,
        "DTSTART:" + at(start),
        "DTEND:" + at(end),
        "SUMMARY:" + escapeField(lesson.title),
        "LOCATION:" +
          escapeField(
            "TUMO Astana, " +
              roomName(lesson.room) +
              ", " +
              lesson.floor +
              " этаж",
          ),
        "END:VEVENT",
      );
    }
    content.push("END:VCALENDAR", "");
    const url = URL.createObjectURL(
      new Blob([content.map(fold).join("\r\n")], {
        type: "text/calendar;charset=utf-8",
      }),
    );
    const link = document.createElement("a");
    link.download = "TUMO-" + lessons[0].date + ".ics";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  }
  return (
    <div className="calendarExport">
      <Button variant="outline" onClick={save}>
        <CalendarPlus />
        Скачать расписание
      </Button>
      <small>Ближайшие 7 дней · файл .ics для календаря</small>
    </div>
  );
}
