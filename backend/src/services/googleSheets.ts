import { google } from 'googleapis';
import { IUser } from '../models/User';
import { IAttendanceLog } from '../models/AttendanceLog';
import { format } from 'date-fns';

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

// Constants for sheet structure
const WEEK_START_ROWS = [4, 26, 48, 70, 92];
const DATE_RANGE_OFFSET = 1; // Row 5, 27, ...
const DATA_START_OFFSET = 5; // Row 9, 31, ...
const MAX_USERS_PER_WEEK = 15;

const START_DATE = new Date(2026, 4, 11); // May 11, 2026 (Monday)

export async function getSheetsClient() {
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: SCOPES,
  });

  return google.sheets({ version: 'v4', auth });
}

function getWeekRanges() {
  const ranges: string[] = [];
  for (let i = 0; i < 5; i++) {
    const start = new Date(START_DATE);
    start.setDate(START_DATE.getDate() + i * 7);
    const end = new Date(start);
    end.setDate(start.getDate() + 6);
    ranges.push(`${format(start, 'dd MMM')} - ${format(end, 'dd MMM')}`);
  }
  return ranges;
}

export async function ensureUserAndDates(sheets: any, spreadsheetId: string, user: any) {
  // 1. Fetch current sheet state
  const response = await sheets.spreadsheets.values.get({
    spreadsheetId,
    range: 'A1:B120',
  });
  const rows = response.data.values || [];
  const weekRanges = getWeekRanges();
  const updates: any[] = [];

  for (let i = 0; i < 5; i++) {
    const startRow = WEEK_START_ROWS[i];
    const dateRangeRowIdx = startRow + DATE_RANGE_OFFSET - 1;
    const dataStartRowIdx = startRow + DATA_START_OFFSET - 1;

    // Check Date Range
    const currentDateRange = rows[dateRangeRowIdx]?.[1];
    if (currentDateRange !== weekRanges[i]) {
      updates.push({
        range: `B${dateRangeRowIdx + 1}`,
        values: [[weekRanges[i]]],
      });
    }

    // Check User
    let userRowIdx = -1;
    let firstEmptyIdx = -1;

    for (let j = 0; j < MAX_USERS_PER_WEEK; j++) {
      const rowIdx = dataStartRowIdx + j;
      const name = rows[rowIdx]?.[1]?.trim().toLowerCase();
      if (name === user.name.trim().toLowerCase()) {
        userRowIdx = rowIdx;
        break;
      }
      if (firstEmptyIdx === -1 && (!rows[rowIdx]?.[1] || rows[rowIdx][1].trim() === '')) {
        firstEmptyIdx = rowIdx;
      }
    }

    if (userRowIdx === -1 && firstEmptyIdx !== -1) {
      console.log(`Adding user ${user.name} to week ${i + 1} at row ${firstEmptyIdx + 1}`);
      updates.push({
        range: `A${firstEmptyIdx + 1}:B${firstEmptyIdx + 1}`,
        values: [[(firstEmptyIdx - dataStartRowIdx + 1).toString(), user.name]],
      });
    }
  }

  if (updates.length > 0) {
    console.log(`Applying ${updates.length} updates to Google Sheet`);
    await sheets.spreadsheets.values.batchUpdate({
      spreadsheetId,
      requestBody: {
        data: updates,
        valueInputOption: 'USER_ENTERED',
      },
    });
  }
}

export async function syncAttendanceToSheet(log: any, user: any) {
  try {
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;
    if (!spreadsheetId) {
      console.error('GOOGLE_SHEETS_ID not set');
      return;
    }

    const sheets = await getSheetsClient();
    
    // Ensure user is in all weeks and dates are correct
    await ensureUserAndDates(sheets, spreadsheetId, user);

    // 1. Determine current week index
    const now = new Date();
    // Normalize to local date to avoid timezone shifts
    const todayLocal = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const startLocal = new Date(START_DATE.getFullYear(), START_DATE.getMonth(), START_DATE.getDate());
    
    const diffMs = todayLocal.getTime() - startLocal.getTime();
    const diffDays = Math.round(diffMs / (1000 * 60 * 60 * 24));
    const weekIndex = Math.floor(diffDays / 7);

    if (weekIndex < 0 || weekIndex >= 5) {
      console.log(`Current date ${format(now, 'yyyy-MM-dd')} is outside the 5-week range`);
      return;
    }

    const dayOfWeek = now.getDay(); // 0 = Sun, 1 = Mon, ..., 6 = Sat
    if (dayOfWeek === 0) {
      console.log('Sync skipped: Sunday is a holiday');
      return;
    }

    // 2. Find user in the specific week block
    const startRow = WEEK_START_ROWS[weekIndex];
    const dataStartRowIdx = startRow + DATA_START_OFFSET - 1;
    
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: `B${dataStartRowIdx + 1}:B${dataStartRowIdx + MAX_USERS_PER_WEEK}`,
    });

    const names = response.data.values || [];
    const rowIndexInBlock = names.findIndex((row: any) => row[0]?.trim().toLowerCase() === user.name.trim().toLowerCase());

    if (rowIndexInBlock === -1) {
      console.error(`User ${user.name} still not found in week ${weekIndex + 1} even after ensure`);
      return;
    }

    const actualRowNumber = dataStartRowIdx + rowIndexInBlock + 1;

    // 3. Mapping day to columns
    // Mon: C(3), D(4), E(5) -> Index 2, 3, 4
    const startColIndex = 2 + (dayOfWeek - 1) * 3;
    const startColChar = String.fromCharCode(65 + startColIndex);
    const endColChar = String.fromCharCode(65 + startColIndex + 2);

    const range = `${startColChar}${actualRowNumber}:${endColChar}${actualRowNumber}`;

    const status = log.status === 'Active' ? 'P' : log.status === 'Logged Out' ? 'P' : 'A';
    const loginTime = log.login_time ? format(new Date(log.login_time), 'hh:mm a') : '';
    const logoutTime = log.logout_time ? format(new Date(log.logout_time), 'hh:mm a') : '';

    await sheets.spreadsheets.values.update({
      spreadsheetId,
      range,
      valueInputOption: 'USER_ENTERED',
      requestBody: {
        values: [[status, loginTime, logoutTime]],
      },
    });

    console.log(`Synced attendance for ${user.name} to Week ${weekIndex + 1}, row ${actualRowNumber}, day ${dayOfWeek}`);
  } catch (error) {
    console.error('Error syncing to Google Sheets:', error);
  }
}

export async function syncAllForDay(dateStr: string) {
  const User = (await import('../models/User')).default;
  const AttendanceLog = (await import('../models/AttendanceLog')).default;

  const logs = await AttendanceLog.find({ date: dateStr });
  const users = await User.find({ _id: { $in: logs.map(l => l.user_id) } });

  console.log(`Starting bulk sync for ${dateStr} (${logs.length} logs)`);

  for (const log of logs) {
    const user = users.find(u => u._id.toString() === log.user_id.toString());
    if (user) {
      await syncAttendanceToSheet(log, user);
    }
  }
}
