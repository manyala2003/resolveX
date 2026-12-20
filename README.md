# ResolveX

An enterprise ICT support ticket management system with AI-powered ticket classification, SLA monitoring, and real-time dashboards.

ResolveX helps IT support teams receive, categorise, prioritise, and resolve support tickets efficiently. Incoming tickets are classified automatically by a locally hosted language model, SLA deadlines are tracked continuously, and dashboards update live over WebSockets.

## Features

- **AI ticket classification:** tickets are automatically categorised using Gemma 3 served locally through Ollama
- **SLA monitoring:** track response and resolution deadlines and flag tickets at risk of breaching
- **Real-time dashboards:** live updates over WebSockets using Django Channels
- **Advanced analytics:** interactive charts built with Recharts
- **Role-based access:** separate experiences for administrators, support staff, and end users
- **Secure authentication:** JWT-based auth

## Tech Stack

| Layer | Technology |
|---|---|
| Backend | Django 6, Django REST Framework |
| Database | PostgreSQL |
| Real-time | Django Channels, Daphne (ASGI) |
| Frontend | React 18, Vite |
| Charts | Recharts |
| Auth | JSON Web Tokens (JWT) |
| AI | Ollama with Gemma 3 |

## Prerequisites

- Python 3.11+
- Node.js 18+
- PostgreSQL
- [Ollama](https://ollama.com) with the Gemma 3 model pulled

```bash
ollama pull gemma3
```

## Getting Started

### 1. Clone the repository

```bash
git clone https://github.com/<your-username>/resolvex.git
cd resolvex
```

### 2. Database setup

Create a PostgreSQL database for the project:

```sql
CREATE DATABASE resolvex_db;
```

### 3. Backend setup

```bash
cd backend
python -m venv venv
source venv/bin/activate        # On Windows: venv\Scripts\activate
pip install -r requirements.txt
```

Create a `.env` file (or update your settings) with your own database credentials:

```env
DB_NAME=resolvex_db
DB_USER=your_db_user
DB_PASSWORD=your_db_password
DB_HOST=localhost
DB_PORT=5432
SECRET_KEY=your-secret-key
```

Run migrations and create an admin account:

```bash
python manage.py migrate
python manage.py createsuperuser
```

> **Note:** After creating the superuser, open the Django admin panel (`/admin`) and manually set the account's role to **admin**. This is not assigned automatically.

Start the server with Daphne so WebSockets work:

```bash
daphne -b 0.0.0.0 -p 8000 config.asgi:application
```

### 4. Frontend setup

```bash
cd frontend
npm install
npm run dev
```

The app will be available at `http://localhost:5173`, with the API at `http://localhost:8000`.

### 5. AI classification

Make sure Ollama is running locally before creating tickets, otherwise automatic classification will be unavailable:

```bash
ollama serve
```

## Project Structure

```
resolvex/
├── backend/     # Django project (REST API, Channels, SLA logic)
└── frontend/    # React + Vite client
```

## Author

**Aggrey Manyala Otieno**
Bachelor of Applied Computer Science, Daystar University
