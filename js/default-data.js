/**
 * RK Library — Default Initial Seed Data
 * Every field, image, seat count, shift timing, fee plan, facility, gallery photo,
 * and review is 100% editable from the Admin Dashboard without touching code.
 */

import { hashPassword, addMonthsISO, todayISO } from "./utils.js";
import { DEMO_STUDENT } from "./config.js";

export const DEFAULT_IMAGES = {
  hero: "assets/hero-hall.jpg",
  logo: "",
  cubicle: "assets/cubicle-desk.jpg",
  readingNook: "assets/reading-nook.jpg",
  lockers: "assets/locker-area.jpg"
};

export async function createDefaultData() {
  const demoStudentHash = await hashPassword(DEMO_STUDENT.password);
  const sampleMemberHash = await hashPassword("student123");

  const today = todayISO();
  const daysAgo = (n) => {
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() - n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };
  const daysFromNow = (n) => {
    const d = new Date(`${today}T00:00:00`);
    d.setDate(d.getDate() + n);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  };

  return {
    settings: {
      libraryName: "RK Library",
      tagline: "Quiet, Distraction-Free Self-Study Reading Room",
      subtitle: "Dedicated individual cubicles, high-speed fiber Wi-Fi, climate-controlled seating, and calm academic discipline built for focused exam preparation.",
      noticeText: "New batch registrations open for UPSC, SSC, NEET & CA aspirants — reserve your preferred seat online starting ₹250/month.",
      heroImageUrl: DEFAULT_IMAGES.hero,
      logoImageUrl: DEFAULT_IMAGES.logo,
      totalSeats: 50,
      currency: "₹",
      address: "2nd Floor, Vidya Arcade, Main Station Road",
      city: "Patna, Bihar 800001",
      landmark: "Opposite City Central Bookstore",
      openingTime: "06:00",
      closingTime: "22:00",
      daysOpen: "Open All 7 Days (Mon – Sun)",
      phone: "+91 98765 43210",
      whatsapp: "919876543210",
      email: "contact@rklibrary.in",
      mapsEmbedUrl: "https://www.google.com/maps?q=Patna+Junction+Bihar&output=embed",
      footerNote: "Dedicated to quiet, disciplined learning and academic excellence."
    },

    shifts: [
      {
        id: "shift_morning",
        name: "Morning Shift",
        startTime: "06:00",
        endTime: "12:00",
        description: "Early riser quiet hours (6 Hours)",
        isFullDay: false
      },
      {
        id: "shift_evening",
        name: "Evening Shift",
        startTime: "14:00",
        endTime: "20:00",
        description: "Focused afternoon to evening slot (6 Hours)",
        isFullDay: false
      },
      {
        id: "shift_fullday",
        name: "Full Day",
        startTime: "06:00",
        endTime: "22:00",
        description: "All-day reserved reading seat (16 Hours)",
        isFullDay: true
      }
    ],

    plans: [
      {
        id: "plan_m_monthly",
        name: "Morning Monthly",
        shiftId: "shift_morning",
        durationLabel: "Monthly",
        durationMonths: 1,
        price: 250,
        badge: "Starting Plan",
        features: "Individual cubicle, Wi-Fi, RO water & charging port",
        active: true
      },
      {
        id: "plan_m_quarterly",
        name: "Morning Quarterly",
        shiftId: "shift_morning",
        durationLabel: "Quarterly",
        durationMonths: 3,
        price: 700,
        badge: "Save ₹50",
        features: "3 months Morning shift with priority seat retention",
        active: true
      },
      {
        id: "plan_e_monthly",
        name: "Evening Monthly",
        shiftId: "shift_evening",
        durationLabel: "Monthly",
        durationMonths: 1,
        price: 250,
        badge: "",
        features: "Individual cubicle, Wi-Fi, RO water & charging port",
        active: true
      },
      {
        id: "plan_e_quarterly",
        name: "Evening Quarterly",
        shiftId: "shift_evening",
        durationLabel: "Quarterly",
        durationMonths: 3,
        price: 700,
        badge: "Save ₹50",
        features: "3 months Evening shift with priority seat retention",
        active: true
      },
      {
        id: "plan_f_monthly",
        name: "Full Day Monthly",
        shiftId: "shift_fullday",
        durationLabel: "Monthly",
        durationMonths: 1,
        price: 500,
        badge: "Most Popular",
        features: "Full-day reserved desk, newspapers & all amenities",
        active: true
      },
      {
        id: "plan_f_quarterly",
        name: "Full Day Quarterly",
        shiftId: "shift_fullday",
        durationLabel: "Quarterly",
        durationMonths: 3,
        price: 1350,
        badge: "Save ₹150",
        features: "Best value for UPSC, NEET & CA aspirants + locker option",
        active: true
      }
    ],

    facilities: [
      {
        id: "fac_wifi",
        title: "High-Speed Wi-Fi",
        description: "Dual-band fiber broadband with reliable uptime for online lectures and mock tests.",
        icon: "wifi",
        active: true
      },
      {
        id: "fac_ac",
        title: "Fully Air-Conditioned",
        description: "Comfortable, quiet climate control maintained across the entire reading hall.",
        icon: "snowflake",
        active: true
      },
      {
        id: "fac_ro",
        title: "RO Drinking Water",
        description: "Chilled and normal purified RO water dispenser with hygienic disposable cups.",
        icon: "droplets",
        active: true
      },
      {
        id: "fac_power",
        title: "Individual Charging Ports",
        description: "Dedicated AC socket and USB power point built right into every study cubicle.",
        icon: "plug-zap",
        active: true
      },
      {
        id: "fac_locker",
        title: "Personal Locker Facility",
        description: "Secure numbered lockers available to store heavy reference books and notes safely.",
        icon: "lock",
        active: true
      },
      {
        id: "fac_news",
        title: "Newspapers & Magazines",
        description: "Daily English & Hindi national dailies plus monthly competitive exam magazines.",
        icon: "newspaper",
        active: true
      },
      {
        id: "fac_cctv",
        title: "24/7 CCTV Surveillance",
        description: "Monitored entrance, lockers, and reading aisles ensuring complete student safety.",
        icon: "shield-check",
        active: true
      },
      {
        id: "fac_quiet",
        title: "Peaceful Environment",
        description: "Strict pin-drop silence policy with partitioned desks for deep, uninterrupted focus.",
        icon: "volume-x",
        active: true
      }
    ],

    gallery: [
      {
        id: "gal_1",
        title: "Main Silent Reading Hall",
        caption: "Individual oak-and-white study cubicles with natural daylight and ergonomic navy seating.",
        category: "Reading Hall",
        imageUrl: DEFAULT_IMAGES.hero
      },
      {
        id: "gal_2",
        title: "Personal Study Cubicle",
        caption: "Spacious partitioned desk equipped with LED reading lamp, power socket, and USB ports.",
        category: "Desk Setup",
        imageUrl: DEFAULT_IMAGES.cubicle
      },
      {
        id: "gal_3",
        title: "Newspaper & RO Water Corner",
        caption: "Fresh daily newspapers, exam periodicals, and chilled RO drinking water facility.",
        category: "Amenities",
        imageUrl: DEFAULT_IMAGES.readingNook
      },
      {
        id: "gal_4",
        title: "Dedicated Locker Corridor",
        caption: "Clean, numbered student lockers to keep your textbooks and study material organized.",
        category: "Lockers",
        imageUrl: DEFAULT_IMAGES.lockers
      }
    ],

    reviews: [
      {
        id: "rev_1",
        name: "Ananya Verma",
        examGoal: "UPSC CSE Aspirant",
        rating: 5,
        text: "Pin-drop silence, spotless desks, and fast Wi-Fi for evening mock analysis. Moving from home to RK Library doubled my daily study hours.",
        date: daysAgo(12),
        seatLabel: "Seat #07",
        avatarUrl: ""
      },
      {
        id: "rev_2",
        name: "Rohan Raj",
        examGoal: "SSC CGL Selected",
        rating: 5,
        text: "Very affordable at ₹250 per shift with proper AC, chilled RO water, and individual charging points. The staff keeps the hall disciplined all day.",
        date: daysAgo(24),
        seatLabel: "Seat #14",
        avatarUrl: ""
      },
      {
        id: "rev_3",
        name: "Priya Kumari",
        examGoal: "NEET UG Aspirant",
        rating: 5,
        text: "Having a personal locker saved me from carrying bulky biology books daily. Safe environment with CCTV coverage even during late evening hours.",
        date: daysAgo(39),
        seatLabel: "Seat #21",
        avatarUrl: ""
      },
      {
        id: "rev_4",
        name: "Siddharth Mishra",
        examGoal: "CA Final Student",
        rating: 4,
        text: "Clean ergonomic chairs and zero noise disturbances. I took the Full Day Quarterly plan and the seat stayed reserved smoothly.",
        date: daysAgo(52),
        seatLabel: "Seat #03",
        avatarUrl: ""
      }
    ],

    members: [
      {
        id: "mem_ananya",
        memberCode: "RKL-1001",
        name: "Ananya Verma",
        phone: "9876501001",
        email: DEMO_STUDENT.email,
        passwordHash: demoStudentHash,
        seatNumber: 7,
        shiftId: "shift_fullday",
        planId: "plan_f_quarterly",
        planName: "Full Day Quarterly",
        durationMonths: 3,
        feeAmount: 1350,
        joiningDate: daysAgo(45),
        nextDueDate: addMonthsISO(daysAgo(45), 3),
        feeStatus: "Paid",
        active: true,
        paymentHistory: [
          {
            id: "pay_1001",
            receiptNo: "RCP-2026-1001",
            date: daysAgo(45),
            amount: 1350,
            method: "UPI",
            period: "Quarterly (Full Day)",
            note: "Initial quarterly admission"
          }
        ]
      },
      {
        id: "mem_rohan",
        memberCode: "RKL-1002",
        name: "Rohan Raj",
        phone: "9876501002",
        email: "rohan.raj@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 3,
        shiftId: "shift_morning",
        planId: "plan_m_monthly",
        planName: "Morning Monthly",
        durationMonths: 1,
        feeAmount: 250,
        joiningDate: daysAgo(62),
        nextDueDate: daysFromNow(18),
        feeStatus: "Paid",
        active: true,
        paymentHistory: [
          {
            id: "pay_1002a",
            receiptNo: "RCP-2026-0912",
            date: daysAgo(62),
            amount: 250,
            method: "Cash",
            period: "Month 1 (Morning)",
            note: "New admission"
          },
          {
            id: "pay_1002b",
            receiptNo: "RCP-2026-1018",
            date: daysAgo(12),
            amount: 250,
            method: "UPI",
            period: "Renewal (Morning)",
            note: "Monthly renewal"
          }
        ]
      },
      {
        id: "mem_priya",
        memberCode: "RKL-1003",
        name: "Priya Kumari",
        phone: "9876501003",
        email: "priya.k@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 3,
        shiftId: "shift_evening",
        planId: "plan_e_monthly",
        planName: "Evening Monthly",
        durationMonths: 1,
        feeAmount: 250,
        joiningDate: daysAgo(35),
        nextDueDate: daysAgo(5),
        feeStatus: "Overdue",
        active: true,
        paymentHistory: [
          {
            id: "pay_1003",
            receiptNo: "RCP-2026-0944",
            date: daysAgo(35),
            amount: 250,
            method: "UPI",
            period: "Month 1 (Evening)",
            note: "Initial seat booking"
          }
        ]
      },
      {
        id: "mem_aditya",
        memberCode: "RKL-1004",
        name: "Aditya Sharma",
        phone: "9876501004",
        email: "aditya.s@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 12,
        shiftId: "shift_morning",
        planId: "plan_m_quarterly",
        planName: "Morning Quarterly",
        durationMonths: 3,
        feeAmount: 700,
        joiningDate: daysAgo(20),
        nextDueDate: daysFromNow(70),
        feeStatus: "Paid",
        active: true,
        paymentHistory: [
          {
            id: "pay_1004",
            receiptNo: "RCP-2026-1024",
            date: daysAgo(20),
            amount: 700,
            method: "UPI",
            period: "Quarterly (Morning)",
            note: "Quarterly fee cleared"
          }
        ]
      },
      {
        id: "mem_neha",
        memberCode: "RKL-1005",
        name: "Neha Singh",
        phone: "9876501005",
        email: "neha.singh@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 18,
        shiftId: "shift_fullday",
        planId: "plan_f_monthly",
        planName: "Full Day Monthly",
        durationMonths: 1,
        feeAmount: 500,
        joiningDate: daysAgo(28),
        nextDueDate: daysFromNow(2),
        feeStatus: "Pending",
        active: true,
        paymentHistory: [
          {
            id: "pay_1005",
            receiptNo: "RCP-2026-0991",
            date: daysAgo(28),
            amount: 500,
            method: "Cash",
            period: "Month 1 (Full Day)",
            note: "Admission fee"
          }
        ]
      },
      {
        id: "mem_vivek",
        memberCode: "RKL-1006",
        name: "Vivek Yadav",
        phone: "9876501006",
        email: "vivek.y@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 24,
        shiftId: "shift_evening",
        planId: "plan_e_quarterly",
        planName: "Evening Quarterly",
        durationMonths: 3,
        feeAmount: 700,
        joiningDate: daysAgo(10),
        nextDueDate: daysFromNow(80),
        feeStatus: "Paid",
        active: true,
        paymentHistory: [
          {
            id: "pay_1006",
            receiptNo: "RCP-2026-1039",
            date: daysAgo(10),
            amount: 700,
            method: "UPI",
            period: "Quarterly (Evening)",
            note: "New admission"
          }
        ]
      },
      {
        id: "mem_kavya",
        memberCode: "RKL-1007",
        name: "Kavya Sinha",
        phone: "9876501007",
        email: "kavya.s@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 31,
        shiftId: "shift_morning",
        planId: "plan_m_monthly",
        planName: "Morning Monthly",
        durationMonths: 1,
        feeAmount: 250,
        joiningDate: daysAgo(33),
        nextDueDate: daysAgo(3),
        feeStatus: "Overdue",
        active: true,
        paymentHistory: [
          {
            id: "pay_1007",
            receiptNo: "RCP-2026-0960",
            date: daysAgo(33),
            amount: 250,
            method: "Cash",
            period: "Month 1 (Morning)",
            note: "Initial seat booking"
          }
        ]
      },
      {
        id: "mem_harsh",
        memberCode: "RKL-1008",
        name: "Harsh Vardhan",
        phone: "9876501008",
        email: "harsh.v@example.com",
        passwordHash: sampleMemberHash,
        seatNumber: 42,
        shiftId: "shift_fullday",
        planId: "plan_f_monthly",
        planName: "Full Day Monthly",
        durationMonths: 1,
        feeAmount: 500,
        joiningDate: daysAgo(4),
        nextDueDate: daysFromNow(26),
        feeStatus: "Paid",
        active: true,
        paymentHistory: [
          {
            id: "pay_1008",
            receiptNo: "RCP-2026-1052",
            date: daysAgo(4),
            amount: 500,
            method: "UPI",
            period: "Month 1 (Full Day)",
            note: "Desk #42 assigned"
          }
        ]
      }
    ],

    bookings: [
      {
        id: "REQ-2041",
        name: "Saurabh Kumar",
        phone: "9876502041",
        email: "saurabh.k@example.com",
        passwordHash: sampleMemberHash,
        shiftId: "shift_morning",
        planId: "plan_m_monthly",
        planName: "Morning Monthly",
        durationMonths: 1,
        preferredSeat: 15,
        feeAmount: 250,
        status: "pending",
        submittedAt: new Date(Date.now() - 4 * 3600 * 1000).toISOString(),
        notes: "Preparing for BPSC Mains; prefer quiet middle row seat."
      },
      {
        id: "REQ-2042",
        name: "Shreya Gupta",
        phone: "9876502042",
        email: "shreya.g@example.com",
        passwordHash: sampleMemberHash,
        shiftId: "shift_fullday",
        planId: "plan_f_quarterly",
        planName: "Full Day Quarterly",
        durationMonths: 3,
        preferredSeat: 22,
        feeAmount: 1350,
        status: "pending",
        submittedAt: new Date(Date.now() - 2 * 3600 * 1000).toISOString(),
        notes: "Would also like to inquire about a locker if available."
      }
    ]
  };
}
