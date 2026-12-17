# School System Frontend

A React + Vite frontend built for a school management system.

## Run locally

```bash
cd c:\Users\HP\Downloads\project
npm install
npm run dev
```

Open http://localhost:3000

## Demo account

Use the demo login if your backend is not running:

- username: `admin`
- password: `admin123`

## Backend configuration

By default, the app expects the backend API at `http://localhost:5000/api`.

To change the backend base URL, create a `.env` file:

```env
VITE_API_BASE_URL=http://localhost:5000/api
```

The procurement, academic, and promotion APIs use `VITE_API_URL` as the backend
origin (without the `/api` path), for example `VITE_API_URL=http://localhost:8084`.
If it is not set, they derive the origin from `VITE_API_BASE_URL` by removing a
trailing `/api`, then fall back to `http://localhost:8084`.

During development, API requests go through Vite at `/backend`, which avoids
browser mixed-content blocking when the frontend is opened through an HTTPS
development tunnel. Restart `npm run dev` after changing the backend URL.

## Supplier, procurement, and academic pages

- Supplier applications are public at `/suppliers/register`. Approved suppliers use `/home/supplier`.
- Department heads use `/home/procurement/my-requests`; procurement staff use `/home/procurement/desk`.
- Evaluation committee members use `/home/procurement/evaluation`; approvers use `/home/procurement/awards`.
- Receiving and finance staff use `/home/procurement/orders`.
- Admins and registrars use `/home/academic/setup`; academic officers and registrars use `/home/academic/promotions`.
- The original shorter procurement, academic, and supplier portal paths redirect into the authenticated app layout.

## Authentication flow

- `/login` is the first page.
- After login, the app stores `token` and `user` in `sessionStorage`.
- Protected routes check for `token`; if missing, they redirect to `/login`.
- If the app is reloaded in the same browser session, it restores the current user from `sessionStorage`.

## Admin invite flow

Admins can invite teachers, parents, and support staff from their respective roster pages.
- Enter the person's name and email; support staff also have a job title.
- Support staff invitations use the `STAFF` account role.
- The app sends invitations through `POST /admin/invite-user`.
- The backend sends an email with a tokenized invite link.
- Invitees complete setup at `/setup-password`; support staff accounts can then sign in with the `STAFF` role.

## Money out pages

After signing in, use **Money out** in the sidebar or open `/home/money`.
Super Admins, Admins, and Bursars can manage finance tasks; Teachers and Staff can view their own pay details;
Parents can view refund choices and history. Students are not granted access. The pages call the backend's `/money/**`
endpoints through `VITE_API_BASE_URL`, so configure that variable with the backend base URL before using these features.
The Money Out **Purchases** tab opens the active supplier-application and procurement-request flow. **Expenses** remains for small direct purchases using approved suppliers; quotes and tenders go through **Purchases**.

## Finance cash-flow ledger

The Finance page reads `GET /api/finance/ledger`. The backend must expose the following contract:

```text
GET /api/finance/ledger?from=2026-01-01&to=2026-12-31&direction=IN&page=0&size=50
```

`from` and `to` are optional inclusive dates (`YYYY-MM-DD`). `direction` is optional and is `IN` or `OUT`. Page numbering starts at zero. The response is unwrapped JSON:

```json
{
  "summary": {
    "moneyIn": 125000,
    "moneyOut": 34000,
    "netCashFlow": 91000,
    "currency": "KES"
  },
  "transactions": [
    {
      "id": "receipt-123",
      "direction": "IN",
      "category": "SCHOOL_FEES",
      "description": "Term 1 fees",
      "counterparty": "Amina Otieno",
      "method": "MPESA",
      "reference": "QAB123XYZ",
      "amount": 25000,
      "currency": "KES",
      "occurredAt": "2026-01-12T10:15:00Z"
    }
  ],
  "page": 0,
  "size": 50,
  "totalElements": 1
}
```

The totals cover the selected date range and include both directions even when the transaction list is filtered by `direction`. The ledger should include only verified receipts and completed payments—not pending fee attempts, unapproved expenses, or payment orders that have not been settled. Existing payment flows should create ledger entries server-side when payment succeeds. Use an idempotency key based on the source transaction so retries/callbacks cannot duplicate entries; preserve corrections as reversing entries rather than deleting posted records. The backend must authorize this endpoint for administrators and bursars.
