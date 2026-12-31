# RK Library — Self-Study Library & Reading Room

A clean, mobile-first, responsive web application for **RK Library** featuring a 100% admin-editable **Public Website**, a **Student / Member Portal**, and a protected **Admin CMS Dashboard** with direct image upload support for every photo on the site.

Zero build step required — ready to deploy straight to **GitHub Pages**, **Netlify**, **Vercel**, or **Firebase Hosting**.

## Features

### 1. Public Website (`#/`)
- **Hero Section**: Editable library name, tagline, hero photograph, dynamic stats (**Total Seats**, **Available Now**, **Starting Price ₹250/month**), and primary CTAs.
- **Live Seat Availability Tracker**: Shift selector tabs powered by Admin shifts (smart overlap detection so Full Day seats block Morning & Evening while non-overlapping Morning/Evening seats can share cleanly), dynamic resizable seat grid (Green = Available, Red = Occupied, Blue = Selected), seat jump search, and click-to-prefill registration.
- **Transparent Membership Plans & Shift Timings**: Desktop comparison matrix + mobile cards supporting Monthly and Quarterly plans across all configured shifts.
- **Facilities**: 8 default icon cards (Wi-Fi, AC, RO Water, Charging Ports, Lockers, Newspapers & Magazines, CCTV, Peaceful Environment), fully editable and toggleable.
- **Online Seat Booking Form**: Captures member info, shift, plan duration, preferred seat, and portal password, submitting straight to the Admin approval queue with WhatsApp confirmation shortcut.
- **Photo Gallery & Student Reviews**: Lightbox gallery viewer and star-rated testimonials (all photos & avatars editable/uploadable by Admin).
- **Location, Timings & Contact**: Editable address, hours, phone, WhatsApp, email, and live embedded Google Map.
- **Floating Action Buttons**: Persistent WhatsApp & Call buttons synced with Admin settings.
- **Light / Dark Mode**: Automatic preference persistence.

### 2. Student / Member Portal (`#/student`)
- Sign in via email, phone number, or Member ID (`RKL-xxxx`).
- Displays assigned seat, live shift timings, membership plan, joining date, next fee due date, and status (`Paid` / `Pending` / `Overdue`).
- **Digital Library ID Card** (printable, with barcode and custom uploaded library logo).
- **Payment History & Official Fee Receipts** (printable via `Print / Save PDF`).

### 3. Protected Admin CMS Dashboard (`#/admin`)
- **Overview KPIs**: Active members, pending requests, monthly revenue collected, pending fee dues, and per-shift occupancy bars.
- **Total Seats & Shift Manager**: Dynamically resize seat grid (1–500), CRUD shift names/timings, and interactive seat map to **assign, swap, or vacate** seats.
- **Members & Fee Dues Manager**: Approve/reject booking requests, search/filter members, mark fees Paid/Pending, export CSV, and **one-click WhatsApp Fee Reminder**.
- **Pricing & Plans Editor**: Edit base ₹250/month fee, add/delete plans, badges, and features.
- **Photos & Media Manager (All Pictures Uploadable)**:
  - Direct upload from phone gallery/camera or desktop drag-and-drop (auto-compressed client-side!) OR paste image URL.
  - Edit/upload **Hero Banner Photo**, **Library Logo**, **Gallery Photos** (including Quick Multi-Upload & one-tap Replace), and **Student Testimonial Avatars**.
  - Uploads store directly in **Firebase Storage** when configured, or compressed inline Data URLs in LocalStorage Demo Mode (with live 5 MB usage meter).
- **Facilities, Reviews & Site Settings**: Full CRUD for facilities, testimonials, contact info, Google Maps embed URL (with live preview), JSON backup export/import, and Reset Demo Data.

## Demo Login Credentials (LocalStorage Mode)

| Portal | Email / ID | Password |
| :--- | :--- | :--- |
| **Admin Dashboard** (`#/admin`) | `admin@rklibrary.in` | `admin123` |
| **Student Portal** (`#/student`) | `ananya.verma@rklibrary.in` | `student123` |

## Connecting Live Firebase (Optional)

Out of the box, the app runs in **LocalStorage Demo Mode** with cross-tab live syncing. To switch to live real-time Firebase (**Authentication + Cloud Firestore + Storage**):

1. Create a project in the [Firebase Console](https://console.firebase.google.com/).
2. Enable **Authentication → Email/Password**.
3. Create a **Cloud Firestore** database and deploy [`firestore.rules`](./firestore.rules).
4. Enable **Firebase Storage** and deploy [`storage.rules`](./storage.rules).
5. Add an admin user in Firebase Auth, then create a Firestore document at `admins/{YOUR_ADMIN_UID}` with `{ "role": "admin" }`.
6. Update `FIREBASE_CONFIG` in [`js/config.js`](./js/config.js) with your Firebase web app credentials.

> **Security Note:** When moving to production with Firebase, also split member auth accounts to Firebase Auth and configure Firestore rules for student self-reads so private contact data isn't stored in the public `site/libraryData` document.

## Local Commands (Zero Dependencies)

No `npm install` packages are required — everything uses built-in Node.js 18+ APIs:

```bash
npm run dev      # Start local dev server on http://127.0.0.1:4173
npm run build    # Syntax-check all JS modules and copy verified static bundle to dist/
npm test         # Run automated unit & asset tests (node --test)
npm run preview  # Serve the built dist/ folder locally
```

## Free Deployment

- **GitHub Pages**: Push to `main`, open **Settings → Pages**, and deploy from the `main` branch `/ (root)`.
- **Netlify / Vercel**: Import this repository with no build command (publish `.`) **or** build command `npm run build` (publish `dist`).
- **Firebase Hosting**: Run `firebase deploy` using the included [`firebase.json`](./firebase.json).

## File Structure

```text
rk-library/
├── index.html              # Responsive HTML5 shell, Tailwind CDN theme, fonts & icons
├── css/styles.css          # Custom academic tokens, seat grid styles, dropzone & print rules
├── assets/                 # High-resolution default reading room photographs
├── js/
│   ├── config.js           # Firebase config template & demo credentials
│   ├── default-data.js     # Realistic seed data (50 seats, 3 shifts, ₹250 plans, facilities, gallery)
│   ├── utils.js            # Escaping, image compression, shift overlap math, CSV, toasts & modals
│   ├── store.js            # Unified LocalStorage + Firebase real-time store
│   ├── image-picker.js     # Reusable drag/drop & mobile camera image uploader widget
│   ├── ui-public.js        # Public website renderer + lightbox + booking flow
│   ├── ui-student.js       # Student portal + printable Digital ID Card & Fee Receipts
│   ├── ui-admin.js         # Protected Admin CMS Dashboard & Photos/Media Manager
│   └── app.js              # Hash router & live sync bootstrap
├── firestore.rules         # Starter Cloud Firestore security rules
├── storage.rules           # Starter Firebase Storage security rules
├── firebase.json           # Firebase deployment config
└── .nojekyll               # GitHub Pages static serving flag
```
