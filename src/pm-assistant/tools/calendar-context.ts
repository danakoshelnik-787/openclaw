import type { TeachingSchedule } from "../../config/types.pm-assistant.js";
import { createSubsystemLogger } from "../../logging/subsystem.js";

const log = createSubsystemLogger("pm-assistant:calendar");

export interface CalendarContext {
	isTeachingTime: boolean;
	currentTeachingSlot?: {
		day: string;
		start: string;
		end: string;
		remainingMinutes: number;
	};
	nextTeachingSlot?: {
		day: string;
		start: string;
		end: string;
		minutesUntil: number;
	};
	isBusy: boolean;
	upcomingMeetings: number;
}

/**
 * Get calendar context for the given timestamp
 */
export function getCalendarContext(
	teachingSchedule: TeachingSchedule[] | undefined,
	timestamp: number = Date.now(),
): CalendarContext {
	const date = new Date(timestamp);
	const isTeaching = isTeachingTime(teachingSchedule, date);
	const currentSlot = isTeaching ? getCurrentTeachingSlot(teachingSchedule!, date) : undefined;
	const nextSlot = getNextTeachingSlot(teachingSchedule, date);

	return {
		isTeachingTime: isTeaching,
		currentTeachingSlot: currentSlot,
		nextTeachingSlot: nextSlot,
		isBusy: isTeaching,
		upcomingMeetings: 0, // TODO: Integrate with Google Calendar API
	};
}

/**
 * Check if the given time falls within teaching schedule
 */
function isTeachingTime(schedule: TeachingSchedule[] | undefined, date: Date): boolean {
	if (!schedule || schedule.length === 0) {
		return false;
	}

	const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
	const currentDay = dayNames[date.getDay()] as TeachingSchedule["day"];

	const daySchedule = schedule.find((s) => s.day === currentDay);
	if (!daySchedule) {
		return false;
	}

	const hours = date.getHours();
	const minutes = date.getMinutes();
	const currentMinutes = hours * 60 + minutes;

	for (const slot of daySchedule.slots) {
		const [startHour, startMin] = slot.start.split(":").map(Number);
		const [endHour, endMin] = slot.end.split(":").map(Number);

		const slotStart = startHour * 60 + startMin;
		const slotEnd = endHour * 60 + endMin;

		if (currentMinutes >= slotStart && currentMinutes <= slotEnd) {
			return true;
		}
	}

	return false;
}

/**
 * Get the current teaching slot if in one
 */
function getCurrentTeachingSlot(
	schedule: TeachingSchedule[],
	date: Date,
): { day: string; start: string; end: string; remainingMinutes: number } | undefined {
	const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
	const currentDay = dayNames[date.getDay()] as TeachingSchedule["day"];

	const daySchedule = schedule.find((s) => s.day === currentDay);
	if (!daySchedule) {
		return undefined;
	}

	const hours = date.getHours();
	const minutes = date.getMinutes();
	const currentMinutes = hours * 60 + minutes;

	for (const slot of daySchedule.slots) {
		const [startHour, startMin] = slot.start.split(":").map(Number);
		const [endHour, endMin] = slot.end.split(":").map(Number);

		const slotStart = startHour * 60 + startMin;
		const slotEnd = endHour * 60 + endMin;

		if (currentMinutes >= slotStart && currentMinutes <= slotEnd) {
			const remainingMinutes = slotEnd - currentMinutes;
			return {
				day: currentDay,
				start: slot.start,
				end: slot.end,
				remainingMinutes,
			};
		}
	}

	return undefined;
}

/**
 * Get the next teaching slot
 */
function getNextTeachingSlot(
	schedule: TeachingSchedule[] | undefined,
	date: Date,
): { day: string; start: string; end: string; minutesUntil: number } | undefined {
	if (!schedule || schedule.length === 0) {
		return undefined;
	}

	const dayNames = ["sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday"];
	const dayIndices = { sunday: 0, monday: 1, tuesday: 2, wednesday: 3, thursday: 4, friday: 5, saturday: 6 };

	const currentDay = date.getDay();
	const currentMinutes = date.getHours() * 60 + date.getMinutes();

	// Check remaining slots today
	const todaySchedule = schedule.find((s) => dayIndices[s.day] === currentDay);
	if (todaySchedule) {
		for (const slot of todaySchedule.slots) {
			const [startHour, startMin] = slot.start.split(":").map(Number);
			const slotStart = startHour * 60 + startMin;

			if (slotStart > currentMinutes) {
				const minutesUntil = slotStart - currentMinutes;
				return {
					day: todaySchedule.day,
					start: slot.start,
					end: slot.end,
					minutesUntil,
				};
			}
		}
	}

	// Check next 7 days
	for (let daysAhead = 1; daysAhead <= 7; daysAhead++) {
		const targetDay = (currentDay + daysAhead) % 7;
		const targetDayName = dayNames[targetDay] as TeachingSchedule["day"];

		const targetSchedule = schedule.find((s) => s.day === targetDayName);
		if (targetSchedule && targetSchedule.slots.length > 0) {
			const firstSlot = targetSchedule.slots[0];
			const [startHour, startMin] = firstSlot.start.split(":").map(Number);

			const minutesUntilMidnight = 24 * 60 - currentMinutes;
			const minutesFromMidnight = startHour * 60 + startMin;
			const daysInMinutes = (daysAhead - 1) * 24 * 60;
			const minutesUntil = minutesUntilMidnight + daysInMinutes + minutesFromMidnight;

			return {
				day: targetDayName,
				start: firstSlot.start,
				end: firstSlot.end,
				minutesUntil,
			};
		}
	}

	return undefined;
}

/**
 * Check if it's a good time to send a notification
 * Based on teaching schedule and time of day
 */
export function isGoodTimeToNotify(teachingSchedule: TeachingSchedule[] | undefined, timestamp: number = Date.now()): {
	isGood: boolean;
	reason?: string;
} {
	const date = new Date(timestamp);
	const context = getCalendarContext(teachingSchedule, timestamp);

	// Don't notify during teaching time
	if (context.isTeachingTime) {
		return {
			isGood: false,
			reason: "Currently teaching",
		};
	}

	// Don't notify during typical sleep hours (11pm - 7am)
	const hour = date.getHours();
	if (hour >= 23 || hour < 7) {
		return {
			isGood: false,
			reason: "Outside working hours",
		};
	}

	// Don't notify on weekends unless urgent
	const day = date.getDay();
	if (day === 0 || day === 6) {
		return {
			isGood: false,
			reason: "Weekend",
		};
	}

	return {
		isGood: true,
	};
}

/**
 * Calculate best time to deliver next digest
 */
export function calculateNextDigestTime(
	teachingSchedule: TeachingSchedule[] | undefined,
	targetHour: number,
	currentTime: number = Date.now(),
): number {
	const now = new Date(currentTime);
	const target = new Date(now);

	// Set to target hour today
	target.setHours(targetHour, 0, 0, 0);

	// If already past target hour today, move to tomorrow
	if (target <= now) {
		target.setDate(target.getDate() + 1);
	}

	// Skip weekends
	while (target.getDay() === 0 || target.getDay() === 6) {
		target.setDate(target.getDate() + 1);
	}

	// Check if target time conflicts with teaching
	if (isTeachingTime(teachingSchedule, target)) {
		// Move to after teaching slot
		const context = getCalendarContext(teachingSchedule, target.getTime());
		if (context.currentTeachingSlot) {
			const [endHour, endMin] = context.currentTeachingSlot.end.split(":").map(Number);
			target.setHours(endHour, endMin + 15, 0, 0); // 15 min buffer
		}
	}

	return target.getTime();
}
