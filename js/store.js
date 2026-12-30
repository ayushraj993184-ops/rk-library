/**
 * RK Library — Unified Real-Time Data Store
 *
 * Works seamlessly in TWO modes:
 * 1. LocalStorage Demo Mode (default when Firebase config has placeholders)
 *    - Persists all edits, bookings, members, and compressed uploaded images across reloads
 *    - Real-time cross-tab synchronization via the `storage` event
 * 2. Live Firebase Mode (when js/config.js is populated with your project config)
 *    - Firebase Authentication for Admin & Student logins
 *    - Cloud Firestore real-time `onSnapshot` listeners for instant seat/CMS sync
 *    - Firebase Storage for direct uploaded images (with graceful DataURL fallback)
 */

import { FIREBASE_CONFIG, DEMO_ADMIN, STORAGE_KEYS, isFirebaseConfigured } from "./config.js";
import { createDefaultData } from "./default-data.js";
import {
  uid,
  hashPassword,
  shiftsOverlap,
  todayISO,
  addMonthsISO,
  normalizePhone,
  compressImageFile,
  daysUntil
} from "./utils.js";

const COLLECTION_CONFIG_DOC = "site/libraryData";

class LibraryStore {
  constructor() {
    this.mode = isFirebaseConfigured() ? "firebase" : "local";
    this.data = null;
    this.listeners = new Set();
    this.session = null;
    this.fb = null; // Loaded dynamically only when Firebase is configured
    this.unsubscribers = [];
    this.ready = false;
  }

  async init() {
    this.loadSession();

    if (this.mode === "firebase") {
      try {
        await this.initFirebase();
        this.ready = true;
        return;
      } catch (err) {
        console.warn("Firebase init failed, falling back to LocalStorage Demo Mode:", err);
        this.mode = "local";
      }
    }

    await this.initLocal();
    this.ready = true;
  }

