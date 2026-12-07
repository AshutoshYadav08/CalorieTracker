const MONTH_SHORT = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
] as const;

const MONTH_LONG = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

const DAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const WEEKDAY_INITIALS = ['S', 'M', 'T', 'W', 'T', 'F', 'S'] as const;

export function toDateKey(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function parseDateKey(dateKey: string): Date {
  const [year, month, day] = dateKey.split('-').map(Number);
  return new Date(year, month - 1, day, 12, 0, 0, 0);
}

export function getTodayDateKey(): string {
  return toDateKey(new Date());
}

export function addDays(dateKey: string, delta: number): string {
  const date = parseDateKey(dateKey);
  date.setDate(date.getDate() + delta);
  return toDateKey(date);
}

export function formatHeaderDate(dateKey: string): string {
  const date = parseDateKey(dateKey);
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]} ${date.getFullYear()}`;
}

export function getRelativeDayLabel(dateKey: string): string | null {
  const today = getTodayDateKey();
  if (dateKey === today) return 'Today';
  if (dateKey === addDays(today, 1)) return 'Tomorrow';
  if (dateKey === addDays(today, -1)) return 'Yesterday';
  return null;
}

export function formatMonthYear(year: number, monthIndex: number): string {
  return `${MONTH_LONG[monthIndex]} ${year}`;
}

export interface WeekDayItem {
  dateKey: string;
  dayName: string;
  dayNumber: number;
}

export function getWeekDays(selectedDateKey: string): WeekDayItem[] {
  const selected = parseDateKey(selectedDateKey);
  const sunday = new Date(selected);
  sunday.setDate(selected.getDate() - selected.getDay());

  const days: WeekDayItem[] = [];
  for (let i = 0; i < 7; i++) {
    const current = new Date(sunday);
    current.setDate(sunday.getDate() + i);
    days.push({
      dateKey: toDateKey(current),
      dayName: DAY_SHORT[current.getDay()],
      dayNumber: current.getDate(),
    });
  }
  return days;
}

export function getCenteredDateStripDays(selectedDateKey: string): WeekDayItem[] {
  return Array.from({ length: 7 }, (_, index) => {
    const dateKey = addDays(selectedDateKey, index - 3);
    const date = parseDateKey(dateKey);
    return {
      dateKey,
      dayName: DAY_SHORT[date.getDay()],
      dayNumber: date.getDate(),
    };
  });
}

export interface CalendarCell {
  dateKey: string;
  dayNumber: number;
  isCurrentMonth: boolean;
}

export function getMonthCalendarGrid(year: number, monthIndex: number): CalendarCell[] {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startOffset = firstOfMonth.getDay();
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const cells: CalendarCell[] = [];
  for (let i = 0; i < totalCells; i++) {
    const cellDate = new Date(year, monthIndex, 1 - startOffset + i, 12, 0, 0, 0);
    cells.push({
      dateKey: toDateKey(cellDate),
      dayNumber: cellDate.getDate(),
      isCurrentMonth: cellDate.getMonth() === monthIndex,
    });
  }
  return cells;
}

export function formatTimeLabel(isoString: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  let hours = date.getHours();
  const minutes = String(date.getMinutes()).padStart(2, '0');
  const suffix = hours >= 12 ? 'pm' : 'am';
  hours = hours % 12 || 12;
  return `${hours}:${minutes} ${suffix}`;
}

export function formatEarlierTimestamp(isoString: string, todayKey: string): string {
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return '';
  const entryKey = toDateKey(date);
  const timeStr = formatTimeLabel(isoString);

  if (entryKey === todayKey) {
    return `Today, ${timeStr}`;
  }
  if (entryKey === addDays(todayKey, -1)) {
    return `Yesterday, ${timeStr}`;
  }
  return `${date.getDate()} ${MONTH_SHORT[date.getMonth()]}, ${timeStr}`;
}
