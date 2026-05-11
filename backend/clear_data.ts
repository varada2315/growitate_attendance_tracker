import mongoose from 'mongoose';
import dotenv from 'dotenv';
import { google } from 'googleapis';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '.env') });

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/growitate_attendance';
const SPREADSHEET_ID = process.env.GOOGLE_SHEETS_ID;

async function clearMongo() {
  console.log('Connecting to MongoDB...');
  await mongoose.connect(MONGODB_URI);
  
  const collections = ['attendancelogs', 'breaklogs', 'leaverequests', 'users'];
  for (const col of collections) {
    console.log(`Clearing collection: ${col}...`);
    await mongoose.connection.collection(col).deleteMany({});
  }
  
  console.log('MongoDB cleared.');
  await mongoose.disconnect();
}

async function clearGoogleSheets() {
  if (!SPREADSHEET_ID) {
    console.log('GOOGLE_SHEETS_ID not set, skipping.');
    return;
  }

  console.log('Connecting to Google Sheets...');
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: ['https://www.googleapis.com/auth/spreadsheets'],
  });

  const sheets = google.sheets({ version: 'v4', auth });

  // Clear data blocks for all 5 weeks
  // We clear columns C to T (data columns) for the rows 9-23, 31-45, etc.
  const WEEK_START_ROWS = [4, 26, 48, 70, 92];
  const DATA_START_OFFSET = 5;
  const MAX_USERS = 15;

  const rangesToClear: string[] = [];
  for (const startRow of WEEK_START_ROWS) {
    const dataStartRow = startRow + DATA_START_OFFSET;
    const dataEndRow = dataStartRow + MAX_USERS - 1;
    rangesToClear.push(`C${dataStartRow}:T${dataEndRow}`);
    // Also clear the names in column B if we want a TOTAL reset?
    // User said "clear the database", let's clear names too to allow re-addition
    rangesToClear.push(`A${dataStartRow}:B${dataEndRow}`);
  }

  console.log('Clearing Google Sheet ranges...');
  await sheets.spreadsheets.values.batchClear({
    spreadsheetId: SPREADSHEET_ID,
    requestBody: {
      ranges: rangesToClear,
    },
  });

  console.log('Google Sheets cleared.');
}

async function run() {
  try {
    await clearMongo();
    await clearGoogleSheets();
    console.log('SUCCESS: System cleared.');
    process.exit(0);
  } catch (err) {
    console.error('FAILURE:', err);
    process.exit(1);
  }
}

run();