  async initLocal() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DB);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && parsed.settings && Array.isArray(parsed.shifts)) {
          this.data = parsed;
          this.reconcileOverdueStatuses();
        }
      }
    } catch {
      this.data = null;
    }

    if (!this.data) {
      this.data = await createDefaultData();
      this.persistLocal();
    }

    // Cross-tab live sync
    window.addEventListener("storage", (e) => {
      if (e.key === STORAGE_KEYS.DB && e.newValue) {
        try {
          this.data = JSON.parse(e.newValue);
          this.emit();
        } catch {
          // ignore malformed external writes
        }
      }
      if (e.key === STORAGE_KEYS.SESSION) {
        this.loadSession();
        this.emit();
      }
    });
  }

  async initFirebase() {
    const [appMod, authMod, fsMod, stMod] = await Promise.all([
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-auth.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-firestore.js"),
      import("https://www.gstatic.com/firebasejs/10.14.1/firebase-storage.js")
    ]);

    const app = appMod.initializeApp(FIREBASE_CONFIG);
    const auth = authMod.getAuth(app);
    const db = fsMod.getFirestore(app);
    const storage = stMod.getStorage(app);

    this.fb = { app, auth, db, storage, authMod, fsMod, stMod };

    const docRef = fsMod.doc(db, COLLECTION_CONFIG_DOC);
    const snap = await fsMod.getDoc(docRef);
    if (!snap.exists()) {
      const seed = await createDefaultData();
      this.data = seed;
      // Note: Initial seed should be written once admin logs in if rules restrict writes
      try {
        await fsMod.setDoc(docRef, seed);
      } catch {
        // Read-only until admin signs in
      }
    } else {
      this.data = snap.data();
    }

    const unsub = fsMod.onSnapshot(docRef, (snapshot) => {
      if (snapshot.exists()) {
        this.data = snapshot.data();
        this.emit();
      }
    });
    this.unsubscribers.push(unsub);
  }

  subscribe(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit() {
    this.listeners.forEach((fn) => {
      try {
        fn(this.data, this.session);
      } catch (err) {
        console.error("Listener error:", err);
      }
    });
  }

  persistLocal() {
    try {
      const serialized = JSON.stringify(this.data);
      localStorage.setItem(STORAGE_KEYS.DB, serialized);
      return true;
    } catch (err) {
      if (err && (err.name === "QuotaExceededError" || err.code === 22)) {
        throw new Error("Browser storage is full (approx. 5 MB limit). Please delete unused uploaded photos or use smaller images / image URLs.");
      }
      throw err;
    }
  }

  async commit() {
    this.reconcileOverdueStatuses();
    if (this.mode === "firebase" && this.fb) {
      const docRef = this.fb.fsMod.doc(this.fb.db, COLLECTION_CONFIG_DOC);
      await this.fb.fsMod.setDoc(docRef, this.data);
    } else {
      this.persistLocal();
    }
    this.emit();
  }

  getStorageUsageBytes() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.DB) || JSON.stringify(this.data || {});
      return new Blob([raw]).size;
    } catch {
      return 0;
    }
  }

  reconcileOverdueStatuses() {
    if (!this.data?.members) return;
    for (const m of this.data.members) {
      if (m.active && m.feeStatus === "Pending" && m.nextDueDate && daysUntil(m.nextDueDate) < 0) {
        m.feeStatus = "Overdue";
      }
    }
  }

  /* ---------------- Session & Auth ---------------- */

  loadSession() {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.SESSION);
      this.session = raw ? JSON.parse(raw) : null;
    } catch {
      this.session = null;
    }
  }

  saveSession(session) {
    this.session = session;
    if (session) {
      localStorage.setItem(STORAGE_KEYS.SESSION, JSON.stringify(session));
    } else {
      localStorage.removeItem(STORAGE_KEYS.SESSION);
    }
    this.emit();
  }

  getCurrentAdmin() {
    return this.session?.role === "admin" ? this.session : null;
  }

  getCurrentMember() {
    if (this.session?.role !== "member") return null;
    return this.data.members.find((m) => m.id === this.session.memberId) || null;
  }

  async loginAdmin(email, password) {
    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPass = String(password || "");

    if (this.mode === "firebase" && this.fb) {
      const cred = await this.fb.authMod.signInWithEmailAndPassword(this.fb.auth, cleanEmail, cleanPass);
      const adminSnap = await this.fb.fsMod.getDoc(this.fb.fsMod.doc(this.fb.db, "admins", cred.user.uid));
      if (!adminSnap.exists()) {
        await this.fb.authMod.signOut(this.fb.auth);
        throw new Error("This account does not have admin privileges.");
      }
      this.saveSession({ role: "admin", email: cleanEmail, uid: cred.user.uid });
      return true;
    }

    if (cleanEmail === DEMO_ADMIN.email.toLowerCase() && cleanPass === DEMO_ADMIN.password) {
      this.saveSession({ role: "admin", email: cleanEmail, name: "Library Administrator" });
      return true;
    }
    throw new Error("Invalid admin email or password.");
  }

  async loginMember(identifier, password) {
    const cleanId = String(identifier || "").trim().toLowerCase();
    const cleanDigits = normalizePhone(identifier);
    const cleanPass = String(password || "");

    if (this.mode === "firebase" && this.fb && cleanId.includes("@")) {
      await this.fb.authMod.signInWithEmailAndPassword(this.fb.auth, cleanId, cleanPass);
    }

    const hash = await hashPassword(cleanPass);
    const member = this.data.members.find((m) => {
      const emailMatch = m.email.toLowerCase() === cleanId;
      const phoneMatch = cleanDigits && normalizePhone(m.phone).endsWith(cleanDigits.slice(-10)) && cleanDigits.length >= 10;
      const codeMatch = m.memberCode.toLowerCase() === cleanId;
      return emailMatch || phoneMatch || codeMatch;
    });

    if (!member) {
      const pending = this.data.bookings.find((b) => {
        if (b.status !== "pending") return false;
        const emailMatch = b.email.toLowerCase() === cleanId;
        const phoneMatch = cleanDigits && normalizePhone(b.phone).endsWith(cleanDigits.slice(-10)) && cleanDigits.length >= 10;
        return emailMatch || phoneMatch;
      });
      if (pending) {
        const err = new Error(`Your booking request (${pending.id}) is awaiting Admin approval.`);
        err.pendingBooking = pending;
        throw err;
      }
      throw new Error("No member account found with that email, phone, or Member ID.");
    }

    if (member.passwordHash && member.passwordHash !== hash && this.mode !== "firebase") {
      throw new Error("Incorrect password. Please try again.");
    }

    this.saveSession({ role: "member", memberId: member.id, email: member.email, name: member.name });
    return member;
  }

  async logout() {
    if (this.mode === "firebase" && this.fb) {
      try {
        await this.fb.authMod.signOut(this.fb.auth);
      } catch {
        // ignore
      }
    }
    this.saveSession(null);
  }

  /* ---------------- Image Upload (Firebase Storage or Compressed Local DataURL) ---------------- */

  async uploadImage(file, options = {}) {
    const {
      folder = "library-media",
      maxWidth = 1280,
      maxHeight = 960,
      quality = 0.78,
      preserveAlpha = false
    } = options;

    const compressed = await compressImageFile(file, {
      maxWidth,
      maxHeight,
      quality,
      preserveAlpha
    });

    if (this.mode === "firebase" && this.fb) {
      try {
        const blob = await (await fetch(compressed.dataUrl)).blob();
        const ext = preserveAlpha && file.type === "image/png" ? "png" : "jpg";
        const path = `${folder}/${uid("img")}.${ext}`;
        const ref = this.fb.stMod.ref(this.fb.storage, path);
        await this.fb.stMod.uploadBytes(ref, blob, { contentType: blob.type });
        const downloadUrl = await this.fb.stMod.getDownloadURL(ref);
        return { url: downloadUrl, bytes: blob.size, storage: "firebase" };
      } catch (err) {
        console.warn("Firebase Storage upload failed, falling back to inline data URL:", err);
      }
    }

    return { url: compressed.dataUrl, bytes: compressed.bytes, storage: "local" };
  }

  /* ---------------- Derived Live Computations ---------------- */

  getShiftById(shiftId) {
    return this.data.shifts.find((s) => s.id === shiftId) || this.data.shifts[0] || null;
  }

  getPlanById(planId) {
    return this.data.plans.find((p) => p.id === planId) || null;
  }

  getStartingPrice() {
    const active = this.data.plans.filter((p) => p.active);
    if (!active.length) return 250;
    const monthly = active.filter((p) => Number(p.durationMonths) === 1);
    const pool = monthly.length ? monthly : active;
    return Math.min(...pool.map((p) => Number(p.price) || 0));
  }

  /**
   * Returns an array of length `totalSeats` with live occupancy info for `shiftId`.
   */
  getSeatMap(shiftId) {
    const targetShift = this.getShiftById(shiftId);
    const total = Math.max(1, Number(this.data.settings.totalSeats) || 50);
    const map = [];

    for (let seatNum = 1; seatNum <= total; seatNum++) {
      const occupant = this.data.members.find((m) => {
        if (!m.active || Number(m.seatNumber) !== seatNum) return false;
        const memberShift = this.getShiftById(m.shiftId);
        return shiftsOverlap(targetShift, memberShift);
      });

      map.push({
        seatNumber: seatNum,
        occupied: Boolean(occupant),
        occupant: occupant || null
      });
    }
    return map;
  }

  getShiftOccupancySummary(shiftId) {
    const seatMap = this.getSeatMap(shiftId);
    const total = seatMap.length;
    const occupied = seatMap.filter((s) => s.occupied).length;
    return { total, occupied, available: Math.max(0, total - occupied) };
  }

  getAvailableSeatNumbers(shiftId) {
    return this.getSeatMap(shiftId)
      .filter((s) => !s.occupied)
      .map((s) => s.seatNumber);
  }

  getOverviewMetrics() {
    const activeMembers = this.data.members.filter((m) => m.active);
    const pendingBookings = this.data.bookings.filter((b) => b.status === "pending");

    const now = new Date();
    const curMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;

    let monthlyRevenue = 0;
    for (const m of this.data.members) {
      for (const p of m.paymentHistory || []) {
        if (String(p.date || "").startsWith(curMonth)) {
          monthlyRevenue += Number(p.amount) || 0;
        }
      }
    }

    const pendingDuesMembers = activeMembers.filter((m) => m.feeStatus === "Pending" || m.feeStatus === "Overdue");
    const pendingDuesAmount = pendingDuesMembers.reduce((sum, m) => sum + (Number(m.feeAmount) || 0), 0);

    return {
      totalMembers: activeMembers.length,
      pendingBookingsCount: pendingBookings.length,
      monthlyRevenue,
      pendingDuesCount: pendingDuesMembers.length,
      pendingDuesAmount,
      perShift: this.data.shifts.map((s) => ({
        shift: s,
        ...this.getShiftOccupancySummary(s.id)
      }))
    };
  }

  /* ---------------- Public Booking Submission ---------------- */

  async submitBookingRequest(payload) {
    const {
      name,
      phone,
      email,
      password,
      shiftId,
      planId,
      preferredSeat,
      notes = ""
    } = payload;

    const cleanEmail = String(email || "").trim().toLowerCase();
    const cleanPhone = String(phone || "").trim();
    const cleanDigits = normalizePhone(cleanPhone);

    const existingMember = this.data.members.find(
      (m) => m.email.toLowerCase() === cleanEmail || (cleanDigits.length >= 10 && normalizePhone(m.phone).endsWith(cleanDigits.slice(-10)))
    );
    if (existingMember) {
      throw new Error("A member account with this email or phone already exists. Please use the Student Portal to sign in.");
    }

    const plan = this.getPlanById(planId);
    if (!plan) throw new Error("Please select a valid membership plan.");

    const seatNum = Number(preferredSeat);
    if (seatNum) {
      const seatInfo = this.getSeatMap(shiftId).find((s) => s.seatNumber === seatNum);
      if (seatInfo?.occupied) {
        throw new Error(`Seat #${seatNum} was just taken for this shift. Please choose another available seat.`);
      }
    }

    const reqNumber = 2040 + this.data.bookings.length + Math.floor(Math.random() * 5);
    const reqId = `REQ-${reqNumber}`;
    const booking = {
      id: reqId,
      name: String(name).trim(),
      phone: cleanPhone,
      email: cleanEmail,
      passwordHash: await hashPassword(password),
      shiftId,
      planId: plan.id,
      planName: plan.name,
      durationMonths: Number(plan.durationMonths) || 1,
      preferredSeat: seatNum || null,
      feeAmount: Number(plan.price) || 0,
      status: "pending",
      submittedAt: new Date().toISOString(),
      notes: String(notes || "").trim()
    };

    this.data.bookings.unshift(booking);
    await this.commit();
    return booking;
  }

  /* ---------------- Admin Actions: Settings & Media ---------------- */

  async updateSettings(patch) {
    this.data.settings = { ...this.data.settings, ...patch };
    if (patch.totalSeats !== undefined) {
      this.data.settings.totalSeats = Math.max(1, Math.min(500, parseInt(patch.totalSeats, 10) || 50));
    }
    await this.commit();
  }

  /* ---------------- Admin Actions: Shifts ---------------- */

  async saveShift(shift) {
    if (shift.id) {
      const idx = this.data.shifts.findIndex((s) => s.id === shift.id);
      if (idx >= 0) {
        this.data.shifts[idx] = { ...this.data.shifts[idx], ...shift };
      } else {
        this.data.shifts.push(shift);
      }
    } else {
      this.data.shifts.push({ ...shift, id: uid("shift") });
    }
    await this.commit();
  }

  async deleteShift(shiftId) {
    if (this.data.shifts.length <= 1) {
      throw new Error("At least one shift must remain configured.");
    }
    const inUse = this.data.members.some((m) => m.active && m.shiftId === shiftId);
    if (inUse) {
      throw new Error("Cannot delete this shift while active members are assigned to it. Reassign those members first.");
    }
    this.data.shifts = this.data.shifts.filter((s) => s.id !== shiftId);
    this.data.plans = this.data.plans.filter((p) => p.shiftId !== shiftId);
    await this.commit();
  }

  /* ---------------- Admin Actions: Plans ---------------- */

  async savePlan(plan) {
    const clean = {
      ...plan,
      durationMonths: Math.max(1, Number(plan.durationMonths) || 1),
      price: Math.max(0, Number(plan.price) || 0),
      active: plan.active !== false
    };
    if (clean.id) {
      const idx = this.data.plans.findIndex((p) => p.id === clean.id);
      if (idx >= 0) this.data.plans[idx] = { ...this.data.plans[idx], ...clean };
      else this.data.plans.push(clean);
    } else {
      this.data.plans.push({ ...clean, id: uid("plan") });
    }
    await this.commit();
  }

  async deletePlan(planId) {
    this.data.plans = this.data.plans.filter((p) => p.id !== planId);
    await this.commit();
  }

  /* ---------------- Admin Actions: Facilities, Gallery, Reviews ---------------- */

  async saveFacility(facility) {
    if (facility.id) {
      const idx = this.data.facilities.findIndex((f) => f.id === facility.id);
      if (idx >= 0) this.data.facilities[idx] = { ...this.data.facilities[idx], ...facility };
      else this.data.facilities.push(facility);
    } else {
      this.data.facilities.push({ ...facility, id: uid("fac"), active: facility.active !== false });
    }
    await this.commit();
  }

  async deleteFacility(id) {
    this.data.facilities = this.data.facilities.filter((f) => f.id !== id);
    await this.commit();
  }

  async saveGalleryItem(item) {
    if (item.id) {
      const idx = this.data.gallery.findIndex((g) => g.id === item.id);
      if (idx >= 0) this.data.gallery[idx] = { ...this.data.gallery[idx], ...item };
      else this.data.gallery.push(item);
    } else {
      this.data.gallery.unshift({ ...item, id: uid("gal") });
    }
    await this.commit();
  }

  async deleteGalleryItem(id) {
    this.data.gallery = this.data.gallery.filter((g) => g.id !== id);
    await this.commit();
  }

  async saveReview(review) {
    const clean = {
      ...review,
      rating: Math.max(1, Math.min(5, Number(review.rating) || 5)),
      date: review.date || todayISO()
    };
    if (clean.id) {
      const idx = this.data.reviews.findIndex((r) => r.id === clean.id);
      if (idx >= 0) this.data.reviews[idx] = { ...this.data.reviews[idx], ...clean };
      else this.data.reviews.push(clean);
    } else {
      this.data.reviews.unshift({ ...clean, id: uid("rev") });
    }
    await this.commit();
  }

  async deleteReview(id) {
    this.data.reviews = this.data.reviews.filter((r) => r.id !== id);
    await this.commit();
  }

  /* ---------------- Admin Actions: Bookings, Members, Seats, Fees ---------------- */

  generateMemberCode() {
    const maxNum = this.data.members.reduce((max, m) => {
      const match = String(m.memberCode || "").match(/(\d+)$/);
      return match ? Math.max(max, parseInt(match[1], 10)) : max;
    }, 1000);
    return `RKL-${maxNum + 1}`;
  }

  async approveBooking(bookingId, { seatNumber, feePaid = true, paymentMethod = "UPI" } = {}) {
    const booking = this.data.bookings.find((b) => b.id === bookingId);
    if (!booking) throw new Error("Booking request not found.");

    const finalSeat = Number(seatNumber ?? booking.preferredSeat);
    if (finalSeat) {
      const seatInfo = this.getSeatMap(booking.shiftId).find((s) => s.seatNumber === finalSeat);
      if (seatInfo?.occupied) {
        throw new Error(`Seat #${finalSeat} is occupied in this shift by ${seatInfo.occupant.name}. Choose a different seat.`);
      }
    }

    const joiningDate = todayISO();
    const durationMonths = Number(booking.durationMonths) || 1;
    const nextDueDate = feePaid ? addMonthsISO(joiningDate, durationMonths) : joiningDate;
    const receiptNo = `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    const member = {
      id: uid("mem"),
      memberCode: this.generateMemberCode(),
      name: booking.name,
      phone: booking.phone,
      email: booking.email,
      passwordHash: booking.passwordHash,
      seatNumber: finalSeat || null,
      shiftId: booking.shiftId,
      planId: booking.planId,
      planName: booking.planName,
      durationMonths,
      feeAmount: Number(booking.feeAmount) || 0,
      joiningDate,
      nextDueDate,
      feeStatus: feePaid ? "Paid" : "Pending",
      active: true,
      paymentHistory: feePaid
        ? [
            {
              id: uid("pay"),
              receiptNo,
              date: joiningDate,
              amount: Number(booking.feeAmount) || 0,
              method: paymentMethod,
              period: `${booking.planName} (${durationMonths} mo)`,
              note: `Approved from ${booking.id}`
            }
          ]
        : []
    };

    this.data.members.unshift(member);
    booking.status = "approved";
    booking.approvedSeat = finalSeat || null;
    await this.commit();
    return member;
  }

  async rejectBooking(bookingId) {
    const booking = this.data.bookings.find((b) => b.id === bookingId);
    if (!booking) return;
    booking.status = "rejected";
    await this.commit();
  }

  async saveMember(memberData, rawPassword = "") {
    const shiftId = memberData.shiftId || this.data.shifts[0]?.id;
    const seatNum = memberData.seatNumber ? Number(memberData.seatNumber) : null;

    if (seatNum && memberData.active !== false) {
      const seatInfo = this.getSeatMap(shiftId).find((s) => s.seatNumber === seatNum);
      if (seatInfo?.occupied && seatInfo.occupant.id !== memberData.id) {
        throw new Error(`Seat #${seatNum} is already occupied by ${seatInfo.occupant.name} during an overlapping shift.`);
      }
    }

    const plan = this.getPlanById(memberData.planId);
    const derivedFields = plan
      ? {
          planName: memberData.planName || plan.name,
          durationMonths: Number(memberData.durationMonths || plan.durationMonths) || 1,
          feeAmount: memberData.feeAmount !== undefined ? Number(memberData.feeAmount) : Number(plan.price)
        }
      : {
          planName: memberData.planName || "Custom Plan",
          durationMonths: Number(memberData.durationMonths) || 1,
          feeAmount: Number(memberData.feeAmount) || 0
        };

    if (memberData.id) {
      const idx = this.data.members.findIndex((m) => m.id === memberData.id);
      if (idx < 0) throw new Error("Member not found.");
      const updated = {
        ...this.data.members[idx],
        ...memberData,
        ...derivedFields,
        seatNumber: seatNum,
        shiftId
      };
      if (rawPassword) {
        updated.passwordHash = await hashPassword(rawPassword);
      }
      this.data.members[idx] = updated;
      await this.commit();
      return updated;
    }

    const joiningDate = memberData.joiningDate || todayISO();
    const isPaid = memberData.feeStatus === "Paid";
    const nextDueDate = memberData.nextDueDate || (isPaid ? addMonthsISO(joiningDate, derivedFields.durationMonths) : joiningDate);

    const newMember = {
      id: uid("mem"),
      memberCode: this.generateMemberCode(),
      name: String(memberData.name).trim(),
      phone: String(memberData.phone).trim(),
      email: String(memberData.email).trim().toLowerCase(),
      passwordHash: await hashPassword(rawPassword || "student123"),
      seatNumber: seatNum,
      shiftId,
      planId: memberData.planId || "",
      ...derivedFields,
      joiningDate,
      nextDueDate,
      feeStatus: memberData.feeStatus || "Pending",
      active: memberData.active !== false,
      paymentHistory: isPaid
        ? [
            {
              id: uid("pay"),
              receiptNo: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
              date: joiningDate,
              amount: derivedFields.feeAmount,
              method: memberData.paymentMethod || "Cash",
              period: `${derivedFields.planName}`,
              note: "Initial payment recorded by admin"
            }
          ]
        : []
    };

    this.data.members.unshift(newMember);
    await this.commit();
    return newMember;
  }

  async deleteMember(memberId) {
    this.data.members = this.data.members.filter((m) => m.id !== memberId);
    await this.commit();
  }

  async markFeePaid(memberId, { method = "UPI", amount = null, note = "Fee renewal" } = {}) {
    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) throw new Error("Member not found.");

    const paidAmount = amount !== null ? Number(amount) : Number(member.feeAmount) || 0;
    const baseDate = member.nextDueDate && daysUntil(member.nextDueDate) > 0 ? member.nextDueDate : todayISO();
    const newDueDate = addMonthsISO(baseDate, member.durationMonths || 1);

    const payment = {
      id: uid("pay"),
      receiptNo: `RCP-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
      date: todayISO(),
      amount: paidAmount,
      method,
      period: `${member.planName} (${member.durationMonths || 1} mo)`,
      note
    };

    member.paymentHistory = [payment, ...(member.paymentHistory || [])];
    member.feeStatus = "Paid";
    member.nextDueDate = newDueDate;
    await this.commit();
    return payment;
  }

  async setFeeStatus(memberId, status) {
    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) return;
    member.feeStatus = status;
    await this.commit();
  }

  async vacateSeat(memberId) {
    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) return;
    member.seatNumber = null;
    await this.commit();
  }

  async assignOrSwapSeat(memberId, targetSeatNum, shiftId) {
    const member = this.data.members.find((m) => m.id === memberId);
    if (!member) throw new Error("Member not found.");
    const seatNum = Number(targetSeatNum);
    const prevSeat = member.seatNumber;
    const prevShift = member.shiftId;

    const targetShift = this.getShiftById(shiftId);
    const conflicting = this.data.members.find((m) => {
      if (!m.active || m.id === member.id || Number(m.seatNumber) !== seatNum) return false;
      return shiftsOverlap(targetShift, this.getShiftById(m.shiftId));
    });

    member.seatNumber = seatNum;
    member.shiftId = shiftId;

    if (conflicting) {
      // Swap seats cleanly if the other student can move to prevSeat (or unassign if none)
      conflicting.seatNumber = prevSeat || null;
      if (prevSeat) conflicting.shiftId = prevShift;
    }

    await this.commit();
    return { swappedWith: conflicting || null };
  }

  /* ---------------- Data Management & Backup ---------------- */

  async resetToDemo() {
    this.data = await createDefaultData();
    this.saveSession(null);
    await this.commit();
  }

  async importJsonBackup(jsonText) {
    const parsed = JSON.parse(jsonText);
    if (!parsed.settings || !Array.isArray(parsed.shifts) || !Array.isArray(parsed.members)) {
      throw new Error("Invalid RK Library backup JSON structure.");
    }
    this.data = parsed;
    await this.commit();
  }

  exportJsonBackup() {
    return JSON.stringify(this.data, null, 2);
  }
}

export const store = new LibraryStore();
