# Code-Grounded Use-Case Brief for Claude

## Instruction

Use this brief as the source of truth for the current accommodation platform. Produce an overall use-case diagram and separate Guest, Host, and Administrator diagrams, then write use-case specification tables in the same format as the supplied thesis sample.

The application source code is not available to you, so do not assume functionality beyond the facts in this brief. Do not copy event booking, Staff, payment, user-management, or analytics features from the sample unless they are explicitly listed below. If a behavior is described under “Caveats,” label it as a limitation or ask for confirmation instead of presenting it as fully implemented.

## System and actors

The system is an online accommodation platform for monthly rental rooms, homestays, and hotels. It includes a web-based RAG virtual assistant and a separate recommendation feature.

- **Visitor:** An unauthenticated person. Can browse/search public approved listings, view listing details, register, log in, and use the chatbot.
- **Guest:** An authenticated non-Host account. Can manage favorites and trips, request a reservation, contact Hosts, review an eligible stay, and submit reports.
- **Host:** An authenticated Host account. Manages their own listings and reservations, communicates with Guests, and may submit a contact-information verification request. A Host account cannot make reservations as a Guest.
- **Administrator:** An authorized Admin account. Can access the protected administration area, review listings, review Host verification requests, and process reports. Admins do not register through the public registration flow.

Registration allows a visitor to select Guest or Host. Host registration requires a valid phone number. Login/logout is shared account functionality; do not model Admin self-registration.

## Use-case inventory and recommended IDs

Keep IDs globally unique across all actors and make diagram labels, table IDs, and cross-references match.

### Visitor and Guest

| ID | Use case | Main behavior |
|---|---|---|
| UC01 | Register Account | Visitor creates a Guest or Host account. Host registration requires a phone number. |
| UC02 | Log In and Log Out | Account holder authenticates or ends their session. |
| UC03 | Search and View Accommodation | Visitor/Guest searches and opens public approved listing details. |
| UC04 | View Personalized Recommendations | Signed-in user sees recommendations when the recommendation service returns results. |
| UC05 | Manage Favorites | Guest saves and removes listings from favorites and views the favorites page. |
| UC06 | Request a Reservation | Guest reviews dates, room selection, and price, then submits a reservation request. |
| UC07 | View and Cancel Own Reservations | Guest views trips and may cancel before Host check-in has been recorded. |
| UC08 | Contact Host and Exchange Messages | Guest starts a listing-related conversation; Guest and Host can exchange messages. Guest may also call the Host when a phone number is available. |
| UC09 | Review an Eligible Stay | Guest submits a 1–5-star rating and optional comment for an eligible reservation. |
| UC10 | Use the RAG Virtual Assistant | Visitor/Guest asks accommodation or FAQ questions, receives an answer and possibly listing cards, and may ask follow-up questions. |
| UC11 | Report a Listing or Host | Signed-in Guest/Host submits a report about an approved listing or its Host for Admin review. |

### Host

| ID | Use case | Main behavior |
|---|---|---|
| UC12 | Create Accommodation Listing | Host creates a rental-room, homestay, or hotel listing with location, description, images, pricing, and applicable room types. New listings await Admin review. |
| UC13 | Manage Own Listings | Host views, edits, toggles availability, and deletes their own listings. Editing sends the listing back for review. |
| UC14 | Manage Guest Reservations | Host views reservation requests, confirms or cancels an eligible request, and records check-in for a confirmed reservation during its stay period. |
| UC15 | Submit Host Verification Request | Host submits contact name, phone number, and an optional note; Host can view the request status. No identity documents are uploaded. |

### Administrator

| ID | Use case | Main behavior |
|---|---|---|
| UC16 | Review Accommodation Listings | Admin reviews pending listings and approves or rejects them. |
| UC17 | View Admin Dashboard | Admin sees the pending-listing count and can open the listing review queue. |
| UC18 | Review Host Verification Requests | Admin reviews submitted contact information and approves or rejects a request, optionally adding an internal note. |
| UC19 | Process User Reports | Admin reviews reports about listings or Hosts, then marks each pending report resolved or dismissed with an optional internal note. |

## Verified behavior and rules

### Searching and listing details

- Listing types are **rental room**, **homestay**, and **hotel**.
- Rental rooms are priced by month; hotels and homestays are priced by night.
- Public search supports accommodation mode/type, category, location, guest/room/bathroom counts, price range, and date/geographic criteria where available.
- Public search is intended to show approved listings. Visitors do not need to log in to search or view listing details.
- Listing details can show images, location, price, room types, reviews, and Host contact options. A Guest can open directions in a map service; a phone call is available when the Host has a phone number.

### Creating and managing listings

- Hosts provide listing type, category, location/address and map position, description, capacity/room/bathroom details, images, and price.
- Hotels and homestays can have room types with their own price, inventory, bed/bathroom details, descriptions, and images. A rental-room listing does not require room types.
- New listings are pending Admin review. Editing a listing also returns it to pending review.
- Hosts can toggle whether their own listing is accepting reservations and can delete their own listing.
- The Host verification workflow is not a prerequisite for creating a listing unless that rule is separately implemented and confirmed.

### Reservations

- Only a logged-in Guest can request a reservation; a Host cannot book as a Host or book their own listing.
- Where a listing has room types, the Guest must select one. Hotel/homestay requests check overlapping reservation records against the selected room type’s inventory.
- Rental-room reservations use monthly pricing. Hotel/homestay reservations use nightly pricing multiplied by the number of nights.
- Submitting the checkout form creates a **pending reservation request**. It is not a payment and is not yet a Host-confirmed booking.
- A booking code is generated and displayed. The system attempts to email the Guest if email is configured; email delivery is not required for the reservation record to exist.
- The Host can confirm a pending request. Confirmation changes the status and the system attempts to email the Guest again.
- Guest or Host may cancel a reservation before check-in is recorded. Do not describe this as an automated refund.
- The listing may display a cancellation policy, but the current flow does not process payments or refunds based on that policy.
- Host check-in can be recorded only for a confirmed reservation and during the reservation stay period.

