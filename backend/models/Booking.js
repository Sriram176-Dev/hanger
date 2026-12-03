import mongoose from 'mongoose';

const bookingSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
    unique: true,
    index: true
  },
  // 1. AIRCRAFT REGN
  aircraftReg: {
    type: String,
    required: true,
    index: true
  },
  // 2. CUSTOMER / OPERATOR
  customer: {
    type: String,
    default: ''
  },
  operator: {
    type: String,
    default: ''
  },
  // 3. A/C / MANUFACTURER
  ac: {
    type: String,
    default: 'Airbus'
  },
  manufacturer: {
    type: String,
    default: 'Airbus'
  },
  // 4. A/C TYPE
  acType: {
    type: String,
    default: 'A320 NEO'
  },
  aircraftType: {
    type: String,
    default: 'A320 NEO'
  },
  // 5. TAT / TAT DAYS
  tat: {
    type: Number,
    default: null
  },
  tatDays: {
    type: Number,
    default: null
  },
  // 6. CHECK / SCOPE
  check: {
    type: String,
    default: 'C-CHECK'
  },
  maintenanceType: {
    type: String,
    default: 'C-CHECK'
  },
  // 7. START DATE
  startDate: {
    type: String,
    required: true
  },
  // 8. END DATE
  endDate: {
    type: String,
    required: true
  },
  // 9. MONTH
  month: {
    type: String,
    default: ''
  },
  monthPlanned: {
    type: String,
    default: ''
  },
  // 10. STATUS
  status: {
    type: String,
    default: 'Reserved'
  },
  // Hangar Allocation & Operations
  hangarId: {
    type: String,
    default: 'Unassigned'
  },
  flightNo: {
    type: String,
    default: ''
  },
  route: {
    type: String,
    default: ''
  },
  remarks: {
    type: String,
    default: ''
  },
  engineerName: {
    type: String,
    default: 'Eng. Technical Lead'
  },
  imageUrl: {
    type: String,
    default: null
  },
  photoCredit: {
    type: String,
    default: null
  },
  photoLink: {
    type: String,
    default: null
  },
  // Multi-Hangar Allocation Plan Segments
  segments: {
    type: Array,
    default: []
  },
  parentBookingId: {
    type: String,
    default: null
  },
  allocationOptionId: {
    type: Number,
    default: null
  }
}, {
  versionKey: false,
  timestamps: true,
  strict: false
});

const Booking = mongoose.models.Booking || mongoose.model('Booking', bookingSchema);
export default Booking;


