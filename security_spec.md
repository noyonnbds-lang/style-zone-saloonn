# Security Specification — STYLE ZONE SALOON Firestore

## Data Invariants
1. A barber's private verification fields (`qid`, `dateOfBirth`, `nationality`, `email`) live ONLY in `/barbers_private/{barberId}` and are readable only by `barberId == request.auth.uid` or verified Admin (`noyon.nbds@gmail.com` with `email_verified == true`).
2. A new barber account MUST be created with `approvalStatus: 'pending'`. Only Admin may set `approvalStatus` to `'approved'` or `'rejected'`.
3. Public/Customer list queries on `/barbers_public` can only return documents where `approvalStatus == 'approved'`.
4. Customers cannot read other customers' profiles or appointments.
5. Barbers cannot read other barbers' private records or appointments assigned to other barbers.
6. Double bookings are prevented atomically by creating `/booking_slots/{slotId}` alongside `/appointments/{appointmentId}` using `existsAfter(...)`.
7. Once an appointment reaches a terminal status (`completed`, `rejected`, `cancelled`), non-Admin updates are blocked.
8. Contact messages are write-only for visitors and readable only by Admin.
9. All document IDs match `^[a-zA-Z0-9_\-]+$` (max 128 chars), and all strings/lists have explicit size bounds.
10. All `createdAt` and `updatedAt` timestamps must match `request.time`.

## The "Dirty Dozen" Malicious Payloads
1. **Self-Approve Barber**: Barber writes `barbers_public/{uid}` with `approvalStatus: 'approved'`. -> Expected: `PERMISSION_DENIED`.
2. **QID Leak Read**: Customer executes `getDoc(doc(db, 'barbers_private', otherBarberUid))`. -> Expected: `PERMISSION_DENIED`.
3. **Email Spoof Admin**: Unverified account with email `noyon.nbds@gmail.com` and `email_verified: false` lists `barbers_private`. -> Expected: `PERMISSION_DENIED`.
4. **Shadow Field Injection**: Customer creates `customers/{uid}` including `isAdmin: true`. -> Expected: `PERMISSION_DENIED`.
5. **Cross-Customer Read**: Customer A reads `customers/{customerBUid}`. -> Expected: `PERMISSION_DENIED`.
6. **Unapproved Barber Booking**: Customer books an appointment targeting a `pending` barber. -> Expected: `PERMISSION_DENIED`.
7. **Orphan Appointment (No Slot Lock)**: Customer writes `/appointments/{id}` without creating matching `/booking_slots/{slotId}`. -> Expected: `PERMISSION_DENIED`.
8. **ID Poisoning**: Attacker writes doc ID containing spaces/150-char string to `/contact_messages/{badId}`. -> Expected: `PERMISSION_DENIED`.
9. **Terminal State Reopen**: Customer tries to update a `completed` appointment back to `pending`. -> Expected: `PERMISSION_DENIED`.
10. **Service Price Tampering**: Customer or Barber tries to update `/services/{id}` price to `0`. -> Expected: `PERMISSION_DENIED`.
11. **Blanket Appointment Scrape**: Barber tries to `list` all `/appointments` without `where('barberId', '==', uid)`. -> Expected: `PERMISSION_DENIED`.
12. **Client Timestamp Forgery**: Barber creates `/barbers_public/{uid}` with forged `createdAt` in the past. -> Expected: `PERMISSION_DENIED`.
