# MICS Billing System

MICS is a local computer hardware and electronics billing app for Mohammad Isaque Computer Solution (MICS), with a React/Vite frontend and an Express API backed by Prisma and SQLite.

## Requirements

- Node.js 20.19 or newer
- npm

## First-time setup (PowerShell)

```powershell
cd C:\Users\MD.ISAQUE\billing-system\backend
npm install
Copy-Item .env.example .env
```

Edit `backend\.env` and replace `JWT_SECRET` with a private random value of at least 32 characters. Then initialize and seed the local SQLite database:

```powershell
npm run db:push
npm run db:seed
```

Install the frontend dependencies in a second terminal:

```powershell
cd C:\Users\MD.ISAQUE\billing-system\frontend
npm install
```

Start the backend and frontend in separate terminals:

```powershell
cd C:\Users\MD.ISAQUE\billing-system
npm run dev:api
```

```powershell
cd C:\Users\MD.ISAQUE\billing-system
npm run dev:web
```

Open `http://localhost:5173`. The API health check is at `http://localhost:5000/api/health`.

## Demo accounts

- Manager: `manager@example.com` / `Manager123!`
- Cashier: `cashier@example.com` / `Cashier123!`

These are local demo credentials only. Change them before using the system outside a development machine.

## Backend capabilities

- JWT login and role-based API authorization
- Product and stock management
- Cashier management and company settings
- Checkout with product and bill discounts, GST, cash/card/UPI/split payment, and change due
- Transactional stock decrement and invoice persistence
- Sales history and receipt details

Useful commands from the project root:

```powershell
npm run test
npm run build
```
