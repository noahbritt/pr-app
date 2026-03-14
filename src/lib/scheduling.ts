import {
  addBusinessDays,
  addMinutes,
  setHours,
  setMinutes,
  format,
  isWeekend,
  nextMonday,
} from "date-fns";

export const TEST_FOLLOW_UP_DELAY_SENTINEL = 0;
export const TEST_FOLLOW_UP_DELAY_MINUTES = 10;

export interface TimeOption {
  value: string; // "HH:mm" format
  label: string; // Display label like "9:00 AM"
  hour: number;
  minute: number;
  dimmed: boolean; // true for times outside 9 AM – 5 PM
}

export function isBusinessHour(hour: number): boolean {
  return hour >= 9 && hour < 17;
}

export function randomBusinessTime(): { hour: number; minute: number } {
  // 9:00 through 16:30 in 30-min increments = 16 slots
  const slots: { hour: number; minute: number }[] = [];
  for (let h = 9; h <= 16; h++) {
    slots.push({ hour: h, minute: 0 });
    slots.push({ hour: h, minute: 30 });
  }
  return slots[Math.floor(Math.random() * slots.length)];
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
        dimmed: !isBusinessHour(hour),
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

export function isMinuteTestDelay(delayValue: number): boolean {
  return delayValue === TEST_FOLLOW_UP_DELAY_SENTINEL;
}

export function formatFollowUpDelay(delayValue: number): string {
  return isMinuteTestDelay(delayValue)
    ? "10 minutes apart (test)"
    : `${delayValue} business days`;
}

export function calculateSequenceSendDate(
  startDate: Date,
  delayValue: number,
  stepNumber: number,
  sendHour: number,
  sendMinute: number
): Date {
  if (isMinuteTestDelay(delayValue)) {
    const result = addMinutes(startDate, stepNumber * TEST_FOLLOW_UP_DELAY_MINUTES);
    result.setSeconds(0, 0);
    return result;
  }

  return calculateFollowUpDate(
    startDate,
    delayValue * stepNumber,
    sendHour,
    sendMinute
  );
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