### Messages and reports

- A Guest can start a conversation from an approved listing; the Host and Guest can then send messages in their inboxes.
- The conversation is associated with a listing and its Guest/Host participants. Do not claim calls or real-time push notifications; inbox refresh is periodic.
- Signed-in non-Admin users can report an approved listing or its Host. A reporter cannot report their own listing/self, and duplicate pending reports for the same target are prevented.
- Admin resolution/dismissal records a status and optional internal note. Processing a report does **not** automatically delete a listing or suspend an account.

### Host verification

- A Host submits a contact name, phone number, and optional note. The request has a review status visible to the Host.
- Admin can approve or reject a pending request and add an internal note.
- The flow does not collect identity documents and must not be described as government-ID or legal identity verification.
- A Host may submit again after rejection; a pending or approved request prevents another submission.

### Reviews

- The review UI is shown after a reservation is confirmed, Host check-in is recorded, and the checkout date has passed.
- The Guest can submit one 1–5-star rating and an optional comment (up to 1,000 characters) per reservation.
- **Caveat:** the review API enforces reservation ownership, confirmation, check-in, checkout date, and one review per reservation, but does not enforce a hotel-only listing type. Therefore, use “Review an Eligible Stay” rather than “Hotel Review” unless the implementation is changed and re-verified.

### Recommendations

- The recommendation section is shown only to signed-in users and may be absent when no results are returned or the ML service is unavailable.
- The web application sends user interactions and listing attributes, as well as available reputation scores, to a hybrid recommendation endpoint.
- Describe the user-facing goal as receiving personalized accommodation recommendations. Do not claim that sentiment analysis creates reputation scores unless that separate process is verified.

### RAG virtual assistant

- The chatbot is available to Visitors and Guests without login. It can answer accommodation-search and FAQ questions, show listing cards, and use limited temporary context for follow-up questions.
- For supported explicit dates, it can attempt to check applicable hotel/homestay room availability. If availability cannot be verified, it must be described as unknown.
- Clicking a result card opens the listing detail page. The chatbot does not create reservations, accept payment, or guarantee that availability remains current.
- Put implementation terms such as embeddings, vector search, BM25, RRF, and model/provider configuration in the RAG design/implementation chapter, not in the actor’s use-case steps.
- Treat the chatbot service as an internal subsystem if the system boundary includes the whole platform. Do not draw it as a human actor.

### Administrator scope

- The Admin area is protected and available only to Admin-role accounts.
- The dashboard currently shows a pending-listing count and links to the review queue; do not describe it as a broad analytics dashboard.
- The current Admin functions are listing review, Host verification review, and report processing. Do not add general user management, account suspension, payment/refund management, revenue statistics, or Staff workflows.
- Listing review actions are approve/reject. Do not invent a rejection-reason workflow unless it is implemented.

## Caveats to reconcile with the older use-case draft

1. Replace the old duplicate Host/Admin UC13 and UC14 IDs with the globally unique IDs above; renumber all table captions and diagram labels consistently.
2. The old reservation use case says there is no Host approval step. Update it: requests start pending and Hosts can confirm them.
3. The old Admin introduction says listing review is the only Admin function. Update it to include dashboard, Host verification, and reports.
4. The old Host verification and report cases are labelled “Proposed/Not implemented.” The current source contains these workflows, but verify that the database schema has been applied to the deployed environment before calling them operational there.
5. Add the user-side cases for submitting a Host verification request and submitting a report; an Admin-only processing case is incomplete.
6. Add login/logout, favorites, and personalized recommendations if the goal is to represent the current application rather than a reduced MVP.
7. Give “Review Accommodation Listing” a complete specification table; do not leave it as a one-line reference to an earlier draft.
8. Reconcile the hotel-only review wording with the review API caveat above.
9. Keep “search/view details” and “chat assistant” available to Visitors; authentication is required for reservation, favorites, messaging, verification submission, and reporting.
10. Use `<<include>>` only for mandatory reusable behavior and `<<extend>>` only for optional/conditional behavior. Do not add relationships merely to fill the specification fields. It is acceptable to state “None” where appropriate.

## Suggested structure for the requested output

1. Include the overall system use-case diagram, with Visitor, Guest, Host, and Administrator, before any actor-specific diagrams. A logically grouped PlantUML source draft is provided in `use-case-overview.puml`; render it as a figure in the thesis and keep the labels and IDs synchronized with the tables.
2. Add separate Guest, Host, and Administrator diagrams only if the overall diagram is too crowded to read.
3. Add a use-case inventory table with the unique IDs above.
4. Add detailed specification tables for the core flows: reservation request, Host listing creation/review, Host reservation confirmation/check-in, messaging, eligible stay review, chatbot search, Host verification, and reports.
5. Use the same table format as the supplied sample: Name, ID, Primary Actor, Priority, Complexity, Stakeholders and Interests, Short Description, Preconditions, Postconditions, Relationships, Normal Flow, Alternative Flows, and Exceptional Flows.
6. Keep use-case steps focused on actor goals and observable system behavior. Move algorithm and implementation details to the appropriate thesis chapters.
7. Treat authentication as a shared account use case or a precondition for protected functions; do not make every protected function `<<include>>` login.
