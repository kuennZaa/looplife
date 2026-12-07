export type User = { id: string; username: string };
export type Category = { id: string; name: string; color: string; is_default: boolean; is_system: boolean; sort_order: number };
export type Transaction = {
  id: string; type: "in" | "out"; amount_minor: number; category_id: string;
  date: string; note: string; created_at: string; updated_at: string;
  category_name?: string; category_color?: string;
};
export type ProgramDay = { weekday: number; label: string; isRest: boolean };
export type Program = { id: string; name: string; isActive: boolean; days: ProgramDay[] };
export type WorkoutDay = {
  date: string; weekday: number; label: string; scheduledRest: boolean;
  checked: boolean; markedRest: boolean; isRest: boolean; missed: boolean;
  status: "checked"|"missed"|"rest"|"open"|"future"; isToday: boolean; isPast: boolean;
  program?: { id: string; name: string } | null;
};
