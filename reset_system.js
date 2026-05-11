const mongoose = require('mongoose');
const { google } = require('googleapis');
const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.join(__dirname, 'backend', '.env') });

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

const clearDB = async () => {
  try {
    const uri = process.env.MONGODB_URI || 'mongodb://localhost:27017/growitate_attendance';
    console.log('Connecting to MongoDB:', uri);
    await mongoose.connect(uri);
    
    const collections = ['users', 'attendancelogs', 'breaklogs', 'leaverequests'];
    for (const col of collections) {
      try {
        await mongoose.connection.collection(col).deleteMany({});
        console.log(`Cleared collection: ${col}`);
      } catch (err) {
        console.log(`Collection ${col} might not exist or failed to clear:`, err.message);
      }
    }
    
    // Re-create the default admin user so we can still log in
    const bcrypt = require('bcrypt');
    const salt = await bcrypt.genSalt(10);
    const password_hash = await bcrypt.hash('admin123', salt);
    
    await mongoose.connection.collection('users').insertOne({
      name: 'System Admin',
      email: 'admin@growitate.com',
      password_hash,
      role: 'admin',
      employee_id: 'ADMIN-001',
      department: 'Management',
      created_at: new Date()
    });
    console.log('Re-created default admin user');

  } catch (error) {
    console.error('Database Error:', error);
  }
};

const clearSheets = async () => {
  try {
    const spreadsheetId = process.env.GOOGLE_SHEETS_ID;
    if (!spreadsheetId) {
      console.error('GOOGLE_SHEETS_ID not set');
      return;
    }

    const sheets = await getSheetsClient();
    
    // We want to clear the user data blocks.
    // As per googleSheets.ts:
    // WEEK_START_ROWS = [4, 26, 48, 70, 92]
    // DATA_START_OFFSET = 5 (Row 9, 31, ...)
    // MAX_USERS_PER_WEEK = 15
    // Each row has data from A to V (approx)
    
    const rangesToClear = [
      'Monthly Attendance!A9:V23',
      'Monthly Attendance!A31:V45',
      'Monthly Attendance!A53:V67',
      'Monthly Attendance!A75:V89',
      'Monthly Attendance!A97:V111'
    ];

    console.log('Clearing Google Sheet ranges...');
    await sheets.spreadsheets.values.batchClear({
      spreadsheetId,
      requestBody: {
        ranges: rangesToClear
      }
    });
    console.log('Google Sheets cleared');

  } catch (error) {
    console.error('Google Sheets Error:', error);
  }
};

const run = async () => {
  await clearDB();
  await clearSheets();
  console.log('System reset complete!');
  process.exit(0);
};

run();
