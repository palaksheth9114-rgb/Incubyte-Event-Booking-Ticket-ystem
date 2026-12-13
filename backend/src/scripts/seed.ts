import dotenv from 'dotenv';
import { connectDB, disconnectDB } from '../config/db';
import { validateEnv } from '../config/env';
import { Event } from '../models/Event';
import { Seat, SeatStatus } from '../models/Seat';
import { User, UserRole } from '../models/User';

dotenv.config();

interface SeedEventDefinition {
  eventCode: string;
  name: string;
  venue: string;
  category: string;
  daysFromNow: number;
  ticketPrice: number;
  seatsAvailable: number;
  seatNumbers: string[];
  section: string;
}

const SAMPLE_EVENTS: SeedEventDefinition[] = [
  {
    eventCode: 'SUN-FEST-27',
    name: 'Midnight Neon Rock Festival',
    venue: 'Grand Amphitheatre, Mumbai',
    category: 'concert',
    daysFromNow: 18,
    ticketPrice: 999,
    seatsAvailable: 120,
    seatNumbers: ['A1', 'A2', 'A3', 'A4', 'A5', 'B1', 'B2', 'B3'],
    section: 'vip',
  },
  {
    eventCode: 'TECH-SUM-27',
    name: 'Full-Stack Engineering Summit 2027',
    venue: 'Convention Center Hall B, Bengaluru',
    category: 'conference',
    daysFromNow: 25,
    ticketPrice: 1499,
    seatsAvailable: 85,
    seatNumbers: ['C1', 'C2', 'C3', 'C4', 'D1', 'D2'],
    section: 'front',
  },
  {
    eventCode: 'CRIC-FINAL-27',
    name: 'Premier T20 Championship Night',
    venue: 'National Stadium, Ahmedabad',
    category: 'sports',
    daysFromNow: 34,
    ticketPrice: 799,
    seatsAvailable: 200,
    seatNumbers: ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'],
    section: 'pavilion',
  },
  {
    eventCode: 'SYMP-THEA-27',
    name: 'Phantom of the Grand Opera',
    venue: 'Royal Heritage Playhouse, Delhi',
    category: 'theatre',
    daysFromNow: 42,
    ticketPrice: 699,
    seatsAvailable: 60,
    seatNumbers: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'],
    section: 'balcony',
  },
  {
    eventCode: 'ACOUSTIC-27',
    name: 'Sunset Acoustic & Indie Sessions',
    venue: 'Skyline Rooftop Arena, Pune',
    category: 'concert',
    daysFromNow: 50,
    ticketPrice: 599,
    seatsAvailable: 90,
    seatNumbers: ['L1', 'L2', 'L3', 'L4'],
    section: 'lounge',
  },
  {
    eventCode: 'AI-DEV-27',
    name: 'Applied AI & Cloud Architecture Day',
    venue: 'Tech Park Auditorium, Hyderabad',
    category: 'conference',
    daysFromNow: 60,
    ticketPrice: 1299,
    seatsAvailable: 110,
    seatNumbers: ['T1', 'T2', 'T3', 'T4'],
    section: 'standard',
  },
  {
    eventCode: 'EDM-GOA-27',
    name: 'Sunburn Beach EDM Carnival',
    venue: 'Vagator Beach Arena, Goa',
    category: 'concert',
    daysFromNow: 68,
    ticketPrice: 1999,
    seatsAvailable: 250,
    seatNumbers: ['E1', 'E2', 'E3', 'E4', 'E5', 'E6'],
    section: 'fanpit',
  },
  {
    eventCode: 'FOOT-ISL-27',
    name: 'Indian Super Cup Football Derby',
    venue: 'Salt Lake Stadium, Kolkata',
    category: 'sports',
    daysFromNow: 75,
    ticketPrice: 649,
    seatsAvailable: 180,
    seatNumbers: ['F1', 'F2', 'F3', 'F4', 'F5'],
    section: 'east-stand',
  },
  {
    eventCode: 'COMEDY-MUM-27',
    name: 'Mumbai Late Night Standup Gala',
    venue: 'Canvas Laugh Club, Mumbai',
    category: 'theatre',
    daysFromNow: 82,
    ticketPrice: 499,
    seatsAvailable: 75,
    seatNumbers: ['M1', 'M2', 'M3', 'M4'],
    section: 'front-row',
  },
  {
    eventCode: 'CLASSICAL-27',
    name: 'Royal Classical Sitar & Symphony Night',
    venue: 'Umaid Heritage Courtyard, Jaipur',
    category: 'concert',
    daysFromNow: 90,
    ticketPrice: 899,
    seatsAvailable: 95,
    seatNumbers: ['J1', 'J2', 'J3', 'J4'],
    section: 'royal',
  },
  {
    eventCode: 'STARTUP-EXPO-27',
    name: 'Founders & FinTech Innovation Conclave',
    venue: 'Jio World Convention Centre, Mumbai',
    category: 'conference',
    daysFromNow: 98,
    ticketPrice: 1799,
    seatsAvailable: 140,
    seatNumbers: ['X1', 'X2', 'X3', 'X4'],
    section: 'executive',
  },
];

const futureDateFromDays = (days: number): Date => {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(19, 30, 0, 0);
  return date;
};

const ensureAdminAccount = async () => {
  const adminEmail = 'admin@eventticket.com';
  const existing = await User.findOne({ email: adminEmail });
  if (existing) {
    if (existing.role !== UserRole.ADMIN) {
      existing.role = UserRole.ADMIN;
      await existing.save();
    }
    return existing;
  }

  return User.create({
    name: 'Platform Admin',
    email: adminEmail,
    password: 'Admin@1234',
    role: UserRole.ADMIN,
  });
};

const seedDatabase = async (): Promise<void> => {
  const config = validateEnv();
  await connectDB(config.mongoUri);

  try {
    const admin = await ensureAdminAccount();

    for (const item of SAMPLE_EVENTS) {
      let event = await Event.findOne({ eventCode: item.eventCode });
      if (!event) {
        event = await Event.create({
          eventCode: item.eventCode,
          name: item.name,
          venue: item.venue,
          category: item.category,
          dateTime: futureDateFromDays(item.daysFromNow),
          ticketPrice: item.ticketPrice,
          seatsAvailable: item.seatsAvailable,
          createdBy: admin._id,
        });
      } else if (event.ticketPrice !== item.ticketPrice) {
        event.ticketPrice = item.ticketPrice;
        await event.save();
      }

      const existingSeats = await Seat.countDocuments({ event: event._id });
      if (existingSeats === 0) {
        await Seat.insertMany(
          item.seatNumbers.map((seatNumber) => ({
            event: event._id,
            seatNumber,
            section: item.section,
            status: SeatStatus.AVAILABLE,
          }))
        );
      }
    }

    console.log(
      `Seeded admin (${admin.email}) and ${SAMPLE_EVENTS.length} upcoming events.`
    );
  } finally {
    await disconnectDB();
  }
};

seedDatabase().catch((error) => {
  console.error('Database seed failed:', error);
  process.exit(1);
});
