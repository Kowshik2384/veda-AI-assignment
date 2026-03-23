# AI Assessment Creator

Full-stack AI-powered assessment/question paper generator built with Next.js, Express, MongoDB, Redis, and BullMQ.

## 🏗️ Architecture Overview

```
┌─────────────┐     ┌─────────────────┐     ┌──────────┐
│   Next.js   │────▶│  Express API    │────▶│  MongoDB │
│  Frontend   │     │  (TypeScript)   │     │          │
│             │◀────│                 │     └──────────┘
│  Zustand    │ WS  │  BullMQ Worker  │
│  WebSocket  │     │  Redis Cache    │────▶┌──────────┐
└─────────────┘     └─────────────────┘     │  Redis   │
                           │                └──────────┘
                           ▼
                    ┌──────────────┐
                    │  Gemini API  │
                    │ (2.0 Flash)  │
                    └──────────────┘
```

### Frontend (Next.js + TypeScript)
- **State Management**: Zustand store for form data, assignments, question papers, and generation status
- **Real-time Updates**: WebSocket client with auto-reconnect for live generation progress
- **Pages**: Dashboard, Create Assessment form, Output/Preview page
- **Responsive**: Mobile-first dark-themed UI with glassmorphism effects

### Backend (Node.js + Express + TypeScript)
- **REST API**: CRUD operations for assignments with file upload (multer)
- **Job Queue**: BullMQ for background AI generation processing
- **Caching**: Redis for caching generated papers and job state
- **WebSocket**: Real-time progress notifications via ws library
- **AI Service**: Google Gemini integration with structured prompt engineering and fallback mock generator

### Data Flow
1. Teacher fills out assessment form (subject, grade, marks, question types, etc.)
2. Frontend submits to Express API → Assignment stored in MongoDB
3. Generation job added to BullMQ queue
4. Worker processes job: builds AI prompt → calls OpenAI → parses response
5. Result stored in MongoDB, cached in Redis
6. Frontend notified via WebSocket → navigates to output page
7. Structured question paper displayed with sections, difficulty tags, marks

## 🚀 Setup Instructions

### Prerequisites
- Node.js 18+
- MongoDB (local or Atlas)
- Redis (local or cloud)
- Gemini API key (optional - has mock fallback)

### Backend Setup
```bash
cd backend
npm install
# Edit .env with your configuration
npm run dev
```

### Frontend Setup
```bash
cd frontend
npm install
npm run dev
```

### Environment Variables (backend/.env)
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/ai-assessment
REDIS_HOST=localhost
REDIS_PORT=6379
GEMINI_API_KEY=your-gemini-api-key-here
```

## 📋 Features

- ✅ Assignment creation form with validation
- ✅ File upload (PDF/text) support
- ✅ AI question generation with Google Gemini
- ✅ Real-time progress via WebSocket
- ✅ Background job processing (BullMQ)
- ✅ Redis caching for performance
- ✅ Structured output with sections, difficulty tags
- ✅ Student info section on output
- ✅ PDF download (print-to-PDF)
- ✅ Regenerate functionality
- ✅ Mobile responsive design
- ✅ Dark theme with premium UI

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js, TypeScript, Zustand, WebSocket |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB (Mongoose) |
| Cache | Redis (ioredis) |
| Queue | BullMQ |
| AI | Google Gemini 2.0 Flash |
| Real-time | WebSocket (ws) |
