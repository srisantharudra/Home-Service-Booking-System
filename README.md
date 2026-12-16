# Home Service Booking System

A web prototype for booking household services: plumbing, electrical repairs, AC servicing,
cleaning, carpentry, painting and appliance repair.

## Files
| File | Purpose |
|---|---|
| `index.html` | Page structure |
| `style.css` | Responsive styling |
| `script.js` | Data, login, booking, payment and dashboard logic |

## How to run
Keep all files in one folder and open `index.html` in a browser. No installation is needed.

## Demo accounts
| Role | Email | Password |
|---|---|---|
| Customer | customer@demo.com | customer123 |
| Provider (electrical) | provider@demo.com | provider123 |
| Provider (plumbing) | plumber@demo.com | provider123 |
| Admin | admin@demo.com | admin123 |

## Features
- **Customer:** register, login, search services, book, pay, cancel, view history
- **Provider:** accept or reject requests, set availability, update status, record cash
- **Admin:** assign providers, add extra charges, manage services, block users, view payments

## Demo flow
1. Login as Customer and book **Electrical Repairs**.
2. Login as Admin, add extra charges if any, and assign the provider.
3. Login as Provider and accept the request.
4. Customer pays online, or provider records cash after completion.
5. Provider starts and completes the service.

Status: Pending Assignment → Assigned → Accepted → In Progress → Completed
(or Rejected / Cancelled)

## Limitations
This is a front-end prototype only.
- Data is stored in the browser's `localStorage`, not MySQL.
- Payment is simulated; Razorpay is not connected.
- Login and role checks run in the browser and are **not secure** for real use.

## Planned full stack (from the project report)
React.js, Node.js with Express.js, MySQL, JWT with password hashing, Razorpay, REST API.

## Team
- Arudra Srisanth - 2025DAMBBT10113
- Bapathu Manohar Reddy - 2025DAMBT10150
- Baruvu Naga Sathish Reddy - 2025DAMBT10151
- Bale Kalyan -2025DAMBT10134
- Bandreddy Pavan - 2025DAMBT10149
