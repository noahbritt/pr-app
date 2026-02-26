import { addBusinessDays, setHours, setMinutes, format, isWeekend, nextMonday } from "date-fns";

export interface TimeOption {
  value: string; // "HH:mm" format
  label: string; // Display label like "9:00 AM"
  hour: number;
  minute: number;
  recommended: boolean;
}

export function isRecommendedTime(hour: number): boolean {
  return hour >= 9 && hour < 17;
}

export function generateTimeOptions(): TimeOption[] {
  const options: TimeOption[] = [];

  for (let hour = 0; hour < 24; hour++) {
    for (const minute of [0, 30]) {
      const date = setMinutes(setHours(new Date(2000, 0, 1), hour), minute);
      const label = format(date, "h:mm a");
      const value = `${hour.toString().padStart(2, "0")}:${minute.toString().padStart(2, "0")}`;

      options.push({
        value,
        label,
        hour,
        minute,
        recommended: isRecommendedTime(hour),
      });
    }
  }

  return options;
}

export function calculateFollowUpDate(
  startDate: Date,
  businessDays: number,
  sendHour: number,
  sendMinute: number
): Date {
  let result = addBusinessDays(startDate, businessDays);
  result = setHours(result, sendHour);
  result = setMinutes(result, sendMinute);
  result.setSeconds(0, 0);

  // Safety: if the result still lands on a weekend, push to Monday
  if (isWeekend(result)) {
    result = nextMonday(result);
    result = setHours(result, sendHour);
    result = setMinutes(result, sendMinute);
    result.setSeconds(0, 0);
  }

  return result;
}

export function ensureWeekday(date: Date): Date {
  if (isWeekend(date)) {
    const hour = date.getHours();
    const minute = date.getMinutes();
    let result = nextMonday(date);
    result = setHours(result, hour);
    result = setMinutes(result, minute);
    result.setSeconds(0, 0);
    return result;
  }
  return date;
}
