# CampusFind – Campus Lost & Found Management Platform

## Project Overview

CampusFind is a web-based Lost and Found Management Platform designed to simplify the process of reporting, discovering, and recovering lost belongings within a university campus.

In traditional campus environments, finding lost items often depends on informal communication, notice boards, WhatsApp groups, or manually contacting different departments. These methods can make it difficult to connect the person who lost an item with the person who found it.

CampusFind addresses this problem by providing a centralized platform where students and authorized administrators can report lost or found items, browse available reports, discover potential matches, communicate with other users, and manage recovery requests.

The platform aims to make campus item recovery more organized, accessible, transparent, and efficient.

## Key Features

### 1. User Authentication and Account Management
- User registration and login.
- Account and profile management.
- Protected application pages.
- Account settings and password recovery functionality.

### 2. Lost and Found Reporting
- Submit reports for lost and found belongings.
- Provide relevant item information and descriptions.
- Upload item images.
- Manage and track submitted reports.
- View report details and their associated status.

### 3. Item Matching System
- Helps identify potential matches between lost and found reports.
- Uses item information and matching logic to identify relevant reports.
- Provides a dedicated interface to explore potential matches.

### 4. Claims and Recovery Workflow
- Supports the process of claiming potentially matching belongings.
- Provides owner-related actions and claim management functionality.
- Helps organize the recovery process between users.

### 5. Real-Time Communication
- Provides an integrated chat interface for communication between users.
- Supports conversations related to lost and found items.
- Helps users coordinate the verification and recovery of belongings.

### 6. Notifications
- Notification functionality to keep users informed about relevant activities.
- Helps users stay updated about reports, claims, and interactions.

### 7. Campus Directory and Map
- Provides campus-related directory information.
- Includes a campus map interface with campus location markers.
- Helps users navigate relevant campus locations.

### 8. User Dashboard
- Centralized dashboard for accessing important application features.
- Displays relevant report and activity information.
- Provides convenient access to personal reports, matches, and other modules.

### 9. Administrative Dashboard
- Dedicated administrative interface.
- Provides tools for managing reports and monitoring platform activity.
- Helps administrators oversee the platform.

## Technology Stack

| Layer | Technologies |
|---|---|
| Frontend | React, JavaScript, JSX, HTML5, CSS3 |
| Frontend Tooling | Vite, React Router |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| API Communication | REST APIs, JSON |
| Testing | Vitest |
| Deployment | Vercel (Frontend), Render (Backend) |

## System Architecture

CampusFind follows a client-server architecture with a separate frontend and backend.

**Frontend:** The user interface is developed using React. It contains reusable components, pages, layouts, forms, dashboards, and application-level state management.

**Backend:** The backend is developed using Node.js and Express.js. It handles API requests, application logic, validation, user operations, reports, claims, conversations, and other services.

**Database:** MongoDB stores application data, with Mongoose providing schema-based data modeling and database interaction.

**Communication Flow:**

1. A user interacts with the React frontend.
2. The frontend sends an API request to the Express.js backend.
3. The backend processes the request and performs the required validation and application logic.
4. Mongoose communicates with MongoDB when database operations are required.
5. The backend returns a JSON response.
6. The frontend updates the interface based on the response.

## Project Structure

- **CE1:** Original HTML, CSS, and JavaScript implementation.
- **CE2:** Backend implementation containing Express APIs, database models, routes, services, and tests.
- **FE:** React-based frontend implementation.

## Project Objective

The primary objective of CampusFind is to create a centralized digital solution for managing lost and found belongings within a university campus. By combining reporting, item matching, communication, notifications, and administrative tools into one platform, CampusFind aims to reduce the effort involved in recovering lost belongings and improve the overall campus experience.

## Future Scope

- More advanced item-matching algorithms.
- Image-based item similarity detection.
- Enhanced notification mechanisms.
- Improved analytics and reporting for administrators.
- Additional security and verification mechanisms.
- Mobile-friendly and progressive web application capabilities.