import React, { useState } from 'react';
import { View, Text, TouchableOpacity, ScrollView, StyleSheet } from 'react-native';
import { COLORS } from '../constants/theme';
import { useHabits } from '../context/HabitContext';
import { getDateKey } from '../storage/habitStorage';

const MonthlyCalendar = () => {
  const { habits, completions, skips } = useHabits();
  const [monthOffset, setMonthOffset] = useState(0);
  const [selectedDay, setSelectedDay] = useState(null); // day number or null
  const [filterHabitId, setFilterHabitId] = useState(null); // null = all habits

  const now = new Date();
  const viewDate = new Date(now.getFullYear(), now.getMonth() + monthOffset, 1);
  const year = viewDate.getFullYear();
  const month = viewDate.getMonth();

  const monthName = viewDate.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const firstDayOfWeek = new Date(year, month, 1).getDay();

  // Returns { rate, skipped } where `skipped` means the day was fully skipped
  // (handled but not completed) — rendered in yellow.
  const getDayStatus = (day) => {
    const date = new Date(year, month, day);
    const key = getDateKey(date);
    const dow = date.getDay();
    const dayCompletions = completions[key] || [];
    const daySkips = skips?.[key] || [];

    if (filterHabitId) {
      const done = dayCompletions.includes(filterHabitId);
      const wasSkipped = daySkips.some((s) => s.habitId === filterHabitId);
      return { rate: done ? 1 : 0, skipped: !done && wasSkipped };
    }

    const scheduled = habits.filter((h) => {
      const freq = h.frequency || [0, 1, 2, 3, 4, 5, 6];
      return freq.includes(dow);
    });
    if (scheduled.length === 0) return { rate: 0, skipped: false };

    const completed = scheduled.filter((h) => dayCompletions.includes(h.id)).length;
    const skipped = scheduled.filter((h) => daySkips.some((s) => s.habitId === h.id)).length;
    // Day is "skipped" in the UI only if all scheduled habits were handled
    // AND at least one was a skip (not a pure-completion day).
    const handled = completed + skipped;
    const allHandled = handled === scheduled.length;
    return {
      rate: completed / scheduled.length,
      skipped: allHandled && skipped > 0,
    };
  };

  const isToday = (day) => {
    const today = new Date();
    return day === today.getDate() && month === today.getMonth() && year === today.getFullYear();
  };

  const isFuture = (day) => {
    const date = new Date(year, month, day);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return date > today;
  };

  const getHeatColor = (rate) => {
    if (rate === 0) return 'transparent';
    if (rate < 0.25) return COLORS.primary + '20';
    if (rate < 0.5) return COLORS.primary + '40';
    if (rate < 0.75) return COLORS.primary + '70';
    if (rate < 1) return COLORS.primary + 'A0';
    return COLORS.primary;
  };

  const canGoForward = monthOffset < 0;

  // Build grid cells
  const cells = [];
  for (let i = 0; i < firstDayOfWeek; i++) {
    cells.push({ type: 'empty', key: `e${i}` });
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ type: 'day', day: d, key: `d${d}` });
  }

  // Selected day detail
  const getSelectedDayDetails = () => {
    if (!selectedDay) return null;
    const date = new Date(year, month, selectedDay);
    if (isFuture(selectedDay)) return null;
    const key = getDateKey(date);
    const dayCompletions = completions[key] || [];
    const daySkips = skips?.[key] || [];

    return habits.map((h) => ({
      ...h,
      completed: dayCompletions.includes(h.id),
      skipped: daySkips.some((s) => s.habitId === h.id),
    }));
  };

  const selectedDetails = getSelectedDayDetails();
  const selectedDateStr = selectedDay
    ? new Date(year, month, selectedDay).toLocaleDateString('en-US', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
      })
    : '';

  const handleDayPress = (day) => {
    if (isFuture(day)) return;
    setSelectedDay(selectedDay === day ? null : day);
  };

  const handleMonthChange = (delta) => {
    setMonthOffset(monthOffset + delta);
    setSelectedDay(null);
  };

  return (
    <View style={styles.container}>
      {/* Month Navigation */}
      <View style={styles.header}>
        <TouchableOpacity onPress={() => handleMonthChange(-1)} style={styles.navBtn}>
          <Text style={styles.navText}>◀</Text>
        </TouchableOpacity>
        <Text style={styles.monthTitle}>{monthName}</Text>
        <TouchableOpacity
          onPress={() => canGoForward && handleMonthChange(1)}
          style={[styles.navBtn, !canGoForward && styles.navDisabled]}
          disabled={!canGoForward}
        >
          <Text style={[styles.navText, !canGoForward && styles.navTextDisabled]}>▶</Text>
        </TouchableOpacity>
      </View>

      {/* Habit Filter */}
      {habits.length > 1 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.filterRow}>
          <TouchableOpacity
            style={[styles.filterChip, !filterHabitId && styles.filterChipActive]}
            onPress={() => setFilterHabitId(null)}
          >
            <Text style={[styles.filterText, !filterHabitId && styles.filterTextActive]}>All</Text>
          </TouchableOpacity>
          {habits.map((h) => (
            <TouchableOpacity
              key={h.id}
              style={[styles.filterChip, filterHabitId === h.id && styles.filterChipActive]}
              onPress={() => setFilterHabitId(filterHabitId === h.id ? null : h.id)}
            >
              <Text style={[styles.filterText, filterHabitId === h.id && styles.filterTextActive]}>
                {h.emoji} {h.name}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      )}

      {/* Day Labels */}
      <View style={styles.dayLabels}>
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((label, i) => (
          <Text key={i} style={styles.dayLabel}>{label}</Text>
        ))}
      </View>

      {/* Calendar Grid */}
      <View style={styles.grid}>
        {cells.map((cell) => {
          if (cell.type === 'empty') {
            return <View key={cell.key} style={styles.cell} />;
          }
          const future = isFuture(cell.day);
          const status = future ? { rate: -1, skipped: false } : getDayStatus(cell.day);
          const heatColor = status.skipped
            ? COLORS.yellow
            : status.rate < 0
              ? 'transparent'
              : getHeatColor(status.rate);
          const isSelectedDay = selectedDay === cell.day;
          return (
            <TouchableOpacity
              key={cell.key}
              style={styles.cell}
              onPress={() => handleDayPress(cell.day)}
              activeOpacity={0.6}
              disabled={future}
            >
              <View
                style={[
                  styles.dayCircle,
                  { backgroundColor: heatColor },
                  isToday(cell.day) && styles.todayCircle,
                  isSelectedDay && styles.selectedCircle,
                  future && styles.futureDay,
                ]}
              >
                <Text
                  style={[
                    styles.dayText,
                    status.rate >= 0.75 && !status.skipped && styles.dayTextBright,
                    status.skipped && styles.dayTextSkipped,
                    isToday(cell.day) && styles.todayText,
                    isSelectedDay && styles.selectedText,
                    future && styles.futureText,
                  ]}
                >
                  {cell.day}
                </Text>
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Legend */}
      <View style={styles.legend}>
        <Text style={styles.legendLabel}>Less</Text>
        {[0, 0.25, 0.5, 0.75, 1].map((rate, i) => (
          <View
            key={i}
            style={[
              styles.legendBox,
              { backgroundColor: rate === 0 ? COLORS.cardElevated : getHeatColor(rate) },
            ]}
          />
        ))}
        <Text style={styles.legendLabel}>More</Text>
        <View style={[styles.legendBox, { backgroundColor: COLORS.yellow, marginLeft: 8 }]} />
        <Text style={styles.legendLabel}>Skipped</Text>
      </View>

      {/* Selected Day Detail */}
      {selectedDetails && (
        <View style={styles.detailCard}>
          <Text style={styles.detailTitle}>{selectedDateStr}</Text>
          <Text style={styles.detailSummary}>
            {selectedDetails.filter((h) => h.completed).length}/{selectedDetails.length} completed
          </Text>
          {selectedDetails.map((h) => (
            <View key={h.id} style={styles.detailRow}>
              <Text style={styles.detailStatus}>
                {h.completed ? '✅' : h.skipped ? '⏭️' : '❌'}
              </Text>
              <Text style={styles.detailEmoji}>{h.emoji}</Text>
              <Text
                style={[
                  styles.detailName,
                  !h.completed && !h.skipped && styles.detailNameMissed,
                ]}
                numberOfLines={1}
              >
                {h.name}
              </Text>
            </View>
          ))}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    backgroundColor: COLORS.card,
    borderRadius: 18,
    padding: 16,
    marginBottom: 20,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },
  navBtn: { padding: 8 },
  navDisabled: { opacity: 0.3 },
  navText: { fontSize: 14, color: COLORS.primary, fontWeight: '700' },
  navTextDisabled: { color: COLORS.textLight },
  monthTitle: { fontSize: 17, fontWeight: '700', color: COLORS.text },

  // Filter
  filterRow: { marginBottom: 12, flexGrow: 0 },
  filterChip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 10,
    backgroundColor: COLORS.cardElevated,
    borderWidth: 1,
    borderColor: COLORS.borderSolid,
    marginRight: 8,
  },
  filterChipActive: {
    backgroundColor: COLORS.primary + '18',
    borderColor: COLORS.primary,
  },
  filterText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  filterTextActive: { color: COLORS.primary, fontWeight: '700' },

  dayLabels: { flexDirection: 'row', marginBottom: 8 },
  dayLabel: {
    flex: 1,
    textAlign: 'center',
    fontSize: 12,
    fontWeight: '600',
    color: COLORS.textLight,
  },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: '14.28%', aspectRatio: 1, alignItems: 'center', justifyContent: 'center', padding: 2 },
  dayCircle: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  todayCircle: {
    borderWidth: 2,
    borderColor: COLORS.primary,
  },
  selectedCircle: {
    borderWidth: 2,
    borderColor: COLORS.primaryLight,
    backgroundColor: COLORS.primary + '25',
  },
  futureDay: { opacity: 0.3 },
  dayText: { fontSize: 13, color: COLORS.textSecondary, fontWeight: '500' },
  dayTextBright: { color: '#FFF', fontWeight: '700' },
  dayTextSkipped: { color: '#000', fontWeight: '800' },
  todayText: { color: COLORS.primary, fontWeight: '800' },
  selectedText: { color: COLORS.primaryLight, fontWeight: '800' },
  futureText: { color: COLORS.textLight },
  legend: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 12,
    gap: 4,
  },
  legendLabel: { fontSize: 11, color: COLORS.textLight, marginHorizontal: 4 },
  legendBox: { width: 14, height: 14, borderRadius: 3 },

  // Detail
  detailCard: {
    marginTop: 14,
    backgroundColor: COLORS.cardElevated,
    borderRadius: 14,
    padding: 14,
  },
  detailTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
    marginBottom: 2,
  },
  detailSummary: {
    fontSize: 12,
    color: COLORS.textSecondary,
    marginBottom: 10,
  },
  detailRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 5,
    gap: 8,
  },
  detailStatus: { fontSize: 14 },
  detailEmoji: { fontSize: 16 },
  detailName: { fontSize: 14, color: COLORS.text, fontWeight: '500', flex: 1 },
  detailNameMissed: { color: COLORS.textLight },
});

export default MonthlyCalendar;
