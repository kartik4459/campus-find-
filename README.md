# campus-find-
# CampusFind — Campus Lost & Found System

CampusFind is a web-based platform that helps students report lost and found items on campus and connect with their potential owners.

## Features
- Report lost and found items.
- Match lost reports with found items.
- Submit ownership claims using hidden identifying details.
- Communicate through the chat system.
- Receive notifications about reports and claims.

## Technologies Used
- HTML
- CSS
- JavaScript
## Project Purpose
This project aims to make the campus lost-and-found process easier, more organized, and more efficient for students.
## Running CampusFind

- **CE1** contains the original HTML, CSS, and JavaScript frontend. CE2 serves it at http://localhost:3000/.
- **CE2** contains the Express API. From CE2, run `npm ci`, configure `.env` from `.env.example` with your existing MongoDB URI, then run `npm start`. Run `npm test` for the backend suite.
- **CE3** contains the React frontend. With CE2 running on port 3000, run `npm ci` and `npm run dev` from CE3. The dev server proxies /api to CE2. For production, serve the CE3 build with /api routed to CE2.
