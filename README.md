# IPAM — Корпоративная система управления IP-адресами

[![Python](https://img.shields.io/badge/Python-3.12-blue)](https://python.org)
[![Django](https://img.shields.io/badge/Django-5.0-green)](https://djangoproject.com)
[![React](https://img.shields.io/badge/React-18-blue)](https://react.dev)
[![PostgreSQL](https://img.shields.io/badge/PostgreSQL-16-blue)](https://postgresql.org)

## 🚀 Быстрый старт

### Требования
- Docker Desktop 4.x+
- Git

### Запуск через Docker Compose

```bash
# 1. Клонировать / перейти в директорию проекта
cd g:/diplom

# 2. Скопировать переменные окружения
cp .env.example .env

# 3. Запустить все сервисы
docker-compose up --build -d

# 4. Применить миграции и заполнить демо-данными
docker-compose exec backend python manage.py migrate
docker-compose exec backend python manage.py seed_data

# 5. Открыть в браузере
#    Frontend:  http://localhost:3000
#    API docs:  http://localhost:8000/api/docs/
#    pgAdmin:   http://localhost:5050
```

### Запуск для разработки (без Docker)

#### Backend
```bash
cd backend

# Создать виртуальное окружение
python -m venv .venv
.venv\Scripts\activate        # Windows
# source .venv/bin/activate   # Linux/macOS

# Установить зависимости
pip install -r requirements.txt

# Настроить PostgreSQL и создать .env из .env.example
# (DB_HOST=localhost, DB_PORT=5432, ...)

# Применить миграции
python manage.py migrate

# Заполнить демо-данными
python manage.py seed_data

# Запустить сервер
python manage.py runserver
```

#### Frontend
```bash
cd frontend
npm install
npm run dev
# → http://localhost:3000
```

---

## 🔑 Учётные данные (демо)

| Логин    | Пароль       | Роль                |
|----------|--------------|---------------------|
| admin    | Admin1234!   | Администратор       |
| neteng   | Neteng1234!  | Сетевой инженер     |
| viewer   | Viewer1234!  | Только чтение       |

---

## 🧪 Запуск тестов

### Backend (pytest)
```bash
cd backend
pytest tests/ -v
```

### Frontend (Jest + RTL)
```bash
cd frontend
npm test
```

---

## 📐 Архитектура

```
┌─────────────────────────────────────────────────────────────┐
│                    БРАУЗЕР (React 18)                       │
│   LoginPage → Dashboard → SubnetTree → IPGrid → AuditLog   │
│   Zustand (auth) + React Query (server state) + MUI v5      │
└────────────────────────┬────────────────────────────────────┘
                         │ HTTPS / JWT Bearer
┌────────────────────────▼────────────────────────────────────┐
│            Django 5 + DRF + SimpleJWT                       │
│  /api/v1/auth/   /api/v1/ipam/   /api/v1/audit/            │
│                                                             │
│  RBAC Permissions:  Admin > NetworkEng > ReadOnly           │
│  AuditMiddleware → Django Signals → AuditLog                │
└────────────────────────┬────────────────────────────────────┘
                         │ psycopg2
┌────────────────────────▼────────────────────────────────────┐
│               PostgreSQL 16                                  │
│  cidr type  •  inet type  •  JSONB  •  GIST constraint      │
│  btree_gist extension (overlap exclusion)                   │
└─────────────────────────────────────────────────────────────┘
```

## 🔒 Безопасность

| Механизм | Реализация |
|---|---|
| Аутентификация | JWT (access 60min + refresh 7d с rotation) |
| Авторизация | RBAC через `role` поле + DRF Permission classes |
| Защита от дублирования IP | Django validator + PostgreSQL UniqueConstraint |
| Защита от пересечений подсетей | Python `ipaddress.overlaps()` + PostgreSQL GIST EXCLUDE |
| SQL-инъекции | ORM Django (параметризованные запросы) |
| Аудит | Иммутабельный AuditLog, Django signals |
| XSS / Clickjacking | Security headers в nginx + Django |
| Пароли | Django password validators (мин. 10 символов) |

## 📁 Структура проекта

```
diplom/
├── backend/
│   ├── apps/
│   │   ├── accounts/       # Пользователи, RBAC
│   │   ├── ipam/           # VRF, VLAN, Subnet, IPAddress
│   │   │   ├── migrations/ # incl. GIST constraint
│   │   │   └── management/commands/seed_data.py
│   │   ├── audit/          # AuditLog, signals, middleware
│   │   └── core/           # Exception handler
│   ├── config/settings/    # base.py, dev.py
│   └── tests/              # pytest tests
├── frontend/
│   └── src/
│       ├── features/
│       │   ├── auth/       # LoginPage, ProtectedRoute
│       │   ├── ipam/       # SubnetTree, SubnetForm, IPGrid, VRFPage, VLANPage
│       │   └── audit/      # AuditLogPage
│       ├── components/     # Layout, Dashboard
│       ├── api/            # Axios client + React Query hooks
│       └── store/          # Zustand auth store
└── docker-compose.yml
```
