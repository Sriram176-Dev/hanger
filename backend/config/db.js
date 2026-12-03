import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const INITIAL_BOOKINGS = [
  {
    id: 'BK-1001',
    hangarId: '1B',
    aircraftReg: 'VT-ISB',
    flightNo: '6E-2041',
    route: 'DEL ➔ HYD',
    operator: 'IndiGo Airlines',
    manufacturer: 'Airbus',
    aircraftType: 'A320neo',
    maintenanceType: 'C Check',
    engineerName: 'Eng. Rajesh Kumar',
    status: 'Reserved',
    remarks: 'Scheduled 12,000 flight hours structural inspection & avionics upgrade.',
    startDate: '2026-07-22T08:00',
    endDate: '2026-07-28T18:00',
    createdAt: '2026-07-20T10:00:00.000Z'
  },
  {
    id: 'BK-1002',
    hangarId: '1E',
    aircraftReg: 'VT-EXJ',
    flightNo: 'AI-102',
    route: 'JFK ➔ DEL ➔ HYD',
    operator: 'Air India',
    manufacturer: 'Airbus',
    aircraftType: 'A320neo',
    maintenanceType: 'Heavy Check',
    engineerName: 'Eng. Vikram Rao',
    status: 'Maintenance In Progress',
    remarks: 'Full composite hull scan and engine overhaul in Bay B.',
    startDate: '2026-07-20T06:00',
    endDate: '2026-07-30T20:00',
    createdAt: '2026-07-18T14:30:00.000Z'
  },
  {
    id: 'BK-1003',
    hangarId: '2B',
    aircraftReg: 'A6-EUA',
    flightNo: 'EK-501',
    route: 'DXB ➔ HYD',
    operator: 'Emirates',
    manufacturer: 'Airbus',
    aircraftType: 'A380',
    maintenanceType: 'Engine Inspection',
    engineerName: 'Eng. David Miller',
    status: 'Reserved',
    remarks: 'Rolls-Royce Trent 900 turbine blade acoustic emission test.',
    startDate: '2026-07-24T00:00',
    endDate: '2026-07-26T12:00',
    createdAt: '2026-07-23T09:15:00.000Z'
  },
  {
    id: 'BK-1004',
    hangarId: '3',
    aircraftReg: 'VT-YAA',
    flightNo: 'QP-1102',
    route: 'BLR ➔ HYD',
    operator: 'Akasa Air',
    manufacturer: 'Boeing',
    aircraftType: 'B737 MAX 8',
    maintenanceType: 'Cabin Modification',
    engineerName: 'Eng. Anita Sharma',
    status: 'Maintenance In Progress',
    remarks: 'Wi-Fi radome installation and revised seating layout retrofit.',
    startDate: '2026-07-23T12:00',
    endDate: '2026-07-27T16:00',
    createdAt: '2026-07-22T11:00:00.000Z'
  },
  {
    id: 'BK-1005',
    hangarId: '1A',
    aircraftReg: 'VT-TNC',
    flightNo: 'UK-815',
    route: 'BOM ➔ HYD',
    operator: 'Vistara',
    manufacturer: 'Airbus',
    aircraftType: 'A321neo',
    maintenanceType: 'A Check',
    engineerName: 'Eng. Sanjay Patel',
    status: 'Reserved',
    remarks: 'Routine 400 flight hour check and hydraulic system flush.',
    startDate: '2026-07-27T08:00',
    endDate: '2026-07-29T18:00',
    createdAt: '2026-07-24T08:00:00.000Z'
  },
  {
    id: 'BK-1006',
    hangarId: '1D',
    aircraftReg: 'VT-SZK',
    flightNo: 'SG-402',
    route: 'MAA ➔ HYD',
    operator: 'SpiceJet',
    manufacturer: 'Boeing',
    aircraftType: 'B737-800',
    maintenanceType: 'Structural Repair',
    engineerName: 'Eng. Priya Nair',
    status: 'Reserved',
    remarks: 'Main landing gear door actuator skin repair.',
    startDate: '2026-07-24T14:00',
    endDate: '2026-07-25T18:00',
    createdAt: '2026-07-24T07:30:00.000Z'
  },
  {
    id: 'BK-1007',
    hangarId: '2F',
    aircraftReg: 'A7-BFG',
    flightNo: 'QR-8804',
    route: 'DOH ➔ HYD',
    operator: 'Qatar Airways Cargo',
    manufacturer: 'Boeing',
    aircraftType: 'B777',
    maintenanceType: 'Base Maintenance',
    engineerName: 'Eng. Suresh Menon',
    status: 'Reserved',
    remarks: 'Main cargo door seal replacement and flight deck avionics calibration.',
    startDate: '2026-07-29T09:00',
    endDate: '2026-08-04T17:00',
    createdAt: '2026-07-24T10:00:00.000Z'
  },
  {
    id: 'BK-1008',
    hangarId: '1C',
    aircraftReg: '9V-SMA',
    flightNo: 'SQ-522',
    route: 'SIN ➔ HYD',
    operator: 'Singapore Airlines',
    manufacturer: 'Airbus',
    aircraftType: 'A350',
    maintenanceType: 'Engine Inspection',
    engineerName: 'Eng. Michael Wong',
    status: 'Reserved',
    remarks: 'Trent XWB engine harmonic testing and cowl panel inspection.',
    startDate: '2026-08-02T10:00',
    endDate: '2026-08-07T16:00',
    createdAt: '2026-07-24T11:00:00.000Z'
  },
  {
    id: 'BK-1009',
    hangarId: '2A',
    aircraftReg: 'N787AV',
    flightNo: 'UA-801',
    route: 'ORD ➔ DEL ➔ HYD',
    operator: 'United Airlines',
    manufacturer: 'Boeing',
    aircraftType: 'B787-9',
    maintenanceType: 'Heavy Check',
    engineerName: 'Eng. Sarah Jenkins',
    status: 'Reserved',
    imageUrl: './assets/boeing_787.png',
    remarks: 'Pre-transatlantic long haul D-Check structural review.',
    startDate: '2026-08-10T08:00',
    endDate: '2026-08-18T20:00',
    createdAt: '2026-07-24T11:30:00.000Z'
  }
];

