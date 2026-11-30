This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:


You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## MongoDB indexes

Run `npm run db:indexes` after configuring `DATABASE_URL` to create the listing `2dsphere` index. Set `MONGO_LISTING_COLLECTION` if the MongoDB collection name is not `Listing`.

Run `npm run db:seed-locations` once to convert legacy `locationValue` records to Vietnamese address fields and GeoJSON points. Set `LISTING_LOCATION_MAPPING` to use another JSON mapping file. Unmapped test records use a Hanoi fallback and should be corrected before production use.

Create an Atlas Vector Search index on the `Listing` collection using [`prisma/atlas-vector-index.json`](prisma/atlas-vector-index.json). Update `numDimensions` to match the embedding model before creating the index.

## Accommodation chatbot

Install the Python dependencies and start the chatbot/recommendation API from the project root:

```powershell
python -m venv ml\app-ml\.venv
ml\app-ml\.venv\Scripts\python -m pip install -r ml\app-ml\requirements-chatbot.txt
cd ml\app-ml
.\.venv\Scripts\python -m chatbot.ingest --from-json chatbot\sample_listings.json
.\.venv\Scripts\python -m uvicorn main:app --reload --port 8000
```

The first ingestion/startup downloads the `keepitreal/vietnamese-sbert` embedding model; wait for Uvicorn's `Application startup complete` message before sending chat messages. The chatbot can search phòng trọ, homestays, and hotels separately, and check hotel room-type inventory against overlapping reservations when users provide explicit check-in and check-out dates (for example, `20/11/2026 đến 23/11/2026`). If inventory cannot be verified, results are labeled as unverified rather than claimed as available. The sample listings are for local testing; use `python -m chatbot.ingest --from-mongo` with a configured MongoDB connection to index actual approved listings and hotel room types. Date availability is read from MongoDB at query time. Run the web app separately with `npm run dev`; its `/api/chat` endpoint forwards requests to `http://localhost:8000`.

Run the chatbot tests from `ml\app-ml` with `.\.venv\Scripts\python -m pytest tests -q`.

## Booking ticket emails

The app sends a booking request ticket and a follow-up confirmation through Gmail SMTP. Add these values to the project root `.env` file:

```env
GMAIL_USER=your-sender@gmail.com
GMAIL_APP_PASSWORD=your-16-character-google-app-password
```

Create an App Password in the Google account's security settings (2-Step Verification must be enabled); do not use the normal Gmail password. Restart the Next.js server after setting the variables. If email is not configured or delivery fails, the booking code is still saved and shown in the guest's Trips page.
