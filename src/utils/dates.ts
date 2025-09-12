import dayjs from 'dayjs'
import utc from 'dayjs/plugin/utc.js'
import tz from 'dayjs/plugin/timezone.js'
import * as chrono from 'chrono-node'

dayjs.extend(utc)
dayjs.extend(tz)

// Types for better type safety
interface DateTimeComponents {
	year: number
	month: number
	day: number
	hour: number
	minute: number
	second: number
}

/**
 * Converts any date input to UTC ISO format
 * 
 * @param date - Date object or date string to convert
 * @returns ISO UTC string (e.g., "2024-01-15T10:30:00.000Z")
 * 
 * @example
 * convertToUtcISO(new Date()) // Returns current time in UTC ISO format
 * convertToUtcISO("2024-01-15 10:30:00") // Converts local time to UTC ISO
 */
export function convertToUtcISO(date: Date | string): string {
	return dayjs(date).utc().toISOString()
}

/**
 * Extracts date/time components from chrono parse result with fallbacks
 */
function extractDateTimeComponents(parseResult: chrono.ParsedResult, referenceDate: Date): DateTimeComponents {
	const start = parseResult.start
	if (!start) {
		throw new Error('No start date found in parse result')
	}

	// Get implied values from chrono (for relative dates like "tomorrow")
	const implied = (start as any).impliedValues || {}

	return {
		year: (start.get('year') ?? implied.year ?? referenceDate.getFullYear()) as number,
		month: (start.get('month') ?? implied.month ?? (referenceDate.getMonth() + 1)) as number,
		day: (start.get('day') ?? implied.day ?? referenceDate.getDate()) as number,
		hour: (start.get('hour') ?? implied.hour ?? 9) as number, // Default to 9 AM
		minute: (start.get('minute') ?? implied.minute ?? 0) as number,
		second: (start.get('second') ?? implied.second ?? 0) as number
	}
}

/**
 * Creates a formatted date string from date/time components
 */
function createFormattedDateTimeString(components: DateTimeComponents): string {
	const { year, month, day, hour, minute, second } = components

	return [
		String(year).padStart(4, '0'),
		String(month).padStart(2, '0'),
		String(day).padStart(2, '0')
	].join('-') + ' ' + [
		String(hour).padStart(2, '0'),
		String(minute).padStart(2, '0'),
		String(second).padStart(2, '0')
	].join(':')
}

/**
 * Parses natural language date/time input and converts it to UTC ISO format
 * 
 * @param naturalLanguageInput - Human-readable date/time string (e.g., "tomorrow at 3pm", "next Monday 2pm")
 * @param userTimezone - User's timezone (e.g., "America/New_York", "Europe/London")
 * @returns UTC ISO string or null if parsing fails
 * 
 * @example
 * parseNaturalLanguageToUtc("tomorrow at 3pm", "America/New_York")
 * parseNaturalLanguageToUtc("next Monday 2pm", "Europe/London")
 */
export function parseNaturalLanguageToUtc(naturalLanguageInput: string, userTimezone: string): string | null {
	try {
		const referenceDate = new Date()
		const parseResults = chrono.parse(naturalLanguageInput, referenceDate, { forwardDate: true })

		if (!parseResults || parseResults.length === 0) {
			return null
		}

		const firstResult = parseResults[0]
		const dateTimeComponents = extractDateTimeComponents(firstResult, referenceDate)
		const formattedDateTime = createFormattedDateTimeString(dateTimeComponents)

		// Parse the formatted string in user's timezone, then convert to UTC
		const dateInUserTimezone = dayjs.tz(formattedDateTime, 'YYYY-MM-DD HH:mm:ss', userTimezone)
		return dateInUserTimezone.utc().toISOString()

	} catch (error) {
		console.error('Error parsing natural language date:', error)
		return null
	}
}

/**
 * Formats a UTC ISO string for display to users in their local timezone
 * 
 * @param utcIsoString - UTC ISO string to format
 * @param userTimezone - User's timezone for display
 * @returns Formatted date string in user's timezone (HH:mm DD/MM/YYYY format)
 * 
 * @example
 * formatForUserDisplay("2024-01-15T15:30:00.000Z", "America/New_York") // Returns "10:30 15/01/2024"
 * formatForUserDisplay("2024-01-15T15:30:00.000Z", "Europe/London") // Returns "15:30 15/01/2024"
 */
export function formatForUserDisplay(utcIsoString: string, userTimezone: string): string {
	if (!utcIsoString) return ''

	const dateInUserTimezone = dayjs(utcIsoString).tz(userTimezone)
	// Use strict numeric format to avoid localization issues in different clients
	return dateInUserTimezone.format('HH:mm DD/MM/YYYY')
}

/**
 * Gets the start of day (midnight) for a given date in the user's timezone, converted to UTC ISO
 * 
 * @param utcIsoString - UTC ISO string representing the date
 * @param userTimezone - User's timezone to determine start of day
 * @returns UTC ISO string representing start of day in user's timezone
 * 
 * @example
 * getStartOfDayUtc("2024-01-15T15:30:00.000Z", "America/New_York") // Returns start of Jan 15 in NY timezone
 */
export function getStartOfDayUtc(utcIsoString: string, userTimezone: string): string {
	const dateInUserTimezone = dayjs(utcIsoString).tz(userTimezone)
	const startOfDay = dateInUserTimezone.startOf('day')
	return startOfDay.utc().toISOString()
}

/**
 * Adds a specified number of hours to a UTC ISO string
 * 
 * @param utcIsoString - UTC ISO string to add hours to
 * @param hoursToAdd - Number of hours to add (can be negative for subtraction)
 * @returns New UTC ISO string with hours added
 * 
 * @example
 * addHoursToUtc("2024-01-15T10:30:00.000Z", 2) // Returns "2024-01-15T12:30:00.000Z"
 * addHoursToUtc("2024-01-15T10:30:00.000Z", -3) // Returns "2024-01-15T07:30:00.000Z"
 */
export function addHoursToUtc(utcIsoString: string, hoursToAdd: number): string {
	return dayjs(utcIsoString).add(hoursToAdd, 'hour').toISOString()
}

/**
 * Adds a specified number of days to a UTC ISO string
 * 
 * @param utcIsoString - UTC ISO string to add days to
 * @param daysToAdd - Number of days to add (can be negative for subtraction)
 * @returns New UTC ISO string with days added
 * 
 * @example
 * addDaysToUtc("2024-01-15T10:30:00.000Z", 1) // Returns "2024-01-16T10:30:00.000Z"
 * addDaysToUtc("2024-01-15T10:30:00.000Z", -7) // Returns "2024-01-08T10:30:00.000Z"
 */
export function addDaysToUtc(utcIsoString: string, daysToAdd: number): string {
	return dayjs(utcIsoString).add(daysToAdd, 'day').toISOString()
}

// Legacy function names for backward compatibility
export const toISOUTC = convertToUtcISO
export const parseNaturalToUTCISO = parseNaturalLanguageToUtc
export const formatForUser = formatForUserDisplay
export const startOfDayISO = getStartOfDayUtc
export const addHoursISO = addHoursToUtc
export const addDaysISO = addDaysToUtc