export const seedDatabaseIfEmpty = async (User, Booking) => {
  try {
    const seedEmail = 'shanmukhasrinivasmoganti@gmail.com';
    const userCount = await User.countDocuments({ email: seedEmail });
    if (userCount === 0) {
      const hashedPassword = await bcrypt.hash('123', 10);
      await User.create({
        name: 'Shanmukha Srinivasa Moganti',
        email: seedEmail,
        password: hashedPassword,
        role: 'Shift Lead Controller'
      });
      console.log('✅ Default admin user seeded into MongoDB.');
    }

    const bookingCount = await Booking.countDocuments({});
    if (bookingCount === 0 && INITIAL_BOOKINGS && INITIAL_BOOKINGS.length > 0) {
      const docs = INITIAL_BOOKINGS.map((b, idx) => ({
        id: b.id || `BK-${1001 + idx}`,
        aircraftReg: b.aircraftReg || 'VT-NEW',
        customer: b.operator || b.customer || 'Commercial Carrier',
        operator: b.operator || b.customer || 'Commercial Carrier',
        ac: b.manufacturer || b.ac || 'Airbus',
        manufacturer: b.manufacturer || b.ac || 'Airbus',
        acType: b.aircraftType || b.acType || 'A320neo',
        aircraftType: b.aircraftType || b.acType || 'A320neo',
        tat: b.tat || 6,
        tatDays: b.tat || 6,
        check: b.maintenanceType || b.check || 'C Check',
        maintenanceType: b.maintenanceType || b.check || 'C Check',
        startDate: (b.startDate || '2026-07-25T08:00').replace(' ', 'T'),
        endDate: (b.endDate || '2026-07-29T18:00').replace(' ', 'T'),
        month: b.month || 'JULY',
        monthPlanned: b.month || 'JULY',
        status: b.status || 'Reserved',
        hangarId: b.hangarId || '1A',
        flightNo: b.flightNo || '',
        route: b.route || 'ORIGIN ➔ HYD MRO',
        remarks: b.remarks || '',
        engineerName: b.engineerName || 'Eng. Technical Lead',
        imageUrl: b.imageUrl || null
      }));
      await Booking.insertMany(docs);
      console.log(`✅ Seeded ${docs.length} default hangar bookings into MongoDB.`);
    }
  } catch (err) {
    console.error('⚠️ Error seeding MongoDB:', err.message);
  }
};


export const connectDB = async (User, Booking) => {
  try {
    const uri = process.env.MONGODB_URI;
    if (!uri) {
      console.warn('⚠️ MONGODB_URI missing from environment variables.');
      return false;
    }

    if (mongoose.connection.readyState === 0) {
      await mongoose.connect(uri);
      console.log('🍃 MongoDB Atlas Connected Successfully!');
    }

    if (User && Booking) {
      await seedDatabaseIfEmpty(User, Booking);
    }
    return true;
  } catch (err) {
    console.error('❌ MongoDB Connection Error:', err.message);
    return false;
  }
};

export default connectDB;
