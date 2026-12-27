import {
  Appointment,
  BarberProfile,
  BarberSchedule,
  CustomerProfile,
} from '../types/salon';
import {
  formatAvailableDaysSummary,
  formatHoursSummary,
  formatTime12Hour,
} from '../utils/schedule';

const SHEETS_BASE_URL = 'https://sheets.googleapis.com/v4/spreadsheets';

export class SheetsAuthError extends Error {
  constructor(message = 'Your Google Sheets session expired. Please sign in again.') {
    super(message);
    this.name = 'SheetsAuthError';
  }
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  options: RequestInit = {}
): Promise<T> {
  const res = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });

  if (res.status === 401) {
    throw new SheetsAuthError();
  }

  if (!res.ok) {
    let message = `Google Sheets request failed (${res.status}).`;
    try {
      const errData = (await res.json()) as { error?: { message?: string } };
      if (errData?.error?.message) message = errData.error.message;
    } catch {
      // ignore json parse error
    }
    throw new Error(message);
  }

  return res.json() as Promise<T>;
}

export interface SpreadsheetMetadata {
  spreadsheetId: string;
  title: string;
  sheetTitles: string[];
  spreadsheetUrl: string;
}

export async function getSpreadsheetMetadata(
  spreadsheetId: string,
  accessToken: string
): Promise<SpreadsheetMetadata> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
    spreadsheetUrl?: string;
  }>(`${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}?fields=spreadsheetId,properties.title,spreadsheetUrl,sheets.properties.title`, accessToken);

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'STYLE ZONE SALOON Data',
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
  };
}

export async function createSalonSpreadsheet(
  accessToken: string,
  title = 'STYLE ZONE SALOON — Master Data'
): Promise<SpreadsheetMetadata> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    properties?: { title?: string };
    sheets?: { properties?: { title?: string } }[];
    spreadsheetUrl?: string;
  }>(SHEETS_BASE_URL, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: { title },
      sheets: [
        { properties: { title: 'Barbers' } },
        { properties: { title: 'Customers' } },
        { properties: { title: 'Bookings' } },
      ],
    }),
  });

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || title,
    sheetTitles: (data.sheets || [])
      .map((s) => s.properties?.title)
      .filter((t): t is string => Boolean(t)),
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}`,
  };
}

async function ensureTabsExist(
  spreadsheetId: string,
  accessToken: string,
  requiredTabs: string[]
): Promise<void> {
  const meta = await getSpreadsheetMetadata(spreadsheetId, accessToken);
  const missing = requiredTabs.filter((tab) => !meta.sheetTitles.includes(tab));
  if (missing.length === 0) return;

  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: missing.map((title) => ({
          addSheet: { properties: { title } },
        })),
      }),
    }
  );
}

export interface SyncSalonDataPayload {
  spreadsheetId: string;
  accessToken: string;
  barbers: BarberProfile[];
  schedules: Record<string, BarberSchedule>;
  customers: CustomerProfile[];
  appointments: Appointment[];
}

export async function syncSalonDataToSheets({
  spreadsheetId,
  accessToken,
  barbers,
  schedules,
  customers,
  appointments,
}: SyncSalonDataPayload): Promise<{
  barbersCount: number;
  customersCount: number;
  bookingsCount: number;
  syncedAt: string;
}> {
  await ensureTabsExist(spreadsheetId, accessToken, [
    'Barbers',
    'Customers',
    'Bookings',
  ]);

  const barberRows: (string | number)[][] = [
    [
      'Barber ID',
      'Full Name',
      'Phone Number',
      'Gmail',
      'Gender',
      'QID (Private)',
      'Date of Birth (Private)',
      'Nationality (Private)',
      'Rate / Charge (QAR)',
      'Experience (Years)',
      'Position',
      'Skills',
      'Available Days',
      'Available Hours',
      'Portfolio Photos Count',
      'Approval Status',
      'Active',
      'Updated At',
    ],
    ...barbers.map((b) => {
      const sched = schedules[b.id];
      return [
        b.id,
        b.fullName,
        b.phone,
        b.email,
        b.gender,
        b.qid || '',
        b.dateOfBirth || '',
        b.nationality || '',
        b.rateQar,
        b.yearsExperience,
        b.position,
        b.skills.join(', '),
        formatAvailableDaysSummary(sched),
        formatHoursSummary(sched),
        b.portfolioImages?.length || 0,
        b.approvalStatus,
        b.isActive ? 'Yes' : 'No',
        b.updatedAt,
      ];
    }),
  ];

  const customerRows: (string | number)[][] = [
    [
      'Customer ID',
      'Full Name',
      'Phone Number',
      'Email / Gmail',
      'Gender',
      'Total Bookings',
      'Registered At',
    ],
    ...customers.map((c) => [
      c.id,
      c.fullName,
      c.phone || '',
      c.email,
      c.gender || '',
      appointments.filter((a) => a.customerId === c.userId).length,
      c.createdAt,
    ]),
  ];

  const bookingRows: (string | number)[][] = [
    [
      'Booking ID',
      'Date',
      'Time',
      'Customer Name',
      'Customer Phone',
      'Customer Email',
      'Barber Name',
      'Service',
      'Service Price (QAR)',
      'Barber Fee (QAR)',
      'Status',
      'Notes',
      'Created At',
    ],
    ...appointments.map((a) => [
      a.id,
      a.date,
      `${formatTime12Hour(a.timeSlot)} - ${formatTime12Hour(a.endTime)}`,
      a.customerName,
      a.customerPhone,
      a.customerEmail,
      a.barberName,
      a.serviceName,
      a.servicePrice,
      a.barberRateQar ?? '',
      a.status,
      a.notes || '',
      a.createdAt,
    ]),
  ];

  // Clear existing ranges first so removed rows don't linger
  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values:batchClear`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        ranges: ['Barbers!A1:Z500', 'Customers!A1:Z500', 'Bookings!A1:Z1000'],
      }),
    }
  );

  // Batch update all 3 tabs
  await sheetsFetch(
    `${SHEETS_BASE_URL}/${encodeURIComponent(spreadsheetId)}/values:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        valueInputOption: 'USER_ENTERED',
        data: [
          { range: 'Barbers!A1', values: barberRows },
          { range: 'Customers!A1', values: customerRows },
          { range: 'Bookings!A1', values: bookingRows },
        ],
      }),
    }
  );

  return {
    barbersCount: barbers.length,
    customersCount: customers.length,
    bookingsCount: appointments.length,
    syncedAt: new Date().toISOString(),
  };
}
