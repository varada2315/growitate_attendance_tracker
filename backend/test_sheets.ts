import { google } from 'googleapis';
import * as dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '.env') });

const SCOPES = ['https://www.googleapis.com/auth/spreadsheets'];

async function getSheetsClient() {
  const privateKey = process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n');
  const clientEmail = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;

  const auth = new google.auth.JWT({
    email: clientEmail,
    key: privateKey,
    scopes: SCOPES,
  });

  return google.sheets({ version: 'v4', auth });
}

async function test() {
  try {
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;
    console.log('Spreadsheet ID:', spreadsheetId);
    
    const sheets = await getSheetsClient();
    const response = await sheets.spreadsheets.values.get({
      spreadsheetId,
      range: 'A8:B100',
    });

    const rows = response.data.values;
    if (!rows) {
      console.log('No data found.');
      return;
    }

    console.log('Sheet Data (A8:B30):');
    rows.forEach((row, index) => {
      console.log(`${8 + index}: [${row[0] || ''}] [${row[1] || ''}]`);
    });

  } catch (error) {
    console.error('Error:', error);
  }
}

test();
